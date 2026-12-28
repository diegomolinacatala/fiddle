// ============================================================================
// RESUMEN DEL ESTADO DE UN CLIENTE
// ----------------------------------------------------------------------------
// Funciones puras (sin dependencias) que responden "¿cuánto lleva este cliente?"
// en el idioma de cada sitio. Viven aparte para que la MISMA cuenta la usen el
// pase de Google, las pantallas y la vista previa del manager, y no se separen
// nunca entre sí. Los tipos nuevos (lib/tipos) no llevan cartilla: su cuenta la da
// el tipo, y aquí no les falta ni les sobra ningún punto.
// ============================================================================

import { conPrograma } from "./tipos/cual";

// Aparte (comoVa.js): pregunta al tipo de la tienda y trae el código de los nueve.
export { puntosDe } from "./comoVa";

/** @param {{sellos:number, premios:number}} cliente @param {{tipo:string, meta:number}} negocio */
export function estadoDe(cliente, negocio) {
  if (conPrograma(negocio)) return { esCupon: false, meta: 0, sellos: 0, faltan: 0, completa: false, usado: false };
  const esCupon = negocio.tipo === "descuento";
  const meta = negocio.meta;
  const sellos = Math.min(cliente?.sellos ?? 0, meta);
  const faltan = Math.max(0, meta - (cliente?.sellos ?? 0));
  return {
    esCupon,
    meta,
    sellos,
    faltan,
    completa: !esCupon && faltan === 0,
    usado: esCupon && (cliente?.premios ?? 0) > 0,
  };
}
