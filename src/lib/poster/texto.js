import sans from "./letras/sans";
import sansGruesa from "./letras/sansGruesa";
import serif from "./letras/serif";
import serifCursiva from "./letras/serifCursiva";
import estrecha from "./letras/estrecha";
import estrechaCursiva from "./letras/estrechaCursiva";
import mono from "./letras/mono";
import monoGruesa from "./letras/monoGruesa";
import ancha from "./letras/ancha";
import redonda from "./letras/redonda";

// ============================================================================
// LETRAS DIBUJADAS PARA LAS TARJETAS A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// Como lib/apple/texto.js (sin <text>: en serverless no hay fuentes), pero con
// varias fuentes para que cada diseño tenga su voz. Los contornos salen de
// scripts/gen-letras-poster.mjs. Pesan unos 600 KB entre todas: SOLO servidor. Un
// diseño no las importa: recibe `k.texto()` hecho (lienzo.js).
// ============================================================================

const FUENTES = { sans, sansGruesa, serif, serifCursiva, estrecha, estrechaCursiva, mono, monoGruesa, ancha, redonda };
export const NOMBRES_FUENTE = Object.keys(FUENTES);

const fuenteDe = (id) => FUENTES[id] || sans;
const letras = (t) => Array.from(String(t ?? "").normalize("NFC"));
const n = (v) => +v.toFixed(2);

/** Lo que mide el texto a ese tamaño. `espaciado`: puntos de más entre letras. */
export function anchoDe(texto, { fuente = "sans", tam = 16, espaciado = 0 } = {}) {
  const f = fuenteDe(fuente);
  const lista = letras(texto);
  let ancho = 0;
  lista.forEach((c, i) => {
    if (i) ancho += f.kern[lista[i - 1] + c] || 0;
    ancho += (f.glifos[c] || f.glifos[" "])[0];
  });
  return (ancho * tam) / f.em + espaciado * Math.max(0, lista.length - 1);
}

/** Alto de una mayúscula o una cifra a ese tamaño: para centrar en vertical. */
export const altoDe = ({ fuente = "sans", tam = 16 } = {}) => (fuenteDe(fuente).mayuscula * tam) / fuenteDe(fuente).em;

/** El mayor tamaño (hasta `max`) con que el texto cabe en `ancho` puntos. */
export function tamQueCabe(texto, { fuente = "sans", max = 40, min = 6, ancho, espaciado = 0 }) {
  const lista = letras(texto).length;
  const a1 = anchoDe(texto, { fuente, tam: 1 });
  if (!a1) return max;
  return Math.max(min, Math.min(max, (ancho - espaciado * Math.max(0, lista - 1)) / a1));
}

/**
 * Un <g> con el texto dibujado.
 * @param {string} texto
 * @param {{x:number, y:number, tam?:number, fuente?:string, color?:string, ancla?:"inicio"|"medio"|"fin",
 *   base?:"linea"|"centro", ancho?:number, espaciado?:number, opacidad?:number, extra?:string}} o
 *   `y` es la línea base; con `base:"centro"`, el centro de las mayúsculas.
 *   `ancho`: si no cabe, encoge hasta caber. `color` admite `k.url("degradado")`,
 *   pero lo pinta LETRA A LETRA (cada una es su caja): para un degradado continuo por toda
 *   la cifra, el texto va en blanco dentro de `k.mascara()` y encima un rectángulo con el
 *   degradado. `extra`: atributos sueltos (filter, stroke…).
 */
export function dibujarTexto(texto, { x, y, tam = 16, fuente = "sans", color = "#fff", ancla = "inicio", base = "linea", ancho = null, espaciado = 0, opacidad = 1, extra = "" }) {
  const f = fuenteDe(fuente);
  const cabe = ancho ? tamQueCabe(texto, { fuente, max: tam, ancho, espaciado }) : tam;
  const total = anchoDe(texto, { fuente, tam: cabe, espaciado });
  const x0 = ancla === "medio" ? x - total / 2 : ancla === "fin" ? x - total : x;
  const y0 = base === "centro" ? y + altoDe({ fuente, tam: cabe }) / 2 : y;
  const escala = cabe / f.em;
  const trazos = [];
  let pos = 0;
  const lista = letras(texto);
  lista.forEach((c, i) => {
    if (i) pos += (f.kern[lista[i - 1] + c] || 0) + espaciado / escala;
    const [avance, d] = f.glifos[c] || f.glifos[" "];
    if (d) trazos.push(`<path transform="translate(${n(pos)} 0)" d="${d}"/>`);
    pos += avance;
  });
  return `<g transform="translate(${n(x0)} ${n(y0)}) scale(${+escala.toFixed(6)})" fill="${color}"${opacidad < 1 ? ` opacity="${opacidad}"` : ""}${extra ? ` ${extra}` : ""}>${trazos.join("")}</g>`;
}

/** Parte un texto en líneas que quepan en `ancho` (como mucho `max`; lo que sobre acaba en …). */
export function lineasDe(texto, { fuente = "sans", tam = 12, ancho, max = 2, espaciado = 0 }) {
  const mide = (t) => anchoDe(t, { fuente, tam, espaciado });
  const lineas = [];
  let actual = "";
  for (const palabra of String(texto ?? "").split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (!actual || mide(prueba) <= ancho) { actual = prueba; continue; }
    lineas.push(actual);
    actual = palabra;
  }
  if (actual) lineas.push(actual);
  if (lineas.length <= max) return lineas;
  let ultima = `${lineas.slice(max - 1).join(" ")}`;
  while (ultima.length > 1 && mide(`${ultima}…`) > ancho) ultima = ultima.slice(0, -1).trimEnd();
  return [...lineas.slice(0, max - 1), `${ultima}…`];
}
