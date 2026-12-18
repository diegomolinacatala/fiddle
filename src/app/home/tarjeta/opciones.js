import { ejemplo, CAFETERIA } from "../demo";
import { regaloValido } from "@/lib/regalo";

// ============================================================================
// LO QUE SE PUEDE ELEGIR EN «DISEÑA TU TARJETA» (/home/tarjeta)
// ----------------------------------------------------------------------------
// Un probador para quien aún no es cliente: se empieza por una PLANTILLA (cuántos
// premios y cómo se cuentan los puntos, de un toque) con el color al lado, y luego se
// le cambia el icono y lo demás.
// El nombre de la cafetería va al final: primero se juega. No es el editor del manager.
//
// La tarjeta se arma con `ejemplo()` de demo.js, que compone una tienda como una
// de verdad y la pinta con las funciones del pase: lo que se ve aquí es lo que
// saldría en el Wallet, no una maqueta. Puro y sin nada del servidor: lo usa el
// navegador en cada cambio y el servidor al guardar lo elegido.
// ============================================================================

/**
 * Las paletas, en el orden en que se deslizan: por tono, para que el rectángulo
 * se lea seguido. Primero las de color entero (fondo con fuerza y todo en blanco),
 * luego las oscuras con el dibujo en dorado y al final las claras, donde el color
 * lo pone el dibujo (`accent`). Las reglas de demo.js valen aquí: `accent`
 * nunca es claro (pinta botones con texto blanco) y lo que destaca sobre la tarjeta
 * va en `detalle`. El nombre no sale en pantalla: es para el lector de pantalla.
 */
export const PALETAS = [
  { id: "verde", nombre: "Verde", cardBg: "#4c7d4f", ink: "#ffffff", accent: "#35603a", detalle: "#ffffff" },
  { id: "botella", nombre: "Botella", cardBg: "#17594a", ink: "#ffffff", accent: "#0f4538", detalle: "#ffffff" },
  { id: "esmeralda", nombre: "Esmeralda", cardBg: "#0b7d63", ink: "#ffffff", accent: "#07604c", detalle: "#ffffff" },
  { id: "petroleo", nombre: "Petróleo", cardBg: "#0e6a82", ink: "#ffffff", accent: "#0a5165", detalle: "#ffffff" },
  { id: "azul", nombre: "Azul", cardBg: "#1f5fc4", ink: "#ffffff", accent: "#174a9b", detalle: "#ffffff" },
  { id: "marino", nombre: "Marino", cardBg: "#1b2c66", ink: "#ffffff", accent: "#3350ad", detalle: "#ffffff" },
  { id: "violeta", nombre: "Violeta", cardBg: "#5a3fc4", ink: "#ffffff", accent: "#46309c", detalle: "#ffffff" },
  { id: "berenjena", nombre: "Berenjena", cardBg: "#5c2474", ink: "#ffffff", accent: "#7f3a9c", detalle: "#ffffff" },
  { id: "fucsia", nombre: "Fucsia", cardBg: "#c2246f", ink: "#ffffff", accent: "#991a57", detalle: "#ffffff" },
  { id: "rojo", nombre: "Rojo", cardBg: "#c4293a", ink: "#ffffff", accent: "#9b1f2d", detalle: "#ffffff" },
  { id: "teja", nombre: "Teja", cardBg: "#b8451f", ink: "#ffffff", accent: "#8c3415", detalle: "#ffffff" },
  { id: "naranja", nombre: "Naranja", cardBg: "#f28a1e", ink: "#2b1500", accent: "#a85a08", detalle: "#2b1500" },
  { id: "mostaza", nombre: "Mostaza", cardBg: "#f4bb19", ink: "#2e2200", accent: "#94690a", detalle: "#2e2200" },
  { id: "oliva", nombre: "Oliva", cardBg: "#68761d", ink: "#ffffff", accent: "#4d5814", detalle: "#ffffff" },
  { id: "cacao", nombre: "Cacao", cardBg: "#4f2e1c", ink: "#ffffff", accent: "#7a4a2d", detalle: "#ffffff" },
  { id: "tostado", nombre: "Tostado", cardBg: "#3b2314", ink: "#fbf1e3", accent: "#7a3f1d", detalle: "#f1c48d" },
  { id: "noche", nombre: "Noche", cardBg: "#1f1b1a", ink: "#f2ede3", accent: "#8a5a2b", detalle: "#e3b860" },
  { id: "carbon", nombre: "Carbón", cardBg: "#1d1c21", ink: "#ffffff", accent: "#55525e", detalle: "#ffffff" },
  { id: "crema", nombre: "Crema", cardBg: "#f6ece0", ink: "#3a2318", accent: "#b04a26" },
  { id: "vainilla", nombre: "Vainilla", cardBg: "#fff6d6", ink: "#3d3200", accent: "#a86400" },
  { id: "melocoton", nombre: "Melocotón", cardBg: "#ffe9e0", ink: "#5c1f12", accent: "#d04a2a" },
  { id: "rosa", nombre: "Rosa", cardBg: "#fde7ec", ink: "#4b1626", accent: "#b8325a" },
  { id: "lavanda", nombre: "Lavanda", cardBg: "#f0eafb", ink: "#2c2150", accent: "#6a4fc0" },
  { id: "cielo", nombre: "Cielo", cardBg: "#e6eef5", ink: "#1f3346", accent: "#2f5f8a" },
  { id: "menta", nombre: "Menta", cardBg: "#e8f0e3", ink: "#1c3a28", accent: "#357049" },
  { id: "matcha", nombre: "Matcha", cardBg: "#eef2df", ink: "#22361b", accent: "#4f7f27" },
];

