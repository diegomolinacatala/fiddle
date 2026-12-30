// ============================================================================
// NEGOCIOS (multi-tenant)
// ----------------------------------------------------------------------------
// Un negocio = una tarjeta + su caja + su manager + su tag NFC.
//
// Los negocios VIVEN EN LA BASE DE DATOS: se crean, se editan y se archivan
// desde el admin (/admin). Lo que hay aquí abajo son dos cosas distintas:
//
//   SEMILLAS  La Delicantería, para que una base vacía arranque con ella
//             dentro. Una vez en la base, mandan los datos, no esto.
//   ESTILOS   las plantillas de partida que puede elegir un negocio nuevo. No
//             son moldes cerrados: cada una es una combinación de las piezas de
//             lib/apple/dibujo.js, y desde /admin se cambian una a una. Los
//             diseños de los kits de marca (lib/kits.js) se guardan igual, pero
//             solo se le ofrecen a su tienda.
// ============================================================================

// El dibujo del pase se arma con piezas sueltas (ver lib/apple/dibujo.js): qué
// marca, con qué forma de casilla y sobre qué banda. Un ESTILO no es más que
// una combinación de partida con nombre; a partir de ahí cada tienda cambia lo
// que quiera sin tocar código.
export { MARCAS, FORMAS, BANDAS, MODOS, MODOS_DOBLES, NOMBRES_FAMILIA, familiaDeModo, modosDeFamilia } from "./apple/dibujo";
import { normalizarEnviados, leerCorreoDueno } from "./correosDuenoDatos";
import { normalizarRegalos } from "./regalo";
import { normalizarAmigos } from "./amigos";
import { normalizarPrimerosPasos } from "./primerosPasos";
import { FORMAS, BANDAS, piezasDeTema, resolverMarca, resolverModo } from "./apple/dibujo";
import { ESTILOS_DE_KITS, kitDe } from "./kits";
import { normalizarCartillas } from "./validacion";
import { normalizarContacto } from "./contacto";
import { normalizarLegal } from "./legal";
import { normalizarCaja } from "./caja";
import { normalizarPlantilla } from "./plantilla";
import { IDS_PLAN } from "./planes";
import { normalizarAlta } from "./alta";
import { esZona, normalizarHorario } from "./horario";
import { normalizarPendientes } from "./envios";
import { normalizarPropios } from "./propios";
import { normalizarReglas, normalizarPausa, normalizarLimiteDia, PAUSA_POR_DEFECTO } from "./automatizaciones";
import { metasDeConfig } from "./metasAvisos";
import { normalizarComparacion } from "./comparacion";
import { TIPOS, normalizarPrograma } from "./tipos/motor";

