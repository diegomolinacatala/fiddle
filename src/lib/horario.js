// ============================================================================
// HORARIO DE LA TIENDA
// ----------------------------------------------------------------------------
// Para que los avisos automáticos salgan con la tienda abierta: un "¿te pasas
// esta tarde?" a las 17:00 de un viernes que cierra a las 16:30 es peor que no
// decir nada. Y para contar bien los "días seguidos": si cierra los domingos,
// sábado y lunes son seguidos.
//
// Funciones PURAS: las usan el reloj del servidor (que vive en UTC) y la
// pantalla del manager, y los dos tienen que ver la misma hora de la tienda.
// Por eso la hora local sale siempre de `zona`, nunca del reloj de la máquina.
//
//   horario = {
//     zona:     "Europe/Madrid",
//     semana:   [ [ {abre:"09:00", cierra:"14:00"}, {abre:"17:00", cierra:"20:30"} ] | null ] × 7
//               (0 = lunes). Uno o dos tramos por día: el horario partido de
//               tantas tiendas de aquí. Los guardados antes eran un tramo suelto
//               ({abre, cierra}); normalizarHorario los pasa a lista.
//     cerrados: ["2026-10-09", …]   festivos y vacaciones
//   }
//
// Sin horario (null) estas funciones la tratan como abierta siempre, pero el
// motor (lib/motorAvisos.js) no manda nada solo a una tienda sin horario: la
// pantalla pide ponerlo.
// ============================================================================

import { conAbierto } from "./planes";

