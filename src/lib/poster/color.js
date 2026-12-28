// ============================================================================
// CUENTAS CON COLORES (#rrggbb)
// ----------------------------------------------------------------------------
// Aparte de lienzo.js porque estas valen en el navegador: aquel arrastra las letras dibujadas
// (600 KB). Las usan los diseños (por `k`) y las paletas que salen del color de una tienda.
// ============================================================================

const HEX = /^#[0-9a-f]{6}$/i;
// Un diseño con volumen (Lazo, Cumbre, Gema) mezcla colores miles de veces por dibujo: nada de cadenas de por medio.
const partes = (hex) => { if (!HEX.test(hex)) return [128, 128, 128]; const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const acotado = (v) => Math.max(0, Math.min(255, Math.round(v)));
const aHex = (rgb) => `#${(0x1000000 + acotado(rgb[0]) * 65536 + acotado(rgb[1]) * 256 + acotado(rgb[2])).toString(16).slice(1)}`;

/** Mezcla dos colores: t=0 es `a`, t=1 es `b`. */
export const mezcla = (a, b, t = 0.5) => { const A = partes(a), B = partes(b); return aHex(A.map((v, i) => v + (B[i] - v) * t)); };
export const aclarar = (c, t) => mezcla(c, "#ffffff", t);
export const oscurecer = (c, t) => mezcla(c, "#000000", t);
export const alfa = (c, a) => `rgba(${partes(c).join(",")},${a})`;
/** Luminancia relativa (WCAG), de 0 a 1. */
export function luz(c) {
  const [r, g, b] = partes(c).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contraste WCAG entre dos colores (1 a 21). */
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** El mismo color con otra saturación y otra luz (0 a 1): para sacar una paleta de UN color. */
export function tono(c, { s = null, l = null, giro = 0 } = {}) {
  const [r, g, b] = partes(c).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h * 60 + giro) % 360 + 360) % 360;
  const L0 = (max + min) / 2;
  const S = s ?? (d ? d / (1 - Math.abs(2 * L0 - 1)) : 0), L = l ?? L0;
  const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - C / 2;
  const [R, G, B] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
  return aHex([R + m, G + m, B + m].map((v) => v * 255));
}