// Cada estilo trae un tema completo y coherente. Al crear un negocio se parte
// de uno de estos y se le cambia el emoji y el color de acento.
const PLANTILLAS_DE_ESTILO = {
  coffee: {
    estilo: "coffee",
    emoji: "☕",
    marca: "coffee",
    forma: "circulo",
    banda: "clara",
    pageBg: "linear-gradient(135deg,#ffd1dc 0%,#c3f0e0 40%,#a1c4fd 100%)",
    pageInk: "#2b2430",
    cardBg: "#fff7f2",
    ink: "#4a2c2a",
    accent: "#ff5c8a",
    atras: "Un punto por visita. Al completar la cartilla, invita la casa.",
  },
  barber: {
    estilo: "barber",
    emoji: "💈",
    marca: "barber",
    forma: "redondeado",
    banda: "oscura",
    pageBg: "linear-gradient(160deg,#0d0d0f,#17171c)",
    pageInk: "#e9e9ec",
    cardBg: "#141416",
    ink: "#f2f2f2",
    accent: "#c9a24b",
    atras: "Cada visita suma. Al completar la cartilla, la siguiente es gratis.",
  },
  pizza: {
    estilo: "pizza",
    emoji: "🍕",
    marca: "pizza",
    forma: "circulo",
    banda: "clara",
    pageBg: "radial-gradient(circle at 30% 20%,#ffd54a,#ff7a18 55%,#c1121f 100%)",
    pageInk: "#ffffff",
    cardBg: "#fff3e0",
    ink: "#5a1a12",
    accent: "#c1121f",
    atras: "Cupón de un solo uso · enséñalo en caja.",
  },
  // Neutro y sin dibujito: la marca son las iniciales o el número de la tienda.
  moderno: {
    estilo: "moderno",
    emoji: "◆",
    marca: "texto",
    texto: "",
    forma: "cuadrado",
    banda: "clara",
    pageBg: "linear-gradient(135deg,#f5efe6 0%,#e8dccb 55%,#d8c7ae 100%)",
    pageInk: "#3a2f26",
    cardBg: "#faf6f0",
    ink: "#3a2f26",
    accent: "#a98963",
    atras: "Un punto por visita. Al completar la cartilla, invita la casa.",
  },
  // La taza que se llena: un solo vaso grande que sube con cada sello.
  iced: {
    estilo: "iced",
    emoji: "\u{1F964}",
    marca: "vaso",
    forma: "circulo",
    banda: "degradado",
    modo: "relleno",
    pageBg: "linear-gradient(135deg,#f7f1e8 0%,#e9dcc9 55%,#cbb79b 100%)",
    pageInk: "#3a2f26",
    cardBg: "#fdfaf5",
    ink: "#3a2f26",
    accent: "#b08968",
    atras: "Cada consumición llena un poco más el vaso. Lleno = invita la casa.",
  },
  panaderia: {
    estilo: "panaderia",
    emoji: "\u{1F950}",
    marca: "croissant",
    forma: "circulo",
    banda: "clara",
    pageBg: "linear-gradient(135deg,#fff3dd 0%,#ffe0b8 55%,#f6c98a 100%)",
    pageInk: "#4a3319",
    cardBg: "#fff8ec",
    ink: "#4a3319",
    accent: "#d98d3f",
    atras: "Un punto por compra. Al completar la cartilla, te invitamos.",
  },
  bar: {
    estilo: "bar",
    emoji: "\u{1F37A}",
    marca: "jarra",
    forma: "redondeado",
    banda: "oscura",
    modo: "relleno",
    pageBg: "linear-gradient(160deg,#101015,#1c1a16)",
    pageInk: "#ece7dc",
    cardBg: "#17161a",
    ink: "#f3efe6",
    accent: "#e0b25c",
    atras: "Cada ronda llena la jarra. Llena = la siguiente la ponemos nosotros.",
  },
  mascotas: {
    estilo: "mascotas",
    emoji: "\u{1F43E}",
    marca: "huella",
    forma: "hexagono",
    banda: "clara",
    pageBg: "linear-gradient(135deg,#e7f8f1 0%,#c9ece0 55%,#9fd8c6 100%)",
    pageInk: "#14352c",
    cardBg: "#f2fbf7",
    ink: "#14352c",
    accent: "#3f8f7a",
    atras: "Un punto por visita. Al completar la cartilla, baño o premio gratis.",
  },
  gym: {
    estilo: "gym",
    emoji: "\u{1F3CB}️",
    marca: "pesa",
    forma: "cuadrado",
    banda: "oscura",
    pageBg: "linear-gradient(160deg,#0e0e10,#1a1614)",
    pageInk: "#eaeaea",
    cardBg: "#141416",
    ink: "#f2f2f2",
    accent: "#ff5f1f",
    atras: "Una sesión, un punto. Al completar la cartilla, semana gratis.",
  },
  belleza: {
    estilo: "belleza",
    emoji: "\u{1F338}",
    marca: "flor",
    forma: "rombo",
    banda: "rayas",
    pageBg: "linear-gradient(135deg,#ffeaf4 0%,#ffd6e8 55%,#e7b7d6 100%)",
    pageInk: "#43203a",
    cardBg: "#fff5fa",
    ink: "#43203a",
    accent: "#c46a9b",
    atras: "Un punto por cita. Al completar la cartilla, tratamiento de regalo.",
  },
  pizzeria: {
    estilo: "pizzeria",
    emoji: "\u{1F355}",
    marca: "pizza",
    forma: "circulo",
    banda: "degradado",
    modo: "pizza",
    pageBg: "radial-gradient(circle at 30% 20%,#ffd54a,#ff7a18 55%,#c1121f 100%)",
    pageInk: "#ffffff",
    cardBg: "#fff3e0",
    ink: "#5a1a12",
    accent: "#c1121f",
    atras: "Cada pedido te gana una porción. Pizza completa = pizza gratis.",
  },
  // Cafetería de galletas: la cookie mordida, en chocolate sobre masa tostada.
  galletas: {
    estilo: "galletas",
    emoji: "\u{1F36A}",
    marca: "galleta",
    forma: "circulo",
    banda: "clara",
    pageBg: "linear-gradient(135deg,#fbf1e3 0%,#f1dcc0 55%,#d9b48a 100%)",
    pageInk: "#3b2314",
    cardBg: "#fbf1e3",
    ink: "#3b2314",
    accent: "#7a3f1d",
    atras: "Un punto por cookie. Al completar la cartilla, la siguiente te la invitamos.",
  },
  heladeria: {
    estilo: "heladeria",
    emoji: "\u{1F366}",
    marca: "helado",
    forma: "circulo",
    banda: "degradado",
    modo: "porciones",
    pageBg: "linear-gradient(135deg,#ffe3f1 0%,#d8ecff 55%,#c9f2e9 100%)",
    pageInk: "#3b2740",
    cardBg: "#fff8fc",
    ink: "#3b2740",
    accent: "#e8709b",
    atras: "Cada tarrina cierra un trozo. Círculo completo, tarrina de regalo.",
  },
  // Estudio de yoga/pilates: bonos largos, y ahí el aro se lee mejor que 20
  // casillas. El anillo aguanta cualquier meta sin cambiar de aspecto.
  estudio: {
    estilo: "estudio",
    emoji: "\u{1F9D8}",
    marca: "corazon",
    forma: "circulo",
    banda: "degradado",
    modo: "anillos",
    pageBg: "linear-gradient(135deg,#eef3ec 0%,#d7e4d3 55%,#b9cdb4 100%)",
    pageInk: "#2a382a",
    cardBg: "#f6faf4",
    ink: "#2a382a",
    accent: "#6b8f71",
    atras: "Una clase, un tramo del aro. Aro cerrado, clase invitada.",
  },
  // Club de socios: cartillas largas (20, 30 visitas) donde las casillas ya son
  // confeti y la barra se sigue leyendo de un vistazo.
  club: {
    estilo: "club",
    emoji: "\u{2B50}",
    marca: "estrella",
    forma: "redondeado",
    banda: "oscura",
    modo: "barra",
    pageBg: "linear-gradient(160deg,#0d0d10,#1a1712)",
    pageInk: "#ece7dc",
    cardBg: "#141416",
    ink: "#f3efe6",
    accent: "#c9a24b",
    atras: "Cada visita avanza la barra. Al completarla, premio de socio.",
  },
};

