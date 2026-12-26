import { componerNegocio } from "./negocios";
import { codigoLibre } from "./codigo";
import { tramosDe, fechaLocal, sumarDias, inicioDelDia, relojLocal } from "./horario";
import { TIPO_WEB } from "./push/suscripcion";
import { TIPOS, CLAVES_TIPOS, contexto, normalizarPrograma, accionesDePrograma, aplicarPrograma, estadoDePrograma, vistaDePrograma, debeDePrograma } from "./tipos/motor";

// ============================================================================
// UNA TIENDA DE MUESTRA POR TIPO DE TARJETA (solo la web de dev y local)
// ----------------------------------------------------------------------------
// Para probar en un iPhone de verdad todos los tipos (lib/tipos) y todos los diseños a
// pantalla completa (lib/poster) sin dar de alta nada: /muestras los enseña y cada uno se
// instala con un toque. Lo siembra datosDePrueba.js; sin DATOS_DE_PRUEBA=1, nada de esto existe.
//
// No sabe qué tipos hay: los recorre. Un tipo nuevo tiene su tienda, sus clientes y su
// historia sin tocar este fichero.
//
// SERIALES FIJOS (cada función de Vercel tiene su /tmp y todas tienen que decir lo mismo):
//   1..9    un cliente por cada estado de `tipo.ejemplos` (recién sacada, con premio…)
//   11..40  todos con el primer ejemplo, uno por diseño: así cada diseño se instala como un
//           pase aparte y se ven todos juntos en la Cartera
//   41..    clientes con su historia, para que Clientes y Actividad no salgan vacíos
//
// La historia no se escribe a mano: la hace el motor, con las mismas acciones que la caja.
// Por eso el libro de dinero cuadra con lo que lleva cada tarjeta (hay un test).
// ============================================================================

export const EJEMPLOS = 9, PRIMER_DISENO = 11, MAX_DISENOS = 30;
const PRIMER_VIVIDO = 41, VIVIDOS = 14;
const DIA = 86_400_000;
const ZONA = "Europe/Madrid";

export const slugDeMuestra = (tipo) => `muestra-${tipo}`;
const numeroDe = (tipo, k) => (CLAVES_TIPOS.indexOf(tipo) + 1) * 1000 + k;
/** El serial del cliente `k` de la tienda de muestra de un tipo. */
export const serialDeMuestra = (tipo, k) => `00000000-0000-4000-8000-${String(numeroDe(tipo, k)).padStart(12, "0")}`;
/** El de la tarjeta con la que se instala el diseño que hace `i` en el catálogo de ese tipo. */
export const serialDeDiseno = (tipo, i) => serialDeMuestra(tipo, PRIMER_DISENO + (i % MAX_DISENOS));

/** Generador con semilla (mulberry32): los mismos datos en cada arranque. */
export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- las tiendas
const dia = (abre, cierra) => [{ abre, cierra }];
const partido = (a, b, c, d) => [{ abre: a, cierra: b }, { abre: c, cierra: d }];
const semana = (laborable, sabado = laborable, domingo = null) => [...Array(5).fill(laborable), sabado, domingo];

