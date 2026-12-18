// ============================================================================
// A QUÉ HORA LE LLEGA EL AVISO A CADA UNO
// ----------------------------------------------------------------------------
// Las metas (lib/metasAvisos.js) no tienen hora: la decide fiddle, persona a
// persona. Un aviso que llega justo antes de cuando alguien suele salir hacia
// la tienda es un recordatorio; a otra hora, ruido. Por orden:
//
//   1. SUYA       con `MIN_VISITAS` visitas o más, la hora a la que suele venir
//                 (la mediana: un día raro no la mueve). El aviso, `ANTES` antes.
//   2. PARECIDOS  sin costumbre propia, la de los clientes como él (mismo estado
//                 del CRM: nuevos con nuevos, los que se enfrían con los que se
//                 enfrían), si hay al menos `MIN_PARECIDOS` con hora propia.
//   3. TRANQUILA  sin eso, un rato tranquilo de la tienda: la hora con menos
//                 gente de entre las que ya tienen movimiento. A quien aún no
//                 tiene costumbre se le invita cuando hay sitio, no a la cola de
//                 la hora punta.
//   4. DE PARTIDA sin historial, `HORA_DE_PARTIDA`.
//
// Y EL DÍA: si alguien viene siempre los mismos días de la semana (el martes y
// el jueves del mercado), el aviso sale uno de esos días. Solo si los números lo
// sostienen (`diasHabituales`): bastantes visitas, casi todas esos días y una
// probabilidad de que fuera casualidad por debajo de `AZAR_MAX`. Si no, cualquier
// día que abra la tienda.
//
// Siempre con la tienda abierta: eso lo pone el motor (tocaAhora con la hora de
// cada uno, lib/automatizaciones.js). Funciones PURAS, con la hora de la TIENDA
// (horario.zona): el servidor vive en UTC.
// ============================================================================

import { soloVisitas, mediana } from "./crm";
import { relojLocal, normalizarDia } from "./horario";

export const ANTES = 60;            // minutos antes de su hora
export const MIN_VISITAS = 3;       // con menos, una hora suelta no es una costumbre
export const MIN_PARECIDOS = 5;     // con menos, «los como él» son dos o tres personas
export const HORA_DE_PARTIDA = 11 * 60;
// Una hora cuenta como «con movimiento» si tiene al menos esta parte de la punta:
// la más vacía de todas suele ser la que nadie viene (y ahí no hay nadie a quien parecerse).
const MOVIMIENTO = 0.25;

/** serial -> minutos del día (hora de la tienda) de cada visita. */
export function minutosDeVisita(eventos, zona) {
  const out = new Map();
  for (const [serial, lista] of visitasDe(eventos, zona)) out.set(serial, lista.map((v) => v.minutos));
  return out;
}

/** serial -> [{minutos, dia}] de cada visita (hora y día de la semana de la tienda, 0 = lunes). */
export function visitasDe(eventos, zona) {
  const out = new Map();
  for (const e of soloVisitas(eventos)) {
    const { minutos, dia } = relojLocal(Date.parse(e.ts), zona);
    if (!out.has(e.serial)) out.set(e.serial, []);
    out.get(e.serial).push({ minutos, dia });
  }
  return out;
}

// ------------------------------------------------------------------- el día
export const DIAS_MIN_VISITAS = 6;  // con menos, cualquier reparto es casualidad
export const DIAS_CUBREN = 0.8;     // sus días tienen que llevarse al menos esta parte de sus visitas
export const AZAR_MAX = 0.01;       // y que por azar saliera así, menos de un 1 %

/** P(X ≥ k) con X ~ Binomial(n, p): cuántas veces saldría esto por pura suerte. */
export function colaBinomial(n, k, p) {
  let total = 0;
  let comb = 1; // C(n, i), se va calculando
  for (let i = 0; i <= n; i += 1) {
    if (i > 0) comb = (comb * (n - i + 1)) / i;
    if (i >= k) total += comb * p ** i * (1 - p) ** (n - i);
  }
  return Math.min(1, total);
}

