"use client";

import { useEffect, useState } from "react";

// ============================================================================
// LO QUE SE BAJA APARTE
// ----------------------------------------------------------------------------
// Lo que no se ve al abrir una pantalla (un editor, una ventana, otra pestaña) no viaja con
// ella: se pide al ir a enseñarlo o, mejor, antes, con la pantalla ya quieta (`useAdelantar`).
//
// `aparte` y no next/dynamic para lo que sale con un toque: aunque el trozo ya esté bajado,
// React enseña el hueco la primera vez y no lo quita hasta pasados 300 ms (medido), y sin hueco
// tapa la pantalla entera con su loading.js. Aquí, si está bajado, sale en el acto. Lo que se
// ve ya en la primera pintada sí va con next/dynamic, que lo pinta en el servidor.
//
// UN TROZO PUEDE NO LLEGAR: sin cobertura o, sobre todo, en las pantallas que se quedan abiertas
// (la caja del mostrador), porque tras un despliegue los trozos de la versión de antes ya no
// están en el servidor. Lo que se ha pedido con un toque recarga la página, que trae la versión
// de ahora; lo prescindible (`opcional`) no sale y ya. Nunca se cae la pantalla.
// ============================================================================

/**
 * @param {() => Promise<{default: Function}>} cargar  `() => import("./Editor")`
 * @param {{hueco?: Function, opcional?: boolean}} [opciones]  `hueco`: lo que ocupa su sitio mientras llega (recibe lo mismo)
 * @returns un componente, con `adelantar()` para bajarlo sin enseñarlo
 */
export function aparte(cargar, { hueco: Hueco = null, opcional = false } = {}) {
  let Listo = null;
  let pidiendo = null;
  const pedir = () => (pidiendo ||= cargar().then(
    (m) => { Listo = m.default; },
    (e) => { pidiendo = null; throw e; }, // la próxima vez se vuelve a pedir
  ));
  function Aparte(props) {
    const [, pintar] = useState(false);
    useEffect(() => {
      if (Listo) return undefined;
      let vivo = true;
      pedir().then(() => vivo && pintar(true), () => vivo && !opcional && recargar());
      return () => { vivo = false; };
    }, []);
    if (Listo) return <Listo {...props} />;
    return Hueco ? <Hueco {...props} /> : null;
  }
  Aparte.adelantar = () => pedir().catch(() => {});
  return Aparte;
}

const RECARGADA = "fiddle:recargada";
const CADA = 60_000;

/**
 * Recarga la página para traer la versión de ahora. Una vez por minuto como mucho: sin red o con
 * algo roto de verdad, recargar no lo arregla. Dice si se va.
 */
export function recargar() {
  try {
    if (navigator.onLine === false || Date.now() - Number(sessionStorage.getItem(RECARGADA)) < CADA) return false;
    sessionStorage.setItem(RECARGADA, String(Date.now()));
  } catch { return false; } // sin almacén no se sabe si ya se ha hecho
  window.location.reload();
  return true;
}

/** Baja, con la pantalla ya quieta, lo que se va a abrir con un toque: `useAdelantar(Editor, Horario)`. */
export function useAdelantar(...piezas) {
  useEffect(() => {
    const ir = () => piezas.forEach((p) => p.adelantar());
    // Safari no tiene requestIdleCallback: un rato después de pintar.
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(ir, { timeout: 4000 });
      return () => cancelIdleCallback(id);
    }
    const t = setTimeout(ir, 2000);
    return () => clearTimeout(t);
    // Una vez, al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