// Inventadas todas. `para` casa con el `idealPara` de los tipos: el bono le toca al gimnasio
// y el cashback a la panadería sin escribir aquí qué tipos existen. `gasto`, una compra
// normal en céntimos.
const TIENDAS = [
  { nombre: "Café Lumbre", para: /cafeter|desayun/i, sector: "hosteleria", gasto: [180, 950], semana: semana(dia("08:00", "20:00"), dia("09:00", "20:00"), dia("09:00", "14:00")),
    tema: { estilo: "coffee", marca: "taza", accent: "#a2542a", cardBg: "#fdf4ea", ink: "#3d2416", pageBg: "linear-gradient(150deg,#fdf4ea,#efd2b4)", pageInk: "#3d2416" } },
  { nombre: "Tostadero Siete Granos", para: /cafeter|desayun/i, sector: "hosteleria", gasto: [170, 1100], semana: semana(dia("07:30", "19:00"), dia("09:00", "15:00")),
    tema: { estilo: "coffee", marca: "grano", accent: "#1d3f72", cardBg: "#f3f6fb", ink: "#142a4c", pageBg: "linear-gradient(150deg,#f3f6fb,#c9d7ec)", pageInk: "#142a4c" } },
  { nombre: "Cafetería La Vuelta", para: /cafeter|desayun/i, sector: "hosteleria", gasto: [160, 900], semana: semana(dia("08:00", "18:30"), dia("09:00", "14:00")),
    tema: { estilo: "coffee", marca: "tazon", accent: "#8a2b4c", cardBg: "#fcf3f5", ink: "#431626", pageBg: "linear-gradient(150deg,#fcf3f5,#ecc9d3)", pageInk: "#431626" } },
  { nombre: "Horno Miga Lenta", para: /panader|pasteler|obrador/i, sector: "hosteleria", gasto: [220, 1400], semana: semana(dia("07:30", "14:30"), dia("08:00", "14:30"), dia("08:00", "14:00")),
    tema: { estilo: "panaderia", marca: "croissant", accent: "#1f5c46", cardBg: "#f6f3e8", ink: "#17392c", pageBg: "linear-gradient(150deg,#f6f3e8,#cfe0d2)", pageInk: "#17392c" } },
  { nombre: "Barbería Don Tijera", para: /barber/i, sector: "belleza", gasto: [1400, 3200], semana: semana(partido("10:00", "14:00", "16:30", "20:30"), dia("10:00", "14:30")),
    tema: { estilo: "barber", marca: "tijeras", accent: "#a8792c", cardBg: "#141416", ink: "#f2f2f2" } },
  { nombre: "Librería Marea Alta", para: /librer|tienda|comercio|papeler/i, sector: "comercio", gasto: [650, 4800], semana: semana(partido("10:00", "14:00", "17:00", "20:30"), dia("10:00", "14:00")),
    tema: { estilo: "moderno", marca: "libro", accent: "#23527a", cardBg: "#f2f6fa", ink: "#14304a", pageBg: "linear-gradient(150deg,#f2f6fa,#c6d8e8)", pageInk: "#14304a" } },
  { nombre: "Gimnasio Nueve Vidas", para: /gimnas|yoga|pilates|estudio|clases|deporte/i, sector: "comercio", gasto: [900, 4500], semana: semana(dia("07:00", "22:00"), dia("09:00", "14:00")),
    tema: { estilo: "gym", marca: "pesa", accent: "#d9480f", cardBg: "#141416", ink: "#f2f2f2" } },
  { nombre: "Peluquería Rizo Libre", para: /peluquer|belleza|est[ée]tica|u[ñn]as|spa|masaj/i, sector: "belleza", gasto: [1800, 7500], semana: [null, ...Array(4).fill(dia("09:30", "19:30")), dia("09:30", "14:00"), null],
    tema: { estilo: "belleza", marca: "peine", accent: "#a3437a", cardBg: "#fff5fa", ink: "#43203a" } },
  { nombre: "Floristería Tallo Largo", para: /florister|regalo|decoraci/i, sector: "comercio", gasto: [900, 4200], semana: semana(partido("09:30", "14:00", "17:00", "20:00"), dia("09:30", "14:00"), dia("10:00", "13:30")),
    tema: { estilo: "belleza", marca: "flor", accent: "#7a4bb0", cardBg: "#f8f4fd", ink: "#33204d", pageBg: "linear-gradient(150deg,#f8f4fd,#dccbf0)", pageInk: "#33204d" } },
  { nombre: "Heladería Tres Bolas", para: /helader|postre/i, sector: "hosteleria", gasto: [250, 1300], semana: semana(dia("12:00", "21:00"), dia("12:00", "22:00"), dia("12:00", "22:00")),
    tema: { estilo: "heladeria", marca: "helado", accent: "#c2416f", cardBg: "#fff8fc", ink: "#3b2740" } },
  { nombre: "Pizzería Masa Brava", para: /pizz|restaurant|hamburgues|comida/i, sector: "hosteleria", gasto: [950, 4200], semana: [null, ...Array(6).fill(partido("13:00", "16:00", "20:00", "23:30"))],
    tema: { estilo: "pizzeria", marca: "pizza", accent: "#b5232a", cardBg: "#fff3e0", ink: "#5a1a12" } },
  { nombre: "Bar La Espuma", para: /\bbar(es)?\b|cervec|copas|vinos/i, sector: "hosteleria", gasto: [300, 2600], semana: semana(dia("12:00", "23:30"), dia("12:00", "23:30"), dia("12:00", "17:00")),
    tema: { estilo: "bar", marca: "jarra", accent: "#a87718", cardBg: "#17161a", ink: "#f3efe6" } },
  { nombre: "Mascotas Pata Larga", para: /mascota|veterin|canin/i, sector: "comercio", gasto: [800, 5200], semana: semana(partido("10:00", "13:30", "17:00", "20:30"), dia("10:00", "14:00")),
    tema: { estilo: "mascotas", marca: "huella", accent: "#2f7a68", cardBg: "#f2fbf7", ink: "#14352c" } },
  { nombre: "Zumería Medio Limón", para: /zumo|batido|t[ée]s?\b|saludable/i, sector: "hosteleria", gasto: [320, 1200], semana: semana(dia("08:30", "19:30"), dia("09:30", "19:30")),
    tema: { estilo: "iced", marca: "zumo", accent: "#4f7313", cardBg: "#f7faec", ink: "#2b3a0c", pageBg: "linear-gradient(150deg,#f7faec,#d6e6a8)", pageInk: "#2b3a0c" } },
];

