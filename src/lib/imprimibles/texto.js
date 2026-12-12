import { EM, ALTO_MAYUSCULA, LETRAS } from "./letras";

// ============================================================================
// TEXTO DIBUJADO PARA LOS IMPRIMIBLES
// ----------------------------------------------------------------------------
// Como lib/apple/texto.js, pero con dos pesos (medio y grueso), partir en líneas
// y alinear. Todo en las unidades del dibujo (aquí, milímetros). Una letra que no
// está en letras.js sale como un espacio: se añade en gen-letras-imprimir.mjs.
// ============================================================================

const letras = (texto) => Array.from(String(texto ?? ""));
const fuente = (peso) => LETRAS[peso] || LETRAS.medio;
const glifo = (f, c) => f.glifos[c] || f.glifos[" "];

/** Alto de una mayúscula a tamaño `tam`: para centrar a ojo. */
export const altoMayuscula = (tam) => (tam * ALTO_MAYUSCULA) / EM;

/** Ancho de `texto` a `tam`. */
export function ancho(texto, tam, peso = "medio") {
  const f = fuente(peso);
  let total = 0;
  let antes = null;
  for (const c of letras(texto)) {
    if (antes) total += f.kern[antes + c] || 0;
    total += glifo(f, c)[0];
    antes = c;
  }
  return (total * tam) / EM;
}

/** Parte `texto` en líneas de como mucho `maximo` de ancho, palabra a palabra. */
export function partir(texto, tam, maximo, peso = "medio") {
  const lineas = [];
  for (const parrafo of String(texto ?? "").split("\n")) {
    let actual = "";
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (!actual || ancho(prueba, tam, peso) <= maximo) actual = prueba;
      else { lineas.push(actual); actual = palabra; }
    }
    lineas.push(actual);
  }
  return lineas;
}

/**
 * El tamaño más grande (hasta `tam`, sin bajar de `minimo`) con el que `texto`
 * cabe en `maxLineas` líneas de `maximo` de ancho. Devuelve { tam, lineas }.
 */
export function encajar(texto, { tam, minimo = tam * 0.6, maximo, maxLineas = 2, peso = "medio" }) {
  for (let t = tam; t >= minimo; t *= 0.95) {
    const lineas = partir(texto, t, maximo, peso);
    if (lineas.length <= maxLineas && lineas.every((l) => ancho(l, t, peso) <= maximo)) return { tam: t, lineas };
  }
  return { tam: minimo, lineas: partir(texto, minimo, maximo, peso) };
}

const n = (v) => +Number(v).toFixed(3);

/** Una línea con la base en `y`. `alinear`: "izquierda" (x es el principio), "centro" o "derecha". */
export function linea(texto, { x, y, tam, color, peso = "medio", alinear = "izquierda", opacidad = 1 }) {
  const f = fuente(peso);
  const w = ancho(texto, tam, peso);
  const x0 = alinear === "centro" ? x - w / 2 : alinear === "derecha" ? x - w : x;
  const trazos = [];
  let pos = 0;
  let antes = null;
  for (const c of letras(texto)) {
    if (antes) pos += f.kern[antes + c] || 0;
    const [avance, d] = glifo(f, c);
    if (d) trazos.push(pos ? `<path transform="translate(${pos} 0)" d="${d}"/>` : `<path d="${d}"/>`);
    pos += avance;
    antes = c;
  }
  if (!trazos.length) return "";
  const op = opacidad < 1 ? ` fill-opacity="${opacidad}"` : "";
  return `<g transform="translate(${n(x0)} ${n(y)}) scale(${+(tam / EM).toPrecision(5)})" fill="${color}"${op}>${trazos.join("")}</g>`;
}

/**
 * Varias líneas: la primera con la base en `y`, las demás `interlinea` × tam más abajo.
 * Devuelve { svg, alto } (alto: de la línea de arriba a la base de la última).
 */
export function parrafo(lineas, { x, y, tam, interlinea = 1.25, ...resto }) {
  const svg = lineas.map((l, i) => linea(l, { x, y: y + i * tam * interlinea, tam, ...resto })).join("");
  return { svg, alto: altoMayuscula(tam) + (lineas.length - 1) * tam * interlinea };
}
