// ============================================================================
// LA ACTIVIDAD DE LA CAJA, DÍA A DÍA
// ----------------------------------------------------------------------------
// Para cuadrar con la caja registradora: cada sello debería ser una compra. El
// dueño mira un día, ve cuántos sellos y premios salieron, a qué hora y desde
// dónde, y lo compara con sus tickets. Lo que no cuadra es un error o un sello
// regalado.
//
// No hace falta nada nuevo en la base: cada acción de la caja ya queda en
// `eventos` con su hora y quién la hizo (`actor`). Funciones PURAS: las usan el
// panel y los tests.
//
// Las horas son las de la TIENDA (`horario.zona`), no las del navegador ni las
// del servidor: así el servidor y el navegador pintan lo mismo, y quien mira
// desde otro país ve la hora del ticket.
//
// LOS TIPOS NUEVOS (lib/tipos: cashback, saldo, bonos) mueven dinero o usos, y eso
// queda además en el libro (`movimientos`). Los dos se cruzan aquí: el evento dice qué
// se hizo («Compra de 20 €»); el libro, cuánto cambió la tarjeta y cuánto entró en la
// caja, que es con lo que se cuadra. Ver «EL LIBRO», más abajo.
// ============================================================================

import { ZONA_POR_DEFECTO, relojLocal, fechaLocal, sumarDias, aHora, tramosDe, inicioDelDia, diaDeFecha, abreEl } from "./horario";
import { haceTexto } from "./crm";
import { TIPOS, eventoDe, sumaDe } from "./tipos/motor";
import { CONCEPTOS } from "./tipos/contrato";

// Con horario, la suya; sin él, la de su sitio (lib/zonaDelLugar.js).
export const zonaDe = (negocio) => negocio?.horario?.zona || negocio?.zona || ZONA_POR_DEFECTO;

/** Días de calendario entre dos fechas "aaaa-mm-dd". */
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 864e5);

/**
 * Cuándo se le vio por última vez, para la lista de clientes: "hoy, 13:42",
 * "ayer, 18:05" y, más atrás, "hace 3 días". Por días de CALENDARIO de la
 * tienda: algo de anoche a las 23:00 es "ayer", aunque no hayan pasado 24 h.
 */
export function ultimaVezTexto(iso, zona, ahora = Date.now()) {
  const t = Date.parse(iso || "");
  if (!t) return "nunca";
  const hoy = fechaLocal(ahora, zona);
  const { fecha, minutos } = relojLocal(t, zona);
  if (fecha === hoy) return `hoy, ${aHora(minutos)}`;
  if (fecha === sumarDias(hoy, -1)) return `ayer, ${aHora(minutos)}`;
  return haceTexto(Math.max(0, diasEntre(fecha, hoy)));
}

// Los eventos que son un sello (de cualquier cartilla): lo que mira la ficha de
// la caja para decir cuándo fue el último.
export const TIPOS_SELLO = ["sellar", "sellar2", "sellar3"];

/**
 * Cuándo fue el último sello, para la ficha de la caja: "hace un momento",
 * "hace 12 min" y, más atrás, como ultimaVezTexto ("hoy, 13:42", "ayer, 18:05",
 * "hace 3 días"). Solo el cuándo: la cuenta ya la enseña la tarjeta, y la del
 * evento mentiría tras una corrección. null si nunca se le selló: nada que decir.
 * En un tipo nuevo no hay puntos que dar: «Última vez hace 12 min».
 * @param {{ts:string, tipo?:string}|null} evento el último de TIPOS_SELLO (o de VISITAS_DE_TIPOS)
 */
export function ultimoSelloTexto(evento, zona, ahora = Date.now()) {
  const t = Date.parse(evento?.ts || "");
  if (!t) return null;
  const minutos = Math.floor((ahora - t) / 60000);
  const cuando = minutos < 1 ? "hace un momento" : minutos < 60 ? `hace ${minutos} min` : ultimaVezTexto(evento.ts, zona, ahora);
  return `${DE_TIPOS.has(evento.tipo) ? "Última vez" : "Último punto"} ${cuando}`;
}

