// ============================================================================
// AVISOS AUTOMÁTICOS — las reglas
// ----------------------------------------------------------------------------
// Un aviso automático es una frase: "A quien lleva 21 días sin venir, a las
// 12:00, mandarle «…»". Cada tienda tiene su lista de reglas en su config (sin
// tablas nuevas) y el manager cambia cualquier pieza desde la pantalla: a quién,
// a qué hora, qué días y qué dice. Nada de esto necesita tocar código.
//
// Modular como los grupos del CRM: un DISPARO es una entrada en `DISPAROS` con
// su `incluye(contexto, valor)`. Añadir uno aquí = sale solo en el selector del
// manager, con su frase y su valor editable. Y el disparo `grupo` convierte
// cualquier grupo del CRM (lib/crm.js) en un aviso automático, sin más.
//
// Tres reglas que no se negocian, porque son las que evitan el spam:
//   1. Solo con la tienda abierta (lib/horario.js): si a esa hora aún no ha
//      abierto, sale al abrir; si ya ha cerrado, ese día no sale. Y una tienda
//      sin horario no manda nada solo (lo decide el motor).
//   2. Cada regla, una vez por ausencia: hasta que el cliente vuelve a pasar
//      por caja no se le repite lo mismo.
//   3. Una pausa entre avisos a la misma persona (`pausaAvisos`, una semana de
//      partida), sean automáticos o mandados a mano. Y como mucho uno al día.
//
// Funciones PURAS: las usan el motor (lib/motorAvisos.js), la pantalla y los
// tests. El envío de verdad va por el mismo camino que una campaña: el texto se
// escribe en el pase de cada uno (Apple no tiene mensajes propios) y cada envío
// queda en `campanas` con el grupo `auto:<id>`, que es lo que responde a "¿ya
// se lo dijimos?" y "¿volvió?".
// ============================================================================

import { GRUPOS, LISTA_GRUPOS, UMBRALES, esGrupo, perfilDe } from "./crm";
import { cartillasDe } from "./cartillas";
import { conPrograma, contexto, tipoDe, normalizarPrograma, vistaDePrograma, accionesDePrograma, aplicarPrograma } from "./tipos/motor";
import { singular } from "./acciones";
import { RESENA } from "./resenas";
import {
  DIAS, aMinutos, aHora, horaCorta, esHora, relojLocal, fechaLocal, tramosDe, tramoEn, sumarDias, diaDeFecha, rachaDe, cuandoTexto,
  inicioDelDia, cierreTras, abreEl,
} from "./horario";

const DIA = 24 * 60 * 60 * 1000;

export const MAX_TEXTO = 120;      // lo mismo que una campaña: una línea en la pantalla de bloqueo
export const MAX_REGLAS = 20;      // automáticos y programados, juntos
// Avisos al día a la misma persona, como mucho. Google corta en 3 por tarjeta y
// día (los que pasen de ahí llegan en silencio); Apple no pone tope, pero un
// pase que suena mucho se silencia o se borra. De partida, 1: más ya cansa.
export const LIMITE_DIA = { min: 1, max: 3, def: 1 };
export const normalizarLimiteDia = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= LIMITE_DIA.min ? Math.min(LIMITE_DIA.max, n) : LIMITE_DIA.def;
};
export const MAX_POR_REGLA = 400;
// «Recuperar a quien deja de venir»: cuánto tiene que faltar para escribirle.
export const RECUPERAR = { veces: 2.5, minDias: 21, hastaDias: 120 };
/** ¿Se ha ido de verdad? Su ritmo × `veces`, nunca antes de `minDias`, y no hace meses. */
export function recuperable(p) {
  if (!p || p.visitas < 2) return false;
  const dias = p.diasSinVenir ?? 0;
  return dias >= Math.max(RECUPERAR.minDias, RECUPERAR.veces * (p.ritmo ?? 0)) && dias < RECUPERAR.hastaDias;
}  // tope por envío, como las campañas (tiempo de una función serverless)
// Días entre dos avisos a la misma persona. Por debajo de PAUSA_CORTA, la
// pantalla avisa: a ese ritmo la tarjeta se vuelve ruido.
export const PAUSA_POR_DEFECTO = 7;
export const PAUSA_CORTA = 3;
export const MAX_PAUSA = 30;
// Si el reloj llega tarde más de esto, ese día ya no sale: un "¿merienda?" a
// las 20:00 no es lo que se programó.
export const VENTANA_MIN = 120;
// El reloj de fuera deja su latido con esta clave a cada pasada (cada 15 min):
// con 40 sin latido, está parado. Aquí y no en lib/relojAvisos.js porque la
// pantalla también lo mira, y este módulo es puro (sin la base).
export const CLAVE_RELOJ = "reloj:avisos";
export const RELOJ_VIVO_MIN = 40;

const GRUPO_AUTO = "auto:";
export const grupoDeRegla = (id) => `${GRUPO_AUTO}${id}`;
/** "auto:racha" -> "racha"; un grupo del CRM -> null. */
export const reglaDeGrupo = (g) => (typeof g === "string" && g.startsWith(GRUPO_AUTO) ? g.slice(GRUPO_AUTO.length) : null);