/**
 * Los días de la semana en los que viene, si de verdad tiene costumbre; null si no.
 * Sus días = los que repite (2 visitas o más). Valen solo si dejan fuera al menos
 * dos días que la tienda abre (si no, no dicen nada), se llevan `DIAS_CUBREN` de sus
 * visitas y, con la tienda abriendo `abiertos` días, que cayeran ahí por azar tiene
 * una probabilidad menor que `AZAR_MAX`.
 * @param {number[]} dias     día de la semana (0 = lunes) de cada visita
 * @param {number[]} abiertos los días de la semana que abre la tienda
 * @returns {number[]|null}
 */
export function diasHabituales(dias, abiertos) {
  if (!dias || dias.length < DIAS_MIN_VISITAS || !abiertos?.length) return null;
  const veces = new Map();
  for (const d of dias) veces.set(d, (veces.get(d) || 0) + 1);
  const suyos = [...veces].filter(([d, n]) => n >= 2 && abiertos.includes(d)).map(([d]) => d).sort((a, b) => a - b);
  if (!suyos.length || suyos.length > abiertos.length - 2) return null;
  const dentro = suyos.reduce((s, d) => s + veces.get(d), 0);
  if (dentro / dias.length < DIAS_CUBREN) return null;
  return colaBinomial(dias.length, dentro, suyos.length / abiertos.length) < AZAR_MAX ? suyos : null;
}

/** Los días que abre la tienda (0 = lunes); sin horario, todos. */
export const diasQueAbre = (horario) =>
  [0, 1, 2, 3, 4, 5, 6].filter((d) => !horario || (normalizarDia(horario.semana?.[d]) || []).length > 0);

/** La hora (minutos) a la que suele venir, o null sin costumbre. */
export function horaHabitual(minutos) {
  if (!minutos || minutos.length < MIN_VISITAS) return null;
  return Math.round(mediana(minutos));
}

/** El rato tranquilo de la tienda (minutos, a la media hora), o null sin visitas. */
export function horaTranquila(porSerial) {
  const horas = new Array(24).fill(0);
  for (const lista of porSerial.values()) for (const m of lista) horas[Math.floor(m / 60)] += 1;
  const punta = Math.max(...horas);
  if (!punta) return null;
  let mejor = null;
  horas.forEach((n, h) => {
    if (n >= punta * MOVIMIENTO && (mejor === null || n < horas[mejor])) mejor = h;
  });
  return mejor * 60 + 30;
}

/**
 * Para cada contexto, a qué hora (minutos del día) se le quiere ver y por qué.
 * El aviso sale `ANTES` de eso (`minutosDeEnvio`).
 * @param {object[]} contextos de contextoDe (con perfil y serial)
 * @param {Map<string, number[]>} porSerial de minutosDeVisita
 * @returns {Map<string, {minutos:number, por:"suya"|"parecidos"|"tranquila"|"partida"}>}
 */
export function horasDeAviso(contextos, porSerial) {
  const suya = new Map();
  const porEstado = new Map();
  for (const x of contextos) {
    const h = horaHabitual(porSerial.get(x.serial));
    if (h === null) continue;
    suya.set(x.serial, h);
    const e = x.perfil?.estado;
    if (!porEstado.has(e)) porEstado.set(e, []);
    porEstado.get(e).push(h);
  }
  const deEstado = new Map([...porEstado].filter(([, l]) => l.length >= MIN_PARECIDOS).map(([e, l]) => [e, Math.round(mediana(l))]));
  const tranquila = horaTranquila(porSerial);
  const out = new Map();
  for (const x of contextos) {
    if (suya.has(x.serial)) out.set(x.serial, { minutos: suya.get(x.serial), por: "suya" });
    else if (deEstado.has(x.perfil?.estado)) out.set(x.serial, { minutos: deEstado.get(x.perfil.estado), por: "parecidos" });
    else if (tranquila !== null) out.set(x.serial, { minutos: tranquila, por: "tranquila" });
    else out.set(x.serial, { minutos: HORA_DE_PARTIDA, por: "partida" });
  }
  return out;
}

/** El minuto del día al que sale su aviso (antes de la apertura, el motor lo deja en la apertura). */
export const minutosDeEnvio = (hora) => Math.max(0, (hora?.minutos ?? HORA_DE_PARTIDA) - ANTES);
