// ============================================================================
// CONTACTO DE LA TIENDA (reverso de la tarjeta)
// ----------------------------------------------------------------------------
// Teléfono, web, Instagram y los botones de la tarjeta (lib/botones.js): lo que el cliente
// busca al darle la vuelta. Se escribe en el editor del manager (el enlace de las reseñas de
// Google, en Avisos: lib/resenas.js) y sale en los dos sitios:
//   Apple   backFields, con enlace (attributedValue) que iOS deja tocar. Los botones, además,
//           van bajo la tarjeta en iOS 27 (accionesDestacadas, apple/pase.js)
//   Google  linksModuleData de la clase: botones de "Llamar", "Web"…
// La tarjeta web solo enseña los botones (p/[serial]/Acciones.js).
// Funciones puras: las usan el pase, el objeto de Google y la vista previa.
// ============================================================================

import { LLAMAR, TIPOS_DE_BOTON, destinoLegible, normalizarBotones, telefonoLimpio, uriDeBoton, urlDeWeb } from "./botones";
import { ERROR_RESENA, TEXTO_RESENA, enlaceDeResena } from "./resenas";

const MAX_WEB = 120;

/**
 * Lo que escribe el manager, limpio. Vacío = no se pone.
 * @returns {{contacto: {telefono?:string, web?:string, instagram?:string, resena?:string, botones?:{tipo:string, destino:string}[]} | null} | {error:string}}
 */
export function normalizarContacto(entrada) {
  if (entrada === null || entrada === undefined) return { contacto: null };
  if (typeof entrada !== "object") return { error: "Contacto no válido" };
  const out = {};

  const tel = typeof entrada.telefono === "string" ? entrada.telefono.trim() : "";
  if (tel) {
    const limpio = telefonoLimpio(tel);
    if (!limpio) return { error: "Teléfono no válido: solo números, espacios y + delante" };
    out.telefono = limpio;
  }

  const web = typeof entrada.web === "string" ? entrada.web.trim() : "";
  if (web) {
    const url = urlDeWeb(web, MAX_WEB);
    if (!url) return { error: "Web no válida (por ejemplo: latienda.es)" };
    out.web = url;
  }

  const ig = typeof entrada.instagram === "string" ? entrada.instagram.trim() : "";
  if (ig) {
    // Vale "@tienda", "tienda" o el enlace entero: se queda el usuario.
    const usuario = ig.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/\/.*$/, "");
    if (!/^[A-Za-z0-9._]{1,30}$/.test(usuario)) return { error: "Instagram no válido: el usuario, como @latienda" };
    out.instagram = usuario;
  }

  if (typeof entrada.resena === "string" && entrada.resena.trim()) {
    const enlace = enlaceDeResena(entrada.resena);
    if (!enlace) return { error: ERROR_RESENA };
    out.resena = enlace;
  }

  // Hasta el 27-12-2026 solo había un «enlace para reservar», con el de llamar al lado.
  const deAntes = entrada.reservas ? [{ tipo: "bookAppointment", destino: entrada.reservas }, { tipo: LLAMAR, destino: out.telefono || "" }] : null;
  const puestos = entrada.botones ?? deAntes;
  if (puestos) {
    const { botones, error } = normalizarBotones(puestos);
    if (error) return { error };
    out.botones = botones; // vacía también cuenta: la tienda ha dicho que ninguno
  }

  return { contacto: Object.keys(out).length ? out : null };
}

/** La web sin "https://" ni "www.": como se lee en voz alta. */
export const webLegible = (url) => String(url).replace(/^https?:\/\/(www\.)?/i, "");

/** El contacto como TEXTO de los campos del editor. Un dato nuevo va también aquí: lo que falte se borra al guardar. */
export const contactoEditable = (c) => ({
  telefono: c?.telefono || "",
  web: c?.web ? c.web.replace(/^https?:\/\//i, "") : "",
  instagram: c?.instagram ? `@${c.instagram}` : "",
  resena: c?.resena || "",
  // null: nadie ha tocado los recuadros, y la tarjeta lleva los de partida (botonesDe).
  botones: c?.botones?.map((b) => ({ ...b, destino: b.destino.replace(/^https:\/\//i, "") })) ?? null,
});

/**
 * Los enlaces del contacto, en el orden en que salen en la tarjeta. `boton`: lo que dice
 * entero el botón de Google, si no es «Etiqueta: texto».
 * @returns {{id:string, etiqueta:string, texto:string, uri:string, boton?:string}[]}
 */
export function enlacesDeContacto(contacto) {
  if (!contacto) return [];
  const out = [];
  if (contacto.telefono) out.push({ id: "telefono", etiqueta: "Teléfono", texto: contacto.telefono, uri: `tel:${contacto.telefono.replace(/\s/g, "")}` });
  if (contacto.web) out.push({ id: "web", etiqueta: "Web", texto: webLegible(contacto.web), uri: contacto.web });
  if (contacto.instagram) out.push({ id: "instagram", etiqueta: "Instagram", texto: `@${contacto.instagram}`, uri: `https://instagram.com/${contacto.instagram}` });
  if (contacto.resena) out.push({ id: "resena", etiqueta: "Reseñas de Google", texto: TEXTO_RESENA, uri: contacto.resena, boton: `${TEXTO_RESENA} en Google` });
  // Los botones, los primeros. El que repite el teléfono o la web de abajo no sale dos veces.
  const ya = new Set(out.map((e) => e.uri));
  const botones = (contacto.botones || []).map((b, i) => {
    const { titulo } = TIPOS_DE_BOTON[b.tipo];
    return { id: `boton${i + 1}`, etiqueta: titulo, texto: destinoLegible(b), boton: titulo, uri: uriDeBoton(b) };
  });
  return [...botones.filter((e) => !ya.has(e.uri)), ...out];
}
