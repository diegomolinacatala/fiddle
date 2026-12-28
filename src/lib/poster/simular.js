import QRCode from "qrcode";
import { ANCHO, ALTO, CAMPOS, CENTRO, VISIBLE, QR, PANEL } from "./medidas";
import { dibujarTexto, tamQueCabe } from "./texto";
import { alfa } from "./lienzo";

// ============================================================================
// CÓMO QUEDA EN EL IPHONE (servidor)
// ----------------------------------------------------------------------------
// Encima del arte, Wallet pone lo suyo: el campo de la cabecera, el panel esmerilado con
// los campos y el QR. Aquí se pone lo mismo, medido en un iPhone (medidas.js), para poder
// mirar un diseño SIN móvil: scripts/ver-poster.mjs, la galería y el informe.
// Los campos salen de los de verdad (camposDePrograma), nunca escritos a mano. sharp se carga al
// dibujar: la web casi siempre lo tiene ya hecho y guardado.
// ============================================================================

const NS = 'xmlns="http://www.w3.org/2000/svg"';

const w = VISIBLE.x1 - VISIBLE.x0, h = ALTO;

/** Lo que Wallet escribe encima del arte (los campos, el QR y el código), en SVG. */
export function svgDeWallet(poster, { campos, qr, codigo = "", escala = 2, nivelQr = "M" }) {
  const p = poster.paleta, px = (v) => Math.round(v * escala);
  const m = QRCode.create(qr, { errorCorrectionLevel: nivelQr }).modules;
  const paso = QR.lado / m.size, izq = CENTRO - QR.lado / 2;
  let modulos = "";
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) modulos += `M${(izq + x * paso).toFixed(2)} ${(QR.arriba + y * paso).toFixed(2)}h${paso.toFixed(2)}v${paso.toFixed(2)}h-${paso.toFixed(2)}z`;

  // La letra de los campos en el póster es la monoespaciada del sistema; etiqueta encima del valor.
  const campo = (f, donde, { ancla = "inicio", ancho = 140 } = {}) => {
    if (!f) return "";
    const x = ancla === "fin" ? CAMPOS.derecha : CAMPOS.izquierda, valor = String(f.value);
    return dibujarTexto(f.label, { x, y: donde.etiqueta, tam: 9.5, fuente: "mono", color: p.suave, ancla, ancho })
      + dibujarTexto(valor, { x, y: donde.valor, tam: tamQueCabe(valor, { fuente: "mono", max: donde.tam, ancho }), fuente: "mono", color: p.tinta, ancla });
  };
  const [a, b] = campos.principales;
  return `<svg ${NS} width="${px(w)}" height="${px(h)}" viewBox="${VISIBLE.x0} 0 ${w} ${h}">
    <rect x="${VISIBLE.x0}" y="${PANEL.y0}" width="${w}" height="0.7" fill="${alfa("#ffffff", 0.22)}"/>
    ${campo(campos.cabecera, CAMPOS.cabecera, { ancla: "fin", ancho: 108 })}
    <rect x="${QR.x0}" y="${QR.y0}" width="${QR.x1 - QR.x0}" height="${QR.y1 - QR.y0}" rx="4" fill="#fff"/><path d="${modulos}" fill="#000"/>
    ${campo(a, CAMPOS.principal, { ancho: b ? 150 : 293 })}${campo(b, CAMPOS.principal, { ancla: "fin", ancho: 126 })}
    ${campos.pie ? dibujarTexto(String(campos.pie.value), { x: CAMPOS.izquierda, y: CAMPOS.pie.valor, tam: CAMPOS.pie.tam, fuente: "mono", color: p.tinta, ancho: 293 }) : ""}
    ${codigo ? dibujarTexto(codigo, { x: CENTRO, y: QR.codigo, tam: 12, fuente: "sans", color: "#000", ancla: "medio" }) : ""}
  </svg>`;
}

/**
 * @param {ReturnType<import("./armar").posterDe>} poster
 * @param {{campos:object, qr:string, codigo?:string, escala?:number, nivelQr?:string}} o
 * @returns {Promise<Buffer>} PNG de la tarjeta (esquinas redondas, fondo transparente)
 */
export async function simular(poster, { escala = 2, ...o }) {
  const [{ default: sharp }, { arteDe }] = await Promise.all([import("sharp"), import("./render")]);
  const px = (v) => Math.round(v * escala);
  const arte = await arteDe(poster), encima = svgDeWallet(poster, { ...o, escala });
  const cara = await sharp(arte).resize(px(ANCHO), px(ALTO)).extract({ left: px(VISIBLE.x0), top: 0, width: px(w), height: px(h) }).png().toBuffer();
  const panel = await sharp(cara).extract({ left: 0, top: px(PANEL.y0), width: px(w), height: px(h) - px(PANEL.y0) }).blur(px(9)).modulate({ brightness: 0.94 }).png().toBuffer();
  const mascara = `<svg ${NS} width="${px(w)}" height="${px(h)}"><rect width="${px(w)}" height="${px(h)}" rx="${px(15)}" fill="#fff"/></svg>`;
  const junto = await sharp(cara).composite([{ input: panel, left: 0, top: px(PANEL.y0) }, { input: Buffer.from(encima) }]).png().toBuffer();
  return sharp(junto).ensureAlpha().composite([{ input: Buffer.from(mascara), blend: "dest-in" }]).png().toBuffer();
}
