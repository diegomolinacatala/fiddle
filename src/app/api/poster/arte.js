import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { ANCHO, ALTO, ALTO_CABECERA } from "@/lib/poster/medidas";
import { svgArte, svgSinCabecera, svgCabecera } from "@/lib/poster/dibujar";
import { CLAVES_PALETA } from "@/lib/poster/paletas";

// ============================================================================
// EL ARTE DE UNA TARJETA PARA EL NAVEGADOR (servidor)
// ----------------------------------------------------------------------------
// El mismo dibujo que lleva el pase (lib/poster), en WebP y de una pasada: pesa la quinta
// parte que el PNG del pase y dibujarlo cuesta menos que pasar por él. Se recuerda en la
// memoria de la función por LO QUE ENSEÑA (tienda, diseño, cifras), nunca por el serial:
// dos clientes con el mismo saldo son la misma imagen y no hay forma de mezclar las de otros.
//
// Lo que está en una lista nuestra se guarda además fuera (`guardado`). sharp y render.js se
// cargan al dibujar: con el dibujo ya hecho, en una función recién arrancada eran lo que más tardaba.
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

/**
 * Un dibujo que se guarda también FUERA de esta función (la caché de datos de Vercel), por su huella: ni otra
 * función ni otro despliegue vuelven a hacer uno que no ha cambiado (la CDN, en cambio, se vacía con cada uno).
 *
 * SOLO para lo que pide el admin o sale de una lista corta nuestra. En una ruta pública, con algo que se escribe
 * a mano (un nombre, unas cuentas) cualquiera podría llenarla, y lo que se escribe en ella tiene tope al mes.
 * La ruta no puede llevar `dynamic = "force-dynamic"`: con él, Next se la salta.
 * @param {(string|number)[]} deQue  todo lo que decide cómo sale: el SVG, la escala, el fondo…
 * @param {() => Promise<Buffer>} dibujar
 * @returns {Promise<Buffer>}
 */
export function guardado(deQue, dibujar) {
  const huella = createHash("sha256").update(JSON.stringify(deQue)).digest("base64url");
  return recordar(huella, async () => {
    if (!process.env.NEXT_RUNTIME) return dibujar(); // fuera de Next (los tests) no hay caché de datos
    const deFuera = unstable_cache(async () => (await dibujar()).toString("base64"), ["arte-de-tarjeta", huella], { revalidate: false });
    return Buffer.from(await deFuera(), "base64");
  });
}

/**
 * @param {ReturnType<import("@/lib/poster/armar").posterDe>} poster
 * @param {{ fuera?: boolean }} [o]  `fuera`: guardarlo también fuera de esta función (ver `guardado`)
 */
export function webpDe(poster, escala = ESCALA_MOVIL, { fuera = false } = {}) {
  const dibujar = async () => {
    const { artePlano } = await import("@/lib/poster/render");
    return (await artePlano(poster, escala)).webp(CALIDAD).toBuffer();
  };
  return fuera ? guardado(["webp", escala, poster.paleta.fondo, svgArte(poster)], dibujar) : recordar(`${escala}:${poster.clave}:${JSON.stringify(poster.vista)}`, dibujar);
}

/**
 * El mismo dibujo en dos imágenes, para la galería del admin: el arte sin el icono ni el nombre de la tienda
 * (`cabecera: false`) y ellos solos, transparentes (`true`). Al teclear otro nombre cambia la pequeña, que
 * se hace en unos milisegundos, y las treinta y pico grandes se quedan como están, guardadas fuera.
 */
export function webpPorPartes(poster, escala, cabecera) {
  const svg = cabecera ? svgCabecera(poster) : svgSinCabecera(poster), { fondo } = poster.paleta;
  const dibujar = async () => {
    const { rasterizar } = await import("@/lib/poster/render");
    return (cabecera
      ? rasterizar(svg, ANCHO, ALTO_CABECERA, escala).webp({ lossless: true, effort: 1 })
      : rasterizar(svg, ANCHO, ALTO, escala).flatten({ background: fondo }).webp(CALIDAD)).toBuffer();
  };
  if (cabecera) return recordar(`cabecera:${escala}:${svg}`, dibujar); // cuesta menos hacerla que ir a buscarla
  return guardado(["sin cabecera", escala, fondo, svg], dibujar);
}

/** Los seis colores de una tarjeta, para lo que se pinta encima del arte (CaraPoster). */
export const coloresDe = (poster) => Object.fromEntries(CLAVES_PALETA.map((k) => [k, poster.paleta[k]]));
