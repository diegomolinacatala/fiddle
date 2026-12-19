// URL pública de la app (sin barra final). En local, localhost:3000.
// Va dentro de los pases (QR y webServiceURL), así que en producción debe ser
// la URL HTTPS real del deploy.
export function appUrl() {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

// ============================================================================
// LA DIRECCIÓN DE LA WEB (01-12-2026): www.fiddle.es
// ----------------------------------------------------------------------------
// La web pública (/home, la demo, /alta, /privacidad, /condiciones, llms.txt, sitemap) se enseña
// SIEMPRE en www.fiddle.es (fiddle.es ya salta ahí): una sola dirección para Google y
// los asistentes. NO es appUrl(): esa va dentro de los pases (QR y webServiceURL) y
// un pase instalado no cambia de dirección. Fuera de producción, la de cada entorno.
// ============================================================================
export const WEB_PRODUCCION = "https://www.fiddle.es";

export const esProduccion = () => process.env.VERCEL_ENV === "production";

/** La dirección de la web pública, sin barra final. */
export function urlWeb() {
  return (process.env.WEB_URL?.trim() || (esProduccion() ? WEB_PRODUCCION : appUrl())).replace(/\/+$/, "");
}

/** Las rutas de la web pública: en producción, solo se sirven desde www.fiddle.es. */
const RUTAS_WEB = /^\/(home(\/.*)?|alta|privacidad|condiciones|llms\.txt|sitemap\.xml|robots\.txt|indexnow\.txt)$/;
export const esRutaWeb = (ruta) => RUTAS_WEB.test(ruta);

// ============================================================================
// EL ENLACE DEL MOSTRADOR (QR y NFC), EN www.fiddle.es (10-12-2026)
// ----------------------------------------------------------------------------
// Lo que la tienda imprime o graba (/api/tap?b=<slug>) lleva la dirección de la
// web, no la de Vercel: lo ve el cliente al escanear. Las tiendas que YA tienen
// el suyo impreso o grabado con la de antes siguen con ella (`TAP_EN_APP`): un
// QR pegado en el mostrador no se cambia. Las dos direcciones sirven la misma
// app, así que los dos enlaces funcionan; esto solo decide cuál se ENSEÑA.
// Los pases: su QR y su webServiceURL siguen con appUrl() (un pase instalado no cambia
// de dirección). Los enlaces que TOCA el cliente en el reverso, con urlWeb() (17-12-2026).
// ============================================================================
export const TAP_EN_APP = new Set(["delicanteria"]);

/** El enlace que llevan el QR y el NFC del mostrador de una tienda. */
export function urlTap(slug) {
  const base = TAP_EN_APP.has(slug) ? appUrl() : urlWeb();
  return `${base}/api/tap?b=${encodeURIComponent(slug)}`;
}

// URL que codifica el QR del pase: abre el perfil del cliente en la caja.
export const urlCaja = (serial) => `${appUrl()}/w/${serial}`;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/**
 * Lo contrario de urlCaja: el serial que lleva el QR de una tarjeta, o null si
 * ese QR no es de una tarjeta (el de la carta, el del wifi). Acepta también el
 * serial suelto, que es lo que se pega a mano.
 */
export function serialDeQr(texto) {
  const t = String(texto || "");
  const deUrl = t.match(/\/w\/([0-9a-f-]{36})(?:[/?#]|$)/i);
  if (deUrl && UUID.test(deUrl[1])) return deUrl[1].toLowerCase();
  const suelto = t.match(UUID);
  return suelto ? suelto[0].toLowerCase() : null;
}
