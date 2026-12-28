"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recargar } from "@/app/aparte";
import { conPrograma } from "@/lib/tipos/cual";

// ============================================================================
// LO QUE LA TARJETA WEB LE PIDE AL TELÉFONO
// ----------------------------------------------------------------------------
// Lo que en iPhone hace Wallet y en Android tiene que hacer la página:
//   useTarjetaEnVivo    ponerse al día sola cuando la caja sella
//   useAvisos           avisos del navegador (sellos y promos con el móvil bloqueado)
// (Quedarse en la pantalla de inicio como una app: useInstalar, en app/instalable.js.)
// ============================================================================

// Mientras el cliente está en caja con la tarjeta abierta, cada pocos segundos;
// pasado un rato sin cambios, sin prisa. Oculta, nada (y al volver, al momento).
const RAPIDO_MS = 3000;
const LENTO_MS = 10000;
const PRISA_MS = 3 * 60 * 1000;

const cambio = (a, b) =>
  a.cliente.sellos !== b.cliente.sellos ||
  a.cliente.sellos2 !== b.cliente.sellos2 ||
  a.cliente.sellos3 !== b.cliente.sellos3 ||
  a.cliente.premios !== b.cliente.premios ||
  a.cliente.guardados !== b.cliente.guardados ||
  a.cliente.guardados2 !== b.cliente.guardados2 ||
  a.cliente.guardados3 !== b.cliente.guardados3 ||
  a.cliente.mensaje !== b.cliente.mensaje ||
  a.cliente.promos_no !== b.cliente.promos_no ||
  // En los tipos de lib/tipos, cada movimiento sube la revisión de la tarjeta.
  a.cliente.programa_v !== b.cliente.programa_v ||
  JSON.stringify(a.paleta) !== JSON.stringify(b.paleta) ||
  JSON.stringify(a.negocio) !== JSON.stringify(b.negocio);

// Lo que dibuja una tarjeta y dice qué ha cambiado (cambio.js): solo si cambia. Si no llega (la web
// se ha vuelto a desplegar con esta página abierta), se recarga, que trae la tarjeta ya al día.
const pedirCambio = () => import("./cambio").catch((e) => { recargar(); throw e; });

const comoEsta = (d) => JSON.stringify(d.cliente.programa ?? null);

/**
 * Estado de la tarjeta al día. `novedad` es el aviso del último cambio (un
 * sello, un canje), para enseñarlo en pantalla aunque no haya avisos activados.
 * `Cara`: lo que la dibuja en el navegador, desde el primer cambio (null hasta entonces).
 * `pedido`: el diseño que se está probando en la web de dev ("diseno=…&paleta=…").
 */
export function useTarjetaEnVivo(serial, inicial, pedido = "") {
  const [datos, setDatos] = useState(inicial);
  const [novedad, setNovedad] = useState(null);
  const [cara, setCara] = useState(null); // en un objeto: un componente suelto, React lo llamaría
  const ultimo = useRef(inicial);
  const ultimoCambio = useRef(Date.now());
  // Cómo ha estado la tarjeta desde que se abrió la página. Si vuelve a estar igual es que
  // la caja lo ha deshecho: se pone al día sin decir «Tu saldo ahora es…».
  const vistos = useRef(new Set([comoEsta(inicial)]));

  const refrescar = useCallback(async () => {
    try {
      const r = await fetch(`/api/tarjeta/${serial}${pedido ? `?${pedido}` : ""}`, { cache: "no-store" });
      if (!r.ok) return;
      const d = await r.json();
      if (!cambio(ultimo.current, d)) return;
      const { avisoDeCambio, aPantallaCompleta, coloresDeAviso, CaraViva } = await pedirCambio();
      // Mientras llegaba, otra vuelta puede haber puesto ya esto mismo.
      if (!cambio(ultimo.current, d)) return;
      const deshecho = conPrograma(d.negocio) && vistos.current.has(comoEsta(d));
      const aviso = deshecho ? null : avisoDeCambio(ultimo.current.cliente, d.cliente, d.negocio);
      vistos.current.add(comoEsta(d));
      ultimo.current = d;
      ultimoCambio.current = Date.now();
      setDatos({ ...d, completa: aPantallaCompleta(d.negocio) });
      setCara({ Cara: CaraViva });
      if (aviso) {
        setNovedad({ ...aviso, colores: coloresDeAviso(d.negocio), id: Date.now() });
        navigator.vibrate?.([35, 60, 35]);
      }
    } catch {
      // Sin red un momento: la próxima vuelta lo intenta otra vez.
    }
  }, [serial, pedido]);

  useEffect(() => {
    let reloj = null;
    const programar = () => {
      clearTimeout(reloj);
      if (document.visibilityState !== "visible") return;
      const espera = Date.now() - ultimoCambio.current < PRISA_MS ? RAPIDO_MS : LENTO_MS;
      reloj = setTimeout(async () => { await refrescar(); programar(); }, espera);
    };
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") {
        ultimoCambio.current = Date.now(); // vuelve a mirarla: probablemente está en caja
        refrescar();
      }
      programar();
    };
    // El service worker avisa cuando llega un aviso: se refresca sin esperar.
    const alMensaje = (e) => { if (e.data?.tipo === "tarjeta") refrescar(); };

    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    navigator.serviceWorker?.addEventListener("message", alMensaje);
    programar();
    return () => {
      clearTimeout(reloj);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      navigator.serviceWorker?.removeEventListener("message", alMensaje);
    };
  }, [refrescar]);

  useEffect(() => {
    if (!novedad) return;
    const t = setTimeout(() => setNovedad(null), 7000);
    return () => clearTimeout(t);
  }, [novedad]);

  return { datos, novedad, cerrarNovedad: () => setNovedad(null), Cara: cara?.Cara ?? null };
}