/** Una fecha de calendario ("2026-10-08") en corto: "jue, 8 oct". No depende de la zona: ya es la de la tienda. */
export const diaCortoTexto = (fecha) =>
  new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Fecha y hora completas en la tienda: "mié 8 oct 2026, 13:42". Para el `title`. */
export function fechaHoraTexto(iso, zona) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  return new Date(t).toLocaleString("es-ES", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: zona,
  });
}

/** «15 dic, 09:42»: la actividad de la ficha de la caja, en una columna estrecha. */
export function fechaHoraCorta(iso, zona) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  return new Date(t).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zona });
}

// Qué es cada evento para las cuentas. Lo que no está aquí (avisos, instalar el
// pase, campañas) no es actividad de la caja y no sale.
const CLASES = {
  sellar: "sello",
  restar: "correccion",
  canjear: "premio",
  usarGuardado: "premio",
  guardar: "guardado",
  confirmar: "visita",
  alta: "alta",
};

// Las acciones de los tipos nuevos, por su papel: dar algo ganado es un premio, arreglar
// un error una corrección y lo demás (sumar, recargar, gastar un uso) la operación
// normal de la caja, que es lo que en una cartilla es el punto. `que`: cómo se lee, su
// título si es fijo («Sumar») o, si cambia con cada tarjeta («Usar 12,85 €»), su papel.
const CLASE_DE_PAPEL = { premio: "premio", correccion: "correccion" };
const QUE_DE_PAPEL = { premio: "Canje", correccion: "Corrección" };
// Se cuentan aparte de las cartillas (cuentasDe).
const DE_TIPOS = new Map(Object.values(TIPOS).flatMap((t) => Object.entries(t.acciones).map(([k, a]) => [
  eventoDe(t.clave, k),
  { clase: CLASE_DE_PAPEL[a.papel] || "sello", que: typeof a.titulo === "string" ? a.titulo : QUE_DE_PAPEL[a.papel] || "Operación" },
])));
/** Cómo se lee un movimiento de un tipo nuevo («Sumar», «Canje»), o null si no es de uno. */
export const queFue = (tipo) => DE_TIPOS.get(tipo)?.que ?? null;

/** "sellar2" -> { base: "sellar", cartilla: 1 }; "sellar3" -> cartilla 2. */
function tipoBase(tipo) {
  const n = /[23]$/.exec(tipo || "");
  return { base: n ? tipo.slice(0, -1) : tipo, cartilla: n ? Number(n[0]) - 1 : 0 };
}

/**
 * Qué es un evento para las cuentas de la caja (aquí y en lib/plantilla.js):
 * `{ base, cartilla, clase }`, o null si no es actividad de la caja.
 */
export function clasificar(tipo) {
  const suyo = DE_TIPOS.get(tipo);
  if (suyo) return { base: tipo, cartilla: 0, clase: suyo.clase };
  const { base, cartilla } = tipoBase(tipo);
  const clase = CLASES[base];
  return clase ? { base, cartilla, clase } : null;
}

// Lo hace alguien de la tienda: solo eso puede estar "fuera de horario". Un alta
// por el QR a las 23:00 es un cliente en su casa, no la caja.
const DEL_PERSONAL = new Set(["caja", "manager", "admin"]);

/**
 * Quién ha pasado hoy por la caja, el último arriba: la lista de debajo del
 * escáner. Sirve para volver a abrir al que se acaba de ir (el café que faltó
 * sellar) sin pedirle otra vez el QR. Solo lo que hizo el personal: un alta
 * desde el QR del mostrador no es alguien atendido. Cada uno sale UNA vez, con
 * lo último que se le hizo.
 *
 * Con el móvil fijo en el mostrador, esta lista la ve quien lo coja: solo el
 * código, el nombre y lo de hoy, nada más de la ficha.
 *
 * @param {{serial:string, tipo:string, mensaje:string, actor?:string, ts:string}[]} eventos
 * @param {{serial:string, codigo:string, nombre?:string|null}[]} clientes las tarjetas de los
 *   `revisados` primeros de ultimosDeHoy (de todos, sin `revisados`)
 * @returns {{total:number, lista:{serial:string, codigo:string, nombre:string|null, ts:string, mensaje:string}[]}}
 */
