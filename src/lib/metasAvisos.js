// ============================================================================
// LAS METAS: lo que el dueño quiere conseguir, con un interruptor cada una
// ----------------------------------------------------------------------------
// Al dueño no le importa configurar disparos, días ni horas (18-12-2026, lo
// pidió Víctor): abre Avisos para que vuelva la gente. Cada META es una de
// esas ganas («que recojan sus premios», «que vuelva quien se enfría»), dicha en
// una frase, con UN interruptor. Lo demás lo pone fiddle y no se toca:
//
//   a quién     el disparo de lib/automatizaciones.js (los que se miden por el
//               ritmo de cada uno, como el CRM)
//   cuándo      a cada uno, antes de la hora a la que suele venir (lib/horaDeAviso.js),
//               siempre con la tienda abierta
//   cuánto      una vez por ausencia, la pausa de una semana entre avisos (la de
//               todos, también los de a mano) y como mucho uno al día
//   qué orden   el de `METAS`: si alguien encaja en dos, le llega la de arriba
//   qué dice    nuestro texto; el dueño puede cambiarlo (el lápiz), nada más
//
// Debajo, por dentro, una meta es una regla más (`reglasDeMetas`) y va por el
// mismo motor, la misma memoria (`campanas`, grupo `auto:meta-<clave>`) y los
// mismos topes que las reglas a medida. Una meta nueva = una entrada aquí.
//
// Con una tarjeta de otro tipo (lib/tipos) son las mismas ganas dichas de otra manera
// (`programa`: ni cartilla ni puntos que sumar), y no se ofrece la que con su tipo no se
// cumpliría nunca (`pide`, ver quePuedeDar). Por eso la pantalla y el motor las piden con
// la tienda: `metasDe(negocio)` y `reglasDeMetas(metas, negocio)`.
//
// Apagadas de partida: nada sale solo hasta que la tienda enciende una.
// ============================================================================

import { MAX_TEXTO, variablesDesconocidas, VARIABLES, DISPAROS, quePuedeDar } from "./automatizaciones";
import { conPrograma } from "./tipos/motor";
import { pideMal } from "./resenas";

export const METAS = [
  {
    clave: "premio",
    titulo: "Que recojan sus premios",
    icon: "regalo",
    frase: "A quien tiene un premio esperando y lleva 3 días sin venir a por él.",
    disparo: "premio_listo",
    valor: 3,
    texto: "Tu {premio} te está esperando. Pásate cuando quieras.",
    pide: "listo",
    programa: {
      titulo: "Que usen lo que tienen en la tarjeta",
      frase: "A quien le espera algo en la tarjeta y lleva 3 días sin venir a usarlo.",
      texto: "Tienes algo esperándote en tu tarjeta. Pásate cuando quieras.",
    },
  },
  {
    clave: "a_punto",
    titulo: "Que completen la cartilla",
    icon: "diana",
    frase: "A quien le falta un punto para el premio y ya tarda más de lo que suele en volver.",
    disparo: "a_punto_tarda",
    valor: null,
    texto: "Te falta {faltan} para tu {premio}. ¿Te pasas hoy?",
    pide: "cerca",
    programa: {
      titulo: "Que lleguen a lo siguiente",
      frase: "A quien le queda muy poco para lo siguiente de su tarjeta y ya tarda más de lo que suele en volver.",
      // Sin «¿te pasas hoy?»: en una racha, si esta semana ya vino, hoy no le suma.
      texto: "{si_cerca} Te esperamos.",
    },
  },
  {
    clave: "segunda",
    titulo: "Que vuelvan una segunda vez",
    icon: "clientes",
    frase: "A quien vino una vez y en una semana no ha vuelto. La segunda visita es la que crea la costumbre.",
    disparo: "segunda_visita",
    valor: 7,
    texto: "¿Repetimos? Cada visita suma en tu tarjeta.",
    programa: { texto: "¿Repetimos? Te esperamos cuando quieras." },
  },
  {
    clave: "recuperar",
    titulo: "Recuperar a quien deja de venir",
    icon: "reloj",
    frase: "A quien ya lleva más del doble de lo que suele tardar en volver, y nunca antes de 3 semanas sin venir.",
    disparo: "recuperar",
    valor: null,
    texto: "Hace tiempo que no te vemos. Tu tarjeta sigue aquí, con tus puntos. {si_cerca}",
    programa: { texto: "Hace tiempo que no te vemos. {si_premio} {si_cerca}" },
  },
  // La única que no busca que vuelvan (lib/resenas.js): por eso va la última. `necesita`: sin ese
  // dato del contacto no sale nada, aunque esté encendida. `reparo`: qué no puede decir su texto.
  {
    clave: "resena",
    titulo: "Que te dejen una reseña en Google",
    icon: "estrella",
    frase: "A quien ya ha venido tres veces, cuando ya se ha ido. Una sola vez a cada cliente, y a unos pocos cada día. Se le pide a todos por igual y sin dar nada a cambio: Google no deja premiar las reseñas ni pedírselas solo a los contentos.",
    disparo: "tercera_visita",
    valor: null,
    texto: DISPAROS.tercera_visita.sugerencia,
    necesita: "resena",
    reparo: pideMal,
  },
];

