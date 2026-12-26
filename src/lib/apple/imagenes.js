import sharp from "sharp";
import { conPosterClasico } from "../poster/clasicas";
import { TAM, svgIcono, svgLogo, stripDelPase, temaDelPase, svgBandaOpaca } from "./dibujo";
import { versionDe } from "../rutasImagen";
import { bufferDeLogo, bufferDeLogoAncho, componerLogo, componerLogoAncho } from "../logoImagen";
import { logoImagenDe, logoAnchoDe } from "../logo";
import { conFotoBanda } from "../propiosServidor";
import { conPrograma } from "../tipos/motor";

// ============================================================================
// APPLE WALLET — imágenes del pase (icon, logo, strip)
// ----------------------------------------------------------------------------
// El DIBUJO vive en `dibujo.js` (SVG puro, sin dependencias). Aquí solo se
// rasteriza con sharp y se cachea: nada que empaquetar ni leer de disco (en
// Vercel `public/` no está dentro de las funciones).
//
// La STRIP (banda bajo la cabecera) es dinámica: dibuja la cartilla con los
// sellos conseguidos. Cada sello nuevo = imagen nueva en el pase actualizado.
//
// Los tipos nuevos (lib/tipos) llevan además el arte a pantalla completa. Sale de su
// diseño (lib/poster), que arrastra 600 KB de letras: se carga solo si hace falta, para
// que firmar una cartilla de puntos cueste lo mismo que antes.
// ============================================================================

// La rejilla se re-exporta porque es parte del contrato del pase (y va testeada).
export { rejillaSellos } from "./dibujo";

async function png(svgTexto, w, h) {
  return sharp(Buffer.from(svgTexto)).resize(w, h).png().toBuffer();
}

// Genera @1x, @2x y @3x a partir de un SVG dibujado a @3x.
async function escalas(nombre, svgTexto, w, h) {
  const [x1, x2, x3] = await Promise.all([png(svgTexto, w, h), png(svgTexto, w * 2, h * 2), png(svgTexto, w * 3, h * 3)]);
  return { [`${nombre}.png`]: x1, [`${nombre}@2x.png`]: x2, [`${nombre}@3x.png`]: x3 };
}

const cacheFijas = new Map(); // slug -> Promise<{icon*, logo*}>
const cacheStrips = new Map(); // clave -> Promise<{strip*}>
const MAX_STRIPS = 300;

// Cachea la promesa; si falla, la saca de la caché para reintentar la próxima vez.
// Al usarla se reinserta al final, así el Map queda ordenado por último uso (LRU).
function cachear(cache, clave, crear) {
  const existente = cache.get(clave);
  if (existente) {
    cache.delete(clave);
    cache.set(clave, existente);
    return existente;
  }
  const p = crear();
  p.catch(() => cache.delete(clave));
  cache.set(clave, p);
  return p;
}

// La clave lleva la HUELLA del diseño (marca, colores, logo…): antes era solo
// la tienda, y tras cambiar el logo esta instancia seguía firmando el viejo.
// `tinta`: el color del dibujo en un tipo nuevo. Su pase va sobre el fondo del diseño, no
// sobre el de la tienda: con el color de siempre, un logo verde se perdía en el verde oscuro.
function fijas(negocio, tinta = null) {
  const t = negocio.tema;
  return cachear(cacheFijas, `${negocio.slug}:${versionDe(negocio)}${tinta ? `:${tinta}` : ""}`, async () => {
    const [cuadradas, ancho] = await Promise.all([cuadradasDe(t, tinta), logoAnchoDelPase(t)]);
    return { ...cuadradas, ...ancho };
  });
}

/**
 * El logo ancho (lib/logo.js), a 50 puntos de alto y su ancho (160 como mucho):
 * sustituye al cuadrado arriba a la izquierda. El icono sigue siendo el cuadrado.
 */
async function logoAnchoDelPase(t) {
  const l = logoAnchoDe(t);
  const buffer = l ? await bufferDeLogoAncho(t) : null;
  if (!buffer) return {};
  const ancho = Math.round(TAM.logo * l.ancho);
  const [l1, l2, l3] = await Promise.all([1, 2, 3].map((k) => componerLogoAncho(buffer, ancho * k, TAM.logo * k)));
  return { "logo.png": l1, "logo@2x.png": l2, "logo@3x.png": l3 };
}

