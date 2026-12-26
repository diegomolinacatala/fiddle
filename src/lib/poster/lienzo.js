import { ANCHO, ALTO, VISIBLE, CABECERA, ESCENA, QR, PANEL, CENTRO } from "./medidas";
import { dibujarTexto, anchoDe, altoDe, tamQueCabe, lineasDe } from "./texto";
import { piezaMarca, siluetaMarca, tintaDe } from "../apple/dibujo";

// ============================================================================
// LA CAJA DE HERRAMIENTAS DE UN DISEÑO A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// Un diseño (lib/poster/disenos/<id>.js) no importa nada: recibe `k`, esto, y la
// `vista` de la tarjeta (lib/tipos/contrato.js). Así cada diseño es un fichero suelto,
// pequeño, que vale para cualquier tipo de tarjeta que le dé lo que pide, y las letras
// (que pesan) se quedan en el servidor.
//
// Todo en puntos del arte (358×448, ver medidas.js) y en SVG que entienda librsvg:
// degradados, máscaras, recortes, mezclas (`mix-blend-mode`) y filtros. Nada de <text>,
// <foreignObject>, imágenes de fuera ni CSS.
// ============================================================================

const n = (v) => +Number(v).toFixed(2);

// ------------------------------------------------------------------ colores
const HEX = /^#[0-9a-f]{6}$/i;
const partes = (hex) => (HEX.test(String(hex)) ? hex.slice(1).match(/../g).map((x) => parseInt(x, 16)) : [128, 128, 128]);
const aHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;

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

// ------------------------------------------------------------------ formas
const enCirculo = (cx, cy, r, grados) => { const a = ((grados - 90) * Math.PI) / 180; return [n(cx + r * Math.cos(a)), n(cy + r * Math.sin(a))]; };

