import sharp from "sharp";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { ANCHO, ALTO, ALTO_CABECERA } from "@/lib/poster/medidas";
import { svgSinCabecera, svgCabecera } from "@/lib/poster/dibujar";
import { artePlano, rasterizar } from "@/lib/poster/render";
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
const CALIDAD = { quality: 84, smartSubsample: true };

function recordar(clave, crear) {
  const hecho = dibujados.get(clave);
  // Al usarla pasa al final: la que se tira es la que lleva más tiempo sin pedirse.
  if (hecho) { dibujados.delete(clave); dibujados.set(clave, hecho); return hecho; }
  if (dibujados.size >= MAX_EN_MEMORIA) dibujados.delete(dibujados.keys().next().value);
  const p = crear();
  p.catch(() => dibujados.delete(clave));
  dibujados.set(clave, p);
  return p;
}

/** @param {ReturnType<import("@/lib/poster/render").posterDe>} poster */
export const webpDe = (poster, escala = ESCALA_MOVIL) =>
  recordar(`${escala}:${poster.clave}:${JSON.stringify(poster.vista)}`, async () => (await artePlano(poster, escala)).webp(CALIDAD).toBuffer());

/**
 * El mismo dibujo en dos imágenes, para la galería del admin: el arte sin el icono ni el nombre de la tienda
 * (`cabecera: false`) y ellos solos, transparentes (`true`). Al teclear otro nombre cambia la pequeña, que
 * se hace en unos milisegundos, y las treinta y pico grandes se quedan como están.
 *
 * Se guardan también FUERA de esta función (la caché de datos de Vercel), por el propio dibujo: ni otra
 * función ni otro despliegue vuelven a hacer uno que no ha cambiado. Solo para lo que pide el admin: en
 * una ruta pública, cualquiera podría llenarla.
 */
export function webpPorPartes(poster, escala, cabecera) {
  const svg = cabecera ? svgCabecera(poster) : svgSinCabecera(poster), { fondo } = poster.paleta;
  const huella = createHash("sha256").update(`${escala}:${fondo}:${svg}`).digest("base64url");
  const dibujar = async () => (cabecera
    ? rasterizar(svg, ANCHO, ALTO_CABECERA, escala).webp({ lossless: true, effort: 1 })
    : rasterizar(svg, ANCHO, ALTO, escala).flatten({ background: fondo }).webp(CALIDAD)).toBuffer();
  return recordar(huella, async () => {
    if (cabecera) return dibujar(); // cuesta menos hacerla que ir a buscarla
    const guardada = unstable_cache(async () => (await dibujar()).toString("base64"), ["arte-de-tarjeta", huella], { revalidate: false });
    // Fuera de Next (los tests) no hay caché de datos: se dibuja y ya.
    return process.env.NEXT_RUNTIME ? Buffer.from(await guardada(), "base64") : dibujar();
  });
}

/** Los seis colores de una tarjeta, para lo que se pinta encima del arte (CaraPoster). */
export const coloresDe = (poster) => Object.fromEntries(CLAVES_PALETA.map((k) => [k, poster.paleta[k]]));
