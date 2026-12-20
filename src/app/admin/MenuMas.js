"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, botonSecundario } from "@/app/ui";

// «Más» de cada tienda en /admin: lo que no se hace a diario. Antes era un <details> con
// la lista `absolute` dentro de la fila, y la fila es un panel con vidrio: atrapaba la
// lista en su capa, la siguiente fila («Archivadas», otra tienda) le pasaba por encima y
// se quedaba abierta para siempre. Va colgada de <body> (createPortal), `fixed` bajo el
// botón, y se cierra al elegir, al tocar fuera, con Escape o al mover la página.
export default function MenuMas({ etiqueta, opciones }) {
  const [abierto, setAbierto] = useState(false);
  const [sitio, setSitio] = useState(null);
  const boton = useRef(null);
  const lista = useRef(null);

  useLayoutEffect(() => {
    if (!abierto) return setSitio(null);
    const b = boton.current.getBoundingClientRect();
    const alto = lista.current?.offsetHeight || 0;
    const ancho = lista.current?.offsetWidth || 180;
    // Alineada a la derecha del botón; si abajo no cabe, por encima.
    const abajo = b.bottom + 6 + alto <= window.innerHeight - 8;
    setSitio({
      left: Math.max(8, Math.min(b.right - ancho, window.innerWidth - ancho - 8)),
      top: abajo ? b.bottom + 6 : Math.max(8, b.top - 6 - alto),
    });
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = () => setAbierto(false);
    const fuera = (e) => { if (!lista.current?.contains(e.target) && !boton.current?.contains(e.target)) cerrar(); };
    const tecla = (e) => { if (e.key === "Escape") { cerrar(); boton.current?.focus(); } };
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

  const visibles = opciones.filter(Boolean);
  if (!visibles.length) return null;
  return (
    <>
      <button ref={boton} type="button" onClick={() => setAbierto((a) => !a)} style={botonSecundario}
        aria-haspopup="menu" aria-expanded={abierto} aria-label={etiqueta}>
        Más
      </button>
      {abierto && createPortal(
        <div ref={lista} role="menu" aria-label={etiqueta}
          style={{
            position: "fixed", zIndex: 1500, left: sitio?.left ?? -9999, top: sitio?.top ?? 0,
            visibility: sitio ? "visible" : "hidden", display: "grid", gap: 6, padding: 8, minWidth: 180,
            boxSizing: "border-box", background: C.panel, border: `1px solid ${C.borde}`, borderRadius: 12,
            boxShadow: "0 18px 48px rgba(16,20,28,.22)", color: C.texto,
          }}>
          {visibles.map((o) => (
            <button key={o.texto} type="button" role="menuitem"
              onClick={() => { setAbierto(false); o.accion(); }}
              style={{ ...botonSecundario, textAlign: "left", ...(o.peligro ? { color: C.mal } : null) }}>
              {o.texto}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
