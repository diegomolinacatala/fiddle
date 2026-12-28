// ============================================================================
// ¿ES UNA FOTO O UN PNG? Se mira por dentro, antes de abrirla
// ----------------------------------------------------------------------------
// Lo que sube una tienda se abre con sharp, que lee muchos más formatos de los que hacen
// falta (SVG, PDF, TIFF…). Aquí solo pasan los de imagen que da un móvil o un ordenador. Se
// mira el principio del fichero y no su nombre ni su tipo: esos los escribe quien lo manda.
//
// Un icono en SVG se sigue pudiendo elegir: el editor lo pinta en el marco y sube un PNG
// (manager/Encuadre.js).
// ============================================================================

const empieza = (b, bytes, desde = 0) => bytes.every((x, i) => b[desde + i] === x);
const letras = (t) => [...t].map((c) => c.charCodeAt(0));

/** @param {Buffer|Uint8Array} b @returns {boolean} PNG, JPG, WebP, GIF o la familia de HEIC y AVIF */
export function esImagenDePixeles(b) {
  if (!b || b.length < 12) return false;
  return empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    || empieza(b, [0xff, 0xd8, 0xff])
    || (empieza(b, letras("RIFF")) && empieza(b, letras("WEBP"), 8))
    || empieza(b, letras("GIF8"))
    || empieza(b, letras("ftyp"), 4);
}