export function atendidosHoy(eventos, clientes, { zona, ahora = Date.now(), max = 15, revisados = Infinity }) {
  const ultimos = ultimosDeHoy(eventos, { zona, ahora });
  // Una tarjeta fusionada o borrada ya no está entre los clientes: no sale, ni cuenta
  // (de las que se buscaron; de las demás no se sabe y se cuentan).
  const porSerial = new Map((clientes || []).map((c) => [c.serial, c]));
  const idas = ultimos.slice(0, revisados).filter((e) => !porSerial.has(e.serial)).length;
  return {
    total: ultimos.length - idas,
    lista: ultimos.filter((e) => porSerial.has(e.serial)).slice(0, max).map((e) => {
      const c = porSerial.get(e.serial);
      return { serial: c.serial, codigo: c.codigo, nombre: c.nombre ?? null, ts: e.ts, mensaje: e.mensaje };
    }),
  };
}

/**
 * El último movimiento de hoy de cada uno que atendió el personal, el más
 * reciente primero. Con esto se sabe qué tarjetas leer (listClientesDeSeriales)
 * antes de leerlas.
 */
export function ultimosDeHoy(eventos, { zona, ahora = Date.now() }) {
  const hoy = fechaLocal(ahora, zona);
  const ultimo = new Map();
  for (const e of eventos || []) {
    const t = Date.parse(e.ts);
    const clase = clasificar(e.tipo)?.clase;
    if (!t || !clase || clase === "alta" || !DEL_PERSONAL.has(e.actor) || fechaLocal(t, zona) !== hoy) continue;
    const previo = ultimo.get(e.serial);
    if (!previo || e.ts > previo.ts) ultimo.set(e.serial, e);
  }
  return [...ultimo.values()].sort((a, b) => b.ts.localeCompare(a.ts));
}

/**
 * Cuándo, para esa lista: "ahora", "hace 12 min" y, pasada una hora, "13:42"
 * (todo es de hoy). En la hora de la tienda.
 */
export function horaDeHoyTexto(iso, zona, ahora = Date.now()) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  const minutos = Math.floor((ahora - t) / 60000);
  if (minutos < 1) return "ahora";
  if (minutos < 60) return `hace ${minutos} min`;
  return aHora(relojLocal(t, zona).minutos);
}

/**
 * Lo que pasó en la caja un día (en la tienda), con las cuentas hechas.
 *
 * @param {{serial:string, tipo:string, mensaje:string, actor?:string, ts:string}[]} eventos
 * @param {string} fecha  "aaaa-mm-dd"
 * @param {{zona:string, horario?:object|null, cartillas:number}} opciones
 */
export const actividadDelDia = (eventos, fecha, opciones) => actividadDelRango(eventos, fecha, fecha, opciones);

/**
 * Lo mismo para varios días seguidos (una semana, un mes): las cuentas sumadas,
 * la hora a hora sumada y, además, una fila por día (`porDia`, también los días
 * sin nada y los cerrados) para encontrar el que no cuadra.
 *
 * `hastaMinutos` corta el último día a esa hora: es lo que deja comparar una
 * semana a medias con los mismos días y horas de la anterior (periodoAnterior).
 *
 * Con `movimientos` (el libro de una tienda de un tipo nuevo, movimientosDeNegocio) cada
 * fila lleva además lo suyo (`centimos`, `cobrado`, `unidades`), salen las que solo están
 * en el libro (lo que se deshizo y su anulación) y las cuentas del dinero: `dinero` del
 * periodo y de cada día de `porDia` (ver cuentasDeDinero).
 *
 * @param {object[]} eventos
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd", incluido
 * @param {{zona:string, horario?:object|null, cartillas:number, hastaMinutos?:number|null, movimientos?:object[]|null}} opciones
 */
