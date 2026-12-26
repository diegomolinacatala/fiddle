import { appUrl } from "./url";

// ============================================================================
// URLS DE LAS IMÁGENES PÚBLICAS DE UNA TIENDA
// ----------------------------------------------------------------------------
// El pase de Apple lleva sus imágenes DENTRO del .pkpass. Todo lo demás las pide
// por URL: Google Wallet (logo y banda de sellos), el icono de la tarjeta
// instalada en Android y los avisos del navegador. Las sirve /api/imagen/<tipo>.
//
// Llevan `v`, una huella del diseño de la tienda: Google y los navegadores
// cachean las imágenes sin piedad, así que si la tienda cambia de marca o de
// color la URL cambia y se piden de nuevo. Y la banda lleva los sellos en la
// URL: cada sello nuevo es otra imagen, no la misma machacada.
// ============================================================================

export const TIPOS_IMAGEN = ["icono", "insignia", "logo", "ancho", "banda"];

/**
 * Cuando cambia CÓMO se dibuja una banda (no el tema), su huella tiene que cambiar
 * igual o Google sigue con la imagen vieja. Solo las tiendas con esa banda: a las
 * demás no se les pide todo de nuevo. Subir el número al tocar su dibujo.
 */
const REVISION_BANDA = { degradado: 2 }; // 2: el degradado ya no es un velo blanco (14-12-2026)

/** Huella corta del aspecto de la tienda (FNV-1a en base 36). */
export function versionDe(negocio) {
  // `fotoBanda` es la foto ya leída (data URI), puesta al dibujar: la huella de la
  // foto ya va en `tema.fondoFoto`, y unos cientos de KB no pintan nada aquí.
  const { fotoBanda, ...tema } = negocio?.tema || {};
  void fotoBanda;
  const datos = [negocio?.nombre, negocio?.tipo, negocio?.meta, negocio?.tema ? tema : undefined, negocio?.cartillas];
  // Los tipos nuevos: solo si los hay, para no cambiar la huella de las tiendas de siempre.
  if (negocio?.programa) datos.push(negocio.programa, negocio.poster ?? null);
  else if (negocio?.poster) datos.push(negocio.poster); // una cartilla a pantalla completa
  const revision = REVISION_BANDA[tema.banda];
  const s = JSON.stringify(revision ? [...datos, revision] : datos);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function ruta(tipo, negocio, extra = {}) {
  const q = new URLSearchParams({ b: negocio.slug, ...extra, v: versionDe(negocio) });
  return `/api/imagen/${tipo}?${q}`;
}

/** Icono cuadrado. `maskable`: a sangre y con aire, para los iconos adaptables de Android. */
export const rutaIcono = (negocio, lado, { maskable = false } = {}) =>
  ruta("icono", negocio, { t: String(lado), ...(maskable ? { m: "1" } : {}) });

/** Silueta blanca para la barra de estado de Android. */
export const rutaInsignia = (negocio) => ruta("insignia", negocio);

/** Logo para Google Wallet (lo recorta en círculo). */
export const rutaLogo = (negocio) => ruta("logo", negocio);

/** El logo ancho para Google (`wideProgramLogo`), si la tienda tiene uno (lib/logo.js). */
export const rutaLogoAnchoGoogle = (negocio) => ruta("ancho", negocio);

/** Banda de sellos (la misma que la del pase de Apple) en el formato ancho de Google. */
export function rutaBanda(negocio, cliente) {
  if (negocio.tipo === "descuento") return ruta("banda", negocio, { u: (cliente?.premios || 0) > 0 ? "1" : "0" });
  const s = String(Math.min(cliente?.sellos ?? 0, negocio.meta));
  if (!negocio.cartillas) return ruta("banda", negocio, { s });
  const s2 = String(Math.min(cliente?.sellos2 ?? 0, negocio.cartillas[1].meta));
  if (!negocio.cartillas[2]) return ruta("banda", negocio, { s, s2 });
  return ruta("banda", negocio, { s, s2, s3: String(Math.min(cliente?.sellos3 ?? 0, negocio.cartillas[2].meta)) });
}

/** Absoluta: Google Wallet descarga las imágenes desde sus servidores. */
export const absoluta = (rutaRelativa) => `${appUrl()}${rutaRelativa}`;