// ------------------------------------------------------------------ disparos
// `valor`: el número (o el grupo) que el manager cambia en la frase.
// `desde(x)`: desde cuándo cuenta "ya se lo dijimos". Por defecto, su última
// visita: lo que se le dijo antes de volver ya no cuenta.
// `programa`: lo que cambia de sus textos en una tienda de un tipo nuevo (lib/tipos: allí
// no hay cartilla ni puntos que sumar), o null si allí no se ofrece.
export const DISPAROS = {
  racha: {
    label: "Viene varios días seguidos",
    icon: "llama",
    descripcion: "Ha venido los últimos días que la tienda abrió, sin saltarse ninguno. Le llega a la mañana siguiente, antes de volver.",
    valor: { tipo: "numero", min: 2, max: 10, def: 4, unidad: "días seguidos" },
    frase: (v) => `ha venido ${v} días seguidos`,
    // Una vez por racha: si sigue viniendo, no se le repite cada mañana.
    incluye: (x, v) => x.racha >= v && !x.vinoHoy,
    desde: (x) => x.inicioRacha,
    sugerencia: "{racha} días seguidos viniendo: hoy tienes un detalle esperándote en caja.",
    caduca: true,
  },
  premio_listo: {
    label: "Tiene un premio sin recoger",
    icon: "regalo",
    descripcion: "Completó una cartilla (o se guardó el premio) y no ha vuelto a por él.",
    valor: { tipo: "numero", min: 0, max: 60, def: 3, unidad: "días sin venir" },
    frase: (v) => (v ? `tiene un premio sin recoger y lleva ${v} días sin venir` : "tiene un premio sin recoger"),
    incluye: (x, v) => x.pendiente && (x.perfil.diasSinVenir ?? 0) >= v,
    sugerencia: "Tu {premio} te está esperando en la barra. Pásate cuando quieras.",
    programa: {
      label: "Tiene algo por usar en la tarjeta",
      descripcion: "Le espera algo en la tarjeta (saldo, un premio, un regalo) y no ha vuelto a usarlo.",
      frase: (v) => (v ? `tiene algo por usar en la tarjeta y lleva ${v} días sin venir` : "tiene algo por usar en la tarjeta"),
      sugerencia: "Tienes algo esperándote en tu tarjeta. Pásate cuando quieras.",
    },
  },
  cerca_premio: {
    label: "Está a punto de conseguir el premio",
    icon: "diana",
    descripcion: "Le faltan muy pocos puntos. Con dos cartillas, cuenta la que tenga más cerca.",
    valor: { tipo: "numero", min: 1, max: 5, def: 1, unidad: "puntos o menos" },
    frase: (v) => (v === 1 ? "está a 1 punto del premio" : `está a ${v} puntos o menos del premio`),
    incluye: (x, v) => x.perfil.visitas > 0 && Boolean(x.cercana) && x.cercana.faltan <= v,
    sugerencia: "Estás a {faltan} de tu {premio}. ¿Te pasas hoy?",
    // Su valor son puntos. Quien está cerca en un tipo nuevo ya sale con el grupo «Les falta poco».
    programa: null,
  },
  sin_venir: {
    label: "Lleva tiempo sin venir",
    icon: "reloj",
    descripcion: "Ya había venido alguna vez y lleva esos días sin pasar por caja.",
    valor: { tipo: "numero", min: 3, max: 180, def: 21, unidad: "días" },
    frase: (v) => `lleva ${v} días sin venir`,
    incluye: (x, v) => x.perfil.visitas > 0 && (x.perfil.diasSinVenir ?? 0) >= v,
    sugerencia: "Hace tiempo que no te vemos. Tu tarjeta sigue aquí, con tus puntos.",
    programa: { sugerencia: "Hace tiempo que no te vemos. ¿Te pasas?" },
  },
  // Se mide con SU ritmo, pero sin dramas (18-12-2026, lo pidió Víctor): quien
  // viene a diario y falta cuatro días no se ha ido. Tiene que llevar
  // `RECUPERAR.veces` lo que suele tardar Y nunca menos de `RECUPERAR.minDias`
  // (vacaciones, un catarro, la tienda cerrada una semana). Ni a quien vino una
  // vez (eso es «segunda visita») ni a quien se fue hace meses (pasados
  // `hastaDias`, un «te echamos de menos» llega tarde y suena raro).
  // Una vez por ausencia, como todos.
  recuperar: {
    label: "Deja de venir a su ritmo",
    icon: "reloj",
    descripcion: "Ha venido varias veces y ya lleva más del doble de lo que suele tardar en volver (nunca antes de 3 semanas sin venir).",
    valor: { tipo: "ninguno", def: null },
    frase: () => "lleva más del doble de lo que suele tardar en volver",
    incluye: (x) => recuperable(x.perfil),
    sugerencia: "Hace tiempo que no te vemos. Tu tarjeta sigue aquí, con tus puntos. {si_cerca}",
    programa: { sugerencia: "Hace tiempo que no te vemos. {si_premio} {si_cerca}" },
  },
  // Solo para la meta «Que completen la cartilla» (lib/metasAvisos.js): a un punto
  // y ya tardando lo que suele (y al menos 2 días). A quien viene mañana como
  // siempre no hace falta recordárselo.
  a_punto_tarda: {
    label: "A un punto del premio y tardando en volver",
    icon: "diana",
    descripcion: "Le falta un punto y ya lleva sin venir lo que suele tardar (al menos 2 días).",
    valor: { tipo: "ninguno", def: null },
    frase: () => "está a 1 punto del premio y tarda en volver",
    incluye: (x) => x.perfil.visitas > 0 && !x.pendiente && Boolean(x.cercana) && x.cercana.faltan <= 1
      && (x.perfil.diasSinVenir ?? 0) >= Math.max(2, x.perfil.ritmo ?? 3),
    sugerencia: "Te falta {faltan} para tu {premio}. ¿Te pasas hoy?",
    soloMeta: true,
  },
  segunda_visita: {
    label: "Vino una vez y no ha vuelto",
    icon: "clientes",
    descripcion: "Primera visita hecha y ninguna más. La segunda es la que crea la costumbre.",
    valor: { tipo: "numero", min: 2, max: 60, def: 7, unidad: "días" },
    frase: (v) => `vino una sola vez y no ha vuelto en ${v} días`,
    incluye: (x, v) => x.perfil.visitas === 1 && (x.perfil.diasSinVenir ?? 0) >= v,
    sugerencia: "¿Repetimos? Cada visita suma en tu tarjeta.",
    programa: { sugerencia: "¿Repetimos? Te esperamos cuando quieras." },
  },
  // Solo para la meta «Que te dejen una reseña en Google» (lib/resenas.js). UNA vez en la vida
  // (`unaVez`): el motor mira todo el historial, no solo el último año. Con sus horas de margen,
  // para no pedirla con el cliente aún dentro del local ni por una visita que la caja deshace.
  tercera_visita: {
    label: "Ya ha venido tres veces",
    icon: "estrella",
    descripcion: "Ha venido tres veces o más y la última fue hace poco. Una sola vez a cada cliente.",
    valor: { tipo: "ninguno", def: null },
    frase: () => `ha venido ${RESENA.visitas} veces`,
    incluye: (x) => x.perfil.visitas >= RESENA.visitas && (x.perfil.diasSinVenir ?? 0) * 24 >= RESENA.trasHoras
      && (x.perfil.diasSinVenir ?? 0) <= RESENA.hastaDias,
    desde: () => 0,
    unaVez: true,
    // No busca que vuelvan: ni se deja a nadie sin él para comparar ni cuenta en «¿volvieron?».
    sinComparar: true,
    // Unos pocos al día: encenderla con quinientos clientes de siempre serían quinientos avisos de
    // golpe, y una tanda de reseñas el mismo día es lo que Google toma por falsas.
    alDia: RESENA.alDia,
    sugerencia: "Gracias por venir. ¿Nos dejas una reseña en Google? Tienes el enlace en tu tarjeta.",
    soloMeta: true,
  },
  sin_estrenar: {
    label: "Tiene la tarjeta sin estrenar",
    icon: "cartera",
    descripcion: "Se llevó la tarjeta al teléfono pero nunca la ha enseñado en caja.",
    valor: { tipo: "numero", min: 1, max: 60, def: 3, unidad: "días" },
    frase: (v) => `tiene la tarjeta desde hace ${v} días y aún no la ha usado`,
    incluye: (x, v) => x.perfil.visitas === 0 && (x.perfil.diasDesdeAlta ?? 0) >= v,
    sugerencia: "Tu tarjeta ya está lista: enséñala en caja y empieza a sumar.",
    programa: { sugerencia: "Tu tarjeta ya está lista: enséñala en caja la próxima vez." },
  },
  // Solo para los PROGRAMADOS (cada === "vez"): un día, a una hora, a todos.
  todos: {
    label: "Todos los clientes",
    icon: "megafono",
    descripcion: "Todos los que tienen la tarjeta en el teléfono.",
    valor: { tipo: "ninguno", def: null },
    frase: () => "tenga la tarjeta",
    incluye: () => true,
    sugerencia: "Esta tarde está tranquilo: ven a por tu café con calma.",
    programa: { sugerencia: "Esta tarde está tranquilo: ven con calma." },
    soloProgramado: true,
  },
  grupo: {
    label: "Está en un grupo de clientes",
    icon: "clientes",
    descripcion: "Cualquiera de los grupos de la pestaña Clientes.",
    valor: { tipo: "grupo", def: "fieles_frios" },
    frase: (v, programa = false) => `está en «${(programa && GRUPOS[v]?.programa?.label) || GRUPOS[v]?.label || v}»`,
    incluye: (x, v) => esGrupo(v) && GRUPOS[v].incluye(x.perfil),
    sugerencia: "Hace tiempo que no te vemos. En tu próxima visita tienes un detalle.",
  },
};