/**
 * Las marcas que salen: lo que se sirve en una cafetería y alrededores (16, cuatro
 * filas de cuatro). El premio va con el icono: quien elige una cookie regala una
 * cookie. `cartilla` es el nombre con dos cartillas. El croissant no: en pequeño
 * parece un arco. Todas están en CAJA de dibujo.js (se llenan y van lado a lado).
 */
export const ICONOS = [
  { id: "taza", nombre: "Taza", premio: "café gratis", cartilla: "Cafés" },
  { id: "grano", nombre: "Grano", premio: "café gratis", cartilla: "Cafés" },
  { id: "vaso", nombre: "Vaso", premio: "bebida gratis", cartilla: "Bebidas" },
  { id: "boba", nombre: "Bubble tea", premio: "bubble tea gratis", cartilla: "Bubble teas" },
  { id: "zumo", nombre: "Zumo", premio: "zumo gratis", cartilla: "Zumos" },
  { id: "galleta", nombre: "Cookie", premio: "cookie gratis", cartilla: "Cookies" },
  { id: "donut", nombre: "Donut", premio: "donut gratis", cartilla: "Donuts" },
  { id: "cupcake", nombre: "Cupcake", premio: "cupcake gratis", cartilla: "Cupcakes" },
  { id: "trozo", nombre: "Tarta", premio: "tarta gratis", cartilla: "Tartas" },
  { id: "pan", nombre: "Pan", premio: "barra de pan gratis", cartilla: "Pan" },
  { id: "helado", nombre: "Helado", premio: "helado gratis", cartilla: "Helados" },
  { id: "burger", nombre: "Burger", premio: "burger gratis", cartilla: "Burgers" },
  { id: "jarra", nombre: "Jarra", premio: "caña gratis", cartilla: "Cañas" },
  { id: "copa", nombre: "Copa", premio: "copa gratis", cartilla: "Copas" },
  { id: "corazon", nombre: "Corazón", premio: "regalo gratis", cartilla: "Regalos" },
  { id: "estrella", nombre: "Estrella", premio: "regalo gratis", cartilla: "Regalos" },
];