/** Qué tienda hace de muestra de cada tipo: la primera libre que le pega, o la primera libre. */
function repartir() {
  const libres = [...TIENDAS], reparto = {};
  for (const tipo of CLAVES_TIPOS) {
    if (!libres.length) libres.push(...TIENDAS); // más tipos que tiendas: se repiten
    const pega = (TIPOS[tipo].idealPara || []).map((x) => libres.find((t) => t.para.test(x))).find(Boolean);
    reparto[tipo] = libres.splice(libres.indexOf(pega || libres[0]), 1)[0];
  }
  return reparto;
}
const REPARTO = repartir();

const NOMBRES = [
  "Ana", "Luis", "Marta", "Pablo", "Lucía", "Javi", "Sara", "Hugo", "Carmen", "Raúl", "Elena", "Iván", "Nuria", "Marc", "Paula", "Óscar",
  "Irene", "Toni", "Clara", "Sergio", "Alba", "Dani", "Bea", "Jaime", "Rosa", "Manu", "Inés", "Rubén", "Noelia", "Adrián",
  "Lorena", "Gonzalo", "Silvia", null, "Eva", "Samuel", "Julia", null, "Héctor", "Marina", "Alberto", null, "Rocío", "Pedro", "Celia", "Nacho", null, "Teresa",
];

// ------------------------------------------------------------- lo que pasa en la caja
const suertudo = (r, lista) => lista[Math.floor(r() * lista.length)];

/** Lo que se teclearía en esa casilla. */
function teclear(entrada, r, [desde, hasta]) {
  if (!entrada) return null;
  if (entrada.tipo === "opcion") return suertudo(r, entrada.opciones.filter((o) => o.listo !== false))?.valor;
  if (entrada.tipo === "cantidad") return entrada.inicial ?? entrada.min ?? 1;
  if (entrada.rapidos?.length) return suertudo(r, entrada.rapidos);
  const importe = Math.round((desde + r() * r() * (hasta - desde)) / 10) * 10;
  return Math.max(entrada.min ?? 1, Math.min(entrada.max ?? importe, importe));
}