export const LISTA_DISPAROS = Object.entries(DISPAROS).map(([key, d]) => ({
  key, label: d.label, icon: d.icon, descripcion: d.descripcion, valor: d.valor, sugerencia: d.sugerencia, caduca: Boolean(d.caduca),
  soloProgramado: Boolean(d.soloProgramado), soloMeta: Boolean(d.soloMeta),
}));

/** Los de la tienda: los mismos o, con un tipo nuevo, los que allí tienen sentido, con sus textos. */
export function disparosDe(negocio) {
  if (!conPrograma(negocio)) return LISTA_DISPAROS;
  return LISTA_DISPAROS.filter((d) => DISPAROS[d.key].programa !== null).map((d) => {
    const { label = d.label, descripcion = d.descripcion, sugerencia = d.sugerencia } = DISPAROS[d.key].programa || {};
    return { ...d, label, descripcion, sugerencia };
  });
}

// Cuánto se prueba una tarjeta de mentira para saber qué puede llegar a tener: cuatro
// meses de visitas, un día tras otro, con compras de 2 y de 20 €.
const DIAS_DE_PRUEBA = 120;
const COMPRAS_DE_PRUEBA = [200, 2000];
const yaProbados = new WeakMap();

/**
 * ¿Puede una tarjeta de esta tienda tener algo por recoger (`listo`)? ¿Y quedarle poco
 * para algo (`cerca`)? Una meta que con su tipo no se cumpliría NUNCA (en un cashback no
 * hay un premio al que acercarse) no se ofrece. No lo dice el tipo: se prueba, con las
 * mismas acciones de la caja, así un tipo nuevo no tiene que acordarse de nada. Las
 * tiendas de siempre pueden las dos cosas. `casi`: qué se le diría al primero que se quedó
 * cerca, para la muestra del editor.
 * @returns {{listo:boolean, cerca:boolean, casi?:string}}
 */
export function quePuedeDar(negocio, ahora = Date.now()) {
  if (!conPrograma(negocio)) return { listo: true, cerca: true };
  if (!yaProbados.has(negocio)) yaProbados.set(negocio, probarTarjeta(negocio, ahora));
  return yaProbados.get(negocio);
}

function probarTarjeta(negocio, ahora) {
  const tipo = tipoDe(negocio), ctx = contexto(negocio, ahora), creado = new Date(ahora).toISOString();
  const da = { listo: false, cerca: false };
  const mirar = (cliente, cuando) => {
    const p = perfilDe(cliente, negocio, cuando);
    da.listo ||= p.completa;
    // Quien ya tiene algo por usar no está «a punto» para ningún aviso (contextoDe).
    if (p.cerca && !p.completa && !da.cerca) Object.assign(da, { cerca: true, casi: fraseCerca(cliente, negocio, contexto(negocio, cuando)) });
  };
  const config = negocio.programa || normalizarPrograma(negocio.tipo, null);
  for (const { estado } of tipo.ejemplos(config, ctx)) mirar({ creado, programa: { [tipo.clave]: estado } }, ahora);
  for (const compra of COMPRAS_DE_PRUEBA) {
    let cliente = { creado, programa: null };
    for (let i = 0; i < DIAS_DE_PRUEBA && !(da.listo && da.cerca); i += 1) {
      const dia = contexto(negocio, ahora + i * DIA);
      mirar(cliente, dia.ahora); // antes de tocarla: quien está a punto de renovar deja de estarlo al hacerlo
      // Lo de cada visita y, una vez al mes si no se puede, lo que lo ponga en marcha: vender el
      // bono, recargar. Todos los días no: al socio se le renovaría siempre y no acabaría nunca.
      const papeles = i % 28 ? ["principal"] : ["principal", "secundaria"];
      const pasos = accionesDePrograma(cliente, negocio, dia).filter((a) => !a.motivo && papeles.includes(a.papel))
        .sort((a, b) => a.papel.localeCompare(b.papel));
      const hecho = pasos.flatMap((a) => valoresDePrueba(a.entrada, compra).map((valor) => [a.clave, valor]))
        .reduce((r, [clave, valor]) => (r?.ok ? r : aplicarPrograma(cliente, negocio, clave, { valor }, dia)), null);
      if (hecho?.ok) cliente = hecho.cliente;
      mirar(cliente, dia.ahora);
    }
  }
  return da;
}

// Qué se teclea, por orden: en una lista, cada opción (la que ya tiene no vale otra vez).
function valoresDePrueba(entrada, compra) {
  if (!entrada) return [null];
  if (entrada.tipo === "opcion") return entrada.opciones.map((o) => o.valor);
  if (entrada.tipo === "cantidad") return [entrada.inicial ?? entrada.min ?? 1];
  return [Math.min(entrada.max ?? compra, Math.max(entrada.min ?? 1, compra))];
}

/**
 * Los grupos de clientes (conteoGrupos) sin los que con su tarjeta no puede cumplir nadie:
 * en un cashback, «Les falta poco» estaría a cero para siempre. Con alguien dentro, sale.
 */
export function gruposQueSalen(grupos, negocio) {
  if (!conPrograma(negocio)) return grupos;
  const da = quePuedeDar(negocio);
  const nunca = { a_punto: !da.cerca, premio_listo: !da.listo };
  return grupos.filter((g) => g.total > 0 || !nunca[g.key]);
}

/**
 * PROGRAMADO = sale cada vez que le toca (un día concreto, o los días marcados
 * de cada semana), no una vez por ausencia como un automático. Viven en la
 * misma lista y los manda el mismo motor; cambia la cuenta de "ya se lo dijimos"
 * (hoy, no desde su última visita) y que pueden saltarse la pausa.
 */
export const esProgramado = (r) => r?.cada === "vez";

export const esDisparo = (k) => typeof k === "string" && Object.hasOwn(DISPAROS, k);

// ----------------------------------------------------------------- variables
// Lo que se puede meter en el texto entre llaves. Cada cliente recibe lo suyo.
//   DATOS   se cambian por lo de cada uno: {premio} -> "cookie gratis".
//   FRASES  una frase entera que solo ven los que encajan; a los demás no les
//           sale nada. Así un mismo aviso le dice algo más a quien está a un
//           sello del premio, sin montar otro aviso para él.
// `nombre` es como lo ve el manager: las llaves son cosa de dentro.
export const VARIABLES = [
  { clave: "nombre", nombre: "Su nombre", ejemplo: "Marta", ayuda: "si la caja lo apuntó; si no, se quita solo" },
  { clave: "premio", nombre: "Su premio", ejemplo: "cookie gratis", ayuda: "el que tiene más cerca" },
  { clave: "faltan", nombre: "Lo que le falta", ejemplo: "1 cookie", ayuda: "para ese premio" },
  // No va en ninguna sugerencia a propósito (docs/RGPD.md, 1.6): «Marta, 21 días
  // sin venir» en la pantalla de bloqueo le dice a quien vea el teléfono más que el nombre.
  { clave: "dias", nombre: "Días sin venir", ejemplo: "21", ayuda: "desde su última visita. Sale en la pantalla de bloqueo: úsalo con cuidado" },
  { clave: "racha", nombre: "Días seguidos", ejemplo: "4", ayuda: "que lleva viniendo sin saltarse ninguno" },
  { clave: "visitas", nombre: "Sus visitas", ejemplo: "12", ayuda: "las veces que ha venido" },
  { clave: "tienda", nombre: "La tienda", ejemplo: "La Delicantería", ayuda: "su nombre" },
];