// Los diseños de los kits de marca (lib/kits.js) son estilos más, pero de UNA
// tienda: se validan y se siembran igual, y solo salen en el selector de la suya.
const TEMA_DE_ESTILO = { ...PLANTILLAS_DE_ESTILO, ...ESTILOS_DE_KITS };

/** Todos los estilos que se pueden guardar: las plantillas y los de los kits. */
export const ESTILOS = Object.keys(TEMA_DE_ESTILO);

/** Las plantillas para cualquiera, en el orden del selector (sin los de los kits). */
export const ESTILOS_GENERALES = Object.keys(PLANTILLAS_DE_ESTILO);

/** Los diseños del kit de marca de una tienda (vacío si no tiene kit). */
export const estilosDelKit = (slug) => Object.keys(kitDe(slug)?.estilos || {});

/**
 * Rellena las piezas de dibujo que falten. Los temas viejos solo tenían
 * `estilo`, así que de ahí se deducen: un tema guardado hace meses tiene que
 * seguir pintándose igual que antes.
 */
export function completarTema(tema = {}) {
  return { ...tema, ...piezasDeTema(tema) };
}

/** Tema completo para un negocio nuevo: plantilla del estilo + sus retoques. */
export function temaPorDefecto({ estilo, emoji, accent, marca, forma, banda, modo, texto } = {}) {
  const base = TEMA_DE_ESTILO[estilo] || TEMA_DE_ESTILO.coffee;
  const retoques = {
    emoji, accent, texto,
    marca: resolverMarca(marca) || undefined,
    forma: FORMAS.includes(forma) ? forma : undefined,
    banda: BANDAS.includes(banda) ? banda : undefined,
    modo: resolverModo(modo) || undefined,
  };
  for (const k of Object.keys(retoques)) if (retoques[k] === undefined || retoques[k] === "") delete retoques[k];
  return completarTema({ ...base, ...retoques });
}

