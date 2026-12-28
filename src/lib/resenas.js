// ============================================================================
// PEDIR UNA RESEÑA EN GOOGLE (docs/RESENAS-Y-AMIGOS.md)
// ----------------------------------------------------------------------------
// Es una meta más de Avisos → Automáticos (`resena`, lib/metasAvisos.js): a quien ya ha
// venido tres veces, un rato después de irse, UNA vez en la vida. El enlace es el que da
// Google en el Perfil de Empresa de la tienda («Leer reseñas → Consigue más reseñas»), vive
// en `contacto.resena` y sale en la información de la tarjeta de todos, se les pida o no.
//
// LO QUE GOOGLE NO DEJA (support.google.com/contributionpolicy/answer/7400114, mirado el
// 28-12-2026), y por eso no se puede hacer aquí:
//   - dar algo a cambio de una reseña (`pideMal` no deja escribirlo en el aviso);
//   - pedirla solo a los contentos: va a todo el que cumple las tres visitas, sin preguntar
//     antes qué tal;
//   - pedirla dentro del local: el aviso espera RESENA.trasHoras desde la visita.
//
// Funciones puras: las usan el pase, el servidor y las pantallas.
// ============================================================================

/** Visitas hechas, horas tras la última antes de pedirla, y días en que aún viene a cuento. */
export const RESENA = { visitas: 3, trasHoras: 2, hastaDias: 14, alDia: 20 };

export const TEXTO_RESENA = "Déjanos una reseña";
const MAX_ENLACE = 500;

/** El dominio de Google de cualquier país: google.es, google.com, google.co.uk… */
const GOOGLE = /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/;
const LETRAS = /^[\w.-]{3,120}$/;

export const ERROR_RESENA = "Ese no es un enlace de reseñas de Google. Cópialo de tu Perfil de Empresa: Leer reseñas → Consigue más reseñas → Copiar (empieza por g.page/r/…).";

/**
 * El enlace que pega la tienda, limpio y montado de nuevo, o null si no lleva a la ficha de
 * un local en Google. Estricto a propósito: sale en la tarjeta de todos sus clientes, y un
 * dominio de Google no basta. `google.com/url?q=` manda a cualquier web, y un enlace de
 * share.google o g.co también puede llevar a donde sea sin que se vea.
 */
export function enlaceDeResena(texto) {
  const t = String(texto ?? "").trim();
  if (!t || t.length > MAX_ENLACE || /\s/.test(t)) return null;
  let u;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const casa = u.hostname, tramos = u.pathname.split("/").filter(Boolean);

  // El que da Google hoy: g.page/r/<ficha>/review. Los cortos de antes, g.page/<nombre>/review, siguen vivos.
  if (casa === "g.page") {
    if (tramos.at(-1) === "review") tramos.pop();
    const ficha = tramos[0] === "r" ? tramos.slice(1) : tramos;
    return ficha.length === 1 && LETRAS.test(ficha[0]) ? `https://g.page/${tramos.join("/")}/review` : null;
  }
  // El de siempre con el identificador del sitio.
  if (casa === "search.google.com") {
    const sitio = u.searchParams.get("placeid");
    return u.pathname === "/local/writereview" && LETRAS.test(sitio || "") ? `https://search.google.com/local/writereview?placeid=${sitio}` : null;
  }
  // «Compartir» en Google Maps: abre la ficha del local, con su botón de escribir una reseña.
  if (casa === "maps.app.goo.gl") return tramos.length === 1 && LETRAS.test(tramos[0]) ? `https://maps.app.goo.gl/${tramos[0]}` : null;
  if (GOOGLE.test(casa)) {
    const cid = u.searchParams.get("cid");
    if (/^\d{5,25}$/.test(cid || "") && (casa.startsWith("maps.") ? tramos.length === 0 || tramos[0] === "maps" : tramos[0] === "maps")) return `https://www.google.com/maps?cid=${cid}`;
    // La dirección larga de Maps: todo lo que dice cuál es el sitio va en la ruta; lo de detrás de «?» sobra.
    if (tramos[0] === "maps" && tramos[1] === "place" && tramos.length > 2) return `https://${casa}${u.pathname}`.replace(/[{}|\\^`[\]]|%(?![0-9a-f]{2})/gi, encodeURIComponent);
  }
  return null;
}

/** Lo que se lee del enlace en las pantallas del dueño: sin «https://» y cortado. */
export function resenaLegible(url) {
  const t = String(url || "").replace(/^https:\/\/(www\.)?/, "");
  return t.length > 44 ? `${t.slice(0, 43)}…` : t;
}

const A_CAMBIO = /gratis|regal|descuent|premi|punto|invitamos a (un|una|el|la|tu)\b|sorte|a cambio|\d\s*%|si_cerca|faltan/i;
const LA_NOTA = /(5|cinco)\s*(estrellas|★)|★{2,}|⭐{2,}|buena rese|reseña positiva|si te (ha gustado|gusta)|si est[aá]s content/i;

/**
 * Qué tiene de malo el texto con el que se pide una reseña, o null. Google quita las reseñas
 * (y puede cerrar la ficha) si se da algo por ellas o se pide la nota o solo a los contentos:
 * mejor decírselo aquí al dueño que dejarle hacerlo.
 */
export function pideMal(texto) {
  const t = String(texto || "");
  if (A_CAMBIO.test(t)) return "Google no deja dar ni prometer nada por una reseña: quita lo del regalo, los puntos o el premio.";
  if (LA_NOTA.test(t)) return "Google no deja pedir la nota ni pedírsela solo a quien está contento: pide una reseña y ya está.";
  return null;
}