const ESTADOS_LEJOS = ["riesgo", "dormido", "perdido"];
const teFalta = (faltan, texto) => `Te ${faltan === 1 ? "falta" : "faltan"} ${texto}`;

export const FRASES = [
  {
    clave: "si_cerca", nombre: "Si está cerca del premio", ayuda: `Solo a quien le faltan ${UMBRALES.aPuntoFaltan} o menos`,
    frase: (x) => (x.cercana && !x.pendiente && x.cercana.faltan <= UMBRALES.aPuntoFaltan
      ? `${teFalta(x.cercana.faltan, x.vars.faltan)} para tu ${x.cercana.premio}.` : ""),
  },
  {
    clave: "si_premio", nombre: "Si tiene un premio sin recoger", ayuda: "Solo a quien tiene la cartilla llena o un premio guardado",
    frase: (x) => (x.pendiente ? `Tu ${x.vars.premio} te está esperando.` : ""),
  },
  {
    clave: "si_ausente", nombre: "Si hace tiempo que no viene", ayuda: "Solo a quien lleva sin venir más de lo normal en él",
    frase: (x) => (x.perfil.visitas > 0 && ESTADOS_LEJOS.includes(x.perfil.estado) ? "¡Cuánto tiempo sin verte!" : ""),
  },
  {
    clave: "si_habitual", nombre: "Si es de los de siempre", ayuda: "Solo a los habituales y a los mejores clientes",
    frase: (x) => (GRUPOS.habituales.incluye(x.perfil) || GRUPOS.campeones.incluye(x.perfil) ? "Gracias por venir siempre." : ""),
  },
];
const CLAVES_VARIABLE = new Set([...VARIABLES, ...FRASES].map((v) => v.clave));

// En un tipo nuevo «su premio» y «lo que le falta» no son datos sueltos (12,85 €, dos
// visitas para Oro…): lo dicen las dos frases, enteras. {premio} y {faltan} siguen
// valiendo si estaban en un texto de antes (ver varsDePrograma).
const FRASES_DE_PROGRAMA = {
  si_cerca: { nombre: "Si le queda muy poco", ayuda: "Solo a quien está cerca de lo siguiente de su tarjeta" },
  si_premio: { nombre: "Si tiene algo por usar", ayuda: "Solo a quien tiene algo esperando en la tarjeta" },
};
/** Los datos que el editor de textos ofrece en esta tienda. */
export const variablesDe = (negocio) => (conPrograma(negocio) ? VARIABLES.filter((v) => !["premio", "faltan"].includes(v.clave)) : VARIABLES);
/** Las frases que ofrece: las que alguna de sus tarjetas podría llegar a ver. */
export function frasesDe(negocio) {
  if (!conPrograma(negocio)) return FRASES;
  const da = quePuedeDar(negocio);
  return FRASES.filter((f) => (f.clave !== "si_cerca" || da.cerca) && (f.clave !== "si_premio" || da.listo))
    .map((f) => ({ ...f, ...FRASES_DE_PROGRAMA[f.clave] }));
}

/** Variables escritas en el texto que no existen ("{premo}"): se avisan antes de guardar. */
export const variablesDesconocidas = (texto) =>
  [...String(texto || "").matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !CLAVES_VARIABLE.has(k));

/**
 * Las variables de muestra cuando no le toca a nadie: las de la tienda, sin
 * inventar un nombre, y con TODAS las frases puestas para que se vea qué dicen.
 */
export function varsDeEjemplo(regla, negocio) {
  const c = conPrograma(negocio) ? null : negocio?.cartillas?.[0];
  const premio = c?.premio ?? negocio?.premio ?? "premio";
  const faltan = c ? `1 ${singular(c.nombre.toLowerCase())}` : "1 punto";
  const x = { cercana: { faltan: 1, premio }, pendiente: false, perfil: { visitas: 12, estado: "riesgo" }, vars: { premio, faltan } };
  return {
    premio,
    faltan,
    dias: String(["sin_venir", "segunda_visita"].includes(regla?.disparo) ? regla.valor : 21),
    racha: String(regla?.disparo === "racha" ? regla.valor : 4),
    visitas: "12",
    nombre: "",
    tienda: negocio?.nombre ?? "",
    si_cerca: FRASES[0].frase(x),
    si_premio: FRASES[1].frase({ ...x, pendiente: true }),
    si_ausente: FRASES[2].frase(x),
    si_habitual: "Gracias por venir siempre.",
    ...(conPrograma(negocio) ? varsDeMuestra(negocio) : {}),
  };
}

/**
 * Lo que lleva la tarjeta de la vista previa cuando no le toca a nadie: a medias, para que
 * se vea algo dibujado. En un tipo nuevo, su primer ejemplo (el que mejor luce).
 */
export function saldoDeEjemplo(negocio) {
  const tipo = tipoDe(negocio);
  if (tipo) {
    const config = negocio.programa || normalizarPrograma(negocio.tipo, null);
    return { programa: { [tipo.clave]: tipo.ejemplos(config, contexto(negocio))[0].estado } };
  }
  return {
    sellos: Math.max(1, Math.round((negocio.cartillas?.[0]?.meta ?? negocio.meta ?? 1) * 0.6)),
    sellos2: negocio.cartillas ? 2 : 0, premios: 0,
  };
}

/**
 * Rellena las variables y deja la frase bien escrita aunque falte alguna: sin
 * nombre, "{nombre}, te falta 1" queda "Te falta 1", no ", te falta 1".
 */
export function renderTexto(plantilla, vars = {}, { max = MAX_TEXTO } = {}) {
  const lleno = String(plantilla || "").replace(/\{(\w+)\}/g, (todo, k) => (Object.hasOwn(vars, k) ? String(vars[k] ?? "") : todo));
  const limpio = lleno
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([¡¿])\s+/g, "$1")
    .replace(/^[\s,;:.]+/, "")
    .replace(/,([.!?])/g, "$1")
    .trim()
    .replace(/^([¡¿]?)(\p{Ll})/u, (_, signo, letra) => signo + letra.toUpperCase());
  return limpio.length > max ? `${limpio.slice(0, max - 1).trimEnd()}…` : limpio;
}

/** Lo que mide el texto como le llega a quien más le sale (frases incluidas), sin cortar. */
export const largoMaximo = (plantilla, listaVars) =>
  Math.max(0, ...listaVars.map((v) => renderTexto(plantilla, v, { max: Infinity }).length));

// ------------------------------------------------------------------ contexto
/** La cartilla sin completar a la que menos le falta (null si no hay ninguna a medias). */
function cartillaCercana(cliente, negocio) {
  if (negocio?.tipo === "descuento") return null;
  return cartillasDe(cliente, negocio)
    .filter((c) => !c.completa && c.faltan > 0)
    .reduce((mejor, c) => (!mejor || c.faltan < mejor.faltan ? c : mejor), null);
}