/** El icono y el logo cuadrado: el dibujo o la imagen propia. */
async function cuadradasDe(t, tinta = null) {
  const logo = logoImagenDe(t);
  const buffer = logo ? await bufferDeLogo(t) : null;
  if (!buffer) {
    const partes = await Promise.all([
      escalas("icon", svgIcono(t), TAM.icon, TAM.icon),
      escalas("logo", svgLogo(tinta ? { ...t, accent: tinta } : temaDelPase(t)), TAM.logo, TAM.logo),
    ]);
    return Object.assign({}, ...partes);
  }
  // Con imagen propia: el logo, tal cual y con algo de esquina si es cuadrada
  // y opaca (como un icono); el icono (avisos), sobre el fondo de la tarjeta.
  const de = (lado, opciones) => componerLogo(buffer, lado, { opaco: logo.opaco, ...opciones });
  const [l1, l2, l3, i1, i2, i3] = await Promise.all([
    ...[1, 2, 3].map((k) => de(TAM.logo * k, { escala: 1, sangre: true, radio: logo.opaco ? TAM.logo * k * 0.18 : 0 })),
    ...[1, 2, 3].map((k) => de(TAM.icon * k, { fondo: t.cardBg, escala: 0.84, sangre: true })),
  ]);
  return {
    "logo.png": l1, "logo@2x.png": l2, "logo@3x.png": l3,
    "icon.png": i1, "icon@2x.png": i2, "icon@3x.png": i3,
  };
}

function strip(negocio, cliente, estado) {
  const esCupon = negocio.tipo === "descuento";
  const usado = (cliente.premios || 0) > 0;
  const sellos = Math.min(cliente.sellos, negocio.meta);
  // Con varias cartillas la banda depende de todas las cuentas (y de sus metas).
  // Y de los premios guardados: la banda de dos que se llenan los dibuja bajo cada cuenta.
  const segunda = negocio.cartillas
    ? `:${negocio.cartillas[1].meta}:${cliente.sellos2 || 0}:g${cliente.guardados || 0}-${cliente.guardados2 || 0}`
      + (negocio.cartillas[2] ? `:${negocio.cartillas[2].meta}:${cliente.sellos3 || 0}:g${cliente.guardados3 || 0}` : "")
    : "";
  // La línea de abierto/cerrado también es parte del dibujo: otra frase, otra imagen.
  const linea = estado && !esCupon ? `:${estado.abierta ? 1 : 0}${estado.texto}` : "";
  // La huella del diseño, también: otro modo u otro color es otra banda.
  const diseno = versionDe(negocio);
  const clave = esCupon ? `${negocio.slug}:${diseno}:cupon:${usado}` : `${negocio.slug}:${diseno}:${negocio.meta}:${sellos}${segunda}${linea}`;
  if (!cacheStrips.has(clave) && cacheStrips.size >= MAX_STRIPS) {
    cacheStrips.delete(cacheStrips.keys().next().value); // la menos usada recientemente
  }
  return cachear(cacheStrips, clave, async () => {
    const [w, h] = esCupon ? TAM.strip.coupon : TAM.strip.storeCard;
    // La foto de la banda, si la lleva, leída del almacén (la clave ya lleva su huella).
    const conFoto = await conFotoBanda(negocio);
    // Opaca, sobre el mismo color de la tarjeta: las bandas «clara», «degradado» y «rayas»
    // son translúcidas y hasta iOS 17 Wallet las pintaba sobre `backgroundColor`, pero
    // iOS 27 pone debajo una capa clara y salían blanquecinas (14-12-2026). Con el fondo
    // dentro del PNG se ve igual en todos.
    return escalas("strip", svgBandaOpaca(stripDelPase(conFoto, cliente, { estado }).svg, negocio.tema?.cardBg), w, h);
  });
}

const MAX_POSTERS = 40;
const cachePosters = new Map(); // clave -> Promise<{strip*, artwork*}>

/**
 * El dibujo a pantalla completa (lib/poster/render.js): el de un tipo nuevo, o el de una cartilla
 * de siempre cuya tienda lo eligió. null en las demás.
 * Una tarjeta borrada o pasada a otra ya no tiene estado, y el de partida enseñaría un saldo
 * de bienvenida que no existe: va solo el fondo, sin cifra.
 */
export async function posterDelPase(cliente, negocio) {
  if (!conPrograma(negocio) && !conPosterClasico(negocio)) return null;
  const { posterDe } = await import("../poster/render");
  const poster = posterDe(cliente, negocio);
  return cliente.borrado_en || cliente.fusionado_en
    ? { ...poster, frente: () => "", clave: `${poster.clave}:anulada` }
    : poster;
}

