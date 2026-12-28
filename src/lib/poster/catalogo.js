import { DISENOS } from "./disenos";
import { disenosPara } from "./dibujar";
import { paletaDeMarca } from "./paletas";
import { TIPOS, contexto } from "../tipos/motor";
import { CLASICAS, ejemplosClasicos, vistaClasica } from "./clasicas";

// ============================================================================
// QUÉ DISEÑOS SE PUEDEN ELEGIR (servidor)
// ----------------------------------------------------------------------------
// Los diseños arrastran las letras dibujadas (600 KB): al navegador va esta lista, sin
// código, y las imágenes las pinta el servidor (/api/poster).
// ============================================================================

const ficha = (d, tipo, tema) => ({
  id: d.id, nombre: d.nombre, idea: d.idea, propio: d.tipos.includes(tipo), paleta: d.paleta,
  paletas: [
    ...Object.entries(d.paletas).map(([id, { nombre, ...colores }]) => ({ id, nombre, colores })),
    { id: "marca", nombre: "Los de tu tienda", colores: paletaDeMarca(tema, d.tono) },
  ],
});

/**
 * Los diseños que valen para un tipo, primero los pensados para él. En la cartilla de siempre
 * (`sellos`) hace falta `negocio`: cuáles valen depende de cuántas cartillas lleva. Los de un `sector` (los de
 * pádel) solo salen en la tienda que ya lleva ese: se los ponemos nosotros, y a una cafetería no le pintan nada.
 * @returns {{id, nombre, idea, propio:boolean, paleta:string, paletas:{id, nombre, colores}[]}[]}
 */
export function catalogoDeDisenos(tipo, { programa, tema = {}, negocio = null } = {}) {
  if (Object.hasOwn(CLASICAS, String(tipo))) {
    const suya = { ...negocio, tipo }, vista = negocio && vistaClasica(ejemplosClasicos(suya)[0].cliente, suya);
    return vista ? disenosPara(tipo, vista).filter((d) => !d.sector || d.id === negocio.poster?.diseno).map((d) => ficha(d, tipo, tema)) : [];
  }
  const t = TIPOS[tipo];
  if (!t) return [];
  const ctx = contexto(negocio), config = t.normalizar({ ...t.partida, ...(programa || {}) });
  const vista = t.vista(t.alDia(t.ejemplos(config, ctx)[0].estado, config, ctx), config, ctx);
  return disenosPara(tipo, vista).map((d) => ficha(d, tipo, tema));
}

/** ¿Es una elección que se puede guardar? (`null`: lo de partida) */
export const posterValido = ({ diseno = null, paleta = null } = {}) =>
  diseno === null || (Object.hasOwn(DISENOS, String(diseno)) && (paleta === null || paleta === "marca" || Object.hasOwn(DISENOS[diseno].paletas, String(paleta))));
