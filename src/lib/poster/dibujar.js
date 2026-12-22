import { ANCHO, ALTO, ESCENA, VISIBLE } from "./medidas";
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
    // De qué depende el fondo además del diseño, la paleta y la marca.
    claveFondo: diseno.claveFondo ? String(diseno.claveFondo(vista)) : "",
  };
}

const svg = (cuerpo, { x = 0, y = 0, w = ANCHO, h = ALTO, salida = [w, h] } = {}) =>
  `<svg ${NS} width="${salida[0]}" height="${salida[1]}" viewBox="${x} ${y} ${w} ${h}">${cuerpo}</svg>`;

export const svgFondo = (p) => svg(p.fondo());
export const svgFrente = (p) => svg(p.frente());
export const svgArte = (p) => svg(p.fondo() + p.frente());

/**
 * La banda de siempre (375×123 en Apple, 1032×336 en Google) sacada del mismo diseño: el
 * fondo a lo ancho y el escenario encogido dentro, centrado.
 */
export function svgBanda(p, [w, h]) {
  const escala = (h * 0.98) / (ESCENA.y1 - ESCENA.y0);
  const anchoFondo = VISIBLE.x1 - VISIBLE.x0, altoFondo = (anchoFondo * h) / w;
  const centroY = (ESCENA.y0 + ESCENA.y1) / 2;
  return svg(
    `<svg x="0" y="0" width="${w}" height="${h}" viewBox="${VISIBLE.x0} ${centroY - altoFondo / 2} ${anchoFondo} ${altoFondo}" preserveAspectRatio="xMidYMid slice">${p.fondo()}</svg>`
    + `<g transform="translate(${w / 2 - (ANCHO / 2) * escala} ${h / 2 - centroY * escala}) scale(${escala})">${p.frente()}</g>`,
    { w, h },
  );
}
