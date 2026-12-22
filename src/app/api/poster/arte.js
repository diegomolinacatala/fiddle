import sharp from "sharp";
import { ANCHO, ALTO } from "@/lib/poster/medidas";
import { svgArte } from "@/lib/poster/dibujar";
import { CLAVES_PALETA } from "@/lib/poster/paletas";

// ============================================================================
// EL ARTE DE UNA TARJETA PARA EL NAVEGADOR (servidor)
// ----------------------------------------------------------------------------
// El mismo dibujo que lleva el pase (lib/poster), en WebP y de una pasada: pesa la quinta
// parte que el PNG del pase y dibujarlo cuesta menos que pasar por él. Se recuerda en la
// memoria de la función por LO QUE ENSEÑA (tienda, diseño, cifras), nunca por el serial:
// dos clientes con el mismo saldo son la misma imagen y no hay forma de mezclar las de otros.
// ============================================================================

export const ESCALA_MOVIL = 2.5; // nítida a 400 puntos de ancho en un móvil de 3×
export const ESCALA_VISTA = 2; // las vistas previas del panel, a 300 puntos
const MAX_EN_MEMORIA = 120; // unos 5 MB
const dibujados = new Map();

/** @param {ReturnType<import("@/lib/poster/render").posterDe>} poster */
export function webpDe(poster, escala = ESCALA_MOVIL) {
  const clave = `${escala}:${poster.clave}:${JSON.stringify(poster.vista)}`;
  const hecho = dibujados.get(clave);
  if (hecho) return hecho;
  if (dibujados.size >= MAX_EN_MEMORIA) dibujados.delete(dibujados.keys().next().value);
  const p = sharp(Buffer.from(svgArte(poster)), { density: 72 * escala, limitInputPixels: false })
    .resize(Math.round(ANCHO * escala), Math.round(ALTO * escala), { fit: "fill" })
    .flatten({ background: poster.paleta.fondo })
    .webp({ quality: 84, smartSubsample: true })
    .toBuffer();
  p.catch(() => dibujados.delete(clave));
  dibujados.set(clave, p);
  return p;
}

/** Los seis colores de una tarjeta, para lo que se pinta encima del arte (CaraPoster). */
export const coloresDe = (poster) => Object.fromEntries(CLAVES_PALETA.map((k) => [k, poster.paleta[k]]));
