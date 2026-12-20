"use client";

import { useEffect, useRef, useState } from "react";
import { C } from "@/app/ui";

// ============================================================================
// LA (?) : la explicación que no hace falta leer cada vez
// ----------------------------------------------------------------------------
// 18-12-2026, lo pidió Víctor: las pantallas estaban llenas de frases grises que
// explicaban cada cosa («Si se va alguien o se pierde el móvil, cámbiala…»). Se
// leen una vez y luego solo ocupan. Regla desde hoy: a la vista va CÓMO ESTÁ algo
// (una palabra, una cifra); el PARA QUÉ sirve va aquí dentro, y sale al tocar.
//
// Se toca, no se pasa el ratón: en el móvil no hay ratón. Se cierra al tocar
// fuera, con Escape o al tocarla otra vez. El globo se corre a la izquierda lo
// que haga falta para no salirse de la pantalla.
// ============================================================================

const ANCHO = 280;

/** @param {{children: React.ReactNode, etiqueta?: string, tam?: number}} props */
export default function Info({ children, etiqueta = "Qué es esto", tam = 20 }) {
  const [abierto, setAbierto] = useState(false);
  const [dx, setDx] = useState(0);
  const caja = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const r = caja.current.getBoundingClientRect();
    const ancho = Math.min(ANCHO, window.innerWidth - 32);
    setDx(Math.min(0, window.innerWidth - 16 - (r.left + ancho)));
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <span ref={caja} style={{ position: "relative", display: "inline-flex", verticalAlign: "middle" }}>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label={etiqueta} title={etiqueta}
        style={{ ...boton, width: tam, height: tam, fontSize: tam * 0.62 }}>
        ?
      </button>
      {abierto && (
        <span role="note" style={{ ...globo, width: `min(${ANCHO}px, calc(100vw - 32px))`, transform: `translateX(${dx}px)` }}>
          {children}
        </span>
      )}
    </span>
  );
}

// El círculo es pequeño a la vista, pero se toca en 36 px (el `::after` no existe en
// estilos en línea: el margen negativo agranda la zona sin mover lo de al lado).
const boton = {
  display: "inline-grid", placeItems: "center", flexShrink: 0, padding: 0, boxSizing: "content-box",
  border: "8px solid transparent", margin: -8,
  borderRadius: "50%", background: C.borde, backgroundClip: "padding-box", color: C.suave, fontWeight: 700, lineHeight: 1, cursor: "pointer",
};
const globo = {
  position: "absolute", top: "calc(100% + 8px)", left: -6, zIndex: 50,
  padding: "10px 12px", borderRadius: 12, textAlign: "left",
  background: C.toastFondo, color: C.toastTexto, fontSize: 13, fontWeight: 400, lineHeight: 1.45,
  boxShadow: "0 10px 28px rgba(16,20,28,.28)", whiteSpace: "normal",
};
