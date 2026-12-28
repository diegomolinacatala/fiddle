// ============================================================================
// PIEZAS DE PÁDEL PARA LOS DISEÑOS DE PÁDEL (servidor)
// ----------------------------------------------------------------------------
// La pelota y la pala dibujadas de verdad (volumen, fieltro, carbono), que comparten los diseños con
// `sector: "padel"`. Los iconos planos de la tienda siguen en apple/dibujo.js. Funciones puras: reciben `k`
// (lienzo.js), y sus definiciones van una vez en el `k.defs()` de quien las usa.
// ============================================================================

/** El amarillo de una pelota no es de la marca de nadie: es el mismo con cualquier paleta. */
export const AMARILLO = "#d6f23c";

export const defsPelota = (k) => [
  k.radial("pel", [[0, "#fbffb8", 1], [0.38, "#e3f84f", 1], [0.75, "#bcd824", 1], [1, "#7d9612", 1]], { cx: 0.36, cy: 0.3, r: 0.78 }),
  k.radial("pelsombra", [[0, "#2c3a00", 0], [0.72, "#2c3a00", 0], [1, "#2c3a00", 0.5]], { cx: 0.42, cy: 0.38, r: 0.68 }),
  // El fieltro: ruido fino recortado por la propia pelota.
  `<filter id="${k.id("fieltro")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="4" result="r"/><feColorMatrix in="r" values="0 0 0 0 0.25  0 0 0 0 0.32  0 0 0 0 0  1.5 0 0 0 -0.62" result="m"/><feComposite in="m" in2="SourceAlpha" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>`,
];

/** Una pelota con sus dos costuras. El giro mueve las costuras, nunca la luz. */
export function pelota(k, { x, y, r, giro = 20 }) {
  const e = +(r / 100).toFixed(4);
  const costura = "M-74 -68C-22 -36 -22 36 -74 68M74 -68C22 -36 22 36 74 68";
  return `<g transform="translate(${k.n(x)} ${k.n(y)}) scale(${e})"><circle r="100" fill="${k.url("pel")}"${r > 9 ? ` filter="${k.url("fieltro")}"` : ""}/>`
    + `<g transform="rotate(${giro})" fill="none" stroke-linecap="round"><path d="${costura}" stroke="#6f8510" stroke-width="15" opacity="0.4" transform="translate(2 3)"/><path d="${costura}" stroke="#fdffee" stroke-width="10"/></g>`
    + `<circle r="100" fill="${k.url("pelsombra")}"/></g>`;
}

/** El contorno de la pala: la cabeza centrada en 0,0 (de -104 a 104 de lado, de -120 arriba) y el cuello hasta 168. */
export const CONTORNO = "M0 -120C66 -120 104 -72 104 -8C104 52 66 84 42 126C34 140 28 152 28 170L-28 170C-28 152 -34 140 -42 126C-66 84 -104 52 -104 -8C-104 -72 -66 -120 0 -120Z";
const CORAZON = "M0 88C12 98 21 120 21 148L-21 148C-21 120 -12 98 0 88Z";

export const defsPala = (k, { cara, canto }) => [
  `<pattern id="${k.id("carbono")}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#000" fill-opacity="0.2"/><rect width="4.5" height="4.5" fill="#fff" fill-opacity="0.1"/><rect x="4.5" y="4.5" width="4.5" height="4.5" fill="#fff" fill-opacity="0.06"/></pattern>`,
  k.lineal("cara", [[0, k.aclarar(cara, 0.22), 1], [0.5, cara, 1], [1, k.oscurecer(cara, 0.45), 1]], { x1: 0.1, y1: 0, x2: 0.8, y2: 1 }),
  k.lineal("canto", [[0, k.aclarar(canto, 0.55), 1], [0.35, canto, 1], [0.7, k.oscurecer(canto, 0.35), 1], [1, k.aclarar(canto, 0.2), 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }),
  k.lineal("brillopala", [[0, "#ffffff", 0.42], [0.45, "#ffffff", 0.06], [0.46, "#ffffff", 0]], { x1: 0, y1: 0, x2: 0.75, y2: 0.8 }),
  k.lineal("puno", [[0, "#0d0f14", 1], [0.3, "#4b505c", 1], [0.55, "#23262e", 1], [1, "#050608", 1]], { x1: 0, y1: 0, x2: 1, y2: 0 }),
  k.recorte("carapala", `<path d="${CONTORNO}" transform="translate(0 1) scale(0.915)"/>`),
  k.sombra("caepala", { dx: 5, dy: 12, r: 9, a: 0.5 }),
];

/**
 * La pala entera, de frente. `agujeros`: [{x, y, r}] en sus unidades (los pinta quien la usa si quiere otros);
 * sin decir nada, el dibujo de siempre: una rejilla en rombo.
 */
export function pala(k, { x, y, escala = 1, giro = 0, agujeros = null, adorno = "", acento = AMARILLO }) {
  const suyos = agujeros || [-66, -40, -14, 12, 38].flatMap((dy, f) => Array.from({ length: [3, 4, 5, 4, 3][f] }, (_, i, a = [3, 4, 5, 4, 3][f]) => ({ x: (i - (a - 1) / 2) * 27, y: dy, r: 6.4 })));
  const hueco = suyos.map((a) => `<circle cx="${k.n(a.x)}" cy="${k.n(a.y)}" r="${k.n(a.r)}" fill="#05070c"/><path d="${k.arco(a.x, a.y, a.r, 100, 230)}" fill="none" stroke="#ffffff" stroke-width="${k.n(Math.max(0.9, a.r * 0.13))}" opacity="0.5"/><path d="${k.arco(a.x, a.y, a.r * 0.9, 290, 60)}" fill="none" stroke="#000" stroke-width="${k.n(a.r * 0.24)}" opacity="0.75"/>`).join("");
  const vueltas = Array.from({ length: 9 }, (_, i) => `<path d="M-17 ${188 + i * 17}L17 ${178 + i * 17}" stroke="#000" stroke-width="2.4" opacity="0.6"/><path d="M-17 ${190 + i * 17}L17 ${180 + i * 17}" stroke="#fff" stroke-width="0.9" opacity="0.22"/>`).join("");
  return `<g transform="translate(${k.n(x)} ${k.n(y)}) rotate(${giro}) scale(${escala})"><g filter="${k.url("caepala")}"><rect x="-17" y="158" width="34" height="172" rx="8" fill="${k.url("puno")}"/><path d="${CONTORNO} ${CORAZON}" fill-rule="evenodd" fill="${k.url("canto")}"/></g>`
    + `${vueltas}<rect x="-20" y="322" width="40" height="12" rx="5" fill="${acento}"/><rect x="-18.5" y="164" width="37" height="9" rx="3" fill="${acento}"/>`
    + `<g clip-path="${k.url("carapala")}"><path d="${CONTORNO} ${CORAZON}" fill-rule="evenodd" fill="${k.url("cara")}"/>${adorno}<path d="${CONTORNO} ${CORAZON}" fill-rule="evenodd" fill="${k.url("carbono")}"/><path d="${CONTORNO} ${CORAZON}" fill-rule="evenodd" fill="${k.url("brillopala")}"/></g>`
    + `<path d="${CONTORNO}" transform="translate(0 1) scale(0.915)" fill="none" stroke="#000" stroke-width="1.6" opacity="0.45"/>${hueco}</g>`;
}

/** Con qué se cuenta lo que falta: con una se dice en palabras. */
export const falta = (c) => (c.completa ? `¡${c.premio}!` : c.guardados ? `${c.guardados} gratis` : `faltan ${c.faltan}`);
