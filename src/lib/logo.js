// ============================================================================
// EL LOGO DE LA TIENDA: DIBUJO O IMAGEN PROPIA
// ----------------------------------------------------------------------------
// Por defecto el logo es una de las marcas dibujadas (lib/apple/dibujo.js). La
// tienda puede subir su propia imagen (Editar tarjeta → Logo → "Tu imagen"):
// entonces `tema.logoImagen = { id, b, opaco }` y el logo de todas partes (el
// pase de Apple, el círculo de Google, el icono de la app, la cabecera del
// manager) sale de esa imagen. Los SELLOS siguen siendo el dibujo: una foto
// dentro de cada casilla no se lee.
//
//   id     huella del contenido (sha-256 cortado): la URL cambia si cambia la imagen
//   b      la tienda (el slug), para poder armar la URL solo con el tema
//   opaco  sin transparencias: se puede recortar a sangre (círculo, cuadrado);
//          con transparencias va centrada sobre el fondo de la tarjeta
//
// LOGO ANCHO (02-12-2026): un logo con letras («latterreta», el nombre en su
// letra) no cabe en un cuadrado. Apple deja arriba a la izquierda hasta 160 × 50
// puntos y Google tiene su `wideProgramLogo`, así que la tienda puede subir uno
// a lo ancho: `tema.logoAncho = { id, b, ancho }` (ancho = proporción, de 1,06 a
// 3,2). Va SOLO en la cabecera (la de Apple, sin el nombre al lado: el logo ya lo
// dice, y la de Google, en vez del círculo y el nombre). Lo cuadrado (el círculo
// de Google en la lista, el icono de los avisos, el de la app) sigue saliendo de
// `logoImagen` o del dibujo: un logo ancho ahí sería una raya.
//
// Puro y sin dependencias: lo usan el navegador, el servidor y la validación.
// ============================================================================

export const LOGO_MIN = 256;   // lado mínimo de la imagen que se sube, en píxeles
export const LOGO_LADO = 1024; // la que se guarda: cuadrada, de este lado
export const TAMS_LOGO = [64, 128, 256, 512, 1024];
export const ANCHO_MAX = 160 / 50; // lo más ancho que pinta Apple arriba a la izquierda
export const ANCHO_MIN = 1.06;     // menos que esto, es cuadrado

const ID = /^[0-9a-f]{16,64}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{1,30}$/;

/** El logo de imagen de un tema, limpio, o null si no tiene (o no vale). */
export function logoImagenDe(tema) {
  const l = tema?.logoImagen;
  if (!l || typeof l !== "object" || !ID.test(String(l.id)) || !SLUG.test(String(l.b))) return null;
  return { id: l.id, b: l.b, opaco: l.opaco === true };
}

/** El logo ancho de un tema, limpio, o null si no tiene (o no vale). */
export function logoAnchoDe(tema) {
  const l = tema?.logoAncho;
  if (!l || typeof l !== "object" || !ID.test(String(l.id)) || !SLUG.test(String(l.b))) return null;
  const ancho = Number(l.ancho);
  if (!(ancho >= ANCHO_MIN && ancho <= ANCHO_MAX)) return null;
  return { id: l.id, b: l.b, ancho: Math.round(ancho * 100) / 100 };
}

/** Lo que llega del editor para el logo ancho: válido, null para quitarlo, o undefined si no se toca. */
export function validarLogoAncho(v) {
  if (v === null) return null;
  if (v === undefined) return undefined;
  return logoAnchoDe({ logoAncho: v }) ?? undefined;
}

/**
 * El logo de la cabecera (arriba a la izquierda) en puntos, con `alto` de alto:
 * {ancho, alto}. Cuadrado si no hay logo ancho.
 */
export function tamCabecera(tema, alto) {
  const l = logoAnchoDe(tema);
  return { ancho: Math.round(alto * (l ? l.ancho : 1) * 100) / 100, alto };
}

/** URL del logo ancho, `tam` de ANCHO. */
export function rutaLogoAncho(tema, tam = 512) {
  const l = logoAnchoDe(tema);
  return l ? `/api/logo?b=${l.b}&v=${l.id}&t=${tamLogo(tam)}` : null;
}

/** Lo que llega del editor: un logo válido, null para quitarlo, o undefined si no se toca. */
export function validarLogoImagen(v) {
  if (v === null) return null;
  if (v === undefined) return undefined;
  return logoImagenDe({ logoImagen: v }) ?? undefined;
}

/** El tamaño servido más cercano por arriba a lo que se pide (la URL canónica). */
export const tamLogo = (t) => TAMS_LOGO.find((x) => x >= t) ?? TAMS_LOGO.at(-1);

/** URL de la imagen, `tam` de ANCHO (redondeado a los que se sirven; la cuadrada, de lado). */
export function rutaLogoImagen(tema, tam = 256) {
  const l = logoImagenDe(tema);
  return l ? `/api/logo?b=${l.b}&v=${l.id}&t=${tamLogo(tam)}` : null;
}