/** "1 cookie", "2 cafés", "3 puntos": lo que le falta, con la palabra de su cartilla. */
function faltanTexto(c, negocio) {
  if (!c) return "";
  const palabra = negocio?.cartillas ? c.nombre.toLowerCase() : "puntos";
  return `${c.faltan} ${c.faltan === 1 ? singular(palabra) : palabra}`;
}

const minuscula = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const ALGO_ESPERANDO = "Tienes algo esperándote en tu tarjeta.";

/** Lo siguiente de su tarjeta, en mitad de una frase: «café y bollería», pero «Oro» (el nivel es un nombre propio). */
const siguienteDe = ({ meta, nivel }) => (nivel ? meta.nombre : minuscula(meta.nombre));

// Los que ya llevan su artículo o su número («un extra gratis», «2 cafés») y los que son algo
// que se hace («renovar»): sin el «tu».
const SIN_TU = /^(\d|(un|una|unos|unas|el|la|los|las|tu|tus|dos|tres|cuatro)(?!\p{L})|\p{L}+[aei]r(?!\p{L}))/iu;
const PLURAL = /^\p{L}{3,}[aeo]s(?!\p{L})/iu;
const tuyo = (que) => (SIN_TU.test(que) ? que : `${PLURAL.test(que.normalize("NFD").replace(/\p{M}/gu, "")) ? "tus" : "tu"} ${que}`);

/**
 * Lo que le falta, para leerlo FUERA de la tarjeta. Dentro, «Te faltan 40» va al lado de la
 * cifra de puntos y se entiende; en la pantalla de bloqueo hay que decir de qué: «Te faltan 40
 * puntos», «Te faltan Tarta y Zumo».
 */
function loQueFalta({ meta: { falta }, unidad, piezas }) {
  if (!/\d$/.test(falta)) return falta;
  const quedan = piezas?.nombres && piezas.hechas ? piezas.nombres.filter((_, i) => !piezas.hechas.includes(i)) : [];
  if (quedan.length === 1 || quedan.length === 2) return `Te ${quedan.length === 1 ? "falta" : "faltan"} ${quedan.join(" y ")}`;
  if (!/^\p{L}+$/u.test(unidad || "")) return falta;
  return `${falta} ${/(^|\D)1$/.test(falta) ? singular(unidad) : unidad}`;
}

/** «Te faltan 2 visitas para Oro.», «Te faltan 40 puntos para tu café.» */
function fraseCerca(cliente, negocio, ctx) {
  const v = vistaDePrograma(cliente, negocio, ctx);
  return v?.meta ? `${loQueFalta(v)} para ${v.nivel ? siguienteDe(v) : tuyo(siguienteDe(v))}.` : "Te queda muy poco para lo siguiente.";
}

/**
 * Lo mismo en un tipo nuevo (lib/tipos). El aviso sale en la pantalla de bloqueo: dice que
 * hay algo esperando, nunca cuánto saldo tiene (docs/RGPD.md, 1.6). Lo que le falta, con las
 * palabras de su tarjeta.
 */
function varsDePrograma(cliente, perfil, negocio) {
  const ctx = contexto(negocio), v = vistaDePrograma(cliente, negocio, ctx);
  return {
    premio: !perfil.completa && v?.meta ? siguienteDe(v) : "premio",
    faltan: "muy poco",
    si_cerca: perfil.cerca ? fraseCerca(cliente, negocio, ctx) : "",
    si_premio: perfil.completa ? ALGO_ESPERANDO : "",
  };
}

/** Las de la muestra: lo que podría leer alguien de esta tienda. Lo que con su tarjeta no puede pasar, vacío. */
function varsDeMuestra(negocio) {
  const da = quePuedeDar(negocio);
  return { premio: "premio", faltan: "muy poco", si_cerca: da.casi || "", si_premio: da.listo ? ALGO_ESPERANDO : "" };
}

/** Su estado guardado, para que la vista previa del dueño pinte la misma tarjeta (sin los toques de la caja). */
function programaDeVista(programa) {
  if (!programa) return null;
  const { _i: _toques, ...tipos } = programa;
  return tipos;
}

/**
 * Todo lo que las reglas preguntan de un cliente, calculado una vez.
 * @param {object} cliente fila de `clientes`
 * @param {object} perfil  de perfilDe() (lib/crm.js), con `contactable` ya cruzado con los registros
 * @param {object} negocio ficha del negocio (con horario)
 * @param {{fechas?:Set<string>, hoy:string}} extra días (locales) con visita, para las rachas
 */
export function contextoDe(cliente, perfil, negocio, { fechas = new Set(), hoy }) {
  const esCupon = negocio?.tipo === "descuento";
  const cartillas = esCupon ? [] : cartillasDe(cliente, negocio);
  const conPremio = cartillas.find((c) => c.completa || c.guardados > 0) || null;
  const esPrograma = conPrograma(negocio);
  // En un tipo nuevo, «cerca» lo dice el tipo; para las reglas es estar a uno.
  const cercana = esPrograma ? (perfil.cerca && !perfil.completa ? { faltan: 1, premio: "premio" } : null) : cartillaCercana(cliente, negocio);
  const { racha, inicio } = rachaDe(fechas, negocio?.horario ?? null, hoy);
  const nombre = String(cliente.nombre || "").trim().split(/\s+/)[0] || "";
  const x = {
    serial: cliente.serial,
    perfil,
    cercana,
    pendiente: esPrograma ? Boolean(perfil.completa) : Boolean(conPremio),
    racha,
    inicioRacha: inicio ? inicioDelDia(inicio, negocio?.horario?.zona) : 0,
    vinoHoy: fechas.has(hoy),
    desde: Date.parse(cliente.ultima_visita || cliente.creado || "") || 0,
    // Su cartilla tal cual, para que la vista previa del manager pinte el mismo pase que el texto.
    saldo: {
      sellos: cliente.sellos || 0, sellos2: cliente.sellos2 || 0, sellos3: cliente.sellos3 || 0, premios: cliente.premios || 0,
      guardados: cliente.guardados || 0, guardados2: cliente.guardados2 || 0, guardados3: cliente.guardados3 || 0,
      ...(esPrograma ? { programa: programaDeVista(cliente.programa) } : {}),
    },
    vars: {
      premio: (conPremio || cercana)?.premio ?? negocio?.premio ?? "",
      faltan: faltanTexto(cercana, negocio),
      dias: perfil.diasSinVenir === null || perfil.diasSinVenir === undefined ? "" : String(Math.floor(perfil.diasSinVenir)),
      racha: String(racha),
      visitas: String(perfil.visitas || 0),
      nombre,
      tienda: negocio?.nombre ?? "",
    },
  };
  // Las frases se arman con lo de arriba: una frase vacía es "a este no le toca".
  for (const f of FRASES) x.vars[f.clave] = f.frase(x);
  if (esPrograma) Object.assign(x.vars, varsDePrograma(cliente, { ...perfil, cerca: Boolean(cercana) }, negocio));
  return x;
}

