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

// ------------------------------------------------------------------ la pala
// En sus unidades: la cabeza centrada en 0,0, 208 de ancho, y 366 de largo con el puño, como una de verdad
// (26 × 45,5 cm). Con el puño más largo o la cabeza en gota pura parecía una raqueta de playa.

/** La cabeza y los dos brazos hasta el puño. */
export const CABEZA = "M0 -122C58 -122 104 -82 104 -20C104 34 74 68 46 96C31 111 22 122 20 142L-20 142C-22 122 -31 111 -46 96C-74 68 -104 34 -104 -20C-104 -82 -58 -122 0 -122Z";
/** El hueco entre los brazos. */
export const CORAZON = "M-19 80Q0 73 19 80Q25 84 19 93L6 113Q0 121 -6 113L-19 93Q-25 84 -19 80Z";
/** La mitad del ancho de la cabeza a esa altura (de -122 a 96), siguiendo la curva de verdad. */
export function medioAncho(y) {
  const tramo = y < -20 ? [[0, -122], [58, -122], [104, -82], [104, -20]] : [[104, -20], [104, 34], [74, 68], [46, 96]];
  const en = (t, i) => { const u = 1 - t; return u ** 3 * tramo[0][i] + 3 * u * u * t * tramo[1][i] + 3 * u * t * t * tramo[2][i] + t ** 3 * tramo[3][i]; };
  let a = 0, b = 1;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (en(m, 1) < y) a = m; else b = m; }
  return en(a, 0);
}
const circulo = (k, x, y, r) => `M${k.n(x - r)} ${k.n(y)}a${k.n(r)} ${k.n(r)} 0 1 0 ${k.n(2 * r)} 0a${k.n(r)} ${k.n(r)} 0 1 0 ${k.n(-2 * r)} 0Z`;
/** Los agujeros de una pala normal, al tresbolillo. */
export const taladros = (k, r = 4.7) => Array.from({ length: 9 }, (_, f) => { const n = [3, 4, 5, 6, 7, 6, 7, 6, 5][f]; return Array.from({ length: n }, (_x, i) => [(i - (n - 1) / 2) * 19, -88 + f * 16.5]).map(([x, y]) => circulo(k, x, y, r)).join(""); }).join("");
export const agujero = circulo;

/** El carbono: sarga de verdad, dos hilos por encima y dos por debajo, cada mechón con su brillo. */
export function carbono(k, { id = "carbono", celda = 3, claro = "#3a3e47", oscuro = "#14161a" } = {}) {
  const c = celda, urdimbre = [], trama = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) ((x + y) % 4 < 2 ? urdimbre : trama).push(`M${k.n(x * c)} ${k.n(y * c)}h${c}v${c}h-${c}z`);
  const hilos = (dx, dy) => Array.from({ length: 12 }, (_, i) => (dx ? `M0 ${k.n((i + 0.5) * c / 3)}H${4 * c}` : `M${k.n((i + 0.5) * c / 3)} 0V${4 * c}`)).join("");
  return `<clipPath id="${k.id(id + "u")}"><path d="${urdimbre.join("")}"/></clipPath><clipPath id="${k.id(id + "t")}"><path d="${trama.join("")}"/></clipPath>`
    + `<pattern id="${k.id(id)}" width="${4 * c}" height="${4 * c}" patternUnits="userSpaceOnUse" patternTransform="rotate(8)"><rect width="${4 * c}" height="${4 * c}" fill="${oscuro}"/><path d="${urdimbre.join("")}" fill="${k.mezcla(oscuro, claro, 0.75)}"/><path d="${trama.join("")}" fill="${k.mezcla(oscuro, claro, 0.2)}"/>`
    + `<g clip-path="url(#${k.id(id + "u")})"><path d="${hilos(0, 1)}" stroke="${claro}" stroke-width="${k.n(c * 0.13)}" opacity="0.7"/></g><g clip-path="url(#${k.id(id + "t")})"><path d="${hilos(1, 0)}" stroke="${claro}" stroke-width="${k.n(c * 0.11)}" opacity="0.4"/></g></pattern>`;
}

