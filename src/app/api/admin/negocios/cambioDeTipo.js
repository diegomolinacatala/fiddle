import { TIPOS, tipoDe, contexto, debeDePrograma, normalizarPrograma } from "@/lib/tipos/motor";
import { euros, plural } from "@/lib/tipos/contrato";
import { catalogoDeDisenos } from "@/lib/poster/catalogo";
import { programaDePartida } from "@/lib/validacion";
import { conRegalo, regaloVigente } from "@/lib/regalo";

// ============================================================================
// CAMBIAR EL TIPO DE TARJETA DE UNA TIENDA (solo el admin)
// ----------------------------------------------------------------------------
// No borra nada: lo que lleva cada cliente en su tipo de antes sigue en su fila (`sellos`,
// `guardados`, `programa.<tipo>`) y vuelve si la tienda vuelve. Lo que sí pasa es que deja de
// verse y de poder gastarse. Con puntos es una pena; con un saldo pagado por adelantado es el
// dinero de alguien, y por eso el servidor lo cuenta y no cambia sin que se lo confirmen.
// ============================================================================

/**
 * Lo que la tienda le debe a sus clientes en su tipo de ahora, si es de los que se pagan por
 * adelantado (`prepago`). Solo cuenta lo guardado: una tarjeta sin tocar no ha pagado nada.
 * @returns {{tarjetas:number, centimos:number, unidades:number}}
 */
export function deudaDeTienda(clientes, negocio, ctx = contexto(negocio)) {
  const total = { tarjetas: 0, centimos: 0, unidades: 0 };
  if (!tipoDe(negocio)?.prepago) return total;
  for (const c of clientes) {
    if (!c.programa?.[negocio.tipo]) continue;
    const d = debeDePrograma(c, negocio, ctx);
    if (!(d.centimos > 0) && !(d.unidades > 0)) continue;
    total.tarjetas += 1;
    total.centimos += Math.max(0, d.centimos);
    total.unidades += Math.max(0, d.unidades);
  }
  return total;
}

/** «3 tarjetas tienen algo pagado sin gastar: 12,50 € y 2 usos o cuotas.» */
function loPagado(debe) {
  const cuanto = [debe.centimos && euros(debe.centimos), debe.unidades && plural(debe.unidades, "uso o cuota", "usos o cuotas")].filter(Boolean).join(" y ");
  return `${plural(debe.tarjetas, "tarjeta tiene", "tarjetas tienen")} algo pagado sin gastar: ${cuanto}.`;
}

/**
 * Lo mismo antes de BORRAR sus tarjetas (vaciar la tienda o borrarla): aquí se pierde de verdad.
 * Cuenta también lo que quedó en un tipo que la tienda ya no lleva: sigue guardado y es de alguien.
 * @returns {{debe:{tarjetas:number, centimos:number, unidades:number}, texto:string|null}}
 */
export function avisoDelBorrado(negocio, clientes, ctx = contexto(negocio)) {
  const debe = { tarjetas: 0, centimos: 0, unidades: 0 };
  const suyos = Object.keys(TIPOS).filter((k) => TIPOS[k].prepago)
    .map((k) => (k === negocio.tipo ? negocio : { ...negocio, tipo: k, programa: normalizarPrograma(k, negocio.programas?.[k]) }));
  for (const c of clientes) {
    const partes = suyos.map((n) => deudaDeTienda([c], n, ctx));
    // Una tarjeta con saldo de ahora y un bono de antes es UNA tarjeta.
    if (partes.some((d) => d.tarjetas)) debe.tarjetas += 1;
    for (const d of partes) { debe.centimos += d.centimos; debe.unidades += d.unidades; }
  }
  return { debe, texto: debe.tarjetas ? `${loPagado(debe)} Si sigues, se borra y no se puede recuperar: arréglalo antes con la tienda.` : null };
}

/** Lo que hay que saber (y confirmar) antes de cambiar. Sin textos, se puede cambiar sin más. */
export function avisosDelCambio(negocio, tipo, clientes, ctx = contexto(negocio)) {
  const debe = deudaDeTienda(clientes, negocio, ctx), textos = [];
  if (debe.tarjetas) textos.push(`${loPagado(debe)} Con otro tipo de tarjeta no lo podrán gastar: arréglalo antes con la tienda.`);
  // El cupón es de un uso y mira `premios`, la misma columna que cuenta los premios dados.
  if (tipo === "descuento") {
    const usados = clientes.filter((c) => (c.premios || 0) > 0).length;
    if (usados) textos.push(`${plural(usados, "cliente que ya se llevó", "clientes que ya se llevaron")} un premio verá${usados === 1 ? "" : "n"} el cupón como usado.`);
  }
  return { debe, textos };
}

/** Lo de las tarjetas de siempre, que en otro tipo no se enseña o se pisa (el regalo, las acciones). */
const loDeSiempre = (n) => ({
  meta: n.meta, premio: n.premio, acciones: n.acciones, cartillas: n.cartillas, cartillasAparcadas: n.cartillasAparcadas,
  // Mientras lleve otro tipo no regala puntos: si no, quien se la saque entonces saldría con
  // un regalo que nunca se le dio.
  regalos: conRegalo(n.regalos, 0), regalo: regaloVigente(n), atras: n.tema?.atras ?? null,
});

const DE_PARTIDA = {
  sellos: { acciones: ["sellar", "canjear"] },
  descuento: { meta: 1, acciones: ["canjear"], cartillas: null },
};
// Y su «Cómo funciona». Sin esto, una tienda que nació con cashback y pasa a puntos seguiría
// contando el cashback en la tarjeta de sus clientes.
const ATRAS_DE_PARTIDA = {
  sellos: "Un punto por visita. Al completar la cartilla, invita la casa.",
  descuento: "Cupón de un solo uso. Enséñalo en la caja.",
};

/**
 * El patch de `saveNegocio` para pasar a `tipo`. Si la tienda ya lo tuvo, como lo dejó; si no,
 * con lo de partida de su sector.
 * @param {object} negocio  getNegocio()
 */
export function patchDeTipo(negocio, tipo, { sector = null } = {}) {
  const programas = {}, patch = { tipo, programas };
  if (!tipoDe(negocio)) programas[negocio.tipo] = loDeSiempre(negocio);

  if (tipoDe({ tipo })) {
    if (!negocio.programas?.[tipo]) programas[tipo] = programaDePartida(tipo, sector);
    // El diseño se queda si también vale para el tipo nuevo; si no, el de partida de ese tipo.
    const vale = catalogoDeDisenos(tipo, { programa: negocio.programas?.[tipo] ?? programas[tipo], tema: negocio.tema, negocio });
    if (negocio.poster && !vale.some((d) => d.id === negocio.poster.diseno)) patch.poster = null;
    return patch;
  }
  // El diseño a pantalla completa era del otro tipo: en una de siempre solo va si se elige.
  if (negocio.poster) patch.poster = null;
  const { regalos, regalo, atras, ...guardado } = negocio.programas?.[tipo] ?? {};
  return Object.assign(patch, DE_PARTIDA[tipo], guardado, { regalos: conRegalo(regalos ?? [], regalo ?? 0), tema: { atras: atras || ATRAS_DE_PARTIDA[tipo] } });
}