/** Días (fecha local de la tienda) en los que vino cada cliente, desde el historial. */
export function fechasDeVisita(eventos, tiposVisita, zona) {
  const porSerial = new Map();
  for (const e of eventos) {
    if (!tiposVisita.includes(e.tipo)) continue;
    const t = Date.parse(e.ts);
    if (!t) continue;
    if (!porSerial.has(e.serial)) porSerial.set(e.serial, new Set());
    porSerial.get(e.serial).add(fechaLocal(t, zona));
  }
  return porSerial;
}

// ----------------------------------------------------------------- historial
/**
 * Qué se le dijo a quién y cuándo, a partir de las campañas guardadas.
 * `porRegla`: "<regla>|<serial>" -> último envío de esa regla a ese cliente.
 * `ultimo`: serial -> último aviso de cualquier tipo (para la pausa).
 */
export function enviosDe(campanas) {
  const porRegla = new Map();
  const ultimo = new Map();
  const veces = new Map(); // serial -> momentos de cada aviso (para el tope del día)
  for (const c of campanas || []) {
    const t = Date.parse(c.creado);
    if (!t) continue;
    const regla = reglaDeGrupo(c.grupo);
    for (const s of c.seriales || []) {
      if ((ultimo.get(s) ?? 0) < t) ultimo.set(s, t);
      if (regla && (porRegla.get(`${regla}|${s}`) ?? 0) < t) porRegla.set(`${regla}|${s}`, t);
      veces.set(s, [...(veces.get(s) || []), t]);
    }
    // Al apartado para comparar (lib/comparacion.js) no le llegó nada, pero para la
    // regla cuenta como dicho: si no, la siguiente pasada se lo mandaría.
    if (regla) {
      for (const s of c.excluidos || []) {
        if ((porRegla.get(`${regla}|${s}`) ?? 0) < t) porRegla.set(`${regla}|${s}`, t);
      }
    }
  }
  return { porRegla, ultimo, veces };
}

/** Copia del historial con un envío más (el motor lo usa para no repetir en la misma pasada). */
export function conEnvio(envios, reglaId, seriales, t) {
  const porRegla = new Map(envios.porRegla);
  const ultimo = new Map(envios.ultimo);
  const veces = new Map(envios.veces || []);
  for (const s of seriales) {
    porRegla.set(`${reglaId}|${s}`, t);
    ultimo.set(s, t);
    veces.set(s, [...(veces.get(s) || []), t]);
  }
  return { porRegla, ultimo, veces };
}

/**
 * Copia del historial con los de una regla de una vez en la vida (`unaVez`), aunque se les
 * mandara hace más de lo que mira el motor. Solo cuentan como dichos, no para la pausa.
 */
export function conPedidasSiempre(envios, reglaId, seriales) {
  const porRegla = new Map(envios.porRegla);
  for (const s of seriales) if (!porRegla.has(`${reglaId}|${s}`)) porRegla.set(`${reglaId}|${s}`, 1);
  return { ...envios, porRegla };
}

/** Los que quedan por salir hoy de una regla con tope al día; sin tope, infinitos. */
export function quedanHoy(regla, envios, inicioHoy) {
  const tope = DISPAROS[regla.disparo]?.alDia;
  if (!tope) return Infinity;
  const hoy = [...envios.porRegla].filter(([k, t]) => k.startsWith(`${regla.id}|`) && t >= inicioHoy).length;
  return Math.max(0, tope - hoy);
}

const SIN_ENVIOS = { porRegla: new Map(), ultimo: new Map(), veces: new Map() };

/** Los que cumplen la condición de la regla, se les pueda avisar o no. */
export function candidatos(regla, contextos) {
  const d = DISPAROS[regla.disparo];
  return d ? contextos.filter((x) => d.incluye(x, regla.valor)) : [];
}

/**
 * A quién le llega la regla AHORA: cumple la condición, tiene la tarjeta en el
 * teléfono, no se le ha dicho ya desde su última visita (o desde que empezó la
 * racha) y no ha recibido otro aviso hace menos de `pausaDias`.
 */
export function pausaCompartida(negocio) {
  return Math.max(PAUSA_POR_DEFECTO, normalizarPausa(negocio.pausaAvisos));
}

export function sinAvisoReciente(seriales, campanas, negocio, ahora = Date.now()) {
  const { ultimo } = enviosDe(campanas);
  return seriales.filter((s) => !ultimo.has(s) || ahora - ultimo.get(s) >= pausaCompartida(negocio) * DIA);
}

export function elegibles(regla, contextos, envios = SIN_ENVIOS, { ahora = Date.now(), pausaDias = PAUSA_POR_DEFECTO, compartida = false, inicioHoy = null, limiteDia = null } = {}) {
  const d = DISPAROS[regla.disparo];
  if (!d) return [];
  const pausaMs = pausaDias * DIA;
  // "Hoy" empieza a medianoche en la tienda; sin ese dato, las últimas 20 horas.
  const hoy = inicioHoy ?? ahora - 20 * 60 * 60 * 1000;
  return candidatos(regla, contextos).filter((x) => {
    // Tarjeta en el teléfono y sin haber dicho que no a las promos.
    if (!x.perfil.avisable) return false;
    const ya = envios.porRegla.get(`${regla.id}|${x.serial}`);
    // Un programado sale cada vez que le toca: lo que cuenta es si ya salió HOY.
    if (ya && ya >= (esProgramado(regla) ? hoy : d.desde ? d.desde(x) : x.desde)) return false;
    if (limiteDia && (envios.veces?.get(x.serial) || []).filter((t) => t >= hoy).length >= limiteDia) return false;
    if (!compartida && regla.ignorarPausa) return true;
    const ultimo = envios.ultimo.get(x.serial);
    return !(pausaMs > 0 && ultimo && ahora - ultimo < pausaMs);
  });
}

// ------------------------------------------------------------------- el reloj
/**
 * A qué minuto del día `fecha` sale la regla, o null si ese día no sale: no es
 * uno de sus días, la tienda cierra, o a esa hora ya ha cerrado del todo. Si aún
 * no ha abierto (o está en el descanso de mediodía), sale al abrir.
 */
export function momentoDelDia(regla, horario, fecha) {
  // Un programado de un día concreto sale ese día y ninguno más.
  if (regla.fecha) {
    if (fecha !== regla.fecha) return null;
  } else if (regla.dias?.length && !regla.dias.includes(diaDeFecha(fecha))) return null;
  const hora = aMinutos(regla.hora) ?? 0;
  const tramo = tramosDe(horario, fecha).find((t) => hora < t.cierra);
  return tramo ? Math.max(hora, tramo.abre) : null;
}

/** ¿Le toca salir en este repaso? Desde su hora y durante la ventana, con la tienda abierta. */
export function tocaAhora(regla, horario, reloj) {
  const m = momentoDelDia(regla, horario, reloj.fecha);
  if (m === null) return false;
  return reloj.minutos >= m && reloj.minutos < m + VENTANA_MIN && Boolean(tramoEn(horario, reloj.fecha, reloj.minutos));
}

/**
 * Las metas no tienen hora: cada cliente la suya (lib/horaDeAviso.js). ¿Le toca a
 * ESTE cliente en este repaso? Lo mismo que tocaAhora, con su hora.
 */
export const tocaAhoraA = (minutos, horario, reloj) => tocaAhora({ hora: aHora(Math.max(0, Math.min(minutos, 24 * 60 - 1))), dias: [] }, horario, reloj);

