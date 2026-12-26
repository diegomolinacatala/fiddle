import { tipoDe, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { conPosterClasico, ejemplosClasicos } from "@/lib/poster/clasicas";

/**
 * Un cliente de ejemplo de una tienda con la tarjeta a pantalla completa: el que hace
 * `indice` en los ejemplos de su tipo (el primero es el que mejor luce). null si la tienda
 * lleva la banda de siempre. No es de nadie: ni serial ni código de verdad.
 */
export function muestraDe(negocio, indice = 0, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio), cual = (lista) => lista[Math.max(0, Math.min(Math.floor(Number(indice)) || 0, lista.length - 1))];
  if (!tipo) return conPosterClasico(negocio) ? { serial: "muestra", codigo: "A1B", premios: 0, guardados: 0, ...cual(ejemplosClasicos(negocio)).cliente } : null;
  const { estado } = cual(tipo.ejemplos(negocio.programa || normalizarPrograma(negocio.tipo, null), ctx));
  return { serial: "muestra", codigo: "A1B", programa: { [negocio.tipo]: estado }, programa_v: 1, creado: new Date(ctx.ahora).toISOString() };
}