export function actividadDelRango(eventos, desde, hasta, { zona, horario = null, cartillas = 1, hastaMinutos = null, movimientos = null }) {
  const tramosDelDia = new Map();
  const tramosDeFecha = (fecha) => {
    if (!tramosDelDia.has(fecha)) tramosDelDia.set(fecha, tramosDe(horario, fecha));
    return tramosDelDia.get(fecha);
  };
  /** La hora de la tienda si cae en el periodo; null si no. */
  const dentro = (t) => {
    const reloj = relojLocal(t, zona);
    if (reloj.fecha < desde || reloj.fecha > hasta) return null;
    return hastaMinutos !== null && reloj.fecha === hasta && reloj.minutos > hastaMinutos ? null : reloj;
  };
  const libro = movimientos ? cruzarLibro(marcarDeshechos(movimientos), eventos) : null;
  const filas = [];
  for (const e of eventos || []) {
    const t = Date.parse(e.ts);
    if (!t) continue;
    const que = clasificar(e.tipo);
    if (!que) continue;
    const { cartilla, clase } = que;
    const reloj = dentro(t);
    if (!reloj) continue;
    const delPersonal = DEL_PERSONAL.has(e.actor);
    filas.push({
      ts: e.ts,
      fecha: reloj.fecha,
      hora: aHora(reloj.minutos),
      minutos: reloj.minutos,
      serial: e.serial,
      tipo: e.tipo,
      clase,
      cartilla: ["sello", "correccion", "premio", "guardado"].includes(clase) ? cartilla : null,
      mensaje: e.mensaje,
      actor: e.actor || null,
      // Quién de la plantilla (lib/plantilla.js): la columna «Quién» lo enseña por su nombre.
      empleado: e.empleado || null,
      // Sin horario no hay "fuera": no se acusa a nadie con un dato que no existe.
      fueraDeHorario: Boolean(horario && delPersonal && !tramosDeFecha(reloj.fecha).some((r) => reloj.minutos >= r.abre && reloj.minutos < r.cierra)),
      ...(DE_TIPOS.has(e.tipo) ? { que: queFue(e.tipo) } : {}),
      ...(libro?.deEvento.has(e) ? importesDe(libro.deEvento.get(e)) : {}),
    });
  }
  filas.sort((a, b) => a.ts.localeCompare(b.ts));

  const n = Math.max(1, cartillas);
  const cuentas = cuentasDe(filas, n);
  // Lo que solo está en el libro va en la lista, pero no cuenta como atendido ni como
  // operación: o no llegó a pasar (se deshizo) o su tarjeta ya no existe.
  const delLibro = (libro?.sueltos || []).flatMap((m) => {
    const reloj = dentro(Date.parse(m.ts));
    return reloj ? [filaDelLibro(m, reloj)] : [];
  });
  const dinero = libro ? { delPeriodo: [], porFecha: new Map() } : null;
  for (const m of libro?.todos || []) {
    const reloj = dentro(Date.parse(m.ts));
    if (!reloj) continue;
    dinero.delPeriodo.push(m);
    apilar(dinero.porFecha, reloj.fecha, m);
  }
  const dias = new Map();
  for (const f of filas) {
    if (!dias.has(f.fecha)) dias.set(f.fecha, []);
    dias.get(f.fecha).push(f);
  }
  const porDia = [];
  for (let fecha = desde; fecha <= hasta; fecha = sumarDias(fecha, 1)) {
    const { totales } = cuentasDe(dias.get(fecha) || [], n);
    porDia.push({
      fecha, ...totales, cerrado: Boolean(horario) && !abreEl(horario, fecha),
      ...(dinero ? { dinero: cuentasDeDinero(dinero.porFecha.get(fecha) || []) } : {}),
    });
  }
  if (!dinero) return { filas, ...cuentas, porDia };
  return {
    filas: [...filas, ...delLibro].sort((a, b) => a.ts.localeCompare(b.ts)),
    ...cuentas, dinero: cuentasDeDinero(dinero.delPeriodo), porDia,
  };
}

// ----------------------------------------------------------------------------
// EL LIBRO (los tipos nuevos, lib/tipos)
// Cada fila de `movimientos` dice cuánto cambió el saldo (`centimos`), cuánto entró en la
// caja (`cobrado`) y cuántos usos (`unidades`). Al deshacer en la caja no se borra
// ninguna: se añade una «anulación» con todo lo contrario (lib/deshacer.js), así que el
// libro siempre suma bien. Lo que hay que evitar es CONTAR lo deshecho: una compra
// apuntada mal y deshecha saldría como saldo dado y como saldo usado, y no pasó ninguna.
// ----------------------------------------------------------------------------

/** Añade a la lista de esa clave, que nace si no estaba. */
const apilar = (mapa, clave, x) => (mapa.has(clave) ? mapa.get(clave).push(x) : mapa.set(clave, [x]));

