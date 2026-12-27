// ============================================================================
// LOS BOTONES DE LA TARJETA
// ----------------------------------------------------------------------------
// Los dos que iOS 27 pone bajo la tarjeta (`featuredActions`). Los elige la tienda tocando
// los recuadros de debajo de su tarjeta en el editor, y viven en `contacto.botones`.
//
// EL TÍTULO NO SE ESCRIBE, SE ELIGE: Apple solo deja decir el tipo, y el texto y el icono los
// pone el iPhone en su idioma. `titulo` es como lo llamamos nosotros (y como sale en Android).
// Los demás tipos de Apple son de conciertos, vuelos y coches; `place` pide un identificador de
// Apple Maps que la tienda no tiene. Añadir uno = una entrada en TIPOS_DE_BOTON.
// Funciones puras: las usan el pase, Google, la tarjeta web y el editor.
// ============================================================================

export const MAX_BOTONES = 2;
/** El que marca un teléfono; los demás abren un enlace. */
export const LLAMAR = "call";

export const TIPOS_DE_BOTON = {
  bookAppointment: { id: "reservar", titulo: "Reservar", icono: "calendario" },
  order: { id: "pedir", titulo: "Hacer un pedido", icono: "bolsa" },
  shop: { id: "web", titulo: "Comprar online", icono: "tienda" },
  viewOffersRewards: { id: "ofertas", titulo: "Ver ofertas", icono: "regalo" },
  membershipBenefits: { id: "ventajas", titulo: "Ver ventajas", icono: "estrella" },
  viewSchedule: { id: "calendario", titulo: "Ver calendario", icono: "reloj" },
  addToBalance: { id: "saldo", titulo: "Añadir saldo", icono: "cartera" },
  [LLAMAR]: { id: "llamar", titulo: "Llamar", icono: "telefono" },
};
export const TIPOS_DE_ENLACE = Object.keys(TIPOS_DE_BOTON).filter((t) => t !== LLAMAR);

const esTipo = (tipo) => typeof tipo === "string" && Object.hasOwn(TIPOS_DE_BOTON, tipo);

/** A dónde va al tocarlo: `tel:` o la dirección. */
export const uriDeBoton = ({ tipo, destino }) => (tipo === LLAMAR ? `tel:${destino.replace(/\s/g, "")}` : destino);

/** Lo que se lee del destino: el teléfono, o solo la web a la que va (las direcciones son largas). */
export function destinoLegible({ tipo, destino }) {
  if (tipo === LLAMAR) return destino;
  try { return new URL(destino).hostname.replace(/^www\./, ""); } catch { return destino; }
}

/** "+34 600 00 00 00": solo lo que se marca. null si no vale. */
export function telefonoLimpio(texto) {
  const tel = String(texto ?? "").trim();
  const cifras = tel.replace(/\D/g, "").length;
  return /^\+?[0-9 ]{6,20}$/.test(tel) && cifras >= 6 && cifras <= 15 ? tel.replace(/\s+/g, " ") : null;
}

const MAX_ENLACE = 300;
// Lo que el navegador deja pasar y el firmador del pase no: con uno de estos, el pase entero falla.
const RAROS = /[{}|\\^`[\]]|%(?![0-9a-f]{2})/gi;

/** "latienda.es" -> "https://latienda.es". Solo http(s) y con un dominio de verdad. */
export function urlDeWeb(texto, max = MAX_ENLACE) {
  if (texto.length > max) return null;
  const conEsquema = /^https?:\/\//i.test(texto) ? texto : `https://${texto}`;
  try {
    const u = new URL(conEsquema);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.toString().replace(/\/$/, "").replace(RAROS, encodeURIComponent);
  } catch {
    return null;
  }
}

/** Un botón limpio, o null si aún no está completo. */
export function botonLimpio(b) {
  if (!b || !esTipo(b.tipo) || typeof b.destino !== "string" || !b.destino.trim()) return null;
  const destino = b.tipo === LLAMAR ? telefonoLimpio(b.destino) : urlDeWeb(b.destino.trim());
  return destino ? { tipo: b.tipo, destino } : null;
}

/**
 * Los botones que escribe la tienda, limpios. Uno sin destino es un recuadro vacío y no cuenta.
 * @returns {{botones: {tipo:string, destino:string}[]} | {error:string}}
 */
export function normalizarBotones(entrada) {
  if (!Array.isArray(entrada) || entrada.length > MAX_BOTONES) return { error: "Botones no válidos" };
  const botones = [];
  for (const b of entrada) {
    if (!b || typeof b.destino !== "string" || !b.destino.trim()) continue;
    if (!esTipo(b.tipo)) return { error: "Botón no válido" };
    const limpio = botonLimpio(b);
    if (!limpio) return { error: b.tipo === LLAMAR ? "El teléfono del botón no es válido: solo números, espacios y + delante" : "El enlace del botón no es válido (por ejemplo: latienda.es/reservas)" };
    botones.push(limpio);
  }
  return { botones };
}

/**
 * Los botones que lleva la tarjeta. Si la tienda no ha tocado los recuadros, una a pantalla
 * completa trae los de su contacto (llamar y la web) y la clásica, ninguno: a nadie le
 * aparecen botones que no ha pedido.
 */
export function botonesDe(contacto, entera) {
  if (contacto?.botones) return contacto.botones;
  if (!entera) return [];
  return [{ tipo: LLAMAR, destino: contacto?.telefono }, { tipo: "shop", destino: contacto?.web }].map(botonLimpio).filter(Boolean);
}

/** Un recuadro por rellenar. */
export const VACIO = { tipo: "bookAppointment", destino: "" };
/** Los dos recuadros del editor: los botones que hay y, lo que falte, vacío. */
export function recuadros(contacto, entera) {
  const hay = botonesDe(contacto, entera);
  return Array.from({ length: MAX_BOTONES }, (_, i) => hay[i] || VACIO);
}

/** Cómo está un recuadro: "vacio", "mal" (a medio escribir) o "listo". */
export const estadoDeRecuadro = (b) => (!b.destino.trim() ? "vacio" : botonLimpio(b) ? "listo" : "mal");