const lleva = (c, negocio, ctx) => { const d = debeDePrograma(c, negocio, ctx); return d.centimos + d.unidades > 0; };

/** Una visita entera (cobrar el bono y usarlo, sumar…), con las acciones de verdad. */
function atender(cliente, negocio, ts, r, gasto) {
  const pasos = [];
  let c = cliente;
  for (let i = 0; i < 3; i += 1) {
    const cuando = ts + i * 25_000, ctx = contexto(negocio, cuando);
    const puede = accionesDePrograma(c, negocio, ctx).filter((a) => !a.motivo && a.papel !== "correccion");
    const de = (papel) => puede.filter((a) => a.papel === papel);
    const accion = suertudo(r, de("premio").length && r() < 0.6 ? de("premio") : de("principal").length && r() < 0.92 ? de("principal") : puede);
    if (!accion) break;
    const valor = teclear(accion.entrada, r, gasto);
    const hecho = valor === undefined ? { ok: false } : aplicarPrograma(c, negocio, accion.clave, { valor }, ctx);
    if (!hecho.ok) continue;
    // Nadie recarga ni renueva con lo que ya pagó sin gastar: sin esto, un socio que había
    // usado lo del mes pagaba otra cuota en cada visita y acababa con un año por delante.
    if (hecho.movimiento?.cobrado > 0 && lleva(c, negocio, ctx)) break;
    c = hecho.cliente;
    pasos.push({ ts: cuando, actor: accion.soloDueno ? "manager" : "caja", tipo: hecho.tipoEvento, mensaje: hecho.evento || hecho.mensaje, movimiento: hecho.movimiento, lineas: hecho.movimientos, visita: hecho.visita });
    if (hecho.visita) break;
  }
  return { c, pasos };
}

// El mediodía de cada fecha, en UTC. Se guarda: son los mismos dos meses para todas las tiendas
// y preguntar la hora local es lo caro de sembrar.
const mediodias = new Map();
function mediodia(fecha) {
  if (!mediodias.has(fecha)) {
    const doce = inicioDelDia(fecha, ZONA) + 12 * 3_600_000;
    // El día del cambio de hora, las 00:00 más doce horas no son las doce.
    mediodias.set(fecha, doce + (720 - relojLocal(doce, ZONA).minutos) * 60_000);
  }
  return mediodias.get(fecha);
}

/** Un momento de hace `d` días en que la tienda abre, o null si ese día cierra. */
function horaDeTienda(negocio, d, r, hoy) {
  const fecha = sumarDias(hoy, -d), tramos = tramosDe(negocio.horario, fecha);
  if (!tramos.length) return null;
  const t = suertudo(r, tramos), minutos = t.abre + Math.floor(r() * (t.cierra - t.abre - 10));
  // El reloj cambia de madrugada y nadie abre antes de las tres: contar desde las doce vale.
  return mediodia(fecha) + (minutos - 720) * 60_000;
}

/** La primera compra nada más sacar la tarjeta, y luego cada `cada` días (`veces` como mucho). */
function vivir(cliente, negocio, { desde, hasta = 0, cada, veces }, r, gasto, { ahora, hoy }) {
  const pasos = [];
  let c = cliente;
  for (let d = desde, n = 0; d >= hasta && n < veces; d -= cada, n += 1) {
    const ts = d === desde ? Date.parse(cliente.creado) + 60_000 : horaDeTienda(negocio, d, r, hoy);
    if (!ts || ts > ahora - 5 * 60_000) continue;
    const v = atender(c, negocio, ts, r, gasto);
    c = v.c;
    pasos.push(...v.pasos);
  }
  return { c, pasos };
}

// ------------------------------------------------------------------- el libro
const sumar = (pasos, k) => pasos.reduce((s, p) => s + (p.movimiento?.[k] || 0), 0);

/**
 * Cómo es el dinero en este tipo, visto en lo que ha hecho la caja: una entrada de ejemplo
 * (recarga, bono, cuota…) y si las unidades se van gastando (un bono sí, la cuota de un socio no).
 */