/**
 * El libro en orden de hora, con `deshecho: true` en lo que una anulación echó atrás y en
 * la propia anulación. Se sabe cuáles son porque la anulación es justo lo contrario de los
 * últimos movimientos de esa tarjeta. Si no cuadra con ninguno, no se marca nada: cuenta
 * como lo que es, una corrección.
 */
export function marcarDeshechos(movimientos) {
  const orden = [...(movimientos || [])].sort((a, b) => a.ts.localeCompare(b.ts) || a.id - b.id);
  const deshechos = new Set();
  const porTarjeta = new Map();
  for (const m of orden) {
    if (!m.serial) continue;
    if (m.concepto !== "anulacion") { apilar(porTarjeta, m.serial, m); continue; }
    const suyos = porTarjeta.get(m.serial) || [];
    const suma = { centimos: 0, cobrado: 0, unidades: 0 };
    for (let i = suyos.length - 1; i >= 0; i -= 1) {
      for (const k of Object.keys(suma)) suma[k] += suyos[i][k];
      if (Object.keys(suma).every((k) => suma[k] + m[k] === 0)) {
        for (const x of [...suyos.splice(i), m]) deshechos.add(x);
        break;
      }
    }
  }
  return orden.map((m) => ({ ...m, deshecho: deshechos.has(m) }));
}

// Al guardar se escribe el movimiento y, justo después, el evento (/api/accion). Uno de antes
// solo es el suyo si no hay otro: las dos horas las pone la base, pero por si acaso.
const MARGEN_CRUCE_MS = 60_000;
const lejania = (m, e) => { const d = Date.parse(e.ts) - Date.parse(m.ts); return d < 0 ? MARGEN_CRUCE_MS / 2 - d : d; };

/**
 * Junta cada movimiento con su evento: misma tarjeta, mismo tipo, y primero los más pegados.
 * Uno a uno y en orden no vale: el que se quedó sin evento le quitaría el suyo al siguiente, y
 * el importe de un cobro saldría en la línea de una recarga.
 */
function cruzarLibro(todos, eventos) {
  const deEvento = new Map();
  const porTarjeta = new Map();
  for (const e of eventos || []) if (DE_TIPOS.has(e.tipo)) apilar(porTarjeta, e.serial, e);
  // Lo deshecho ya no tiene evento: si buscara uno se quedaría con el de la vez buena.
  // Un toque puede dejar varias líneas (usar cashback gasta y da): se escriben a la vez, con la misma hora.
  const toques = new Map();
  for (const m of todos) if (!m.deshecho && m.serial) apilar(toques, `${m.serial}|${m.tipo}|${m.ts}`, m);
  const parejas = [...toques.values()].flatMap((lineas) => (porTarjeta.get(lineas[0].serial) || [])
    .filter((e) => e.tipo.startsWith(`${lineas[0].tipo}.`) && lejania(lineas[0], e) <= MARGEN_CRUCE_MS).map((e) => ({ lineas, e, d: lejania(lineas[0], e) })));
  const juntos = new Set();
  for (const { lineas, e } of parejas.sort((a, b) => a.d - b.d)) {
    if (juntos.has(lineas[0]) || deEvento.has(e)) continue;
    lineas.forEach((m) => juntos.add(m));
    deEvento.set(e, sumaDe(lineas));
  }
  return { todos, deEvento, sueltos: todos.filter((m) => !juntos.has(m)) };
}

const importesDe = (m) => ({ centimos: m.centimos, cobrado: m.cobrado, unidades: m.unidades, deshecho: m.deshecho });

/** Una línea del libro sin evento, dicha para que se entienda sola. */
function filaDelLibro(m, reloj) {
  const mensaje = m.concepto === "anulacion" ? "Se deshizo en la caja lo de antes"
    : m.deshecho ? "Se deshizo después: no cuenta" : m.serial ? "" : "De una tarjeta ya borrada";
  return {
    ts: m.ts, fecha: reloj.fecha, hora: aHora(reloj.minutos), minutos: reloj.minutos, serial: m.serial,
    tipo: `${m.tipo}.${m.concepto}`, clase: "libro", que: CONCEPTOS[m.concepto] || "Movimiento", cartilla: null, mensaje,
    actor: m.actor || null, empleado: m.empleado || null, fueraDeHorario: false, ...importesDe(m),
  };
}