/**
 * La próxima vez que saldrá, para la pantalla: {fecha, hora, texto} o null si
 * en las dos próximas semanas no sale nunca (días marcados que la tienda cierra).
 */
export function proximoEnvio(regla, horario, ahora = Date.now()) {
  if (!regla.activa) return null;
  const reloj = relojLocal(ahora, horario?.zona);
  // Un día concreto que no está en las dos próximas semanas: ese día, si no ha pasado.
  if (regla.fecha && regla.fecha > sumarDias(reloj.fecha, 14)) {
    const m = momentoDelDia(regla, horario, regla.fecha);
    return m === null ? null : { fecha: regla.fecha, hora: horaCorta(aHora(m)), texto: `${cuandoTexto(regla.fecha, reloj.fecha)} a las ${horaCorta(aHora(m))}` };
  }
  for (let i = 0; i < 15; i += 1) {
    const fecha = sumarDias(reloj.fecha, i);
    const m = momentoDelDia(regla, horario, fecha);
    if (m === null || (i === 0 && m + VENTANA_MIN <= reloj.minutos)) continue;
    const hora = horaCorta(aHora(m));
    const enCurso = i === 0 && m <= reloj.minutos;
    return { fecha, hora, texto: enCurso ? `hoy desde las ${hora}` : `${cuandoTexto(fecha, reloj.fecha)} a las ${hora}` };
  }
  return null;
}

/** Hasta cuándo se mira si un mensaje de un día sigue puesto. Lo usa también el motor. */
export const DIAS_POR_RETIRAR = 7;

/**
 * Mensajes de un solo día (reglas con `caduca`) que ya hay que quitar: los que
 * ya han pasado por un cierre de la tienda (el primero después de mandarlos:
 * uno mandado a mano un domingo dura hasta que cierre el lunes). Solo a quien
 * sigue teniendo ESE texto en el pase: si luego le llegó otro, no se toca.
 *
 * Sin `mensajes` (null) responde solo por la fecha: el motor lo pregunta así
 * antes de cargar a los clientes, para no leer la base cada noche por nada.
 * @param {Map<string,string|null>|null} mensajes serial -> mensaje actual del pase
 * @returns {{texto:string, seriales:string[]}[]}
 */
export function porRetirar(campanas, reglas, mensajes, horario, ahora = Date.now()) {
  const caducan = new Set(reglas.filter((r) => r.caduca).map((r) => r.id));
  if (!caducan.size) return [];
  const reloj = relojLocal(ahora, horario?.zona);
  const out = [];
  for (const c of campanas || []) {
    const id = reglaDeGrupo(c.grupo);
    const t = Date.parse(c.creado);
    // Una semana basta: lo de antes ya se quitó, o el cliente vino y se borró solo.
    if (!id || !caducan.has(id) || !t || ahora - t > DIAS_POR_RETIRAR * DIA) continue;
    const cierre = cierreTras(horario, t);
    if (reloj.fecha < cierre.fecha || (reloj.fecha === cierre.fecha && reloj.minutos < cierre.minutos)) continue;
    const seriales = (c.seriales || []).filter((s) => !mensajes || mensajes.get(s) === c.texto);
    if (seriales.length) out.push({ texto: c.texto, seriales });
  }
  return out;
}

// --------------------------------------------------------------- las frases
/** "los días que abre", "de lunes a jueves", "lunes, miércoles y viernes". */
export function diasTexto(dias) {
  if (!dias?.length) return "los días que abre";
  if (dias.length === 7) return "todos los días";
  const orden = [...dias].sort((a, b) => a - b);
  const seguidos = orden.every((d, i) => i === 0 || d === orden[i - 1] + 1);
  if (seguidos && orden.length > 2) return `de ${DIAS[orden[0]]} a ${DIAS[orden.at(-1)]}`;
  const nombres = orden.map((d) => DIAS[d]);
  return nombres.length === 1 ? `los ${nombres[0]}${nombres[0].endsWith("s") ? "" : "s"}` : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
}

