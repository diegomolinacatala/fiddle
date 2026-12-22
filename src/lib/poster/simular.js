import sharp from "sharp";
import QRCode from "qrcode";
import { ANCHO, ALTO, VISIBLE, QR, PANEL } from "./medidas";
import { dibujarTexto, tamQueCabe } from "./texto";
import { arteDe } from "./render";
import { alfa } from "./lienzo";

// ============================================================================
// CÓMO QUEDA EN EL IPHONE (servidor)
// ----------------------------------------------------------------------------
// Encima del arte, Wallet pone lo suyo: el campo de la cabecera, el panel esmerilado con
// los campos y el QR. Aquí se pone lo mismo, medido en un iPhone (medidas.js), para poder
// mirar un diseño SIN móvil: scripts/ver-poster.mjs, la galería y el informe.
// Los campos salen de los de verdad (camposDePrograma), nunca escritos a mano.
// ============================================================================

const NS = 'xmlns="http://www.w3.org/2000/svg"';

/**
 * @param {ReturnType<import("./render").posterDe>} poster
 * @param {{campos:object, qr:string, codigo?:string, escala?:number, nivelQr?:string}} o
 * @returns {Promise<Buffer>} PNG de la tarjeta (esquinas redondas, fondo transparente)
 */
export async function simular(poster, { campos, qr, codigo = "", escala = 2, nivelQr = "M" }) {
  const p = poster.paleta, w = VISIBLE.x1 - VISIBLE.x0, h = ALTO;
  const arte = await arteDe(poster);
  const px = (v) => Math.round(v * escala);
  const cara = await sharp(arte).resize(px(ANCHO), px(ALTO)).extract({ left: px(VISIBLE.x0), top: 0, width: px(w), height: px(h) }).png().toBuffer();
  const panel = await sharp(cara).extract({ left: 0, top: px(PANEL.y0), width: px(w), height: px(h) - px(PANEL.y0) }).blur(px(9)).modulate({ brightness: 0.94 }).png().toBuffer();

  const m = QRCode.create(qr, { errorCorrectionLevel: nivelQr }).modules;
  const lado = QR.x1 - QR.x0, aire = 9, paso = (lado - aire * 2) / m.size;
  let modulos = "";
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) modulos += `M${(QR.x0 + aire + x * paso).toFixed(2)} ${(QR.y0 + aire + y * paso).toFixed(2)}h${paso.toFixed(2)}v${paso.toFixed(2)}h-${paso.toFixed(2)}z`;

  // La letra de los campos en el póster es la monoespaciada del sistema; etiqueta encima del valor.
  const campo = (f, x, y, { ancla = "inicio", tam = 16, ancho = 140 } = {}) => !f ? "" :
    dibujarTexto(f.label, { x, y, tam: 9.5, fuente: "mono", color: p.suave, ancla, ancho })
    + dibujarTexto(String(f.value), { x, y: y + 16, tam: tamQueCabe(String(f.value), { fuente: "mono", max: tam, ancho }), fuente: "mono", color: p.tinta, ancla });
  const [a, b] = campos.principales;
  const encima = `<svg ${NS} width="${px(w)}" height="${px(h)}" viewBox="${VISIBLE.x0} 0 ${w} ${h}">
    <rect x="${VISIBLE.x0}" y="${PANEL.y0}" width="${w}" height="0.7" fill="${alfa("#ffffff", 0.22)}"/>
    ${campo(campos.cabecera, 322, 19, { ancla: "fin", tam: 15, ancho: 108 })}
    <rect x="${QR.x0}" y="${QR.y0}" width="${lado}" height="${lado}" rx="9" fill="#fff"/><path d="${modulos}" fill="#000"/>
    ${campo(a, 36, 377, { ancho: b ? 150 : 286 })}${campo(b, 322, 377, { ancla: "fin", ancho: 126 })}
    ${campos.pie ? dibujarTexto(String(campos.pie.value), { x: 36, y: 431, tam: 11.5, fuente: "mono", color: p.tinta, ancho: 286 }) : ""}
    ${codigo ? dibujarTexto(codigo, { x: 178, y: 362, tam: 8.5, fuente: "mono", color: p.tinta, ancla: "medio" }) : ""}
  </svg>`;
  const mascara = `<svg ${NS} width="${px(w)}" height="${px(h)}"><rect width="${px(w)}" height="${px(h)}" rx="${px(15)}" fill="#fff"/></svg>`;
  const junto = await sharp(cara).composite([{ input: panel, left: 0, top: px(PANEL.y0) }, { input: Buffer.from(encima) }]).png().toBuffer();
  return sharp(junto).ensureAlpha().composite([{ input: Buffer.from(mascara), blend: "dest-in" }]).png().toBuffer();
}