// Primeros segmentos de la URL que NO pueden ser un negocio.
// "crm" está reservado aunque no sea una ruta de primer nivel: /admin/crm es la
// vista de la plataforma, y una tienda con ese slug la taparía. "home" es la web
// de fiddle: una tienda que se llamara así no se vería nunca.
export const RESERVADOS = new Set(["api", "login", "admin", "plataforma", "crm", "p", "w", "icons", "marcas", "_next", "favicon.ico", "privacidad", "condiciones", "invitacion", "home", "tareas", "alta", "recuperar", "mapa", "maqueta", "correos", "muestras", "conectar", "invita", "precios"]);

/**
 * ¿Es un slug válido para un negocio? Solo mira la FORMA (minúsculas, guiones,
 * no reservado). Que exista o no lo dice la base de datos (`getNegocio`).
 * @param {unknown} slug
 */
export const esSlug = (slug) =>
  typeof slug === "string" && /^[a-z0-9][a-z0-9-]{1,30}$/.test(slug) && !RESERVADOS.has(slug);

/** La plantilla de un estilo tal cual, sin completar (la usan los tests para armar tiendas de prueba). */
export const temaDeEstilo = (estilo) => ({ ...(TEMA_DE_ESTILO[estilo] || TEMA_DE_ESTILO.coffee) });

// ---------------------------------------------------------------- semillas
// La tienda con la que trabajamos. Con una base vacía (el modo demo) arranca
// con ella dentro; en producción ya vive en la base y lo guardado MANDA: de
// aquí solo sale lo que su fila todavía no tenga (el horario y los avisos
// automáticos, hasta que el manager los toque).
//
// Lo de La Delicantería salió de internet en septiembre de 2026 (ficha pública
// del local, calendario laboral de València): hay que confirmarlo con ellos.
//   · Café bistró en Av. dels Tarongers 1, local 8 (Algirós), junto al campus.
//   · L–J 7:30–18:30 · V 7:30–16:30 · S 8:30–13:00 · domingo cerrado.
//   · Estudiantes y gente que teletrabaja; lo fuerte, de la mañana a mediodía.
// Por eso los avisos van temprano (la racha, al abrir), la merienda solo de
// lunes a jueves (el viernes y el sábado ya han cerrado) y nada en festivos.
const HORARIO_DELICANTERIA = {
  zona: "Europe/Madrid",
  semana: [
    { abre: "07:30", cierra: "18:30" },
    { abre: "07:30", cierra: "18:30" },
    { abre: "07:30", cierra: "18:30" },
    { abre: "07:30", cierra: "18:30" },
    { abre: "07:30", cierra: "16:30" },
    { abre: "08:30", cierra: "13:00" },
    null,
  ],
  // Festivos de València que quedan en 2026 y los fijos de enero de 2027.
  cerrados: ["2026-10-09", "2026-10-12", "2026-12-08", "2026-12-25", "2027-01-01", "2027-01-06"],
};

const LUNES_A_JUEVES = [0, 1, 2, 3];
const LUNES_A_VIERNES = [0, 1, 2, 3, 4];

// Los avisos de partida, con su voz: cookies y cafés, gente que estudia o
// trabaja cerca. Todos apagados: los enciende la tienda cuando los haya leído. Ninguno promete nada que no esté ya en su tarjeta salvo la
// racha, que es el regalo que decide la tienda (se cambia en Avisos).
const AVISOS_DELICANTERIA = [
  {
    id: "racha", nombre: "Premio a la racha", activa: false, disparo: "racha", valor: 4,
    hora: "08:00", dias: [], caduca: true,
    texto: "{racha} días seguidos viniendo: hoy la cookie te la invitamos nosotros. Enséñalo en caja.",
  },
  {
    id: "premio-pendiente", nombre: "Premio sin recoger", activa: false, disparo: "premio_listo", valor: 3,
    hora: "10:00", dias: [],
    texto: "Tu {premio} te está esperando en la barra. Pásate cuando quieras.",
  },
  {
    id: "a-un-paso", nombre: "A un paso del premio", activa: false, disparo: "cerca_premio", valor: 1,
    hora: "16:00", dias: LUNES_A_JUEVES,
    texto: "Estás a {faltan} de tu {premio}. ¿Merienda esta tarde?",
  },
  {
    id: "te-echamos-de-menos", nombre: "Te echamos de menos", activa: false, disparo: "sin_venir", valor: 21,
    hora: "12:00", dias: [],
    texto: "Hace unas semanas que no te vemos. ¿Un café esta semana? Tu tarjeta sigue sumando.",
  },
  {
    id: "segunda-visita", nombre: "Segunda visita", activa: false, disparo: "segunda_visita", valor: 7,
    hora: "09:00", dias: LUNES_A_VIERNES,
    texto: "¿Repetimos? Tu café y tu cookie te esperan, y cada visita suma en tu tarjeta.",
  },
  {
    id: "sin-estrenar", nombre: "Tarjeta sin estrenar", activa: false, disparo: "sin_estrenar", valor: 3,
    hora: "11:00", dias: LUNES_A_VIERNES,
    texto: "Tu tarjeta ya está lista: enséñala en caja y empieza a sumar cookies y cafés.",
  },
];