/** Cómo se cuentan los puntos con un premio (MODOS de dibujo.js, sin la pizza: es de pizzería). */
export const MODOS = [
  { id: "relleno", nombre: "Se llena" },
  { id: "casillas", nombre: "Casillas" },
  { id: "anillos", nombre: "Un aro" },
  { id: "porciones", nombre: "Porciones" },
  { id: "barra", nombre: "Una barra" },
  { id: "cifra", nombre: "La cifra" },
];

/** Con dos premios: los que caben dos veces en la banda, y cómo se colocan. */
export const MODOS_DOS = [
  { id: "relleno", nombre: "Se llenan", doble: "lados" },
  { id: "casillas", nombre: "Casillas", doble: "filas" },
  { id: "anillos", nombre: "Dos aros", doble: "lados" },
  { id: "barra", nombre: "Dos barras", doble: "filas" },
];

/** El fondo de la banda. «Liso» es la banda «clara» de dibujo.js. */
export const FONDOS = [
  { id: "liso", nombre: "Liso" },
  { id: "degradado", nombre: "Degradado" },
  { id: "rayas", nombre: "Rayas" },
];

/** Cómo se escribe la cuenta ("5/8"), en las bandas que la llevan. */
export const NUMEROS = [
  { id: "gruesas", nombre: "Gruesos" },
  { id: "normales", nombre: "Normales" },
  { id: "cuadradas", nombre: "Cuadrados" },
];

// El resto de la cartilla no se elige: lo decide la tienda cuando empiece de verdad.
const META = 8;
const PUNTOS = 5;
const PUNTOS_2 = 3;

export const NOMBRE_POR_DEFECTO = CAFETERIA.nombre;
export const MAX_NOMBRE = 24;

/**
 * Los pasos, en orden. `parte` es lo que la cámara encuadra (el `data-parte` de
 * CaraDelPase); `todo` es la tarjeta entera. Elegir avanza solo; `boton` son los
 * dos que no se contestan de un toque (deslizar colores, escribir el nombre).
 */
export const SECCIONES = [
  { id: "plantilla", nombre: "Plantilla", titulo: "Elige color y plantilla", parte: "todo", pista: "Luego le cambias el icono y lo demás." },
  { id: "icono", nombre: "Icono", titulo: "El icono", parte: "cabecera banda", pista: "Y con él, el premio que das" },
  { id: "detalles", nombre: "Detalles", titulo: "Los detalles", parte: "banda", pista: "El fondo y los números", boton: true },
  { id: "regalo", nombre: "Regalo", titulo: "¿Les regalas puntos?", parte: "banda", pista: "Empezar con camino hecho hace que vuelvan" },
  { id: "nombre", nombre: "Nombre", titulo: "¿Cómo se llama?", parte: "cabecera", pista: "Así sale arriba, junto al icono. Si quieres, lo pones luego.", boton: true },
  { id: "guardar", nombre: "Guardar", titulo: "Guárdala", parte: "todo", pista: "Empieza gratis con ella, o déjanos un email o un teléfono y te llamamos." },
];

/** Los pasos que solo diseñan (todos menos el de guardar): lo que pinta PasoDiseno. */
export const PASOS_DISENO = SECCIONES.filter((s) => s.id !== "guardar");

/**
 * Las plantillas: de un toque, cuántos premios y cómo se cuentan los puntos (lo que
 * antes eran dos pasos). NO llevan color ni icono (18-12-2026, lo pidió Víctor: nadie
 * debe saltarse «cookies y café» porque salga en blanco): se pintan con el color que
 * esté puesto, que se elige en esa misma pantalla, y con los iconos que se lleven.
 * Nueve: tres filas de tres. Cada modo con dos premios tiene que estar en MODOS_DOS.
 */