function dineroDe(pasos) {
  const movimientos = pasos.map((p) => p.movimiento).filter(Boolean);
  return { entrada: movimientos.find((m) => m.centimos > 0 || m.unidades > 0), seGastan: movimientos.some((m) => m.unidades < 0) };
}

/** Lo que le falta (o le sobra) al libro para sumar lo que lleva la tarjeta. */
function faltaEnElLibro(debe, pasos, { seGastan }) {
  const unidades = sumar(pasos, "unidades");
  return { centimos: debe.centimos - sumar(pasos, "centimos"), unidades: seGastan || !unidades ? debe.unidades - unidades : 0 };
}

/**
 * La línea que cuadra el libro: con lo que empezó (el saldo de bienvenida, una recarga, el
 * bono que compró antes) o lo que perdió por caducar.
 */
function cuadrar(tipo, { centimos, unidades }, { entrada }, { alta, ahora }) {
  if (!centimos && !unidades) return [];
  if (centimos < 0 || unidades < 0) return [{ ts: ahora - 3_600_000, movimiento: { concepto: "caducidad", centimos, cobrado: 0, unidades } }];
  if (!tipo.prepago) return [{ ts: alta, movimiento: { concepto: "regalo", centimos, cobrado: 0, unidades } }];
  // Lo que pagó por eso, en la misma proporción que las recargas de verdad: el regalo no se cobra.
  const parte = !entrada ? 0 : centimos ? centimos / entrada.centimos : unidades / entrada.unidades;
  return [{ ts: alta, movimiento: { concepto: entrada?.concepto || "ajuste", centimos, cobrado: Math.round((entrada?.cobrado || 0) * parte), unidades } }];
}

// ------------------------------------------------------------------- una tienda
/** Quién es cada cliente de una tienda de muestra. `ejemplo`: el estado en que acaba. */
function clientela(ejemplos, r) {
  return [
    ...Array.from({ length: EJEMPLOS }, (_, i) => {
      const { nombre, estado } = ejemplos[i % ejemplos.length], vuelta = Math.floor(i / ejemplos.length);
      // El nombre dice qué caso es: lo ve quien escanea, en la ficha de la caja.
      return { k: i + 1, nombre: vuelta ? `${nombre} ${vuelta + 1}` : nombre, desde: 3 + ((i * 5) % 9), cada: 3, veces: 4, ejemplo: estado };
    }),
    ...Array.from({ length: MAX_DISENOS }, (_, i) => ({ k: PRIMER_DISENO + i, nombre: NOMBRES[i], desde: 3 + Math.floor(r() * 12), cada: [2, 3, 5, 7][i % 4], veces: 4, ejemplo: ejemplos[0].estado })),
    ...Array.from({ length: VIVIDOS }, (_, i) => {
      const desde = 18 + Math.floor(r() * 48);
      // Alguno deja de venir y alguno no la guardó en el móvil, como en una tienda de verdad.
      return { k: PRIMER_VIVIDO + i, nombre: NOMBRES[MAX_DISENOS + i], desde, hasta: i % 6 === 4 ? Math.floor(desde / 2) : 0, cada: [2, 3, 4, 7, 9][i % 5], veces: 20, enMovil: i % 7 !== 6 };
    }),
  ];
}

/** Las reglas de la tienda de muestra: las de su sector. */
const programaDe = (tipo) => normalizarPrograma(tipo, TIPOS[tipo].sectores?.[REPARTO[tipo].sector]);

/** Para la galería del admin (poster/galeria.js), que las enseña sin sembrarlas en ninguna base. */
export const tiendaDeTipo = (tipo) => ({ nombre: REPARTO[tipo].nombre, tema: REPARTO[tipo].tema, programa: programaDe(tipo) });
export const TIENDAS_DE_MUESTRA = TIENDAS;

