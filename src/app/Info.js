"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
// que haga falta para no salirse de la pantalla, y sube si abajo no cabe.
// ============================================================================

const ANCHO = 280;

// El globo va colgado de <body> (createPortal) y `fixed`: dentro de la fila se pintaba en
// la capa de su panel con vidrio, y el panel de al lado o el de abajo le pasaban por
// encima y lo cortaban (20-12-2026, en Ajustes → Tu plan). Se cierra también al mover
// la página: `fixed` no la sigue.
/** @param {{children: React.ReactNode, etiqueta?: string, tam?: number}} props */
export default function Info({ children, etiqueta = "Qué es esto", tam = 20 }) {
  const [abierto, setAbierto] = useState(false);
  const [sitio, setSitio] = useState(null);
  const boton_ = useRef(null);
  const nube = useRef(null);

  useLayoutEffect(() => {
    if (!abierto) return setSitio(null);
    const b = boton_.current.getBoundingClientRect();
    const ancho = Math.min(ANCHO, window.innerWidth - 32);
    const alto = nube.current?.offsetHeight || 0;
    const abajo = b.bottom + 8 + alto <= window.innerHeight - 8;
    setSitio({
      left: Math.max(16, Math.min(b.left - 6, window.innerWidth - 16 - ancho)),
      top: abajo ? b.bottom + 8 : Math.max(8, b.top - 8 - alto),
    });
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = () => setAbierto(false);
    const fuera = (e) => { if (!boton_.current?.contains(e.target) && !nube.current?.contains(e.target)) cerrar(); };
    const tecla = (e) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", cerrar, true);
    window.addEventListener("resize", cerrar);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", cerrar, true);
      window.removeEventListener("resize", cerrar);
    };
  }, [abierto]);

  return (
    <span style={{ display: "inline-flex", verticalAlign: "middle" }}>
      <button ref={boton_} type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label={etiqueta} title={etiqueta}
        style={{ ...boton, width: tam, height: tam, fontSize: tam * 0.62 }}>
        ?
      </button>
      {abierto && createPortal(
        <span ref={nube} role="note"
          style={{ ...globo, width: `min(${ANCHO}px, calc(100vw - 32px))`, left: sitio?.left ?? -9999, top: sitio?.top ?? 0, visibility: sitio ? "visible" : "hidden" }}>
          {children}
        </span>,
        document.body,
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
  position: "fixed", zIndex: 1500, boxSizing: "border-box",
  padding: "10px 12px", borderRadius: 12, textAlign: "left",
  background: C.toastFondo, color: C.toastTexto, fontSize: 13, fontWeight: 400, lineHeight: 1.45,
  boxShadow: "0 10px 28px rgba(16,20,28,.28)", whiteSpace: "normal",
};