// Lo que no es ni dar ni gastar: arreglar un error o echar atrás.
const CORRECCIONES = new Set(["ajuste", "anulacion"]);
// Ni eso: el saldo se fue solo o cambió de tarjeta. No es cosa de la caja.
const SIN_CAJA = new Set(["caducidad", "fusion"]);

/**
 * El dinero y los usos de unos movimientos, sin lo deshecho. En céntimos.
 *   cobrado     lo que entró en la caja, correcciones restadas: lo que cuadra con el cajón
 *   sumado      saldo que se dio a las tarjetas (recargas, cashback, regalos)
 *   gastado     saldo que los clientes usaron
 *   corregido   saldo quitado o puesto a mano (con su signo)
 *   vendidos, usos   lo mismo en usos de un bono, con lo corregido ya dentro: devolver un uso
 *               es uno menos gastado, y anular un bono, sus usos menos vendidos
 */
export function cuentasDeDinero(movimientos) {
  const r = { cobrado: 0, sumado: 0, gastado: 0, corregido: 0, vendidos: 0, usos: 0 };
  for (const m of movimientos) {
    if (m.deshecho) continue;
    r.cobrado += m.cobrado;
    if (SIN_CAJA.has(m.concepto)) continue;
    if (CORRECCIONES.has(m.concepto)) {
      r.corregido += m.centimos;
      if (m.unidades > 0) r.usos -= m.unidades;
      else r.vendidos += m.unidades;
      continue;
    }
    if (m.centimos > 0) r.sumado += m.centimos;
    else r.gastado -= m.centimos;
    if (m.unidades > 0) r.vendidos += m.unidades;
    else r.usos -= m.unidades;
  }
  return r;
}

/**
 * Qué cuentas del dinero enseña una tienda: las de su tipo y, además, las que tengan algo
 * en su libro (lo de otro tipo que llevó antes). En una de cashback no entra dinero por
 * la tarjeta: sin esto, «Cobrado 0 €» parecería que falta algo.
 * @param {{dinero?:boolean, prepago?:boolean}|null} tipo
 * @returns {{clave:string, label:string, dinero:boolean}[]}
 */
export function cuentasQueSalen(tipo, movimientos) {
  const hay = cuentasDeDinero(movimientos || []);
  const cobra = Boolean(tipo?.prepago) || (movimientos || []).some((m) => m.cobrado);
  return [
    { clave: "cobrado", label: "Cobrado", dinero: true, sale: cobra },
    { clave: "sumado", label: "Saldo sumado", dinero: true, sale: Boolean(tipo?.dinero) || hay.sumado > 0 },
    { clave: "gastado", label: "Saldo usado", dinero: true, sale: Boolean(tipo?.dinero) || hay.gastado > 0 },
    // Los usos de un bono. Una cuota también lleva unidades, pero son meses: no se gastan en la caja.
    { clave: "usos", label: "Usos", dinero: false, sale: (movimientos || []).some((m) => m.concepto === "bono" || m.concepto === "uso") },
  ].filter((c) => c.sale).map(({ sale: _s, ...c }) => c);
}

// Lo de un tipo nuevo no es ni un punto ni un premio de ninguna cartilla: se cuenta aparte
// (`programa`). Si no, una tienda que tuvo cashback y vuelve a los puntos vería compras
// de entonces como puntos dados.
const EN_PROGRAMA = { sello: "operaciones", premio: "canjes", correccion: "correcciones" };
const sinPrograma = () => ({ operaciones: 0, canjes: 0, correcciones: 0 });

