import sharp from "sharp";
import { deflateSync } from "node:zlib";
import { documento } from "./hojas";

// ============================================================================
// DE LAS HOJAS A UN PDF (solo en el servidor)
// ----------------------------------------------------------------------------
// Cada página se rasteriza con sharp a PPP puntos por pulgada (lo normal en una
// imprenta: el QR sale nítido) y va al PDF como una imagen a tamaño real. Sin
// librerías de PDF: un PDF con una imagen por página son cuatro objetos. Las letras
// ya van dibujadas en el SVG (letras.js), así que no hacen falta fuentes.
// ============================================================================

export const PPP = 300;
const MM_A_PT = 72 / 25.4;

/** Una página a píxeles RGB: { ancho, alto, datos }. */
async function rasterizar(pagina, ppp) {
  const { data, info } = await sharp(Buffer.from(documento(pagina, ppp)), { limitInputPixels: false })
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { ancho: info.width, alto: info.height, datos: data };
}

/** Un PNG de la primera página (para mirarla sin abrir el PDF). */
export async function pngDe(paginas, ppp = 150) {
  return sharp(Buffer.from(documento(paginas[0], ppp))).flatten({ background: "#ffffff" }).png().toBuffer();
}

/** El PDF entero, en un Buffer. `paginas`: lo que devuelve hojas(). */
export async function pdfDe(paginas, { ppp = PPP, titulo = "fiddle" } = {}) {
  const objetos = []; // [número] = Buffer del cuerpo
  const nuevo = () => objetos.push(null);
  const catalogo = nuevo();
  const arbol = nuevo();
  const info = nuevo();
  const hijos = [];

  for (const pagina of paginas) {
    const img = await rasterizar(pagina, ppp);
    const comprimida = deflateSync(img.datos, { level: 6 });
    const w = +(pagina.w * MM_A_PT).toFixed(3);
    const h = +(pagina.h * MM_A_PT).toFixed(3);
    const nImg = nuevo();
    objetos[nImg - 1] = Buffer.concat([
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${img.ancho} /Height ${img.alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${comprimida.length} >>\nstream\n`),
      comprimida,
      Buffer.from("\nendstream"),
    ]);
    const contenido = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    const nCont = nuevo();
    objetos[nCont - 1] = Buffer.from(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
    const nPag = nuevo();
    objetos[nPag - 1] = Buffer.from(`<< /Type /Page /Parent ${arbol} 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${nImg} 0 R >> >> /Contents ${nCont} 0 R >>`);
    hijos.push(nPag);
  }
  objetos[catalogo - 1] = Buffer.from(`<< /Type /Catalog /Pages ${arbol} 0 R >>`);
  objetos[arbol - 1] = Buffer.from(`<< /Type /Pages /Kids [${hijos.map((n) => `${n} 0 R`).join(" ")}] /Count ${hijos.length} >>`);
  const seguro = String(titulo).replace(/[^\x20-\x7e]/g, "").replace(/[()\\]/g, "");
  objetos[info - 1] = Buffer.from(`<< /Title (${seguro}) /Producer (fiddle) >>`);

  const trozos = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  let pos = trozos[0].length;
  const desplazamientos = [];
  objetos.forEach((cuerpo, i) => {
    desplazamientos.push(pos);
    const t = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), cuerpo, Buffer.from("\nendobj\n")]);
    trozos.push(t);
    pos += t.length;
  });
  const xref = `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${desplazamientos.map((d) => `${String(d).padStart(10, "0")} 00000 n \n`).join("")}`
    + `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
  trozos.push(Buffer.from(xref));
  return Buffer.concat(trozos);
}