export const PLANTILLAS = [
  { id: "llena", nombre: "Se llena", eleccion: { cartillas: 1, modo: "relleno" } },
  { id: "llenan", nombre: "Dos premios", eleccion: { cartillas: 2, modo: "relleno" } },
  { id: "casillas", nombre: "Casillas", eleccion: { cartillas: 1, modo: "casillas" } },
  { id: "casillas-2", nombre: "Dos casillas", eleccion: { cartillas: 2, modo: "casillas" } },
  { id: "aro", nombre: "Un aro", eleccion: { cartillas: 1, modo: "anillos" } },
  { id: "aros", nombre: "Dos aros", eleccion: { cartillas: 2, modo: "anillos" } },
  { id: "barra", nombre: "Una barra", eleccion: { cartillas: 1, modo: "barra" } },
  { id: "barras", nombre: "Dos barras", eleccion: { cartillas: 2, modo: "barra" } },
  { id: "porciones", nombre: "Porciones", eleccion: { cartillas: 1, modo: "porciones" } },
];

/** La elección con una plantilla puesta: cambia premios y puntos; color, iconos, nombre y regalo se quedan. */
export const conPlantilla = (eleccion, id) => ({ ...eleccion, ...(PLANTILLAS.find((p) => p.id === id) || PLANTILLAS[0]).eleccion });

/** El id de la plantilla que lleva la elección, o null si cuenta de una forma que no es plantilla. */
export function plantillaDe(eleccion) {
  const e = limpiar(eleccion);
  return PLANTILLAS.find((p) => p.eleccion.cartillas === e.cartillas && p.eleccion.modo === e.modo)?.id ?? null;
}

export const INICIAL = {
  cartillas: 1,
  paleta: "crema",
  nombre: "",
  icono: "taza",
  icono2: "galleta",
  modo: "relleno",
  fondo: "liso",
  cifras: "gruesas",
  // Puntos de regalo con que empieza cada tarjeta (lib/regalo.js): se elige en la demo.
  regalo: 0,
};

const de = (lista, id) => lista.find((x) => x.id === id) || lista[0];

/** Lo elegido, sin nada que no esté en las listas (llega del navegador). */
export function limpiar(e = {}) {
  const cartillas = e.cartillas === 2 ? 2 : 1;
  const icono = de(ICONOS, e.icono).id;
  const pedido = ICONOS.some((i) => i.id === e.icono2) ? e.icono2 : INICIAL.icono2;
  // Dos cartillas iguales no se distinguirían.
  const icono2 = pedido !== icono ? pedido : icono === "galleta" ? "taza" : "galleta";
  const modos = cartillas === 2 ? MODOS_DOS : MODOS;
  return {
    cartillas,
    paleta: de(PALETAS, e.paleta).id,
    nombre: typeof e.nombre === "string" ? e.nombre.slice(0, MAX_NOMBRE) : "",
    icono,
    icono2,
    modo: modos.some((m) => m.id === e.modo) ? e.modo : INICIAL.modo,
    fondo: de(FONDOS, e.fondo).id,
    cifras: de(NUMEROS, e.cifras).id,
    regalo: regaloValido(e.regalo, META),
  };
}

/** El tema del pase que sale de lo elegido. */
export function temaDe(eleccion) {
  const e = limpiar(eleccion);
  const { cardBg, ink, accent, detalle } = de(PALETAS, e.paleta);
  return {
    estilo: "coffee",
    cardBg, ink, accent, ...(detalle ? { detalle } : {}),
    marca: e.icono,
    modo: e.modo,
    forma: "circulo",
    banda: e.fondo === "liso" ? "clara" : e.fondo,
    cifras: e.cifras,
    ...(e.cartillas === 2 ? { doble: de(MODOS_DOS, e.modo).doble } : {}),
  };
}

function cartillasDe(e) {
  const hacer = (id) => {
    const { premio, cartilla } = de(ICONOS, id);
    return { nombre: cartilla, marca: id, modo: e.modo, forma: "circulo", meta: META, premio };
  };
  // Lado a lado, la taza siempre a la derecha: a la izquierda su asa pisa la cifra.
  const iconos = de(MODOS_DOS, e.modo).doble === "lados" && e.icono === "taza" ? [e.icono2, e.icono] : [e.icono, e.icono2];
  return iconos.map(hacer);
}