/** ¿Le falta a esta meta algo que tiene que poner la tienda (el enlace de sus reseñas)? */
export const leFalta = (meta, negocio) => Boolean(meta?.necesita) && !negocio?.contacto?.[meta.necesita];

/** Las metas de esta tienda, en su orden: las que con su tarjeta tienen sentido, con sus textos. */
export function metasDe(negocio = null) {
  if (!conPrograma(negocio)) return METAS;
  const da = quePuedeDar(negocio);
  return METAS.filter((m) => !m.pide || da[m.pide]).map((m) => ({ ...m, ...m.programa }));
}

export const PREFIJO_META = "meta-";
export const idDeMeta = (clave) => `${PREFIJO_META}${clave}`;
export const esIdDeMeta = (id) => typeof id === "string" && id.startsWith(PREFIJO_META);
export const metaDeId = (id) => (esIdDeMeta(id) ? METAS.find((m) => idDeMeta(m.clave) === id) ?? null : null);

const textoLimpio = (v) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

/**
 * Lo guardado (`config.metasAvisos`) -> {clave: {activa, texto|null}} para todas
 * las metas. Lo que falte o venga mal, apagado y con nuestro texto.
 */
export function normalizarMetas(guardado) {
  const g = guardado && typeof guardado === "object" ? guardado : {};
  return Object.fromEntries(METAS.map((m) => {
    const t = textoLimpio(g[m.clave]?.texto);
    const propio = t && t.length <= MAX_TEXTO && !variablesDesconocidas(t).length && t !== m.texto && !m.reparo?.(t) ? t : null;
    return [m.clave, { activa: g[m.clave]?.activa === true, texto: propio }];
  }));
}

/**
 * Lo que llega del dueño: un cambio a UNA o varias metas ({clave: {activa?, texto?}}).
 * Estricto, como validarReglas: un texto que no vale se dice, no se tira en silencio.
 * `texto: null` (o el nuestro) vuelve a nuestro texto.
 * @returns {{metas:object} | {error:string}}
 */
export function validarCambioDeMetas(cambio, actuales) {
  if (!cambio || typeof cambio !== "object") return { error: "Faltan las metas" };
  const metas = normalizarMetas(actuales);
  for (const [clave, c] of Object.entries(cambio)) {
    const m = METAS.find((x) => x.clave === clave);
    if (!m) return { error: `No existe la meta «${clave}»` };
    if (!c || typeof c !== "object") return { error: `«${m.titulo}»: cambio no válido` };
    if (c.activa !== undefined) metas[clave].activa = c.activa === true;
    if (c.texto !== undefined) {
      const t = textoLimpio(c.texto);
      if (!t || t === m.texto) metas[clave].texto = null;
      else {
        if (t.length > MAX_TEXTO) return { error: `El texto de «${m.titulo}» pasa de ${MAX_TEXTO} letras` };
        const malas = variablesDesconocidas(t);
        if (malas.length) return { error: `En «${m.titulo}» no existe {${malas[0]}}. Usa: ${VARIABLES.map((v) => `{${v.clave}}`).join(" ")}` };
        const reparo = m.reparo?.(t);
        if (reparo) return { error: reparo };
        metas[clave].texto = t;
      }
    }
  }
  return { metas };
}

