"use client";

import Link from "next/link";
import { C } from "@/app/ui";

// Navegación de arriba como la de Safari o el iPad (20-12-2026, lo pidió Víctor): UNA cápsula
// flotante, solo texto, y la pestaña activa en oscuro (clara de noche). Va con `C.panel` de fondo
// para que EstiloModerno le ponga el vidrio. Si no cabe (el móvil), se desliza de lado en vez de
// partirse en dos filas: `margin: auto` la centra cuando sobra sitio y deja de hacerlo cuando no.
//
// Se usa arriba en el admin y en el panel del dueño (en el móvil también arriba: la barra que
// flotaba abajo se quitó el 20-12-2026).
//
// pestanas: [{ id, texto, href?, datos? }]. Con `href` es un <Link> (otra página, sin recargar);
// sin él, `onCambiar(id)`. `datos`: atributos de más, como el `data-recorrido` del recorrido.
export default function Capsula({ pestanas, activa, onCambiar, etiqueta = "Secciones", style }) {
  return (
    <nav aria-label={etiqueta} className="capsula" style={{ overflowX: "auto", scrollbarWidth: "none", padding: "2px 0", ...style }}>
      {/* En el móvil, más apretada: así caben las cinco del dueño en 375 px sin deslizar. */}
      <style>{`@media (max-width: 759px) { .capsula a, .capsula button { padding: 0.45rem 0.62rem !important; font-size: 13.5px !important; } }`}</style>
      <div style={{
        display: "flex", gap: 2, width: "max-content", margin: "0 auto", padding: 4,
        borderRadius: 999, background: C.panel, border: `1px solid ${C.borde}`,
      }}>
        {pestanas.map(({ id, texto, href, datos }) => {
          const on = id === activa;
          const estilo = {
            padding: "0.45rem 0.95rem", borderRadius: 999, border: "none", cursor: "pointer",
            // La pareja del aviso flotante: macizos los dos (con el vidrio, `C.panel` es medio transparente).
            background: on ? C.toastFondo : "transparent", color: on ? C.toastTexto : C.texto,
            fontSize: 14, fontWeight: on ? 600 : 500, whiteSpace: "nowrap", textDecoration: "none",
            fontFamily: "inherit", transition: "background .18s, color .18s",
          };
          return href
            ? <Link key={id} href={href} aria-current={on ? "page" : undefined} style={estilo} {...datos}>{texto}</Link>
            : <button key={id} type="button" onClick={() => onCambiar?.(id)} aria-current={on ? "page" : undefined} style={estilo} {...datos}>{texto}</button>;
        })}
      </div>
    </nav>
  );
}