export const SEMILLAS = {
  delicanteria: {
    slug: "delicanteria",
    nombre: "La Delicantería",
    tipo: "sellos",
    // La tarjeta de papel: ocho cookies arriba y ocho cafés abajo.
    cartillas: [
      { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" },
      { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
    ],
    meta: 8,
    premio: "cookie gratis",
    acciones: ["sellar", "canjear", "restar"],
    tema: { ...TEMA_DE_ESTILO.galletas, atras: "Un punto por cookie y otro por café. Al completar cada cartilla, la siguiente te la invitamos." },
    brief: "Café bistró en Av. dels Tarongers 1 (Algirós, València), junto al campus. Cookies, café, tostadas y brunch. Clientela de estudiantes y gente que teletrabaja; más ambiente de mañana a mediodía.",
    horario: HORARIO_DELICANTERIA,
    automatizaciones: AVISOS_DELICANTERIA,
  },
};

export const LISTA_SEMILLAS = Object.values(SEMILLAS);

/**
 * Ficha completa de un negocio a partir de lo guardado. Rellena lo que falte
 * con la semilla (si la hay) y con el tema del estilo, para que un negocio
 * creado con cuatro datos a mano siga siendo un negocio válido.
 *
 * @param {string} slug
 * @param {object|null} guardado  { nombre, tipo, config }
 */
export function componerNegocio(slug, guardado) {
  const semilla = Object.hasOwn(SEMILLAS, slug) ? SEMILLAS[slug] : undefined;
  const c = guardado?.config || {};
  const reglasGuardadas = normalizarReglas(guardada(c, "automatizaciones", semilla)) ?? [];
  const nombre = guardado?.nombre ?? semilla?.nombre ?? slug;
  const tipo = guardado?.tipo ?? semilla?.tipo ?? "sellos";
  const tema = completarTema({ ...temaPorDefecto(c.tema || semilla?.tema), ...(semilla?.tema || {}), ...(c.tema || {}) });
  // Con dos cartillas, la primera manda sobre la meta y el premio del negocio:
  // es la misma cartilla vista desde el código de siempre (ver lib/cartillas.js).
  // Las cartillas de la semilla solo valen SIN fila (el modo demo): una tienda que
  // ya existe en la base no puede cambiar de cartillas —ni lo que enseñan sus pases—
  // porque se despliegue una semilla nueva. Y `hasOwn`, no `??`: una fila que quitó
  // la segunda cartilla (null) no la recupera.
  const cartillas = tipo === "descuento" ? null : normalizarCartillas(guardada(c, "cartillas", guardado ? null : semilla));
  // Los tipos nuevos (lib/tipos): la config del que lleva puesto, completa. null en los de siempre.
  const programa = normalizarPrograma(tipo, c.programas?.[tipo]);
  // Su «Cómo funciona»: lo que escribió la tienda para ESE tipo o, si no, la frase que sale de
  // su config. Así nunca promete el tanto por ciento de antes ni habla de una cartilla que ya no hay.
  if (programa && tema.atrasDe !== tipo) tema.atras = TIPOS[tipo].frase(programa);

  return {
    slug,
    nombre,
    tipo,
    tema,
    meta: cartillas?.[0].meta ?? c.meta ?? semilla?.meta ?? (tipo === "descuento" ? 1 : 8),
    premio: cartillas?.[0].premio ?? c.premio ?? semilla?.premio ?? "premio",
    cartillas,
    // Pasar de dos cartillas a una aparca la segunda aquí (ver patchNegocio).
    cartillasAparcadas: tipo === "descuento" ? null : normalizarCartillas(c.cartillasAparcadas),
    acciones: c.acciones ?? semilla?.acciones ?? (tipo === "descuento" ? ["canjear"] : ["sellar", "canjear"]),
    promo: c.promo ?? null,
    // Puntos de regalo al darse de alta (lib/regalo.js): cuántos y desde cuándo.
    regalos: tipo === "descuento" || programa ? [] : normalizarRegalos(c.regalos),
    // «Invita a un amigo» (lib/amigos.js): null si la tienda nunca lo encendió.
    amigos: normalizarAmigos(c.amigos),
    ubicaciones: Array.isArray(c.ubicaciones) ? c.ubicaciones : [],
    // Texto libre que escribe el admin para que Claude sepa qué es esta tienda.
    brief: typeof c.brief === "string" ? c.brief : semilla?.brief ?? "",
    // Notas sobre campos concretos del pase: { "apple.premio": "esto debería ser X" }.
    notas: c.notas && typeof c.notas === "object" ? c.notas : {},
    archivado: c.archivado === true,
    creado: guardado?.creado ?? null,
    // Cuándo abre (lib/horario.js) y qué se avisa solo (lib/automatizaciones.js).
    // Una tienda que nunca los tocó arranca con los de su semilla o los de partida.
    horario: normalizarHorario(guardada(c, "horario", semilla)),
    // La zona de su sitio (lib/zonaDelLugar.js), para lo que mira la hora sin horario aún.
    zona: esZona(c.zona) ? c.zona : null,
    // Las reglas A MEDIDA (lo escondido de Avisos). Sin guardar, ninguna: lo de
    // partida ya son las metas (lib/metasAvisos.js), no seis ideas apagadas.
    automatizaciones: reglasGuardadas,
    // Las metas: {clave: {activa, texto}}, todas apagadas salvo que la tienda las
    // encienda. Sin guardar aún, las que salen de sus reglas de partida encendidas
    // (metasDeConfig): una tienda que ya avisaba sigue avisando igual.
    metasAvisos: metasDeConfig({ metasAvisos: c.metasAvisos, automatizaciones: reglasGuardadas, avisosActivos: c.avisosActivos === true }),
    metasGuardadas: Boolean(c.metasAvisos) && typeof c.metasAvisos === "object" && !Array.isArray(c.metasAvisos),
    pausaAvisos: normalizarPausa(guardada(c, "pausaAvisos", semilla) ?? PAUSA_POR_DEFECTO),
    // Como mucho N avisos al día a la misma persona (Google corta en 3).
    limiteAvisosDia: normalizarLimiteDia(c.limiteAvisosDia),
    // Los dos, apagados salvo que el manager los encienda. Avisar solo a los
    // clientes de una tienda es algo que la tienda elige, no algo que le llega
    // con un despliegue; y pedir el nombre es un paso más antes de la Wallet.
    avisosActivos: c.avisosActivos === true,
    pedirNombre: c.pedirNombre === true,
    // Cómo se ve la caja (lib/caja.js): lo que no esté, como siempre.
    caja: normalizarCaja(c.caja),
    // Quién atiende la caja (lib/plantilla.js). Solo lo guardado: ninguna semilla
    // mete gente en una tienda (la plantilla inventada de dev va en la fila de
    // lib/datosDePrueba.js).
    plantilla: normalizarPlantilla(c.plantilla),
    // Apagada salvo que el admin la encienda (lib/plantilla.js, `conPlantilla`):
    // pedir quién atiende y un PIN es para tiendas donde cada uno usa su móvil.
    // Apagada no se borra nada: la lista y sus PIN vuelven tal cual al encenderla.
    plantillaActiva: c.plantillaActiva === true,
    // El grupo de comparación de los avisos (lib/comparacion.js): null o apagado en
    // todas salvo que el admin lo encienda. Nunca llega al navegador del personal.
    comparacion: normalizarComparacion(c.comparacion),
    // Lo que se lee al dar la vuelta a la tarjeta, además de "Cómo funciona".
    contacto: normalizarContacto(c.contacto).contacto ?? null,
    estadoPase: typeof c.estadoPase === "string" ? c.estadoPase : null,
    pasesDelDia: typeof c.pasesDelDia === "string" ? c.pasesDelDia : null,
    // La tarjeta del dueño (lib/dueno/tarjeta.js). Solo lo guardado: apagada de partida
    // en todas las tiendas. Lleva el token del pase: nunca sale del servidor.
    tarjetaDueno: c.tarjetaDueno && typeof c.tarjetaDueno === "object" ? c.tarjetaDueno : null,
    // Quién es la tienda ante la ley: razón social, NIF, dirección y email
    // (lib/legal.js). Lo pone el admin con el contrato; lo lee /privacidad.
    legal: normalizarLegal(c.legal),
    // Desde cuándo está archivada: la cuenta atrás de su borrado (lib/limpieza.js).
    archivadoEn: c.archivado === true && typeof c.archivadoEn === "string" ? c.archivadoEn : null,
    // Los avisos AUTOMÁTICOS y PROGRAMADOS (pestañas de Avisos y el motor): apagados
    // salvo que el admin los encienda para esta tienda. Apagados no se borran: las
    // reglas se quedan guardadas y vuelven tal cual al encenderlos.
    avisosAvanzados: c.avisosAvanzados === true,
    // Los primeros pasos del dueño (lib/primerosPasos.js): null si la tienda no los tiene.
    primerosPasos: normalizarPrimerosPasos(c.primerosPasos),
    // Su plan (lib/planes.js), tal como lo eligió el admin; null = el de por defecto
    // (Pro). Lo que le deja (`funciones`, `cupo`) lo añade el store al leerla.
    plan: IDS_PLAN.includes(c.plan) ? c.plan : null,
    // Semanas o meses de regalo que da el admin (lib/planes.js, cortesiaVigente):
    // mandan sobre `plan` hasta `hasta`, pague o no en Stripe. null: sin regalo.
    cortesia: c.cortesia && IDS_PLAN.includes(c.cortesia.plan) && !Number.isNaN(Date.parse(c.cortesia.hasta))
      ? { plan: c.cortesia.plan, hasta: c.cortesia.hasta } : null,
    // Lo que «Enviar a las…» deja esperando a que lo mande el reloj (lib/envios.js).
    enviosProgramados: normalizarPendientes(c.enviosProgramados),
    // Lo que la tienda ha subido para su tarjeta: logos, iconos y fotos de banda
    // (lib/propios.js). Solo lo ve ella, en «Tuyos» del editor.
    propios: normalizarPropios(c.propios),
    // Desde cuándo valen las sesiones de la tienda (lib/sesionVigente.js): las
    // firmadas antes se cerraron desde Ajustes. null: nunca se cerraron.
    sesionesDesde: typeof c.sesionesDesde === "string" ? c.sesionesDesde : null,
    // Si se dio de alta sola desde la web (lib/alta.js): quién y dónde. Solo el admin.
    alta: normalizarAlta(c.alta),
    // Los correos al dueño (lib/correosDueno.js): apagados por él (Ajustes o el enlace
    // del pie), a dónde si no entra con un correo (lo pone el admin) y lo ya mandado.
    correosApagados: c.correosApagados === true,
    correoDueno: leerCorreoDueno(c.correoDueno),
    correosEnviados: normalizarEnviados(c.correosEnviados),
    // Con las cartillas guardadas (arriba) no se hace nada en un tipo nuevo, pero siguen
    // ahí: si la tienda vuelve a los puntos de siempre, las recupera.
    programa,
    programas: c.programas && typeof c.programas === "object" ? c.programas : {},
    // El diseño a pantalla completa (lib/poster) y su paleta. Que exista lo mira quien dibuja.
    poster: normalizarPoster(c.poster),
  };
}

const ID_DISENO = /^[a-z0-9-]{2,32}$/;
/** {diseno, paleta} con ids con forma de id, o null (el de partida del tipo). */
export const normalizarPoster = (p) => {
  const id = (v) => (typeof v === "string" && ID_DISENO.test(v) ? v : null);
  return id(p?.diseno) ? { diseno: p.diseno, paleta: id(p.paleta) } : null;
};

/** Lo guardado en la config si la clave existe (aunque sea null); si no, lo de la semilla. */
const guardada = (config, clave, semilla) => (Object.hasOwn(config, clave) ? config[clave] : semilla?.[clave]);

/** Config inicial de un negocio (lo que se guarda en la columna `config`). */
export function configInicial({ meta, premio, acciones, tema, brief }) {
  return {
    meta,
    premio,
    acciones,
    tema,
    brief: brief || "",
    promo: null,
    ubicaciones: [],
    notas: {},
    archivado: false,
  };
}