/** La regla dicha en castellano, en dos trozos: a quién y cuándo. */
export function fraseRegla(regla, negocio = null) {
  const base = DISPAROS[regla.disparo];
  const d = conPrograma(negocio) ? { ...base, ...base?.programa } : base;
  const cuando = regla.fecha
    ? `el ${new Date(`${regla.fecha}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })} a las ${horaCorta(regla.hora)}`
    : `a las ${horaCorta(regla.hora)}, ${diasTexto(regla.dias)}`;
  return {
    quien: regla.disparo === "todos" ? "A todos" : `A quien ${d ? d.frase(regla.valor, conPrograma(negocio)) : "…"}`,
    cuando,
  };
}

// ----------------------------------------------------------- validar y leer
const textoCorto = (v, max) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

function valorDe(d, v) {
  if (d.valor.tipo === "ninguno") return null;
  if (d.valor.tipo === "grupo") return esGrupo(v) ? v : d.valor.def;
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(d.valor.max, Math.max(d.valor.min, n)) : d.valor.def;
}

/** Una regla limpia, o null si le falta lo imprescindible. */
export function normalizarRegla(r) {
  if (!r || typeof r !== "object" || !esDisparo(r.disparo)) return null;
  if (typeof r.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(r.id)) return null;
  const d = DISPAROS[r.disparo];
  const texto = textoCorto(r.texto, MAX_TEXTO);
  if (!texto) return null;
  const dias = Array.isArray(r.dias)
    ? [...new Set(r.dias.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort((a, b) => a - b)
    : [];
  return {
    id: r.id,
    nombre: textoCorto(r.nombre, 40) || d.label,
    activa: r.activa === true,
    disparo: r.disparo,
    valor: valorDe(d, r.valor),
    hora: esHora(r.hora) ? r.hora : "12:00",
    dias: dias.length === 7 ? [] : dias,
    texto,
    caduca: r.caduca === true,
    // Lo de los programados solo se guarda si está: una regla de antes no cambia.
    ...(r.cada === "vez" ? { cada: "vez" } : {}),
    ...(r.cada === "vez" && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha || "") ? { fecha: r.fecha } : {}),
    ...(r.cada === "vez" && r.ignorarPausa === true ? { ignorarPausa: true } : {}),
  };
}

/** Lista guardada -> lista limpia (sin repetidas ni rotas). null si no es una lista. */
export function normalizarReglas(lista) {
  if (!Array.isArray(lista)) return null;
  const vistas = new Set();
  const out = [];
  for (const r of lista.slice(0, MAX_REGLAS)) {
    const n = normalizarRegla(r);
    if (n && !vistas.has(n.id)) {
      vistas.add(n.id);
      out.push(n);
    }
  }
  return out;
}

/**
 * Lo que llega del manager al guardar. Estricto: una regla rota no se tira en
 * silencio, se dice cuál es.
 * @returns {{reglas:object[]} | {error:string}}
 */
export function validarReglas(lista) {
  if (!Array.isArray(lista)) return { error: "Faltan los avisos" };
  if (lista.length > MAX_REGLAS) return { error: `Como mucho ${MAX_REGLAS} avisos entre automáticos y programados` };
  const reglas = [];
  for (const r of lista) {
    const nombre = textoCorto(r?.nombre, 40) || "sin nombre";
    if (!esDisparo(r?.disparo) || DISPAROS[r.disparo].soloMeta) return { error: `El aviso «${nombre}» no dice a quién va` };
    // Las metas no son reglas guardadas: su id es suyo (lib/metasAvisos.js).
    if (String(r?.id || "").startsWith("meta-")) return { error: `«${nombre}»: ese identificador está reservado` };
    if (DISPAROS[r.disparo].soloProgramado && r.cada !== "vez") return { error: `«${nombre}»: «a todos» solo vale para un aviso programado` };
    if (!textoCorto(r?.texto, 10_000)) return { error: `El aviso «${nombre}» no tiene texto` };
    if (String(r.texto).trim().length > MAX_TEXTO) return { error: `El texto de «${nombre}» pasa de ${MAX_TEXTO} letras` };
    const malas = variablesDesconocidas(r.texto);
    if (malas.length) return { error: `En «${nombre}» no existe {${malas[0]}}. Usa: ${VARIABLES.map((v) => `{${v.clave}}`).join(" ")}` };
    if (!esHora(r?.hora)) return { error: `La hora de «${nombre}» no es válida` };
    const n = normalizarRegla(r);
    if (!n) return { error: `El aviso «${nombre}» no es válido` };
    if (reglas.some((x) => x.id === n.id)) return { error: "Hay dos avisos con el mismo identificador" };
    reglas.push(n);
  }
  return { reglas };
}

export function normalizarPausa(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_PAUSA, Math.max(0, n)) : PAUSA_POR_DEFECTO;
}

/** Identificador libre para una regla nueva ("sin-venir-2"). */
export function idNuevo(disparo, reglas) {
  const base = String(disparo).replace(/_/g, "-");
  const usados = new Set(reglas.map((r) => r.id));
  if (!usados.has(base)) return base;
  let i = 2;
  while (usados.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

/**
 * Aviso programado nuevo: a todos, a una hora, el día que se diga (o cada semana).
 * `base` permite empezarlo ya relleno (las ideas del CRM: "los martes por la tarde…").
 * Sin día en `base`, de partida sale UNA vez: el próximo día que abra la tienda
 * (con `hoy`). Lo frecuente se elige a propósito, nunca viene puesto.
 */
export function programadoNuevo(reglas, base = {}, { horario = null, hoy = null, negocio = null } = {}) {
  const cuando = base.fecha || Array.isArray(base.dias) || !hoy ? {} : { fecha: proximoDiaAbierto(horario, hoy) };
  const disparo = base.disparo && esDisparo(base.disparo) ? base.disparo : "todos";
  return {
    id: idNuevo(`prog-${disparo}`, reglas),
    nombre: base.nombre || "Aviso programado",
    activa: true,
    disparo,
    valor: base.valor ?? DISPAROS[disparo].valor.def,
    hora: esHora(base.hora) ? base.hora : "10:00",
    dias: Array.isArray(base.dias) ? base.dias : [],
    texto: base.texto || (conPrograma(negocio) && DISPAROS[disparo].programa?.sugerencia) || DISPAROS[disparo].sugerencia,
    caduca: base.caduca !== false,
    cada: "vez",
    ...(base.fecha ? { fecha: base.fecha } : {}),
    ...cuando,
  };
}

/** El primer día a partir de mañana en que abre la tienda (mañana, sin horario). */
export function proximoDiaAbierto(horario, hoy) {
  for (let i = 1; i <= 14; i += 1) {
    const fecha = sumarDias(hoy, i);
    if (!horario || abreEl(horario, fecha)) return fecha;
  }
  return sumarDias(hoy, 1);
}

/**
 * ¿Cuánto es "a menudo"? Lo que dice la pantalla de un programado según los días
 * por semana que sale: uno es lo recomendable; desde dos, se avisa; todos los
 * que abre la tienda es un aviso DIARIO.
 * @param {number} dias     días marcados a la semana
 * @param {number} abiertos días que abre la tienda a la semana
 * @returns {{nivel:"bien"|"ojo"|"mal", texto:string}}
 */
export function frecuenciaSemanal(dias, abiertos) {
  if (dias <= 1) return { nivel: "bien", texto: "Una vez a la semana: lo recomendable." };
  if (dias >= abiertos || dias >= 5) {
    return { nivel: "mal", texto: "Es un aviso DIARIO. A ese ritmo la tarjeta se vuelve ruido: la gente la silencia o la borra, y ya no le llega nada." };
  }
  if (dias === 2) return { nivel: "ojo", texto: "Dos días a la semana a todos ya es mucho. Úsalo solo si cada día dice algo distinto." };
  return { nivel: "mal", texto: `${dias} días a la semana es casi a diario: cansa, y la gente acaba silenciando la tarjeta. Mejor uno.` };
}

/** Regla nueva de un disparo, lista para editar: su valor y su texto de partida. */
export function reglaNueva(disparo, reglas, negocio = null) {
  const d = disparosDe(negocio).find((x) => x.key === disparo) ?? DISPAROS[disparo];
  return {
    id: idNuevo(disparo, reglas),
    nombre: d.label,
    activa: true,
    disparo,
    valor: d.valor.def,
    hora: "12:00",
    dias: [],
    texto: d.sugerencia,
    caduca: Boolean(d.caduca),
  };
}

/**
 * Las de partida de cualquier tienda que no haya tocado nada. Todas apagadas:
 * son ideas para encender, no avisos que salen solos. La tienda elige cuáles.
 */
export const PLANTILLAS = [
  { id: "racha", nombre: "Premio a la racha", activa: false, disparo: "racha", valor: 4, hora: "09:00", dias: [], caduca: true, texto: DISPAROS.racha.sugerencia },
  { id: "premio-pendiente", nombre: "Premio sin recoger", activa: false, disparo: "premio_listo", valor: 3, hora: "10:00", dias: [], texto: DISPAROS.premio_listo.sugerencia },
  { id: "a-un-paso", nombre: "A un paso del premio", activa: false, disparo: "cerca_premio", valor: 1, hora: "17:00", dias: [], texto: DISPAROS.cerca_premio.sugerencia },
  { id: "te-echamos-de-menos", nombre: "Te echamos de menos", activa: false, disparo: "sin_venir", valor: 21, hora: "12:00", dias: [], texto: DISPAROS.sin_venir.sugerencia },
  { id: "segunda-visita", nombre: "Segunda visita", activa: false, disparo: "segunda_visita", valor: 7, hora: "10:00", dias: [], texto: DISPAROS.segunda_visita.sugerencia },
  { id: "sin-estrenar", nombre: "Tarjeta sin estrenar", activa: false, disparo: "sin_estrenar", valor: 3, hora: "11:00", dias: [], texto: DISPAROS.sin_estrenar.sugerencia },
];

/** Etiqueta de un envío guardado: el grupo del CRM o el nombre de la regla automática. */
export function etiquetaEnvio(grupo, reglas, negocio = null) {
  const id = reglaDeGrupo(grupo);
  if (id) return reglas.find((r) => r.id === id)?.nombre || "Aviso automático";
  if (grupo === "todos") return "Promo para todos";
  if (grupo === "momento") return "Aviso de un día, para todos";
  return (conPrograma(negocio) && GRUPOS[grupo]?.programa?.label) || LISTA_GRUPOS.find((g) => g.key === grupo)?.label || grupo;
}
