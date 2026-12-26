import { paletaDeMarca } from "./paletas";

// ============================================================================
// LAS TARJETAS ESPECIALES: las que el dueño elige ya dibujadas
// ----------------------------------------------------------------------------
// Un dueño ve DOS clases de tarjeta y nada más (26-12-2026, tras hablarlo con Víctor: con cada
// diseño nuevo mezclado con los ajustes de siempre, el editor era un lío):
//
//   Clásica    la de la banda. Se cambia entera, pieza a pieza.
//   Especial   dibujada entera por nosotros. Se elige cuál y de qué color, y se acabó: el nombre,
//              el icono y el premio van solos.
//
// Y si quiere otra, se la dibujamos (app/AMedida.js). La misma pregunta en la demo de la web, en los
// primeros pasos y en el editor. Los demás diseños de lib/poster son de otros tipos de tarjeta: se
// enseñan en /admin → Tarjetas y en «A medida», pero no se ofrecen aquí.
//
// Esta lista va al navegador: los dibujos (lib/poster/disenos) no pueden, arrastran las letras. Un
// test comprueba que son los mismos que los de la cartilla.
// ============================================================================

export const ESPECIALES = [
  { id: "lacre", nombre: "Lacre", tono: "clara" },
  { id: "vidrio", nombre: "Vidrio", tono: "oscura" },
  { id: "vaquero", nombre: "Vaquero", tono: "oscura" },
  { id: "horno", nombre: "Horno", tono: "oscura" },
  { id: "pop", nombre: "Pop", tono: "clara" },
];

export const especialDe = (id) => ESPECIALES.find((e) => e.id === id) || null;
/** Los colores con los que se dibuja, para lo que Wallet escribe encima (CaraPoster). */
export const coloresDeEspecial = (tema, id) => paletaDeMarca(tema, especialDe(id)?.tono);
