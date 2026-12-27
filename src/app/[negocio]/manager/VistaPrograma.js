"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CaraPoster from "@/app/CaraPoster";
import { VISIBLE, ALTO } from "@/lib/poster/medidas";
import { conPrograma, contexto, tipoDe } from "@/lib/tipos/motor";
import { CONTADORES, GUARDADOS } from "@/lib/cartillas";
import { C } from "@/app/ui";
import { cuerpoDePrevia, limpio } from "./programa";

// ============================================================================
// CÓMO QUEDA LA TARJETA (a pantalla completa)
// ----------------------------------------------------------------------------
// El dibujo lo hace el servidor con las funciones del pase (/api/poster/previa) y se pinta con
// CaraPoster, la misma cara que la tarjeta web. Nada de una maqueta aparte: mentiría.
//
// Se pide con una pausa tras el último cambio, la anterior se cancela y, mientras llega o si
// falla, se queda LA ÚLTIMA BUENA: una tarjeta que parpadea en blanco al teclear no se mira.
//
// La usan el editor (EditorPrograma) y los primeros pasos. «Tu tarjeta» de Tienda y la ficha del
// admin enseñan la vista previa de siempre (PaseVista, que le pide aquí el dibujo).
// ============================================================================

/** Lo que se ve de ancho de una tarjeta, en las medidas del pase (Wallet recorta los lados). */
export const ANCHO_VISTO = VISIBLE.x1 - VISIBLE.x0;

const PAUSA = 350; // ms sin tocar nada antes de pedir otra
const ESPERA_LIMITE = 6000; // el servidor deja 120 al minuto: con prisa se espera y se repite

/** POST /api/poster/previa. Lanza un Error con el texto para enseñar y `estado` (429, 0 sin red). */
export async function pedirPrevia(cuerpo, signal) {
  let r;
  try {
    r = await fetch("/api/poster/previa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), signal });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw Object.assign(new Error("Sin conexión: la vista previa no se ha podido poner al día."), { estado: 0 });
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || "No se ha podido dibujar la tarjeta."), { estado: r.status });
  return data;
}

/** El dibujo y los colores de UNA tarjeta a pantalla completa: `[{ imagen, paleta }|null, error|null]`. */
export function useArte(negocio, cliente) {
  const { slug, tipo, programa, poster } = negocio;
  // La cartilla se enseña también MIENTRAS se edita: va entera, sin guardar, y con una pausa al teclear.
  const pedido = JSON.stringify(conPrograma(negocio)
    ? { negocio: slug, tipo, programa, poster: poster ?? null, estado: cliente.programa?.[tipo] ?? null }
    : { ...cuerpoDePrevia(slug, negocio), cuentas: Object.fromEntries([...CONTADORES, ...GUARDADOS].map((k) => [k, cliente[k] || 0])) });
  const primera = useRef(true);
  const [arte, setArte] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const corte = new AbortController();
    const pedir = () => pedirPrevia(JSON.parse(pedido), corte.signal)
      .then((r) => { setArte({ imagen: r.imagen, paleta: r.paleta }); setError(null); })
      .catch((e) => { if (!corte.signal.aborted) setError(e.message); });
    const espera = setTimeout(pedir, primera.current ? 0 : PAUSA);
    primera.current = false;
    return () => { clearTimeout(espera); corte.abort(); };
  }, [pedido]);
  return [arte, error];
}

/**
 * La vista previa de una tienda (o de su borrador `d`), siempre la última buena.
 * @returns {{previa: object|null, error: string|null, cargando: boolean}}
 */