function generarMuestra(tipo, ahora) {
  const ficha = REPARTO[tipo], slug = slugDeMuestra(tipo), def = TIPOS[tipo];
  // La semilla sale del nombre del tipo: añadir otro no cambia los clientes de este.
  const r = azar([...tipo].reduce((h, x) => Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0, 2166136261));
  const fila = {
    slug, nombre: ficha.nombre, tipo, creado: new Date(ahora - 75 * DIA).toISOString(),
    config: {
      programas: { [tipo]: programaDe(tipo) },
      tema: ficha.tema, horario: { zona: ZONA, semana: ficha.semana }, zona: ZONA, plan: "pro",
      contacto: { telefono: "600 000 000", web: "https://example.com" },
      brief: `Tienda de muestra del tipo «${def.nombre}», inventada. Ver /muestras.`,
    },
  };
  const negocio = componerNegocio(slug, fila), ctx = contexto(negocio, ahora), hoy = fechaLocal(ahora, ZONA);
  const con = (c, estado) => ({ ...c, programa: { [tipo]: estado } });

  const vidas = clientela(def.ejemplos(negocio.programa, ctx), r).map((x) => {
    // Saca la tarjeta en el mostrador, un día que se abre.
    let { desde } = x, alta = null;
    while (!(alta = horaDeTienda(negocio, desde, r, hoy))) desde += 1;
    const base = con({ serial: serialDeMuestra(tipo, x.k), creado: new Date(alta).toISOString() }, def.inicial(negocio.programa, contexto(negocio, alta)));
    const sinEstrenar = x.ejemplo && vistaDePrograma(con(base, x.ejemplo), negocio, ctx).estado === "nueva";
    const { c, pasos } = sinEstrenar ? { c: base, pasos: [] } : vivir(base, negocio, { ...x, desde }, r, ficha.gasto, { ahora, hoy });
    const final = x.ejemplo ? con(c, x.ejemplo) : c;
    return { ...x, alta, pasos, c: con(final, estadoDePrograma(final, negocio, ctx)) };
  });
  const dinero = dineroDe(vidas.flatMap((v) => v.pasos));

  const usados = new Set(), clientes = {}, eventos = [], registros = [], movimientos = [];
  for (const { k, c, nombre, alta, ejemplo, enMovil = true, pasos: hechos } of vidas) {
    const { serial, creado, programa } = c, debe = debeDePrograma(c, negocio, ctx), codigo = codigoLibre(usados, serial);
    usados.add(codigo);
    // Con un estado impuesto, sobran las últimas compras que no caben en lo que lleva.
    let pasos = hechos, falta = faltaEnElLibro(debe, pasos, dinero);
    while (ejemplo && pasos.length && (falta.centimos < 0 || falta.unidades < 0)) { pasos = pasos.slice(0, -1); falta = faltaEnElLibro(debe, pasos, dinero); }

    const apunte = (ts, resto) => ({ serial, negocio: slug, empleado: null, ts: new Date(ts).toISOString(), ...resto });
    eventos.push(apunte(alta, { tipo: "alta", mensaje: "Pase emitido", actor: "tap" }));
    for (const p of pasos) eventos.push(apunte(p.ts, { tipo: p.tipo, mensaje: p.mensaje, actor: p.actor }));
    for (const p of [...cuadrar(def, falta, dinero, { alta, ahora }), ...pasos]) for (const m of p.lineas ?? [p.movimiento].filter(Boolean)) movimientos.push(apunte(p.ts, { tipo, actor: p.actor || "caja", ...m }));

    const visitas = pasos.filter((p) => p.visita), ultima = visitas.length ? new Date(visitas.at(-1).ts).toISOString() : null;
    clientes[serial] = {
      serial, negocio: slug, auth_token: `muestra${String(numeroDe(tipo, k)).padStart(25, "0")}`, nombre, codigo, origen: "tap",
      sellos: 0, sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0, mensaje: null, nota: null, promos_no: null,
      programa, programa_v: pasos.length, visitas: visitas.length, ultima_visita: ultima, creado, actualizado: ultima || creado,
      instalado: enMovil ? creado : null, desinstalado: null,
    };
    // Con un teléfono de mentira detrás de cada una, y no solo por las cifras: al instalar dos
    // diseños de la misma tienda en un iPhone, la segunda se tragaría la primera (una tarjeta
    // por iPhone y tienda, lib/unaTarjeta.js). Nunca pasa con una que sigue en OTRO teléfono.
    if (enMovil) registros.push({ dispositivo: `muestra-${numeroDe(tipo, k)}`, pass_type: TIPO_WEB, serial, negocio: slug, creado });
  }
  return { fila, clientes, eventos, registros, movimientos };
}