/** Las cuentas de unas filas ya filtradas: totales y hora a hora. */
function cuentasDe(filas, cartillas) {
  const programa = filas.some((f) => f.que) ? sinPrograma() : null;
  const porCartilla = Array.from({ length: cartillas }, () => ({ sellos: 0, quitados: 0, premios: 0, guardados: 0 }));
  const cuenta = { sello: "sellos", correccion: "quitados", premio: "premios", guardado: "guardados" };
  const atendidos = new Set();
  let visitas = 0;
  let altas = 0;
  let fuera = 0;
  const horas = new Map();
  for (const f of filas) {
    if (f.clase === "alta") { altas += 1; continue; }
    atendidos.add(f.serial);
    if (f.fueraDeHorario) fuera += 1;
    if (f.clase === "visita") { visitas += 1; continue; }
    const h = Math.floor(f.minutos / 60);
    if (!horas.has(h)) horas.set(h, { hora: h, sellos: Array(porCartilla.length).fill(0), quitados: 0, premios: 0, ...(programa ? { programa: sinPrograma() } : {}) });
    const fila = horas.get(h);
    if (f.que) {
      programa[EN_PROGRAMA[f.clase]] += 1;
      fila.programa[EN_PROGRAMA[f.clase]] += 1;
      continue;
    }
    const k = porCartilla[f.cartilla] || porCartilla[0];
    k[cuenta[f.clase]] += 1;
    if (f.clase === "sello") fila.sellos[f.cartilla] = (fila.sellos[f.cartilla] || 0) + 1;
    if (f.clase === "correccion") fila.quitados += 1;
    if (f.clase === "premio") fila.premios += 1;
  }
  return {
    totales: { porCartilla, atendidos: atendidos.size, visitas, altas, fueraDeHorario: fuera, ...(programa ? { programa } : {}) },
    porHora: [...horas.values()].sort((a, b) => a.hora - b.hora),
  };
}

// ----------------------------------------------------------------------------
// EL PERIODO QUE SE MIRA
// Quien abre el panel una vez a la semana quiere la semana de golpe, no siete
// días sueltos. Un periodo es `{ modo, desde, hasta }` en fechas de la tienda:
// "dia", "semana" (de lunes a domingo), "mes" o "fechas" (desde y hasta a mano).
// ----------------------------------------------------------------------------

export const MODOS = [["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"]];

/** "2026-01-31" + 1 mes = "2026-02-28": el día se queda dentro del mes. */
function sumarMeses(fecha, n) {
  const [a, m, d] = fecha.split("-").map(Number);
  const primero = new Date(Date.UTC(a, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth(), Math.min(d, ultimo))).toISOString().slice(0, 10);
}

/** El periodo de ese modo que contiene `fecha`. */
export function periodoDe(modo, fecha) {
  if (modo === "semana") {
    const lunes = sumarDias(fecha, -diaDeFecha(fecha));
    return { modo, desde: lunes, hasta: sumarDias(lunes, 6) };
  }
  if (modo === "mes") {
    const desde = `${fecha.slice(0, 7)}-01`;
    return { modo, desde, hasta: sumarDias(sumarMeses(desde, 1), -1) };
  }
  return { modo: "dia", desde: fecha, hasta: fecha };
}

/** Unas fechas elegidas a mano, en orden. */
export const periodoDeFechas = (a, b) => ({ modo: "fechas", desde: a < b ? a : b, hasta: a < b ? b : a });

/** El periodo de al lado (`pasos` -1, el anterior). Unas fechas a mano se mueven por su largo. */
export function moverPeriodo(p, pasos) {
  if (p.modo === "mes") return periodoDe("mes", sumarMeses(p.desde, pasos));
  if (p.modo === "semana") return periodoDe("semana", sumarDias(p.desde, 7 * pasos));
  if (p.modo === "dia") return periodoDe("dia", sumarDias(p.desde, pasos));
  const largo = diasEntre(p.desde, p.hasta) + 1;
  return { modo: "fechas", desde: sumarDias(p.desde, largo * pasos), hasta: sumarDias(p.hasta, largo * pasos) };
}

/** ¿Llega hasta hoy? Esta semana, este mes: aún no ha acabado. */
export const enCurso = (p, hoy) => p.desde <= hoy && p.hasta >= hoy;

/**
 * Con qué se compara un periodo: el anterior. Si el de ahora no ha acabado
 * (esta semana, un jueves a mediodía), solo los MISMOS días del anterior y,
 * del último, hasta la misma hora: cuatro días contra una semana entera
 * saldrían siempre a la baja.
 * @returns {{modo:string, desde:string, hasta:string, hastaMinutos:number|null}}
 */