/**
 * Las metas como reglas, en su orden (el de prioridad). Sin hora: la pone cada
 * cliente (`horaPropia`, lib/horaDeAviso.js). Todas, encendidas o no: el motor
 * filtra por `activa`, la pantalla cuenta a quién le llegaría.
 */
export function reglasDeMetas(metasAvisos, negocio = null) {
  const metas = normalizarMetas(metasAvisos);
  return metasDe(negocio).filter((m) => DISPAROS[m.disparo]).map((m) => ({
    id: idDeMeta(m.clave),
    nombre: m.titulo,
    activa: metas[m.clave].activa && !leFalta(m, negocio),
    disparo: m.disparo,
    valor: m.valor,
    hora: null,
    horaPropia: true,
    dias: [],
    texto: metas[m.clave].texto || m.texto,
    caduca: false,
    meta: m.clave,
  }));
}

// ----------------------------------------------------- lo de antes de las metas
// Las tiendas que ya tenían avisos (Forn Almenar, 18-12-2026: interruptor y tres
// reglas encendidas) no pueden encontrarse las metas apagadas y sus reglas
// sonando a escondidas en «Reglas a medida». Mientras la tienda no haya guardado
// sus metas, cada regla de partida ENCENDIDA (con el interruptor de las reglas
// encendido) cuenta como su meta encendida, con SU texto, y deja de salir como
// regla: no sale dos veces. La primera vez que se guarda algo de Avisos
// (/api/automatizaciones), las metas quedan guardadas así y esas reglas, apagadas.
// Solo los ids de las de partida (PLANTILLAS, la semilla de La Delicantería): una
// regla hecha a mano se queda como regla.
export const REGLA_DE_ANTES = { premio: "premio-pendiente", a_punto: "a-un-paso", segunda: "segunda-visita", recuperar: "te-echamos-de-menos" };

const guardadas = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/**
 * Las metas de una tienda a partir de su config: las guardadas o, si aún no
 * hay, las que salen de sus reglas de partida encendidas.
 */
export function metasDeConfig({ metasAvisos, automatizaciones = [], avisosActivos = false }) {
  if (guardadas(metasAvisos)) return normalizarMetas(metasAvisos);
  const deAntes = {};
  if (avisosActivos) {
    for (const m of METAS) {
      const r = (automatizaciones || []).find((x) => x.id === REGLA_DE_ANTES[m.clave] && x.activa === true);
      // El texto solo pasa si lo escribió la tienda. Si es el nuestro de antes (la `sugerencia`
      // de su disparo, que es lo que traía Forn Almenar, 19-12-2026), sale el de la meta, que
      // es el nuevo: si no, se quedaría para siempre con la frase vieja sin haberla elegido.
      const propio = r && r.texto !== DISPAROS[r.disparo]?.sugerencia ? r.texto : undefined;
      if (r) deAntes[m.clave] = { activa: true, texto: propio };
    }
  }
  return normalizarMetas(deAntes);
}

/**
 * Las reglas que ya hacen de meta (sin metas guardadas): el motor no las manda
 * como reglas y la pantalla de reglas a medida las enseña apagadas.
 * @param {{metasGuardadas?:boolean, metasAvisos:object}} negocio
 */
export function reglasAbsorbidas(negocio) {
  if (negocio?.metasGuardadas) return new Set();
  return new Set(METAS.filter((m) => negocio?.metasAvisos?.[m.clave]?.activa).map((m) => REGLA_DE_ANTES[m.clave]));
}

/** ¿Tiene alguna meta encendida? */
export const algunaMeta = (metasAvisos) => Object.values(normalizarMetas(metasAvisos)).some((m) => m.activa);