// ------------------------------------------------------------------ avisos
const bytesDeClave = (b64url) => {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

const mismaClave = (sub, clave) => {
  const actual = sub?.options?.applicationServerKey;
  if (!actual) return true; // el navegador no la enseña: se da por buena
  const a = new Uint8Array(actual);
  const b = bytesDeClave(clave);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

const marca = (serial) => `avisos:${serial}`;
const leerMarca = (serial) => { try { return localStorage.getItem(marca(serial)) === "1"; } catch { return false; } };
const ponerMarca = (serial, si) => {
  try { if (si) localStorage.setItem(marca(serial), "1"); else localStorage.removeItem(marca(serial)); } catch { /* modo privado */ }
};

async function registroSW() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  return reg;
}

/**
 * Avisos del navegador para esta tarjeta.
 * estado: "no-soportado" | "cargando" | "apagado" | "encendido" | "bloqueado" | "trabajando"
 */
export function useAvisos(serial, clavePush) {
  const [estado, setEstado] = useState("cargando");
  const [error, setError] = useState(null);

  const alta = useCallback(async (reg) => {
    let sub = await reg.pushManager.getSubscription();
    if (sub && !mismaClave(sub, clavePush)) {
      await sub.unsubscribe(); // la clave del servidor cambió: la vieja ya no sirve
      sub = null;
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDeClave(clavePush) });
    const r = await fetch(`/api/push/${serial}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suscripcion: sub.toJSON() }),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "No se pudieron activar los avisos");
  }, [serial, clavePush]);

  useEffect(() => {
    const soportado = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!soportado || !clavePush) return setEstado("no-soportado");
    if (Notification.permission === "denied") return setEstado("bloqueado");
    let vivo = true;
    (async () => {
      try {
        const reg = await registroSW();
        const sub = await reg.pushManager.getSubscription();
        if (!leerMarca(serial) || Notification.permission !== "granted") return vivo && setEstado("apagado");
        // Estaban activados: si el navegador perdió la suscripción o cambió la
        // clave, se rehace sola sin volver a preguntar.
        if (!sub || !mismaClave(sub, clavePush)) await alta(reg);
        if (vivo) setEstado("encendido");
      } catch {
        if (vivo) setEstado("apagado");
      }
    })();
    return () => { vivo = false; };
  }, [serial, clavePush, alta]);

  const activar = async () => {
    setError(null);
    setEstado("trabajando");
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") return setEstado(permiso === "denied" ? "bloqueado" : "apagado");
      await alta(await registroSW());
      ponerMarca(serial, true);
      setEstado("encendido");
    } catch (e) {
      setError(String(e?.message || e));
      setEstado("apagado");
    }
  };

  const desactivar = async () => {
    setError(null);
    setEstado("trabajando");
    try {
      const reg = await registroSW();
      const sub = await reg.pushManager.getSubscription();
      // Solo se quita ESTA tarjeta: la misma suscripción puede servir a la de otra tienda.
      if (sub) {
        await fetch(`/api/push/${serial}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
      }
    } finally {
      ponerMarca(serial, false);
      setEstado("apagado");
    }
  };

  return { estado, error, activar, desactivar };
}
