import { ANCHO, ALTO, ALTO_CABECERA, BANDA, VISIBLE } from "./medidas";
import { herramientas } from "./lienzo";
import { paletaDe } from "./paletas";
import { DISENOS } from "./disenos";

// ============================================================================
// DIBUJAR UNA TARJETA A PANTALLA COMPLETA (solo SVG, sin rasterizar)
// ----------------------------------------------------------------------------
// Un diseño son dos dibujos: el FONDO (no cambia de un cliente a otro: se rasteriza una
// vez y se guarda) y el FRENTE (la cifra, el progreso). De los mismos dos salen el arte
// del iPhone, la banda de la tarjeta de respaldo (iOS 26), la imagen de Google y la
// tarjeta web: un diseño nuevo funciona en todas partes sin tocar nada más.
// ============================================================================

const NS = 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"';

/** ¿Tiene esta vista lo que el diseño necesita dibujar? */
export const vale = (diseno, vista) => diseno.necesita.every((x) => vista?.[x] != null && vista[x] !== "");

/** El diseño pedido, si vale para esta vista; si no, el de partida del tipo. */
export function disenoDe(id, vista, dePartida) {
  const elegido = Object.hasOwn(DISENOS, String(id)) ? DISENOS[id] : null;
  if (elegido && vale(elegido, vista)) return elegido;
  return DISENOS[dePartida] || Object.values(DISENOS).find((d) => vale(d, vista));
}

/** Los diseños para un tipo: primero los suyos, luego los demás que valen con lo que da. */
export function disenosPara(tipo, vista) {
  const lista = Object.values(DISENOS).filter((d) => vale(d, vista));
  return [...lista.filter((d) => d.tipos.includes(tipo)), ...lista.filter((d) => !d.tipos.includes(tipo))];
}

/**
 * Fondo y frente de una tarjeta, como trozos de SVG en puntos del arte.
 * @param {{diseno:object, paleta:string, tema:object, nombre:string, vista:object}} o
 */
export function piezas({ diseno, paleta, tema, nombre, vista }) {
  const p = paletaDe(diseno, paleta, tema);
  const con = (capa) => herramientas({ tema, nombre, paleta: p, capa });
  return {
    paleta: diseno.colores ? { ...p, ...diseno.colores(vista, con("c")) } : p,
    fondo: () => diseno.fondo(vista, con("f")),
    frente: () => diseno.frente(vista, con("d")),
    /**
     * Lo mismo con la cabecera (el icono y el nombre de la tienda) aparte: `fondo` y `frente` sin ella, y
     * `cabecera` suelta. `ultima`: era lo último del fondo, o sea que fondo() es fondo + cabecera tal cual.
     */
    sinCabecera() {
      let cabecera = "", ultima = false;
      const quitando = (capa) => { const k = con(capa), { cabecera: dibujarla } = k; k.cabecera = (o) => { cabecera = dibujarla(o); return CORTE; }; return k; };
      const trozos = diseno.fondo(vista, quitando("f")).split(CORTE);
      ultima = trozos.length === 2 && !trozos[1];
      const delFondo = cabecera, frente = diseno.frente(vista, quitando("d")).split(CORTE);
      return { fondo: trozos.join(""), frente: frente.join(""), cabecera, delFondo, ultima };
    },
    // De qué depende el fondo además del diseño, la paleta y la marca.
    claveFondo: diseno.claveFondo ? String(diseno.claveFondo(vista)) : "",
  };
}

const CORTE = "<!--cabecera-->"; // dónde iba: no se dibuja nunca

const svg = (cuerpo, { x = 0, y = 0, w = ANCHO, h = ALTO, salida = [w, h] } = {}) =>
  `<svg ${NS} width="${salida[0]}" height="${salida[1]}" viewBox="${x} ${y} ${w} ${h}">${cuerpo}</svg>`;

export const svgFondo = (p) => svg(p.fondo());
export const svgFrente = (p) => svg(p.frente());
export const svgArte = (p) => svg(p.fondo() + p.frente());

/** El arte sin el icono ni el nombre de la tienda, y ellos solos: así otro nombre no es otro dibujo entero. */
export function svgSinCabecera(p) { const { fondo, frente } = p.sinCabecera(); return svg(fondo + frente); }
export const svgCabecera = (p) => svg(p.sinCabecera().cabecera, { h: ALTO_CABECERA });

/**
 * El arte en dos: `debajo`, lo que no cambia de un cliente a otro ni al cambiar el nombre, y `encima`, el
 * nombre y lo del cliente. Un dibujo detrás de otro dan el mismo píxel que juntos (render.js, conBase).
 */
export function capasDelArte(p) {
  const { fondo, delFondo, ultima } = p.sinCabecera(), frente = p.frente();
  return ultima ? { debajo: svg(fondo), encima: delFondo + frente } : { debajo: svg(p.fondo()), encima: frente };
}
/** `encima` sobre una imagen ya hecha de `debajo`, en píxeles y sin escalar la imagen. */
export const svgSobre = (uri, encima, [W, H], [w, h] = [ANCHO, ALTO]) =>
  `<svg ${NS} width="${W}" height="${H}"><image width="${W}" height="${H}" xlink:href="${uri}"/><svg width="${W}" height="${H}" viewBox="0 0 ${w} ${h}">${encima}</svg></svg>`;

/**
 * La banda de siempre (375×123 en Apple, 1032×336 en Google) sacada del mismo diseño: el
 * fondo a lo ancho y el escenario encogido dentro, centrado.
 */
export function svgBanda(p, medidas) { const { fondo, encima } = trozosDeLaBanda(p, medidas), [w, h] = medidas; return svg(fondo + encima, { w, h }); }
/** Como capasDelArte: el fondo de la banda y lo de cada cliente. */
export function capasDeLaBanda(p, medidas) { const { fondo, encima } = trozosDeLaBanda(p, medidas), [w, h] = medidas; return { debajo: svg(fondo, { w, h }), encima }; }
function trozosDeLaBanda(p, [w, h]) {
  const escala = (h * 0.98) / (BANDA.y1 - BANDA.y0);
  const anchoFondo = VISIBLE.x1 - VISIBLE.x0, altoFondo = (anchoFondo * h) / w;
  const centroY = (BANDA.y0 + BANDA.y1) / 2;
  return {
    fondo: `<svg x="0" y="0" width="${w}" height="${h}" viewBox="${VISIBLE.x0} ${centroY - altoFondo / 2} ${anchoFondo} ${altoFondo}" preserveAspectRatio="xMidYMid slice">${p.fondo()}</svg>`,
    encima: `<g transform="translate(${w / 2 - (ANCHO / 2) * escala} ${h / 2 - centroY * escala}) scale(${escala})">${p.frente()}</g>`,
  };
}
