import QRCode from "qrcode";
import { svgLogo, esColorClaro } from "../apple/dibujo";
import { svgLogoLacre, NOMBRE as NOMBRE_LACRE } from "../lacre";
import { ancho, linea, parrafo, encajar, altoMayuscula } from "./texto";
import { tarjetaSvg, anidar, conTarjetaPequena } from "./tarjeta";
import { conPrograma } from "../tipos/motor";

// ============================================================================
// LOS IMPRIMIBLES DEL MOSTRADOR
// ----------------------------------------------------------------------------
// Lo que una tienda pone en el mostrador para que la gente saque su tarjeta: el QR
// del tap (urlTap), la tarjeta de Wallet en pequeño y, si quiere, el círculo donde
// va una pegatina NFC. Tres formatos (apaisado, vertical y el prisma que se dobla
// de un A4), tres diseños y varios tamaños.
//
// Todo sale de `hojas(opciones, datos)`, que es PURA y sin imports del servidor: la
// vista previa del panel la pinta en el navegador y /api/imprimir la pasa a PDF con
// sharp (lib/imprimibles/pdf.js). Las letras van dibujadas (letras.js): en el
// servidor no hay fuentes y así los dos salen iguales. Medidas en milímetros.
// ============================================================================

export const FORMATOS = {
  horizontal: { nombre: "Apaisado", texto: "Una tarjeta tumbada, para un soporte o apoyada en la caja." },
  vertical: { nombre: "Vertical", texto: "De pie, como un cartel pequeño o en un marco." },
  triangulo: { nombre: "Triángulo", texto: "Un A4 que se dobla en un prisma: se ve desde los dos lados del mostrador." },
};
export const DISENOS = {
  color: { nombre: "Original", texto: "Su color, el QR en una placa clara y su tarjeta en pequeño al lado." },
  marco: { nombre: "Con marco", texto: "Lo mismo con un borde claro: queda bien aunque la impresora no llegue al borde." },
  grande: { nombre: "QR grande", texto: "Sin la tarjeta pequeña: su nombre arriba y un QR que se lee desde más lejos." },
};
// Ancho × alto de la pieza en horizontal (la vertical, al revés).
export const TAMANOS = {
  a6: { nombre: "A6", medida: [148, 105], texto: "14,8 × 10,5 cm" },
  a5: { nombre: "A5", medida: [210, 148], texto: "21 × 14,8 cm" },
  a4: { nombre: "A4", medida: [297, 210], texto: "29,7 × 21 cm" },
};
export const HOJAS = {
  a4: { nombre: "En un A4", texto: "Dos por hoja con marcas de corte, para imprimir en casa." },
  exacta: { nombre: "A su tamaño", texto: "Una página del tamaño justo, para la imprenta." },
};
const A4 = [210, 297];
const BASE = [148, 105]; // todo se dibuja a A6 y se escala

export const TEXTOS = {
  titulo: "Tu tarjeta de puntos",
  texto: "Escanea el código, guárdala en el móvil y cada visita suma.",
  textoNfc: "Escanea el código o acerca el móvil, guárdala y cada visita suma.",
};
// En los tipos nuevos (lib/tipos) no siempre hay puntos ni suma cada visita: un bono se gasta,
// un saldo se recarga. Lo que vale para todos es que la tarjeta se enseña en la caja.
export const TEXTOS_PROGRAMA = {
  titulo: "Tu tarjeta",
  texto: "Escanea el código, guárdala en el móvil y enséñala en la caja.",
  textoNfc: "Escanea el código o acerca el móvil, guárdala y enséñala en la caja.",
};
/** Lo que pone si la tienda no escribe nada. */
export const textosDe = (negocio) => (conPrograma(negocio) ? TEXTOS_PROGRAMA : TEXTOS);
export const MAX_TITULO = 40;
export const MAX_TEXTO = 110;