/** `d` de un arco de circunferencia (0° arriba, en el sentido del reloj). */
export function arco(cx, cy, r, desde, hasta) {
  const giro = Math.min(359.99, Math.max(0, hasta - desde));
  const [x0, y0] = enCirculo(cx, cy, r, desde), [x1, y1] = enCirculo(cx, cy, r, desde + giro);
  return `M${x0} ${y0} A${n(r)} ${n(r)} 0 ${giro > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}
/** `d` de un trozo de corona (un gajo de anillo relleno). */
export function gajo(cx, cy, r0, r1, desde, hasta) {
  const g = Math.min(359.99, hasta - desde), grande = g > 180 ? 1 : 0;
  const [a, b] = enCirculo(cx, cy, r1, desde), [c, d] = enCirculo(cx, cy, r1, desde + g), [e, f] = enCirculo(cx, cy, r0, desde + g), [h, i] = enCirculo(cx, cy, r0, desde);
  return `M${a} ${b} A${n(r1)} ${n(r1)} 0 ${grande} 1 ${c} ${d} L${e} ${f} A${n(r0)} ${n(r0)} 0 ${grande} 0 ${h} ${i} Z`;
}
/** `d` de un polígono regular; con `dentro` (0 a 1), una estrella. */
export function poligono(cx, cy, r, lados, { giro = 0, dentro = null } = {}) {
  const pasos = dentro ? lados * 2 : lados;
  return `${Array.from({ length: pasos }, (_, i) => enCirculo(cx, cy, dentro && i % 2 ? r * dentro : r, giro + (360 / pasos) * i)).map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ")} Z`;
}
/** Curva suave que pasa por los puntos [[x,y]…] (Catmull-Rom). Abierta, sin cerrar. */
export function curva(puntos, tension = 0.5) {
  if (puntos.length < 2) return "";
  let d = `M${n(puntos[0][0])} ${n(puntos[0][1])}`;
  for (let i = 0; i < puntos.length - 1; i++) {
    const p0 = puntos[i - 1] || puntos[i], p1 = puntos[i], p2 = puntos[i + 1], p3 = puntos[i + 2] || p2;
    const t = tension / 3;
    d += ` C${n(p1[0] + (p2[0] - p0[0]) * t)} ${n(p1[1] + (p2[1] - p0[1]) * t)} ${n(p2[0] - (p3[0] - p1[0]) * t)} ${n(p2[1] - (p3[1] - p1[1]) * t)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

/** Azar con semilla: el mismo diseño sale siempre igual (nada de Math.random). */
export function azar(semilla = 1) {
  let t = typeof semilla === "number" ? semilla >>> 0 : Array.from(String(semilla)).reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Reparte `cuantas` piezas en filas dentro de una caja y devuelve sus centros y el
 * lado que les cabe. Elige el número de filas que da las piezas más grandes.
 * @returns {{lado:number, filas:number, columnas:number, puntos:{x:number, y:number, fila:number, col:number}[]}}
 */
export function rejilla(cuantas, { x0, y0, x1, y1, hueco = 6, maxFilas = 4 }) {
  let mejor = null;
  for (let filas = 1; filas <= Math.min(maxFilas, cuantas); filas++) {
    const columnas = Math.ceil(cuantas / filas);
    const lado = Math.min((x1 - x0 - hueco * (columnas - 1)) / columnas, (y1 - y0 - hueco * (filas - 1)) / filas);
    if (!mejor || lado > mejor.lado + 0.01) mejor = { lado, filas, columnas };
  }
  const { lado, filas, columnas } = mejor || { lado: 0, filas: 0, columnas: 0 };
  const alto = filas * lado + (filas - 1) * hueco;
  const puntos = Array.from({ length: cuantas }, (_, i) => {
    const fila = Math.floor(i / columnas), col = i % columnas;
    const enFila = Math.min(columnas, cuantas - fila * columnas);
    const ancho = enFila * lado + (enFila - 1) * hueco;
    return { x: n((x0 + x1) / 2 - ancho / 2 + col * (lado + hueco) + lado / 2), y: n((y0 + y1) / 2 - alto / 2 + fila * (lado + hueco) + lado / 2), fila, col };
  });
  return { lado: n(lado), filas, columnas, puntos };
}

// ------------------------------------------------------------------ defs
const paradas = (lista) => lista.map(([donde, color, opacidad]) => `<stop offset="${n(donde)}" stop-color="${color}"${opacidad != null ? ` stop-opacity="${opacidad}"` : ""}/>`).join("");

/**
 * Las herramientas para UN dibujo. `capa` separa los ids del fondo y del frente: los dos
 * acaban en el mismo SVG y dos degradados con el mismo id se pisan.
 * @param {{tema:object, nombre:string, paleta:object, capa:string}} o
 */
export function herramientas({ tema, nombre, paleta, capa }) {
  const id = (x) => `${capa}-${x}`;
  const k = {
    ANCHO, ALTO, VISIBLE, CABECERA, ESCENA, QR, PANEL, CENTRO,
    p: paleta,
    tienda: nombre,
    // Colores y formas
    mezcla, aclarar, oscurecer, alfa, luz, contraste, tono, arco, gajo, poligono, curva, azar, rejilla, n,
    enCirculo: (cx, cy, r, g) => enCirculo(cx, cy, r, g),
    // Letras
    texto: dibujarTexto, ancho: anchoDe, alto: altoDe, tam: tamQueCabe, lineas: lineasDe,
    /** Texto en varias líneas. `y` es la línea base de la primera. */
    parrafo(t, { y, tam = 12, alto = 1.25, ancho, max = 2, fuente, espaciado, ...o }) {
      return lineasDe(t, { fuente, tam, ancho, max, espaciado }).map((l, i) => dibujarTexto(l, { ...o, fuente, espaciado, tam, y: y + i * tam * alto })).join("");
    },
    /** El dibujo de la tienda (o el de `marca`, si es una de MARCAS), centrado en cx, cy. */
    marca: ({ cx, cy, lado, color, marca = null, opacidad = 1 }) =>
      `<g${opacidad < 1 ? ` opacity="${opacidad}"` : ""}>${piezaMarca(tema, color ?? paleta.tinta, cx, cy, lado, marca)}</g>`,
    /**
     * El mismo dibujo, pero centrado y medido por lo que se VE: su tinta cabe en `ancho` × `alto`. El
     * lienzo de 512 trae aire distinto en cada marca y en fila se nota. Siempre de un color.
     */
    dibujo({ cx, cy, ancho, alto = ancho, color, marca = null, opacidad = 1 }) {
      const t = k.caja({ cx, cy, ancho, alto, marca });
      return `<g${opacidad < 1 ? ` opacity="${opacidad}"` : ""}>${siluetaMarca(tema, color ?? paleta.tinta, t.cx, t.cy, t.lado, marca)}</g>`;
    },
    /** Dónde cae: el centro y el lado de su lienzo, y los bordes de la tinta (x0, y0, x1, y1). `nombre`: qué marca es. `tinta`: la de otro molde que no es una marca. */
    caja({ cx, cy, ancho, alto = ancho, marca = null, tinta = null }) {
      const t = tinta || tintaDe(tema, marca), e = Math.min(ancho / (t.x1 - t.x0), alto / (t.y1 - t.y0));
      const w = (t.x1 - t.x0) * e, h = (t.y1 - t.y0) * e;
      return { nombre: t.nombre, cx: cx - ((t.x0 + t.x1) / 2 - 256) * e, cy: cy - ((t.y0 + t.y1) / 2 - 256) * e, lado: 512 * e, x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
    },
    // Definiciones: devuelven el trozo de <defs>; se usan con k.url("nombre")
    id, url: (x) => `url(#${id(x)})`,
    lineal: (x, lista, { x1 = 0, y1 = 0, x2 = 0, y2 = 1, puntos = false, giro = null } = {}) =>
      `<linearGradient id="${id(x)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${puntos ? ' gradientUnits="userSpaceOnUse"' : ""}${giro != null ? ` gradientTransform="rotate(${giro}${puntos ? "" : " .5 .5"})"` : ""}>${paradas(lista)}</linearGradient>`,
    /** Con `puntos`, en puntos del arte: cx, cy y r. */
    radial: (x, lista, { cx = 0.5, cy = 0.5, r = 0.5, fx = null, fy = null, puntos = false } = {}) =>
      `<radialGradient id="${id(x)}" cx="${cx}" cy="${cy}" r="${r}"${fx != null ? ` fx="${fx}" fy="${fy}"` : ""}${puntos ? ' gradientUnits="userSpaceOnUse"' : ""}>${paradas(lista)}</radialGradient>`,
    /** Desenfoque suave de `r` puntos. Ojo: cada filtro sobre todo el arte cuesta CPU. */
    difuminar: (x, r) => `<filter id="${id(x)}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${r}"/></filter>`,
    sombra: (x, { dx = 0, dy = 4, r = 6, color = "#000000", a = 0.35 } = {}) =>
      `<filter id="${id(x)}" x="-40%" y="-40%" width="180%" height="190%"><feGaussianBlur in="SourceAlpha" stdDeviation="${r}"/><feOffset dx="${dx}" dy="${dy}" result="s"/><feFlood flood-color="${color}" flood-opacity="${a}"/><feComposite in2="s" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    recorte: (x, dentro) => `<clipPath id="${id(x)}">${dentro}</clipPath>`,
    mascara: (x, dentro) => `<mask id="${id(x)}" maskUnits="userSpaceOnUse" x="0" y="0" width="${ANCHO}" height="${ALTO}">${dentro}</mask>`,
    defs: (...trozos) => `<defs>${trozos.join("")}</defs>`,
    /** Un rectángulo de todo el arte. */
    lleno: (relleno, extra = "") => `<rect width="${ANCHO}" height="${ALTO}" fill="${relleno}"${extra ? ` ${extra}` : ""}/>`,
    /**
     * La cabecera de la tarjeta, igual en todos los diseños salvo la letra y el color: el
     * dibujo de la tienda y su nombre, arriba a la izquierda (a la derecha va el campo de
     * Wallet). Va en el FONDO. Con `marca: false`, solo el nombre.
     */
    cabecera({ fuente = "sansGruesa", tam = 14, color = paleta.tinta, colorMarca = null, marca = true, mayusculas = false, espaciado = 0 } = {}) {
      const x = marca ? CABECERA.x0 + 27 : CABECERA.x0;
      const t = mayusculas ? nombre.toUpperCase() : nombre;
      return `${marca ? k.marca({ cx: CABECERA.x0 + 10, cy: 27, lado: 24, color: colorMarca ?? color }) : ""}${dibujarTexto(t, { x, y: 27, base: "centro", tam, fuente, color, ancho: CABECERA.corte - x, espaciado })}`;
    },
  };
  return k;
}