/**
 * La banda de respaldo y el arte. La clave lleva la VISTA entera (lo que de verdad se
 * dibuja): con otra cosa en la clave, un cliente vería el saldo de otro.
 */
function delPoster(poster) {
  const clave = `${poster.clave}:${JSON.stringify(poster.vista)}`;
  if (!cachePosters.has(clave) && cachePosters.size >= MAX_POSTERS) cachePosters.delete(cachePosters.keys().next().value);
  return cachear(cachePosters, clave, async () => {
    const { imagenesDeLaBanda, imagenesDelArte } = await import("../poster/render");
    // Una detrás de otra: las dos a la vez son dos lienzos de 1074×1344 en memoria.
    return { ...(await imagenesDeLaBanda(poster, TAM.strip.storeCard)), ...(await imagenesDelArte(poster)) };
  });
}

/**
 * El logo del póster (30 puntos de alto), TRANSPARENTE a propósito: el dibujo y el nombre de
 * la tienda ya van pintados en el arte, en ese mismo sitio y con la letra de cada diseño, y
 * el logo de Wallet caería encima.
 */
let logoDelPoster = null;
function logoVacio() {
  logoDelPoster ??= Promise.all([1, 2, 3].map((k) =>
    sharp({ create: { width: 30 * k, height: 30 * k, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer()))
    .then(([x1, x2, x3]) => ({ "primaryLogo.png": x1, "primaryLogo@2x.png": x2, "primaryLogo@3x.png": x3 }));
  return logoDelPoster;
}

/**
 * El logo de la tarjeta de respaldo (iOS 26 y anteriores) cuando va a pantalla completa: el dibujo con
 * el nombre al lado, en una o dos líneas. El nombre no puede ir como `logoText`: es del pase entero y
 * en iOS 27 caía encima del que ya lleva el arte. El póster no enseña este logo.
 */
async function logoConNombre(negocio, tinta, logo) {
  const { dibujarTexto, anchoDe, lineasDe } = await import("../poster/texto");
  const [w, h] = [160, TAM.logo], x = h + 6, cabe = w - x, fuente = "sansGruesa", nombre = negocio.nombre;
  const una = Math.min(17, cabe / anchoDe(nombre, { fuente, tam: 1 }));
  const lineas = una >= 13 ? [nombre] : lineasDe(nombre, { fuente, tam: 12.5, ancho: cabe, max: 2 }), tam = una >= 13 ? una : 12.5;
  const letras = lineas.map((l, i) => dibujarTexto(l, { x, y: h / 2 + (i - (lineas.length - 1) / 2) * tam * 1.2, base: "centro", tam, fuente, color: tinta, ancho: cabe })).join("");
  const hechas = await Promise.all([1, 2, 3].map(async (k) => sharp(await png(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="0 0 ${w} ${h}">${letras}</svg>`, w * k, h * k))
    .composite([{ input: logo[k - 1], left: 0, top: 0 }]).png().toBuffer()));
  return { "logo.png": hechas[0], "logo@2x.png": hechas[1], "logo@3x.png": hechas[2] };
}
const cacheNombres = new Map(); // como cacheFijas: la clave lleva la huella y la tinta

/**
 * Todas las imágenes del pase, como { "icon.png": Buffer, ... }.
 * `poster`: el de posterDelPase, si quien llama ya lo tiene (firmar.js, por los colores).
 * @returns {Promise<Record<string, Buffer>>}
 */
export async function imagenesDelPase(negocio, cliente, { estado = null, poster = null } = {}) {
  if (conPrograma(negocio) || conPosterClasico(negocio)) {
    const p = poster || await posterDelPase(cliente, negocio);
    const tinta = p.paleta.tinta, [base, ...partes] = await Promise.all([fijas(negocio, tinta), logoVacio(), delPoster(p)]);
    const logo = logoAnchoDe(negocio.tema) ? {} : await cachear(cacheNombres, `${negocio.slug}:${versionDe(negocio)}:${tinta}:${negocio.nombre}`,
      () => logoConNombre(negocio, tinta, [base["logo.png"], base["logo@2x.png"], base["logo@3x.png"]]));
    return Object.assign({}, base, ...partes, logo);
  }
  const [a, b] = await Promise.all([fijas(negocio), strip(negocio, cliente, estado)]);
  return { ...a, ...b };
}