export const DIAS =["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const DIAS_CORTOS = ["L", "M", "X", "J", "V", "S", "D"];
export const ZONA_POR_DEFECTO = "Europe/Madrid";

const DIA_MS = 24 * 60 * 60 * 1000;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CERRADOS = 120; // un año de festivos y vacaciones sobra
export const MAX_TRAMOS = 2; // mañana y tarde; más no lo pide nadie y no cabe en la fila

/** "07:30" -> 450. null si no es una hora. */
export function aMinutos(hora) {
  const m = HORA.exec(String(hora ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 450 -> "07:30". */
export const aHora = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** "07:30" -> "7:30": como se dice en voz alta. */
export const horaCorta = (hora) => String(hora).replace(/^0(\d)/, "$1");

export const esHora = (v) => aMinutos(v) !== null;

export function esZona(zona) {
  if (typeof zona !== "string" || !zona) return false;
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

// Ida y vuelta: Date.parse acepta un 30 de febrero y lo pasa a marzo sin decir nada.
const esFecha = (v) => typeof v === "string" && FECHA.test(v) && new Date(`${v}T12:00:00Z`).toISOString().startsWith(v);

/**
 * Los tramos de un día, limpios y en orden, o null si ese día cierra. Acepta el
 * tramo suelto de antes. Un tramo con el cierre antes de la apertura no cuenta
 * (mejor eso que inventarse la hora) y dos que se pisan se juntan en uno.
 */
export function normalizarDia(dia) {
  const lista = Array.isArray(dia) ? dia : dia ? [dia] : [];
  const tramos = lista
    .map((t) => ({ abre: aMinutos(t?.abre), cierra: aMinutos(t?.cierra) }))
    .filter((t) => t.abre !== null && t.cierra !== null && t.abre < t.cierra)
    .sort((a, b) => a.abre - b.abre);
  const juntos = [];
  for (const t of tramos) {
    const ultimo = juntos.at(-1);
    if (ultimo && t.abre <= ultimo.cierra) ultimo.cierra = Math.max(ultimo.cierra, t.cierra);
    else juntos.push({ ...t });
  }
  return juntos.length ? juntos.slice(0, MAX_TRAMOS).map((t) => ({ abre: aHora(t.abre), cierra: aHora(t.cierra) })) : null;
}

/**
 * Deja un horario limpio, o null si no vale. Un día sin tramos válidos cuenta
 * como cerrado.
 */
export function normalizarHorario(h) {
  if (!h || typeof h !== "object" || !Array.isArray(h.semana) || h.semana.length !== 7) return null;
  const semana = h.semana.map(normalizarDia);
  const cerrados = Array.isArray(h.cerrados)
    ? [...new Set(h.cerrados.filter(esFecha))].sort().slice(0, MAX_CERRADOS)
    : [];
  return { zona: esZona(h.zona) ? h.zona : ZONA_POR_DEFECTO, semana, cerrados };
}

// Un formateador por zona: crearlos cuesta, y el reloj pasa por aquí por cada cliente.
const formatos = new Map();
function partesDeIntl(ms, zona) {
  // Con el formato ya hecho, la zona vale: comprobarla construye otro Intl.DateTimeFormat, y es lo caro.
  const z = formatos.has(zona) || esZona(zona) ? zona : ZONA_POR_DEFECTO;
  if (!formatos.has(z)) {
    formatos.set(z, new Intl.DateTimeFormat("en-GB", {
      timeZone: z, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }));
  }
  const p = Object.fromEntries(formatos.get(z).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

// Preguntarle a Intl cuesta unos 4 µs y las cuentas de Clientes y Plantilla pasan por aquí con
// cada movimiento de cuatro meses, en el servidor y otra vez en el móvil: era casi todo lo que
// tardaban. Lo que se aparta una zona de UTC es lo mismo todo el día, así que se pregunta una
// vez por día (de UTC) y lo demás es sumar. El día que cambia la hora no hay UNA diferencia
// (`null`): ese se sigue preguntando a Intl, instante por instante.
const desfases = new Map(); // "zona día" -> minutos que hay que sumar a UTC, o null
const MAX_DESFASES = 1000; // vive lo que viva la función: con más, se empieza de cero

/** Minutos que van de UTC a la hora de la tienda en ese instante (que cae en un minuto justo). */
function desfaseEn(ms, zona) {
  const { fecha, minutos } = partesDeIntl(ms, zona);
  return (Date.parse(`${fecha}T00:00:00Z`) - ms) / 60_000 + minutos;
}

function partes(cuando, zona) {
  const ms = Number(cuando), dia = Math.floor(ms / DIA_MS); // Number: también vale un Date
  // Una fecha que no se entiende (o escrita): lo que diga Intl, como siempre.
  if (!Number.isFinite(dia)) return partesDeIntl(cuando, zona);
  const clave = `${zona} ${dia}`;
  let desfase = desfases.get(clave);
  if (desfase === undefined) {
    const [empieza, acaba] = [desfaseEn(dia * DIA_MS, zona), desfaseEn((dia + 1) * DIA_MS, zona)];
    desfase = empieza === acaba ? empieza : null;
    if (desfases.size >= MAX_DESFASES) desfases.clear();
    desfases.set(clave, desfase);
  }
  if (desfase === null) return partesDeIntl(ms, zona);
  const alli = ms + desfase * 60_000, suDia = Math.floor(alli / DIA_MS);
  return { fecha: fechaDeDia(suDia), minutos: Math.floor((alli - suDia * DIA_MS) / 60_000) };
}

const fechas = new Map(); // día (desde 1970) -> "2026-12-28": escribirla cuesta más que la cuenta
function fechaDeDia(dia) {
  let fecha = fechas.get(dia);
  if (!fecha) {
    if (fechas.size >= MAX_DESFASES) fechas.clear();
    fechas.set(dia, fecha = new Date(dia * DIA_MS).toISOString().slice(0, 10));
  }
  return fecha;
}

/** Día de la semana de una fecha de calendario (0 = lunes). No depende de la zona. */
export const diaDeFecha = (fecha) => (new Date(`${fecha}T12:00:00Z`).getUTCDay() + 6) % 7;

/** "2026-09-24" + 1 -> "2026-09-25". */
export const sumarDias = (fecha, n) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);

/**
 * Qué hora es EN LA TIENDA.
 * @returns {{fecha:string, dia:number, minutos:number}} dia 0 = lunes
 */
export function relojLocal(ms, zona) {
  const { fecha, minutos } = partes(ms, zona);
  return { fecha, dia: diaDeFecha(fecha), minutos };
}

/** Fecha de calendario de un instante, en la tienda ("2026-09-24"). */
export const fechaLocal = (ms, zona) => partes(ms, zona).fecha;

/**
 * El instante en que empieza `fecha` EN LA TIENDA (sus 00:00, no las de UTC).
 * Con `${fecha}T00:00:00Z` una tienda de Nueva York empezaría el día a las 20:00
 * del anterior.
 */
export function inicioDelDia(fecha, zona) {
  const utc = Date.parse(`${fecha}T00:00:00Z`);
  const p = partes(utc, zona);
  const desfase = Date.parse(`${p.fecha}T00:00:00Z`) + p.minutos * 60_000 - utc;
  return utc - desfase;
}

/**
 * Cuándo cierra la tienda por primera vez después de `ms`: {fecha, minutos}.
 * Es cuando caduca un mensaje de "solo ese día". Mandado con la tienda cerrada
 * (un domingo, de noche), dura hasta el cierre del siguiente día que abre.
 */
export function cierreTras(horario, ms) {
  // Con horario partido, "el cierre" es el último del día: un mensaje de "solo
  // hoy" no se quita a mediodía para volver por la tarde.
  const { fecha, minutos } = partes(ms, horario?.zona);
  for (let i = 0; i < 15; i += 1) {
    const f = sumarDias(fecha, i);
    const tramo = tramoDe(horario, f);
    if (tramo && (i > 0 || minutos < tramo.cierra)) return { fecha: f, minutos: tramo.cierra };
  }
  return { fecha: sumarDias(fecha, 1), minutos: 0 }; // dos semanas cerrada: al día siguiente, y listo
}

/**
 * Los tramos abiertos de ese día en minutos, en orden; [] si cierra (día libre o
 * festivo). Sin horario: abierta todo el día.
 * @returns {{abre:number, cierra:number}[]}
 */
export function tramosDe(horario, fecha) {
  if (!horario) return [{ abre: 0, cierra: 24 * 60 }];
  if (horario.cerrados?.includes(fecha)) return [];
  return (normalizarDia(horario.semana?.[diaDeFecha(fecha)]) || [])
    .map((t) => ({ abre: aMinutos(t.abre), cierra: aMinutos(t.cierra) }));
}

/**
 * De la primera apertura al último cierre del día, o null si cierra. Con
 * horario partido incluye el descanso: sirve para "¿abre ese día?" y "¿cuándo
 * cierra del todo?", no para "¿está abierta a las 15:00?" (eso, `tramoEn`).
 */
export function tramoDe(horario, fecha) {
  const tramos = tramosDe(horario, fecha);
  return tramos.length ? { abre: tramos[0].abre, cierra: tramos.at(-1).cierra } : null;
}

/** El tramo en que está abierta a esos minutos del día, o null (cerrada o en el descanso). */
export const tramoEn = (horario, fecha, minutos) =>
  tramosDe(horario, fecha).find((t) => minutos >= t.abre && minutos < t.cierra) || null;

export const abreEl = (horario, fecha) => tramosDe(horario, fecha).length > 0;

/**
 * Los `n` días de apertura anteriores a `fecha` (sin contarla), del más cercano
 * al más lejano. Lo que cuenta como "días seguidos": el domingo cerrado no rompe
 * la racha de sábado a lunes.
 */
export function diasAbiertosAntes(horario, fecha, n, tope = 60) {
  const out = [];
  for (let i = 1; out.length < n && i <= tope; i += 1) {
    const f = sumarDias(fecha, -i);
    if (abreEl(horario, f)) out.push(f);
  }
  return out;
}

/**
 * Racha de días de apertura seguidos con visita, contando hacia atrás desde el
 * día abierto anterior a `hoy`. Hoy no cuenta: la racha es lo que YA hizo.
 * @param {Set<string>} fechas días (locales) con alguna visita
 * @returns {{racha:number, inicio:string|null}} inicio = primer día de la racha
 */
export function rachaDe(fechas, horario, hoy, tope = 30) {
  let racha = 0;
  let inicio = null;
  for (const f of diasAbiertosAntes(horario, hoy, tope)) {
    if (!fechas.has(f)) break;
    racha += 1;
    inicio = f;
  }
  return { racha, inicio };
}

/**
 * El horario en una línea: "L–J 7:30–18:30 · V 7:30–16:30 · S 8:30–13:00".
 * Los días seguidos con las mismas horas se juntan.
 */
export function resumenHorario(horario) {
  if (!horario) return "Sin horario";
  const bloques = [];
  horario.semana.forEach((dia, i) => {
    const tramos = normalizarDia(dia);
    const clave = tramos ? tramos.map((t) => `${horaCorta(t.abre)}–${horaCorta(t.cierra)}`).join(" y ") : null;
    const ultimo = bloques.at(-1);
    if (ultimo && ultimo.clave === clave && ultimo.hasta === i - 1) ultimo.hasta = i;
    else bloques.push({ clave, desde: i, hasta: i });
  });
  const abiertos = bloques.filter((b) => b.clave);
  if (!abiertos.length) return "Cerrado todos los días";
  return abiertos
    .map((b) => {
      const dias = b.desde === b.hasta ? DIAS_CORTOS[b.desde] : `${DIAS_CORTOS[b.desde]}–${DIAS_CORTOS[b.hasta]}`;
      return `${dias} ${b.clave}`;
    })
    .join(" · ");
}

/** "hoy", "mañana", "el viernes", "el 9 de octubre": para decir cuándo sale algo. */
export function cuandoTexto(fecha, hoy) {
  if (fecha === hoy) return "hoy";
  if (fecha === sumarDias(hoy, 1)) return "mañana";
  const dentro = Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / DIA_MS);
  if (dentro > 1 && dentro < 7) return `el ${DIAS[diaDeFecha(fecha)]}`;
  return `el ${new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "UTC" })}`;
}

// ---------------------------------------------------------- ¿abierta ahora?
// La línea bajo el nombre de la tienda en la tarjeta del cliente. Es lo que
// hacen Google Maps y Apple Maps: el estado y la hora siguiente que importa, en
// una línea ("Abierto hasta las 18:30", "Cerrado hasta mañana"), y "pronto"
// cuando falta una hora o menos para cerrar o para abrir.
//
// Cortas a propósito: comparten la cabecera con el nombre y el contador de
// premios, y en un Android de 360 px caben unos 30 caracteres. Por eso la hora
// de abrir solo sale si es hoy; "Cerrado · abre el miércoles a las 7:30" se cortaba.

const PRONTO_MIN = 60;

/** 1110 -> "las 18:30"; 105 -> "la 1:45". */
const lasHoras = (min) => `${Math.floor(min / 60) === 1 ? "la" : "las"} ${horaCorta(aHora(min))}`;

/** Próxima apertura desde `minutos` de `fecha` (hoy incluido, también la de la tarde): {fecha, minutos} o null. */
function aperturaTras(horario, fecha, minutos) {
  for (let i = 0; i < 15; i += 1) {
    const f = sumarDias(fecha, i);
    const tramo = tramosDe(horario, f).find((t) => i > 0 || minutos < t.abre);
    if (tramo) return { fecha: f, minutos: tramo.abre };
  }
  return null;
}

/**
 * ¿Está abierta la tienda en `ms`? Con la hora de la tienda, no la de quien mira.
 * Sin horario, null: no se sabe, y "Abierto" sería inventárselo.
 *
 * `corto` es el principio de `texto` ("Abierto", "Cierra pronto", "Cerrado"):
 * lo que queda cuando el resto no cabe, mejor que "Abierto hasta las 16:…".
 * @returns {{abierta:boolean, tono:"abierto"|"pronto"|"cerrado", corto:string, texto:string}|null}
 */
export function estadoAhora(horario, ms) {
  if (!horario) return null;
  const { fecha, minutos } = relojLocal(ms, horario.zona);
  // El tramo de AHORA: con horario partido, a las 15:00 está cerrada aunque abra ese día.
  const hoy = tramoEn(horario, fecha, minutos);
  const hora = (min) => horaCorta(aHora(min));

  if (hoy) {
    return hoy.cierra - minutos <= PRONTO_MIN
      ? { abierta: true, tono: "pronto", corto: "Cierra pronto", texto: `Cierra pronto · ${hora(hoy.cierra)}` }
      : { abierta: true, tono: "abierto", corto: "Abierto", texto: `Abierto hasta ${lasHoras(hoy.cierra)}` };
  }

  const cerrado = (texto) => ({ abierta: false, tono: "cerrado", corto: "Cerrado", texto });
  const abre = aperturaTras(horario, fecha, minutos);
  if (!abre) return cerrado("Cerrado");
  // Una que abre a las 0:15 está a 25 minutos a las 23:50: "pronto", aunque sea mañana.
  const dias = abre.fecha === fecha ? 0 : abre.fecha === sumarDias(fecha, 1) ? 1 : Infinity;
  if (abre.minutos - minutos + dias * 24 * 60 <= PRONTO_MIN) {
    return { abierta: false, tono: "pronto", corto: "Abre pronto", texto: `Abre pronto · ${hora(abre.minutos)}` };
  }
  return cerrado(`Cerrado hasta ${dias === 0 ? lasHoras(abre.minutos) : cuandoTexto(abre.fecha, fecha)}`);
}

// ------------------------------------------------------------- en el pase
// La línea bajo el nombre en el pase de Wallet, dibujada en lo alto de la banda
// (lib/apple/dibujo.js): un punto verde o rojo y "Abierto hasta las 14:00". Un
// pase no cambia solo con la hora, así que lo pone al día el reloj de los avisos
// (lib/motorAvisos.js) cada vez que el texto cambia: al abrir, al cerrar y a
// medianoche ("Cerrado hasta mañana" pasa a "Cerrado hasta las 7:30").
//
// Como la de la tarjeta web (estadoAhora) pero sin "pronto": ese ámbar sería
// otro empujón a todos los iPhone por cada cambio de color.

/**
 * @returns {{abierta:boolean, texto:string}|null} null sin horario
 */
/**
 * Lo mismo, pero mirando si la tienda quiere la línea en su tarjeta (Editar
 * tarjeta → la banda → "Abierto ahora"). Apagada, ningún pase la lleva y el
 * reloj no empuja nada por ella. Todo lo que pinte o firme un pase pasa por aquí.
 */
// Apagado en Ajustes, o fuera de su plan (lib/planes.js): sin línea.
export const estadoDeTienda = (negocio, ms) => (conAbierto(negocio) ? estadoParaPase(negocio?.horario, ms) : null);

export function estadoParaPase(horario, ms) {
  if (!horario) return null;
  const { fecha, minutos } = relojLocal(ms, horario.zona);
  const hoy = tramoEn(horario, fecha, minutos);
  if (hoy) return { abierta: true, texto: `Abierto hasta ${lasHoras(hoy.cierra)}` };
  const abre = aperturaTras(horario, fecha, minutos);
  if (!abre) return { abierta: false, texto: "Cerrado" };
  const cuando = abre.fecha === fecha ? lasHoras(abre.minutos) : cuandoTexto(abre.fecha, fecha);
  return { abierta: false, texto: `Cerrado hasta ${cuando}` };
}
