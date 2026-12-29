// ============================================================================
// PUNTOS DE REGALO AL EMPEZAR
// ----------------------------------------------------------------------------
// La tarjeta nueva no empieza en 0/6 sino en 2/8: las mismas visitas hasta el
// premio, pero el cliente ya lleva camino hecho y vuelve más (el «efecto del
// progreso regalado»: Nunes y Drèze, 2006, con un lavadero de coches: 34 % de
// tarjetas completadas frente a 19 %). Lo da la tienda al darse de alta cada
// cliente, solo en la PRIMERA cartilla y solo la primera vez: al completarla, la
// siguiente empieza de cero como siempre.
//
// SIN COLUMNA EN `clientes`. La tienda apunta CUÁNTOS regala y DESDE CUÁNDO
// (`negocio.regalos`, una lista corta: [{ n, desde }]). Cuántos de los puntos de
// un cliente fueron regalo sale de cuándo se creó su tarjeta: así encender el
// regalo hoy no marca como «regalo» los puntos que ya tenían los de antes, y
// cambiar de 2 a 3 no cambia lo que se les dio a los de ayer.
//
// Los puntos regalados se enseñan como regalo (el lacito en la banda, «2 PUNTOS
// DE REGALO» en el pase) mientras el cliente no haya conseguido ningún premio.
// Con varias cartillas, `premios` y `guardados` son de todas: si gana el de la
// segunda, la primera deja de marcarlos. Es lo que se acepta a cambio de no
// guardar nada por cliente.
//
// Puro y sin imports del servidor: lo usan el pase, la tarjeta web, la caja y las
// pantallas de diseño.
// ============================================================================

/** Hasta cuántos se pueden regalar. Más ya no es un empujón: es medio premio. */
export const MAX_REGALO = 5;

/** Cuántos cambios se recuerdan. Los clientes más viejos que el primero, sin regalo. */
const MAX_CAMBIOS = 20;

/** Lo que se ofrece al elegir, con el que se recomienda. */
export const REGALO_RECOMENDADO = 2;

const entero = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

/** Un número de regalo válido para una cartilla de `meta` puntos: nunca la llena. */
export function regaloValido(n, meta = Infinity) {
  const tope = Number.isFinite(Number(meta)) ? Math.min(MAX_REGALO, Math.max(0, entero(meta) - 1)) : MAX_REGALO;
  return Math.max(0, Math.min(tope, entero(n)));
}

/**
 * La lista guardada, limpia: [{ n, desde }] por fecha. Lo que no se entiende, fuera.
 * @returns {{n:number, desde:string}[]}
 */
export function normalizarRegalos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((r) => r && typeof r.desde === "string" && !Number.isNaN(Date.parse(r.desde)))
    .map((r) => ({ n: regaloValido(r.n), desde: r.desde }))
    .sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde))
    .slice(-MAX_CAMBIOS);
}

/** Lo que regala HOY la tienda a una tarjeta nueva (0 si nunca lo encendió). */
export function regaloVigente(negocio) {
  if (!negocio || negocio.tipo === "descuento") return 0;
  const lista = normalizarRegalos(negocio.regalos);
  const ultimo = lista.length ? lista[lista.length - 1].n : 0;
  return regaloValido(ultimo, negocio.meta);
}

/**
 * La lista con el regalo nuevo apuntado desde `ahora`. Sin cambio, la misma lista:
 * guardar el editor sin tocar el regalo no mueve la fecha.
 */
export function conRegalo(lista, n, ahora = new Date().toISOString()) {
  const limpia = normalizarRegalos(lista);
  const actual = limpia.length ? limpia[limpia.length - 1].n : 0;
  const nuevo = regaloValido(n);
  if (nuevo === actual) return limpia;
  return [...limpia, { n: nuevo, desde: ahora }].slice(-MAX_CAMBIOS);
}

/** Cuántos regalaba la tienda cuando se creó una tarjeta en `creado`. */
export function regaloDeAlta(negocio, creado) {
  if (!negocio || negocio.tipo === "descuento" || !creado) return 0;
  const t = Date.parse(creado);
  if (Number.isNaN(t)) return 0;
  let n = 0;
  for (const r of normalizarRegalos(negocio.regalos)) {
    if (Date.parse(r.desde) <= t) n = r.n;
  }
  return n;
}

/** Con cuántos puntos nace una tarjeta nueva de esta tienda (en la primera cartilla). */
export const sellosDeAlta = (negocio) => regaloVigente(negocio);

/**
 * Cuántos de los puntos que lleva AHORA en la primera cartilla se enseñan como
 * regalo: los primeros, hasta su primer premio. Si la caja quitó puntos, como
 * mucho los que le quedan.
 */
export function regaloVisible(negocio, cliente) {
  if (!cliente || negocio?.tipo === "descuento") return 0;
  if ((cliente.premios || 0) > 0) return 0;
  if ((cliente.guardados || 0) + (cliente.guardados2 || 0) + (cliente.guardados3 || 0) > 0) return 0;
  const n = regaloDeAlta(negocio, cliente.creado);
  const meta = negocio.cartillas?.[0]?.meta ?? negocio.meta ?? 0;
  return Math.max(0, Math.min(n, cliente.sellos || 0, meta));
}

/**
 * ¿Recién empezada? Lleva justo los de regalo y nada más: es cuando el pase lo
 * dice con palabras («2 PUNTOS DE REGALO»). Con el primer punto de verdad vuelve
 * a decir lo de siempre; el lacito de la banda sigue hasta el premio.
 */
export function recienEmpezada(negocio, cliente) {
  const n = regaloVisible(negocio, cliente);
  return n > 0 && (cliente.sellos || 0) <= n;
}

/** «2 puntos de regalo» / «1 punto de regalo». */
export const textoRegalo = (n) => `${n} ${n === 1 ? "punto" : "puntos"} de regalo`;

/**
 * Al fusionar dos tarjetas del mismo cliente (lib/unaTarjeta.js), los puntos de
 * regalo que se le dieron DOS veces: los de la nueva, si la vieja ya tuvo los suyos.
 * Se restan de la nueva para no regalar dos veces.
 * `yaJunta`: la vieja ya se juntó antes con otra. Entonces ya tuvo su regalo, aunque por su
 * fecha (la de la primera tarjeta) parezca de antes: sin esto, a quien ya era cliente al
 * encender el regalo le caía otra vez cada vez que quitaba la tarjeta y sacaba una nueva.
 */
export function regaloRepetido(negocio, viejo, nuevo, { yaJunta = false } = {}) {
  const deLaVieja = yaJunta ? Infinity : regaloDeAlta(negocio, viejo?.creado);
  const deLaNueva = regaloDeAlta(negocio, nuevo?.creado);
  return Math.max(0, Math.min(deLaVieja, deLaNueva, nuevo?.sellos || 0));
}

// ------------------------------------------------------------ vistas previas
// Las pantallas de diseño (la demo, los primeros pasos, el editor) enseñan una
// tarjeta de ejemplo sacada DESPUÉS de encender el regalo: así sus primeros
// puntos salen como regalo, igual que en la de un cliente nuevo.
const DESDE_SIEMPRE = "2000-01-01T00:00:00.000Z";

/** Lo que va en `negocio.regalos` de una vista previa que regala `n`. */
export const regalosDeEjemplo = (n) => (regaloValido(n) > 0 ? [{ n: regaloValido(n), desde: DESDE_SIEMPRE }] : []);

/** El `creado` de un cliente de ejemplo: después de cualquier regalo de ejemplo. */
export const CREADO_DE_EJEMPLO = "2026-01-01T00:00:00.000Z";