export function usePrevia(slug, d, { ejemplo = 0, catalogo = false } = {}) {
  const [previa, setPrevia] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const primera = useRef(true);
  const cuerpo = useMemo(() => JSON.stringify(cuerpoDePrevia(slug, limpio(d), { ejemplo, catalogo })), [slug, d, ejemplo, catalogo]);

  useEffect(() => {
    const corte = new AbortController();
    let temporizador;
    const pedir = async () => {
      setCargando(true);
      try {
        const data = await pedirPrevia(JSON.parse(cuerpo), corte.signal);
        if (corte.signal.aborted) return;
        setPrevia(data);
        setError(null);
        setCargando(false);
      } catch (e) {
        if (corte.signal.aborted) return;
        if (e.estado === 429) { temporizador = setTimeout(pedir, ESPERA_LIMITE); return; }
        setError(e.message);
        setCargando(false);
      }
    };
    temporizador = setTimeout(pedir, primera.current ? 0 : PAUSA);
    primera.current = false;
    return () => { clearTimeout(temporizador); corte.abort(); };
  }, [cuerpo]);

  return { previa, error, cargando };
}

/** La tarjeta con lo que haya: mientras no llega la primera, su hueco del mismo tamaño. */
export function CaraPrevia({ previa, cargando = false, error = null, nombre, qr = null, codigo = null, ancho = 340 }) {
  if (!previa) {
    return (
      <div role="status" style={{ ...hueco, width: `min(${ancho}px, 100%)` }}>
        {error || <span className="giro" aria-label="Dibujando la tarjeta" />}
      </div>
    );
  }
  return (
    <div aria-busy={cargando || undefined}>
      <CaraPoster src={previa.imagen} campos={previa.campos} paleta={previa.paleta} qr={qr} codigo={codigo} nombre={nombre} ancho={ancho} />
      {error && <p role="status" style={{ fontSize: 12.5, color: C.mal, textAlign: "center", margin: "10px 0 0" }}>{error}</p>}
    </div>
  );
}

/** Los ejemplos del tipo con la config de ahora: «Con saldo», «Recién sacada»… */
export const nombresDeEjemplos = (n) => tipoDe(n).ejemplos(n.programa, contexto(n)).map((e) => e.nombre);

/**
 * Un botón por ejemplo, encima de la tarjeta. Si no caben, en el móvil la fila se desliza con el
 * dedo; en el ordenador, donde no hay cómo deslizarla, siguen en otra.
 */
export function ElegirEjemplo({ nombres, valor, onChange }) {
  if (nombres.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Qué tarjeta se enseña" className="ejemplos-tarjeta" style={fila}>
      <style>{"@media (min-width:860px){.ejemplos-tarjeta{flex-wrap:wrap}}"}</style>
      {nombres.map((nombre, i) => (
        <button key={nombre} type="button" role="radio" aria-checked={i === valor} onClick={() => onChange(i)} style={{
          flex: "1 0 auto", padding: "7px 10px", minHeight: 36, borderRadius: 8, border: 0, cursor: "pointer", fontSize: 13, whiteSpace: "nowrap",
          fontWeight: i === valor ? 650 : 500, background: i === valor ? C.panel : "transparent", color: i === valor ? C.texto : C.suave,
          boxShadow: i === valor ? "0 1px 3px rgba(16,20,28,.16)" : "none",
        }}>{nombre}</button>
      ))}
    </div>
  );
}

/** Solo la cara de la tarjeta de una tienda, sin nada que tocar (los primeros pasos). */
export function CaraDeLaTienda({ negocio, qr }) {
  return <CaraPrevia {...usePrevia(negocio.slug, negocio)} nombre={negocio.nombre} qr={qr} codigo="ABC" />;
}

const fila = { display: "flex", gap: 4, padding: 3, maxWidth: "100%", overflowX: "auto", scrollbarWidth: "none", background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 10 };
const hueco = {
  aspectRatio: `${ANCHO_VISTO} / ${ALTO}`, margin: "0 auto", borderRadius: 16, background: C.hueso, color: C.suave,
  display: "grid", placeItems: "center", textAlign: "center", padding: 20, fontSize: 13.5, boxSizing: "border-box",
};
