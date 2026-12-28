// ============================================================================
// DOS CARTILLAS EN UN MISMO PASE
// ----------------------------------------------------------------------------
// Hay tiendas que en papel llevan dos cartillas en la misma tarjeta: ocho
// galletas y ocho cafés, cada una con su premio. En el pase van igual: una
// banda con dos filas y un contador por fila.
//
// La PRIMERA cartilla es la de siempre: cuenta en `sellos` y su meta y premio
// son los del negocio (`negocio.meta`, `negocio.premio`). Así todo lo que ya
// sabía de una sola cartilla (CRM, cupones, avisos) sigue valiendo sin tocarlo.
// La SEGUNDA cuenta en `sellos2` y la TERCERA, si la hay, en `sellos3` (desde el
// 10-12-2026: un horno que quería bollería, café y una de Navidad). Los premios
// canjeados se suman en `premios`.
//
// PREMIOS GUARDADOS: con la cartilla llena el cliente puede no gastar el premio
// todavía. La cartilla vuelve a cero (puede seguir sellando) y el premio queda
// apuntado en `guardados` (o `guardados2`, el de la segunda cartilla) hasta que
// lo pida.
//
// Funciones puras: las usan el servidor, la caja y la vista previa.
//
// LOS TIPOS DE TARJETA NUEVOS (lib/tipos: cashback, saldo, bonos…) no llevan cartilla:
// `cartillasDe` les da una lista vacía, aunque la tienda tenga guardadas las de cuando
// llevaba puntos (si vuelve, las recupera). Lo que dice cómo va el cliente en una línea
// (`describirBanda`, `saldoCorto`, en comoVa.js) sale entonces de su tipo.
// ============================================================================

import { conPrograma } from "./tipos/cual";

// Aparte (comoVa.js): preguntan al tipo de la tienda y traen el código de los nueve.
export { describirBanda, saldoCorto } from "./comoVa";

/** En qué columna del cliente cuenta cada cartilla, por orden. */
export const CONTADORES = ["sellos", "sellos2", "sellos3"];

/** Cuántas cartillas puede llevar un pase: dos o tres (una es la de siempre, sin lista). */
export const MIN_CARTILLAS = 2;
export const MAX_CARTILLAS = CONTADORES.length;

/** Y dónde se apuntan los premios que se guardó sin gastar, cartilla a cartilla. */
export const GUARDADOS = ["guardados", "guardados2", "guardados3"];

/**
 * Cómo va el cliente en cada cartilla. Una tienda normal devuelve UNA, con la
 * meta y el premio del negocio, para que quien recorra la lista no tenga que
 * preguntar si hay una o dos. Una de los tipos nuevos (lib/tipos), ninguna.
 * @returns {{indice:number, clave:string, claveGuardados:string, nombre:string, marca:string|null, meta:number, premio:string, sellos:number, faltan:number, completa:boolean, guardados:number}[]}
 */
export function cartillasDe(cliente, negocio) {
  if (conPrograma(negocio)) return [];
  const lista = negocio?.cartillas || [{ nombre: "Puntos", marca: null, meta: negocio?.meta, premio: negocio?.premio }];
  return lista.map((c, indice) => {
    const clave = CONTADORES[indice];
    const claveGuardados = GUARDADOS[indice];
    const hechos = Math.max(0, cliente?.[clave] ?? 0);
    return {
      ...c,
      indice,
      clave,
      claveGuardados,
      sellos: Math.min(hechos, c.meta),
      faltan: Math.max(0, c.meta - hechos),
      completa: hechos >= c.meta,
      guardados: Math.max(0, cliente?.[claveGuardados] ?? 0),
    };
  });
}

/** "3/8 · 5/8": cómo va de un vistazo, para listas. */
export const cuentaCorta = (cliente, negocio) =>
  cartillasDe(cliente, negocio).map((c) => `${c.sellos}/${c.meta}`).join(" · ");

/**
 * "2 gratis": los premios guardados de UNA cartilla, dichos junto a ella (su campo
 * en el pase, su hueco en Google). Un total de las dos no dice si es un café o una
 * cookie.
 */
export const gratisTexto = (n) => `${n} gratis`;

/** "3/8 · 2 gratis": cómo va UNA cartilla y lo que tiene guardado de ella. */
export const cuentaDeCartilla = (c) => `${c.sellos}/${c.meta}${c.guardados > 0 ? ` · ${gratisTexto(c.guardados)}` : ""}`;

/** Lo que lleva en su cartilla (o en las dos), dicho: "Cookies 3 de 8, Cafés 5 de 8" o "3 de 8 puntos". */
export function describirPuntos(cliente, negocio) {
  const lista = cartillasDe(cliente, negocio);
  if (!negocio?.cartillas) return `${lista[0].sellos} de ${lista[0].meta} puntos`;
  return lista.map((c) => `${c.nombre} ${c.sellos} de ${c.meta}`).join(", ");
}

/** Premios guardados sin gastar, sumando todas las cartillas. */
export const totalGuardados = (cliente) => GUARDADOS.reduce((a, k) => a + Math.max(0, cliente?.[k] ?? 0), 0);