/** Las opciones que llegan (de la pantalla o de la API), limpias y con lo de partida de esa tienda. */
export function normalizarOpciones(o = {}, negocio = null) {
  const textos = textosDe(negocio);
  const formato = Object.hasOwn(FORMATOS, o.formato) ? o.formato : "horizontal";
  const diseno = Object.hasOwn(DISENOS, o.diseno) ? o.diseno : "color";
  const tamano = formato === "triangulo" ? "a4" : Object.hasOwn(TAMANOS, o.tamano) ? o.tamano : "a6";
  const hoja = tamano === "a6" && formato !== "triangulo" && o.hoja !== "exacta" ? "a4" : "exacta";
  const nfc = formato !== "triangulo" && (o.nfc === true || o.nfc === "1" || o.nfc === "true");
  const limpio = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  return {
    formato, diseno, tamano, hoja, nfc,
    titulo: limpio(o.titulo, MAX_TITULO) || textos.titulo,
    texto: limpio(o.texto, MAX_TEXTO) || (nfc ? textos.textoNfc : textos.texto),
  };
}

/** Nombre del fichero: fiddle-<tienda>-<formato>-<diseño>-<tamaño>.pdf */
export const nombreDeFichero = (slug, o) => `fiddle-${slug}-${o.formato}-${o.diseno}${o.formato === "triangulo" ? "" : `-${o.tamano}`}.pdf`;