export function periodoAnterior(p, hoy, minutosAhora) {
  const antes = moverPeriodo(p, -1);
  if (!enCurso(p, hoy)) return { ...antes, hastaMinutos: null };
  const hasta = sumarDias(antes.desde, diasEntre(p.desde, hoy));
  // El mes de antes puede ser más corto: el 31 de octubre se compara con todo septiembre.
  return hasta > antes.hasta ? { ...antes, hastaMinutos: null } : { ...antes, hasta, hastaMinutos: minutosAhora };
}

/**
 * ¿Se puede comparar con el anterior sin mentir? Solo si la tienda ya existía
 * entonces (`primeraAlta`, como las flechas del Resumen) y el panel tiene ENTERO
 * ese periodo (`historialCompletoDesde`, ver diaCompleto).
 */
export const comparable = (anterior, { zona, primeraAlta, completoDesde }) =>
  Number.isFinite(primeraAlta) && fechaLocal(primeraAlta, zona) <= anterior.desde && diaCompleto(anterior.desde, zona, completoDesde);

const fechaLarga = (fecha, opciones) =>
  new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-ES", { ...opciones, timeZone: "UTC" });
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** "6 – 12 oct", "29 sep – 5 oct". Para debajo del título de una semana o unas fechas. */
export function rangoCorto(desde, hasta) {
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  const ini = fechaLarga(desde, mismoMes ? { day: "numeric" } : { day: "numeric", month: "short" });
  return `${ini} – ${fechaLarga(hasta, { day: "numeric", month: "short" })}`;
}

/** "octubre de 2026": entre las flechas del modo Mes. */
export const mesTexto = (fecha) => fechaLarga(fecha, { month: "long", year: "numeric" });

/** El título del periodo: "Hoy", "Esta semana", "Septiembre", "Del 1 al 15 de octubre". */
export function nombrePeriodo(p, hoy) {
  if (p.modo === "dia") {
    if (p.desde === hoy) return "Hoy";
    if (p.desde === sumarDias(hoy, -1)) return "Ayer";
    return mayuscula(fechaLarga(p.desde, { weekday: "long", day: "numeric", month: "long" }));
  }
  if (p.modo === "semana") {
    if (enCurso(p, hoy)) return "Esta semana";
    if (enCurso(p, sumarDias(hoy, -7))) return "La semana pasada";
    return `Semana del ${fechaLarga(p.desde, { day: "numeric", month: "long" })}`;
  }
  if (p.modo === "mes") {
    if (enCurso(p, hoy)) return "Este mes";
    const otroAno = p.desde.slice(0, 4) !== hoy.slice(0, 4);
    return mayuscula(fechaLarga(p.desde, otroAno ? { month: "long", year: "numeric" } : { month: "long" }));
  }
  const mismoMes = p.desde.slice(0, 7) === p.hasta.slice(0, 7);
  const ini = fechaLarga(p.desde, mismoMes ? { day: "numeric" } : { day: "numeric", month: "long" });
  return `Del ${ini} al ${fechaLarga(p.hasta, { day: "numeric", month: "long" })}`;
}

/**
 * Contra qué van las flechas, dicho una vez encima de las cifras. `anterior` es
 * el de periodoAnterior: a final de mes puede ser el mes pasado entero.
 */
export function textoComparacion(p, anterior, hoy) {
  const mismos = enCurso(p, hoy) && anterior.hastaMinutos !== null;
  if (p.modo === "semana") return mismos ? "los mismos días de la semana pasada" : "la semana anterior";
  if (p.modo === "mes") return mismos ? "los mismos días del mes pasado" : enCurso(p, hoy) ? "el mes pasado entero" : "el mes anterior";
  if (p.modo === "dia") return "el día anterior";
  const largo = diasEntre(p.desde, p.hasta) + 1;
  return `los ${largo} días de antes`;
}

/**
 * ¿Están TODOS los eventos de ese día? El panel recibe una ventana con tope
 * (`listEventosDeNegocio`): si se llenó, el día más viejo llega a medias, y unas
 * cuentas a medias para cuadrar la caja son peores que ninguna.
 */
export const diaCompleto = (fecha, zona, completoDesde) =>
  !completoDesde || inicioDelDia(fecha, zona) >= Date.parse(completoDesde);
