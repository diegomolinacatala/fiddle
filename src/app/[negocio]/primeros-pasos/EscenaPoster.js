"use client";

import { ANCHO_VISTO, CaraDeLaTienda } from "../manager/VistaPrograma";
import { ALTO } from "@/lib/poster/medidas";

// ============================================================================
// LA TARJETA DE LOS TIPOS NUEVOS (lib/tipos), EN LA ESCENA DE UN PASO
// ----------------------------------------------------------------------------
// Donde los demás pasos ponen Escena.js, que solo sabe pintar cartillas de puntos. La misma
// cara que la vista previa de Tienda, tan grande como quepa en el hueco (que va de 250 a
// 450 px de alto): es más alta que ancha y, midiendo solo el ancho, se salía por abajo.
// ============================================================================

export default function EscenaPoster({ n, qr }) {
  return (
    <div className="prob-escena pp-poster" aria-hidden="true">
      <style>{css}</style>
      <div style={{ width: `min(340px, 90cqw, calc(92cqh * ${(ANCHO_VISTO / ALTO).toFixed(4)}))` }}>
        <CaraDeLaTienda negocio={n} qr={qr.src} />
      </div>
    </div>
  );
}

// En el ordenador la cabecera flota encima de la escena: se le deja su sitio (en el móvil ya lo
// guarda la página), o la tarjeta, que es alta, se metía debajo del logo.
const css = `
.pp-poster{container-type:size;box-sizing:border-box}
@media (min-width:900px){.pp-escena > .pp-poster{padding-top:76px}}
`;
