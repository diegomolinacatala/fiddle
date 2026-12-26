import { tipoDe, contexto, normalizarPrograma } from "@/lib/tipos/motor";

/**
 * Un cliente de ejemplo de una tienda con uno de los tipos de lib/tipos: el que hace
 * `indice` en los ejemplos de su tipo (el primero es el que mejor luce). null si la tienda
 * lleva puntos o cupón. No es de nadie: ni serial ni código de verdad.
 */
export function muestraDe(negocio, indice = 0, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio);
  if (!tipo) return null;
  const ejemplos = tipo.ejemplos(negocio.programa || normalizarPrograma(negocio.tipo, null), ctx);
  const { estado } = ejemplos[Math.max(0, Math.min(Math.floor(Number(indice)) || 0, ejemplos.length - 1))];
  return { serial: "muestra", codigo: "A1B", programa: { [negocio.tipo]: estado }, programa_v: 1, creado: new Date(ctx.ahora).toISOString() };
}