/**
 * Tienda + cliente de ejemplo, como los ve el navegador (para CaraDelPase).
 * `puntos` es para la web (/home), donde el visitante suma puntos a su tarjeta;
 * sin él, los de siempre. `promo` es lo que la tienda manda a todos: sale como el
 * campo PROMO del pase. `premios`: los que lleva dados en la prueba (con alguno, sus
 * puntos dejan de marcarse como regalo).
 */
export function tarjetaDe(eleccion, { puntos = PUNTOS, promo = null, premios = 0 } = {}) {
  const e = limpiar(eleccion);
  const nombre = e.nombre.trim() || NOMBRE_POR_DEFECTO;
  const cartillas = e.cartillas === 2 ? cartillasDe(e) : null;
  const premio = cartillas ? cartillas[0].premio : de(ICONOS, e.icono).premio;
  const tienda = { ...CAFETERIA, slug: "tu-tarjeta", nombre, premio, tema: temaDe(e), regalo: e.regalo, ...(cartillas ? { cartillas } : {}), ...(promo ? { promo } : {}) };
  const llevados = Math.max(0, Math.min(META, Math.round(Number(puntos)) || 0));
  // `premios`: con alguno dado, sus puntos ya no son los de regalo (lib/regalo.js).
  return ejemplo(tienda, llevados, { meta: META, sellos2: cartillas ? PUNTOS_2 : 0, premios });
}

/** Cuántos puntos pide la tarjeta de la web y con cuántos empieza. */
export const META_WEB = META;
export const PUNTOS_WEB = PUNTOS;

// ----------------------------------------------------------------------------
// LA CÁMARA: cuánto se acerca y cuánto se mueve la tarjeta para encuadrar una parte
// ----------------------------------------------------------------------------

export const ZOOM_MAX = 1.75;
/** La tarjeta entera, como mucho así de grande: en una pantalla ancha, que tenga presencia. */
export const ENTERA_MAX = 1.25;

/**
 * El encuadre de una parte: escala y desplazamiento vertical (px de pantalla) de
 * la tarjeta para que esa parte quede en el centro de la escena y se lea bien.
 * Con `region` null, la tarjeta entera cabe con aire alrededor.
 * @param {{top:number, height:number} | null} region  en px de la tarjeta, sin escalar
 * @param {{w:number, h:number}} tarjeta
 * @param {{w:number, h:number}} escena
 */
export function encuadre(region, tarjeta, escena) {
  if (!tarjeta.w || !tarjeta.h || !escena.w || !escena.h) return { s: 1, y: 0 };
  const entera = Math.min(ENTERA_MAX, (escena.h * 0.8) / tarjeta.h, (escena.w * 0.88) / tarjeta.w);
  if (!region || !region.height) return { s: redondo(entera), y: 0 };
  // De ancho la parte ocupa toda la tarjeta: que no se salga por los lados.
  const s = Math.max(entera, Math.min(ZOOM_MAX, (escena.w * 0.9) / tarjeta.w, (escena.h * 0.6) / region.height));
  const y = -(region.top + region.height / 2 - tarjeta.h / 2) * s;
  return { s: redondo(s), y: redondo(y) };
}

const redondo = (x) => Math.round(x * 1000) / 1000;

/** La región que cubre varias partes (`"cabecera banda"`), o null si es `todo` o no están. */
export function regionDe(parte, medidas) {
  if (parte === "todo") return null;
  const trozos = parte.split(" ").map((p) => medidas[p]).filter(Boolean);
  if (!trozos.length) return null;
  const top = Math.min(...trozos.map((t) => t.top));
  const fin = Math.max(...trozos.map((t) => t.top + t.height));
  return { top, height: fin - top };
}