/**
 * El relieve: la luz sobre los cantos de lo que se pinte dentro (el marco, cada taladro). La forma tiene que
 * llevar los agujeros recortados: el canto sale de su transparencia.
 */
export const relieve = (k, x, { grueso = 1.6, fuerza = 5, brillo = 0.9, color = "#ffffff", exponente = 22, azimut = 235, alto = 48 } = {}) =>
  `<filter id="${k.id(x)}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${grueso}" result="h"/><feSpecularLighting in="h" surfaceScale="${fuerza}" specularConstant="${brillo}" specularExponent="${exponente}" lighting-color="${color}" result="s"><feDistantLight azimuth="${azimut}" elevation="${alto}"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="luz"/><feDiffuseLighting in="h" surfaceScale="${fuerza}" diffuseConstant="1.25" lighting-color="#ffffff" result="d"><feDistantLight azimuth="${azimut}" elevation="${alto + 6}"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" result="c"/><feComposite in="c" in2="SourceAlpha" operator="in" result="cara"/><feComposite in="luz" in2="cara" operator="arithmetic" k2="1" k3="1"/></filter>`;

/** Reparte los puntos en filas dentro de la cabeza: `alto` = [de, a] y `mitad(y)`, lo que cabe a cada lado. */
export function repartir(cuantos, { alto: [de, a], mitad, radio = 20, llenado = 0.4, maxPaso = 1.25 }) {
  let mejor = null;
  for (let filas = 1; filas <= Math.min(6, cuantos); filas++) {
    const h = (a - de) / filas, ys = Array.from({ length: filas }, (_, i) => de + h * (i + 0.5));
    const anchos = ys.map((y) => 2 * Math.max(4, Math.min(mitad(y - h * 0.32), mitad(y + h * 0.32)))), suma = anchos.reduce((s, w) => s + w, 0);
    const cuenta = anchos.map((w) => Math.max(1, Math.floor((cuantos * w) / suma)));
    while (cuenta.reduce((s, n) => s + n, 0) < cuantos) cuenta[cuenta.reduce((m, n, j) => (anchos[j] / (n + 1) >= anchos[m] / (cuenta[m] + 1) ? j : m), 0)]++;
    while (cuenta.reduce((s, n) => s + n, 0) > cuantos) cuenta[cuenta.indexOf(Math.max(...cuenta))]--;
    const lado = Math.min(h, ...cuenta.map((n, i) => anchos[i] / n));
    if (!mejor || lado > mejor.lado) mejor = { lado, h, ys, anchos, cuenta };
  }
  const { lado, ys, anchos, cuenta } = mejor, r = Math.min(radio, lado * llenado);
  return cuenta.flatMap((n, i) => { const paso = Math.min(anchos[i] / n, lado * maxPaso, r * 3.3); return Array.from({ length: n }, (_, j) => ({ x: (j - (n - 1) / 2) * paso, y: ys[i], r })); });
}

/** El puño encintado: el sobregrip en vueltas, cada una con su canto, y el tapón. */
export function puno(k, { vueltas = 9, tapon = "#111" } = {}) {
  const p = 88 / vueltas;
  return `<path d="M-15 136H15V230Q15 236 9 236H-9Q-15 236 -15 230Z" fill="${k.url("cuero")}"/>` + Array.from({ length: vueltas }, (_, i) => `<path d="M-15 ${k.n(148 + i * p)}Q0 ${k.n(146 + i * p)} 15 ${k.n(140 + i * p)}" fill="none" stroke="#000" stroke-width="1.6" opacity="0.38"/><path d="M-15 ${k.n(149.4 + i * p)}Q0 ${k.n(147.4 + i * p)} 15 ${k.n(141.4 + i * p)}" fill="none" stroke="#fff" stroke-width="0.8" opacity="0.32"/>`).join("")
    + `<path d="M-17 232H17V239Q17 244 11 244H-11Q-17 244 -17 239Z" fill="${tapon}"/><rect x="-16.500" y="132" width="33" height="7" rx="2" fill="${tapon}"/>`;
}

/** Con qué se cuenta lo que falta: con una se dice en palabras. */
export const falta = (c) => (c.completa ? `¡${c.premio}!` : c.guardados ? `${c.guardados} gratis` : `faltan ${c.faltan}`);