// ---------------------------------------------------------------- colores

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => h.slice(1).match(/../g).map((x) => parseInt(x, 16));
const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mezclar = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
function luz(h) {
  const [r, g, b] = rgb(h).map((x) => { const c = x / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const oscurecer = (h, maxLuz) => { let c = h; for (let i = 0; i < 20 && luz(c) > maxLuz; i++) c = mezclar(c, "#000000", 0.15); return c; };

/**
 * Los colores del imprimible, sacados del tema de la tarjeta: `campo` es el color
 * de la tienda (el fondo de su tarjeta, o su `accent` si la tarjeta es clara) y lo
 * demás sale de él. El QR, siempre oscuro sobre claro: es lo que lee una cámara.
 */
export function coloresDe(tema = {}) {
  const fondo = HEX.test(tema.cardBg || "") ? tema.cardBg : "#1f3d2b";
  const accent = HEX.test(tema.accent || "") ? tema.accent : "#1f3d2b";
  const campo = esColorClaro(fondo) ? oscurecer(accent, 0.25) : fondo;
  const detalle = HEX.test(tema.detalle || "") ? tema.detalle : null;
  const sobreCampo = detalle && esColorClaro(detalle) ? detalle : luz(campo) < 0.3 ? "#ffffff" : "#16181c";
  const papel = mezclar(campo, "#ffffff", 0.94);
  const tinta = oscurecer(mezclar(campo, "#000000", 0.55), 0.03);
  const raya = accent.toLowerCase() !== campo.toLowerCase() ? accent : detalle && detalle.toLowerCase() !== campo.toLowerCase() ? detalle : mezclar(campo, "#ffffff", 0.45);
  return { campo, sobreCampo, papel, tinta, suave: mezclar(tinta, papel, 0.38), raya, qr: tinta, placa: esColorClaro(sobreCampo) ? sobreCampo : "#ffffff" };
}

// ---------------------------------------------------------------- piezas

const r = (v) => +Number(v).toFixed(3);

/** El QR como un solo trazo, `lado` de lado, en (x, y). */
function qrSvg(url, { x, y, lado, color }) {
  const { modules } = QRCode.create(url || "https://www.fiddle.es", { errorCorrectionLevel: "M" });
  const tam = modules.size;
  let d = "";
  for (let fy = 0; fy < tam; fy++) {
    let fx = 0;
    while (fx < tam) {
      if (!modules.get(fy, fx)) { fx++; continue; }
      let largo = 1;
      while (fx + largo < tam && modules.get(fy, fx + largo)) largo++;
      d += `M${fx} ${fy}h${largo}v1h-${largo}z`;
      fx += largo;
    }
  }
  return `<path transform="translate(${r(x)} ${r(y)}) scale(${r(lado / tam)})" d="${d}" fill="${color}" shape-rendering="crispEdges"/>`;
}

/** «con» y el lacre de fiddle, alto `alto`, con el final en `x` (o empezando, o centrado). */
function conFiddle({ x, y, alto, color, alinear = "derecha", id }) {
  const E = NOMBRE_LACRE.encuadre;
  const escala = alto / E.alto;
  const wLogo = E.ancho * escala;
  const tam = alto * 0.62;
  const wCon = ancho("con", tam) + alto * 0.25;
  const total = wCon + wLogo;
  const x0 = alinear === "derecha" ? x - total : alinear === "centro" ? x - total / 2 : x;
  return linea("con", { x: x0, y: y + alto * 0.74, tam, color, opacidad: 0.85 })
    + `<g transform="translate(${r(x0 + wCon - E.x * escala)} ${r(y - E.y * escala)}) scale(${+escala.toPrecision(5)})" opacity=".9">${svgLogoLacre({ color, id })}</g>`;
}

/** Las tres ondas de «sin contacto», `tam` de lado, centradas en (cx, cy). */
const ondas = (cx, cy, tam, color) => `<g transform="translate(${r(cx - tam / 2)} ${r(cy - tam / 2)}) scale(${r(tam / 24)})" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round">
  <path d="M8.2 8.6a5 5 0 0 1 0 6.8"/><path d="M11.8 6a9 9 0 0 1 0 12"/><path d="M15.4 3.4a13 13 0 0 1 0 17.2"/></g>`;

/**
 * El círculo de la pegatina NFC. Las redondas de los paquetes normales (NTAG213/215)
 * miden 25 mm: el círculo deja sitio para pegarla algo torcida. `guia` dibuja la
 * pegatina en discontinua (solo en la vista previa).
 */
function nfcSvg({ cx, cy, diametro, color, guia }) {
  const icono = diametro * 0.32;
  return `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(diametro / 2 - 0.25)}" fill="none" stroke="${color}" stroke-width=".5"/>`
    + ondas(cx, cy - diametro * 0.1, icono, color)
    + linea("Acerca el", { x: cx, y: cy + diametro * 0.17, tam: diametro * 0.1, color, peso: "grueso", alinear: "centro" })
    + linea("móvil", { x: cx, y: cy + diametro * 0.29, tam: diametro * 0.1, color, peso: "grueso", alinear: "centro" })
    + (guia ? `<circle cx="${r(cx)}" cy="${r(cy)}" r="12.5" fill="none" stroke="${color}" stroke-opacity=".45" stroke-width=".3" stroke-dasharray="1.2 1"/>` : "");
}
const NFC = 33;

/**
 * La marca de la tienda sobre su color (`campo`): el logo ancho si lo tiene; si no,
 * su logo o su dibujo y el nombre. Los logos se suben para la cabecera de la tarjeta,
 * que es de ese color: por eso van siempre sobre él.
 */
function marcaSvg(d, { x, y, alto, maxAncho, alinear = "izquierda", prefijo }) {
  const { recursos = {}, negocio, colores } = d;
  if (recursos.logoAncho) {
    const w = Math.min(alto * (recursos.logoAncho.ancho || 1), maxAncho);
    const x0 = alinear === "centro" ? x - w / 2 : x;
    return { svg: `<image href="${recursos.logoAncho.href}" x="${r(x0)}" y="${r(y)}" width="${r(w)}" height="${r(alto)}" preserveAspectRatio="${alinear === "centro" ? "xMidYMid" : "xMinYMid"} meet"/>`, ancho: w };
  }
  const icono = recursos.logoImagen
    ? (xi) => `<image href="${recursos.logoImagen.href}" x="${r(xi)}" y="${r(y)}" width="${r(alto)}" height="${r(alto)}"/>`
    : (xi) => anidar(svgLogo({ ...(negocio.tema || {}), accent: colores.sobreCampo }), { x: xi, y, w: alto, h: alto, prefijo });
  const hueco = alto * 0.3;
  // El nombre en una línea; si no cabe ni encogido, en dos.
  let { tam, lineas } = encajar(negocio.nombre || "", { tam: alto * 0.62, minimo: alto * 0.42, maximo: maxAncho - alto - hueco, maxLineas: 1, peso: "grueso" });
  if (lineas.length > 1 || ancho(lineas[0] || "", tam, "grueso") > maxAncho - alto - hueco) {
    ({ tam, lineas } = encajar(negocio.nombre || "", { tam: alto * 0.42, minimo: alto * 0.26, maximo: maxAncho - alto - hueco, maxLineas: 2, peso: "grueso" }));
  }
  const w = alto + hueco + Math.max(...lineas.map((l) => ancho(l, tam, "grueso")));
  const x0 = alinear === "centro" ? x - w / 2 : x;
  const altoTexto = altoMayuscula(tam) + (lineas.length - 1) * tam * 1.1;
  return {
    svg: icono(x0) + parrafo(lineas, { x: x0 + alto + hueco, y: y + alto / 2 - altoTexto / 2 + altoMayuscula(tam), tam, interlinea: 1.1, color: colores.sobreCampo, peso: "grueso" }).svg,
    ancho: w,
  };
}

/** La tarjeta en pequeño, girada un poco, con su centro de arriba en (cx, y). */
function mini(d, { cx, y, anchoMm, giro = -2.5, prefijo }) {
  const { svg, alto } = tarjetaSvg(d.negocio, { anchoMm, recursos: d.recursos, prefijo });
  return {
    svg: `<g transform="translate(${r(cx)} ${r(y + alto / 2)}) rotate(${giro}) translate(${r(-anchoMm / 2)} ${r(-alto / 2)})">
      <rect x=".4" y="1.2" width="${r(anchoMm)}" height="${r(alto)}" rx="${r(anchoMm * 0.036)}" fill="#000" fill-opacity=".22"/>${svg}</g>`,
    alto,
  };
}

const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${rx ? ` rx="${r(rx)}"` : ""} fill="${fill}"/>`;

// ---------------------------------------------------------------- las caras

/**
 * El fondo de una cara: el color de la tienda a sangre o, «Con marco», dentro de un
 * borde claro (que además disimula el margen blanco de las impresoras de casa).
 * Devuelve el SVG del fondo y la caja de dentro donde va lo demás.
 */
function fondo(c, o, w, h, s) {
  if (o.diseno !== "marco") return { svg: rect(0, 0, w, h, c.campo), x: 0, y: 0, w, h };
  const m = 4.5 * s;
  return {
    svg: rect(0, 0, w, h, c.placa) + rect(m, m, w - 2 * m, h - 2 * m, c.campo, 3.5 * s),
    x: m, y: m, w: w - 2 * m, h: h - 2 * m,
  };
}

/**
 * Una cara apaisada de `w` × `h` (el A6 tumbado o un lado del prisma), en sus
 * coordenadas. Es el diseño de partida (10-12-2026): el color de la tienda, el QR en
 * una placa clara y, al lado, su tarjeta en pequeño. «QR grande» quita la tarjeta.
 */
function caraApaisada(d, o, w, h, k) {
  const c = d.colores;
  const s = h / 105;
  const id = (x) => `${k}${x}`;
  const f = fondo(c, o, w, h, s);
  const P = [f.svg];
  const grande = o.diseno === "grande";
  const borde = f.x + (o.diseno === "marco" ? 4 : 8) * s;
  const lado = (o.nfc ? 52 : grande ? 80 : 66) * s * (o.diseno === "marco" ? 0.93 : 1);
  const qx = borde;
  const qy = o.nfc ? f.y + 6.5 * s : (h - lado) / 2;
  P.push(rect(qx, qy, lado, lado, c.placa, 4.5 * s));
  P.push(qrSvg(d.url, { x: qx + 4 * s, y: qy + 4 * s, lado: lado - 8 * s, color: c.qr }));
  if (o.nfc) P.push(nfcSvg({ cx: qx + lado / 2, cy: qy + lado + 3 * s + NFC / 2, diametro: NFC, color: c.sobreCampo, guia: d.guia }));
  const x0 = qx + lado + 10 * s;
  const derecha = f.x + f.w - (o.diseno === "marco" ? 5 : 8) * s;
  const anchoCol = derecha - x0;
  const arriba = f.y + (o.diseno === "marco" ? 5 : 8) * s;
  const yPie = f.y + f.h - (o.diseno === "marco" ? 5 : 7) * s - 6.5 * s;
  let yTextos = arriba;
  if (!grande) {
    const m = mini(d, { cx: x0 + anchoCol / 2, y: arriba, anchoMm: Math.min(anchoCol * 0.92, 72 * s), prefijo: id("m") });
    P.push(m.svg);
    yTextos = arriba + m.alto;
  }
  const titulo = encajar(o.titulo, { tam: (grande ? 8.5 : 6.6) * s, maximo: anchoCol, maxLineas: grande ? 3 : 2, peso: "grueso" });
  const texto = encajar(o.texto, { tam: (grande ? 4 : 3.5) * s, maximo: anchoCol, maxLineas: grande ? 4 : 3 });
  const altoTextos = titulo.lineas.length * titulo.tam * 1.08 + 1.8 * s + texto.lineas.length * texto.tam * 1.3;
  let y = yTextos + Math.max(4 * s, (yPie - yTextos - altoTextos) / 2) + altoMayuscula(titulo.tam);
  if (grande) {
    // Sin tarjeta, la marca de la tienda arriba (sobre su color, como en la tarjeta).
    P.push(marcaSvg(d, { x: x0, y: arriba, alto: 11 * s, maxAncho: anchoCol, prefijo: id("k") }).svg);
    y = Math.max(y, arriba + 11 * s + 8 * s + altoMayuscula(titulo.tam));
  }
  P.push(parrafo(titulo.lineas, { x: x0, y, tam: titulo.tam, interlinea: 1.08, color: c.sobreCampo, peso: "grueso" }).svg);
  y += (titulo.lineas.length - 1) * titulo.tam * 1.08 + 1.8 * s + texto.tam * 1.15;
  P.push(parrafo(texto.lineas, { x: x0, y, tam: texto.tam, interlinea: 1.3, color: c.sobreCampo, opacidad: 0.9 }).svg);
  P.push(conFiddle({ x: derecha, y: yPie, alto: 6.5 * s, color: c.sobreCampo, id: id("f") }));
  return P.join("");
}

/** La cara vertical (105 × 148 a A6): lo mismo, de arriba abajo. */
function caraVertical(d, o, w, h, k) {
  const c = d.colores;
  const s = w / 105;
  const id = (x) => `${k}${x}`;
  const f = fondo(c, o, w, h, s);
  const P = [f.svg];
  const grande = o.diseno === "grande";
  const marco = o.diseno === "marco";
  const cx = w / 2;
  const anchoUtil = f.w - (marco ? 10 : 16) * s;
  let y = f.y + (marco ? 6 : 8) * s;
  if (grande) {
    P.push(marcaSvg(d, { x: cx, y: y + 2 * s, alto: 11 * s, maxAncho: anchoUtil, alinear: "centro", prefijo: id("k") }).svg);
    y += 11 * s + 10 * s;
  } else {
    const m = mini(d, { cx, y, anchoMm: (marco ? 60 : 64) * s, prefijo: id("m") });
    P.push(m.svg);
    y += m.alto + 7 * s;
  }
  const titulo = encajar(o.titulo, { tam: (grande ? 7.6 : 6.6) * s, maximo: anchoUtil, maxLineas: 2, peso: "grueso" });
  y += altoMayuscula(titulo.tam);
  P.push(parrafo(titulo.lineas, { x: cx, y, tam: titulo.tam, interlinea: 1.08, color: c.sobreCampo, peso: "grueso", alinear: "centro" }).svg);
  y += (titulo.lineas.length - 1) * titulo.tam * 1.08 + 2 * s + 3.4 * s;
  const texto = encajar(o.texto, { tam: 3.4 * s, maximo: anchoUtil - 2 * s, maxLineas: 3 });
  P.push(parrafo(texto.lineas, { x: cx, y, tam: texto.tam, interlinea: 1.3, color: c.sobreCampo, opacidad: 0.9, alinear: "centro" }).svg);
  y += (texto.lineas.length - 1) * texto.tam * 1.3 + 5 * s;
  const yPie = f.y + f.h - (marco ? 5 : 6) * s - 6 * s;
  const lado = Math.min(o.nfc ? (grande ? 54 : 48) * s : (grande ? 76 : 58) * s, yPie - y - 4 * s, f.w - (o.nfc ? NFC + 5 * s : 0) - 10 * s);
  const total = o.nfc ? lado + 5 * s + NFC : lado;
  const qx = cx - total / 2;
  const qy = y + Math.max(0, (yPie - 4 * s - y - lado) / 2);
  P.push(rect(qx, qy, lado, lado, c.placa, 4.5 * s));
  P.push(qrSvg(d.url, { x: qx + 4 * s, y: qy + 4 * s, lado: lado - 8 * s, color: c.qr }));
  if (o.nfc) P.push(nfcSvg({ cx: qx + lado + 5 * s + NFC / 2, cy: qy + lado / 2, diametro: NFC, color: c.sobreCampo, guia: d.guia }));
  P.push(conFiddle({ x: cx, y: yPie, alto: 6 * s, color: c.sobreCampo, alinear: "centro", id: id("f") }));
  return P.join("");
}

// ---------------------------------------------------------------- las hojas

const marcasDeCorte = (x, y, w, h) => {
  const L = 5, G = 1.5;
  const esq = [[x, y, -1, -1], [x + w, y, 1, -1], [x, y + h, -1, 1], [x + w, y + h, 1, 1]];
  return `<g stroke="#8a8580" stroke-width=".2">${esq.map(([ex, ey, sx, sy]) => `<line x1="${r(ex + sx * G)}" y1="${r(ey)}" x2="${r(ex + sx * (G + L))}" y2="${r(ey)}"/><line x1="${r(ex)}" y1="${r(ey + sy * G)}" x2="${r(ex)}" y2="${r(ey + sy * (G + L))}"/>`).join("")}</g>`;
};

const pieDeHoja = (texto, w, h) => linea(texto, { x: w / 2, y: h - 6, tam: 2.6, color: "#9a948e", alinear: "centro" });

/** La pieza suelta (apaisada o vertical) a su tamaño, en (0, 0). */
function pieza(d, o, k) {
  const vertical = o.formato === "vertical";
  const [bw] = vertical ? [BASE[1], BASE[0]] : BASE;
  const [tw, th] = vertical ? [...TAMANOS[o.tamano].medida].reverse() : TAMANOS[o.tamano].medida;
  // Se dibuja a la escala del A6 y con el alto justo de su tamaño (los A no son
  // exactamente proporcionales: 148 × 105 no es √2).
  const escala = tw / bw;
  const [w, h] = [bw, th / escala];
  const cara = vertical ? caraVertical(d, o, w, h, k) : caraApaisada(d, o, w, h, k);
  return { svg: escala === 1 ? cara : `<g transform="scale(${+escala.toPrecision(6)})">${cara}</g>`, w: tw, h: th };
}

// El prisma: el A4 en vertical con las caras apiladas y los pliegues en horizontal.
const PRISMA = { cara: [196, 107], base: 56, pestana: 14, arriba: 6.5 };

function hojaPrisma(d, o) {
  const [W, H] = PRISMA.cara;
  const X0 = (A4[0] - W) / 2;
  const Y = { frente: PRISMA.arriba, detras: PRISMA.arriba + H, base: PRISMA.arriba + 2 * H, pestana: PRISMA.arriba + 2 * H + PRISMA.base };
  const L = X0, R = X0 + W, yP = Y.pestana;
  const frente = `<g transform="translate(${r(L + W)} ${r(Y.frente + H)}) rotate(180)">${caraApaisada(d, o, W, H, "pa")}</g>`;
  const detras = `<g transform="translate(${r(L)} ${r(Y.detras)})">${caraApaisada(d, o, W, H, "pb")}</g>`;
  const gris = "#8a837d";
  const instrucciones = [
    linea("Base: esta cara va contra el mostrador", { x: A4[0] / 2, y: Y.base + 18, tam: 4, color: "#5d5650", peso: "grueso", alinear: "centro" }),
    linea("1. Recorta por la línea continua.  2. Dobla por las discontinuas, con lo impreso hacia fuera.", { x: A4[0] / 2, y: Y.base + 26, tam: 3.2, color: gris, alinear: "centro" }),
    linea("3. Pega la pestaña por dentro del borde de arriba de la hoja.", { x: A4[0] / 2, y: Y.base + 31, tam: 3.2, color: gris, alinear: "centro" }),
    linea("Imprimir en A4 al 100 % (tamaño real), mejor en cartulina de 200–250 g.", { x: A4[0] / 2, y: Y.base + 39, tam: 2.9, color: gris, alinear: "centro" }),
  ].join("");
  const pliegues = [Y.detras, Y.base, Y.pestana].map((y) => `<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" stroke="#9a948e" stroke-width=".3" stroke-dasharray="2.5 1.8"/>`
    + `<line x1=".5" y1="${y}" x2="${L - 1.2}" y2="${y}" stroke="#6b635d" stroke-width=".35"/><line x1="${R + 1.2}" y1="${y}" x2="${A4[0] - 0.5}" y2="${y}" stroke="#6b635d" stroke-width=".35"/>`).join("");
  const svg = `${rect(0, 0, A4[0], A4[1], "#ffffff")}${frente}${detras}${instrucciones}
    <path d="M${L + 10} ${yP}H${R - 10}L${R - 10} ${yP + PRISMA.pestana}H${L + 10}Z" fill="#f1eeea"/>
    ${linea("pegar aquí", { x: A4[0] / 2, y: yP + PRISMA.pestana / 2 + 1.2, tam: 3.2, color: "#9a948e", alinear: "centro" })}
    <path d="M${L} ${Y.frente}H${R}V${yP}L${R - 10} ${yP + PRISMA.pestana}H${L + 10}L${L} ${yP}Z" fill="none" stroke="#9a948e" stroke-width=".25"/>
    ${pliegues}`;
  return { w: A4[0], h: A4[1], svg };
}

/** Las opciones de ESA tienda; sin forma de dibujar su tarjeta, el diseño que no la lleva. */
function opcionesPara(opciones, { negocio, recursos }) {
  const o = normalizarOpciones(opciones, negocio);
  return conTarjetaPequena(negocio, recursos) ? o : { ...o, diseno: "grande" };
}

/**
 * Las páginas del PDF: [{ w, h, svg }] (svg sin la etiqueta de fuera; ver `documento`).
 * `datos`: { negocio, url, recursos?: { logoAncho, logoImagen, arte }, guia? }.
 */
export function hojas(opciones, datos) {
  const o = opcionesPara(opciones, datos);
  const d = { ...datos, colores: coloresDe(datos.negocio?.tema) };
  if (o.formato === "triangulo") return [hojaPrisma(d, o)];
  if (o.hoja === "exacta") {
    const p = pieza(d, o, "p");
    return [{ w: p.w, h: p.h, svg: p.svg }];
  }
  // A6 en un A4: dos, con marcas de corte. Las apaisadas una encima de otra en un A4
  // vertical; las verticales, lado a lado en un A4 tumbado.
  const p = pieza(d, o, "p");
  const p2 = pieza(d, o, "q");
  const vertical = o.formato === "vertical";
  const [hw, hh] = vertical ? [A4[1], A4[0]] : A4;
  const hueco = 14;
  const pos = vertical
    ? [[(hw - 2 * p.w - hueco) / 2, (hh - p.h) / 2], [(hw + hueco) / 2, (hh - p.h) / 2]]
    : [[(hw - p.w) / 2, (hh - 2 * p.h - hueco) / 2], [(hw - p.w) / 2, (hh + hueco) / 2]];
  const svg = rect(0, 0, hw, hh, "#ffffff")
    + [p, p2].map((x, i) => `<g transform="translate(${r(pos[i][0])} ${r(pos[i][1])})">${x.svg}</g>${marcasDeCorte(pos[i][0], pos[i][1], x.w, x.h)}`).join("")
    + pieDeHoja(`Imprimir al 100 % (tamaño real) y cortar por las marcas: cada una mide ${TAMANOS[o.tamano].texto}.`, hw, hh);
  return [{ w: hw, h: hh, svg }];
}

/**
 * Una página como documento SVG entero. Sin `ppp`, con medidas en mm (el navegador);
 * con `ppp`, en píxeles a esa resolución (sharp, que con mm escala de más).
 */
export const documento = ({ w, h, svg }, ppp = null) => {
  const [aw, ah] = ppp ? [Math.round((w / 25.4) * ppp), Math.round((h / 25.4) * ppp)] : [`${r(w)}mm`, `${r(h)}mm`];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${aw}" height="${ah}" viewBox="0 0 ${r(w)} ${r(h)}">${svg}</svg>`;
};

/** Solo la pieza (sin hoja ni marcas): para las miniaturas de la pantalla. */
export function piezaSola(opciones, datos) {
  const o = opcionesPara(opciones, datos);
  const d = { ...datos, colores: coloresDe(datos.negocio?.tema) };
  if (o.formato === "triangulo") {
    const [W, H] = PRISMA.cara;
    return { w: W, h: H, svg: caraApaisada(d, o, W, H, datos.prefijo || "s") };
  }
  const p = pieza(d, { ...o, tamano: "a6" }, datos.prefijo || "s");
  return { w: p.w, h: p.h, svg: p.svg };
}
