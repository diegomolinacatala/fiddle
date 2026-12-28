import QRCode from "qrcode";

/**
 * Un QR ya pintado, como imagen (data URI), para las páginas que se lo mandan hecho al móvil:
 * se ve con la página, sin esperar al JavaScript, y el móvil no se baja la librería. Solo
 * servidor. En SVG y no en PNG: cuesta 0,5 ms en vez de 10 y pesa la mitad.
 * `borde`: los cuadraditos blancos de alrededor (1, como QrImagen; 0 si ya lo pone la tarjeta).
 */
export async function imagenQr(texto, borde = 1) {
  const svg = await QRCode.toString(texto, { type: "svg", margin: borde, errorCorrectionLevel: "M" });
  return `data:image/svg+xml,${encodeURIComponent(svg.trim())}`;
}