/** Lo que siembra datosDePrueba.js: las tiendas de muestra con sus clientes, su caja y su libro. */
export function generarMuestras(ahora = Date.now()) {
  const todo = { negocios: {}, clientes: {}, eventos: [], registros: [], movimientos: [] };
  for (const tipo of CLAVES_TIPOS) {
    const m = generarMuestra(tipo, ahora);
    todo.negocios[m.fila.slug] = m.fila;
    Object.assign(todo.clientes, m.clientes);
    for (const k of ["eventos", "registros", "movimientos"]) todo[k].push(...m[k]);
  }
  todo.eventos.sort((a, b) => a.ts.localeCompare(b.ts));
  todo.movimientos = todo.movimientos.sort((a, b) => a.ts.localeCompare(b.ts)).map((m, i) => ({ id: i + 1, ...m }));
  return todo;
}

// ------------------------------------------------------------------ los enlaces
/** Dónde se baja el pase de un diseño, con su paleta. */
export const paseDeDiseno = (serial, diseno, paleta) => `/api/pase/${serial}?${new URLSearchParams({ diseno, ...(paleta ? { paleta } : {}) })}`;

// Los de la galería, en su orden. Con las reglas de ESA tienda: qué diseños valen depende de
// ellas (cuántos usos lleva un bono) y, con otras, el puesto de cada uno sería otro serial.
const disenosDeMuestra = (tipo, catalogo) => catalogo(tipo, { programa: programaDe(tipo), tema: REPARTO[tipo].tema }).slice(0, MAX_DISENOS);

/**
 * Todas las rutas de las muestras: la galería de cada tipo y el pase de cada diseño. Para los
 * códigos QR de un informe.
 * @param {typeof import("./poster/catalogo").catalogoDeDisenos} catalogo  llega de fuera:
 *   arrastra las letras dibujadas y esto lo carga el store de toda la app.
 */
export function enlacesDeMuestras(catalogo) {
  return CLAVES_TIPOS.map((tipo) => ({
    tipo, nombre: TIPOS[tipo].nombre, slug: slugDeMuestra(tipo), tienda: REPARTO[tipo].nombre, galeria: `/muestras/${tipo}`,
    disenos: disenosDeMuestra(tipo, catalogo).map((d, i) => {
      const serial = serialDeDiseno(tipo, i);
      return { id: d.id, nombre: d.nombre, serial, pase: paseDeDiseno(serial, d.id, d.paleta), tarjeta: `/p/${serial}` };
    }),
  }));
}

/**
 * El diseño con que se instaló una tarjeta de muestra ({diseno, paleta}), o null. El iPhone
 * vuelve a pedir el pase sin decir con qué diseño lo bajó: sin esto, al sumarle algo en la
 * caja cambiaría al de la tienda.
 */
export function disenoDeMuestra(serial, catalogo) {
  const n = Number(/^00000000-0000-4000-8000-(\d{12})$/.exec(String(serial))?.[1] || 0);
  const tipo = CLAVES_TIPOS[Math.floor(n / 1000) - 1], i = (n % 1000) - PRIMER_DISENO;
  const d = tipo && i >= 0 && i < MAX_DISENOS ? disenosDeMuestra(tipo, catalogo)[i] : null;
  return d ? { diseno: d.id, paleta: d.paleta } : null;
}
