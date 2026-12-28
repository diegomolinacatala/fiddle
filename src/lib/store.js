import { clienteDePrueba, leerPrueba } from "./cobroDePrueba";
import { promises as fs } from "fs";
import { conRegalo, regaloValido } from "./regalo";
import path from "path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SEMILLAS, componerNegocio, configInicial, esSlug } from "./negocios";
import { codigoAleatorio, codigoDesdeSerial, codigoLibre, normalizarCodigo } from "./codigo";
import { cifrar, descifrar, estaCifrado, estadoClaveCifrado } from "./cifrado";
import { UMBRALES } from "./crm";
import { conPlan, normalizarPlanes } from "./planes";
import { ETIQUETAS_DE_PARTIDA, HECHA } from "./tareas";
import { conZonaDelLugar } from "./zonaDelLugar";
import { debeAlgo } from "./tipos/motor";

// ============================================================================
// ALMACENAMIENTO
// ----------------------------------------------------------------------------
// Supabase (real) si están SUPABASE_URL + SUPABASE_SERVICE_KEY; si no, ficheros
// JSON en .data/ (demo local; en Vercel NO persisten). Misma API para los dos.
// ============================================================================

export const hasSupabase = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

function supa() {
  // trim(): al pegar en Vercel es fácil colar un espacio o salto de línea.
  return createClient(process.env.SUPABASE_URL.trim().replace(/\/+$/, ""), process.env.SUPABASE_SERVICE_KEY.trim(), {
    auth: { persistSession: false },
  });
}

// Tablas que crea supabase/schema.sql (las comprueba el diagnóstico del manager). `amigos` no está:
// sin ella todo funciona y ninguna tienda puede encender lo suyo (hayTablaAmigos, más abajo).
export const TABLAS = ["negocios", "clientes", "eventos", "dispositivos", "registros", "intentos", "campanas", "tarjetas_de_dispositivo", "accesos", "invitaciones", "tutoriales", "borrados", "auditoria", "plataforma", "interesados", "tareas", "espera", "web", "correos", "uso", "cartera", "cartera_actividad", "movimientos"];
// Las del conector de Claude (lib/conector), solo donde está encendido: antes de crearlas,
// el diagnóstico no puede dar por rota una base a la que no le falta nada que se use.
const TABLAS_CONECTOR = ["conector_conexiones", "conector_claves"];
const tablasQueTocan = () => (process.env.CONECTOR_CLAUDE === "1" ? [...TABLAS, ...TABLAS_CONECTOR] : TABLAS);

/**
 * ¿Supabase responde y existen todas las tablas? Pide cero filas de cada una, todas a la vez.
 * Con GET y no con HEAD: a un HEAD la base no le puede contestar por qué falla, y supabase-js
 * da por bueno un 404 sin cuerpo. Con HEAD, una tabla que faltaba pasaba por buena; y contarlas
 * enteras (`count: "exact"`), cada 15 minutos, era lo que más trabajo le daba a la base.
 * @returns {Promise<{ok:true} | {ok:false, tabla:string, error:string}>}
 */
export async function comprobarTablas() {
  const db = supa();
  const fallos = await Promise.all(tablasQueTocan().map(async (tabla) => {
    const { error } = await db.from(tabla).select("*").limit(0);
    return error ? { ok: false, tabla, error: error.message || String(error.code || "error desconocido") } : null;
  }));
  return fallos.find(Boolean) ?? { ok: true };
}

// Lanza con contexto si Supabase devolvió error. Nunca se traga fallos.
function sinError({ data, error, count }, contexto) {
  if (error) throw new Error(`Supabase ${contexto}: ${error.message}`);
  return count ?? data;
}

// Supabase (PostgREST) da como mucho «Max rows» filas por petición, 1000 de
// partida, aunque se pida más con .limit(): lo que sobra se pierde EN SILENCIO.
// Así, el Resumen de una tienda con más de 1000 movimientos en su ventana solo
// veía los últimos días y daba por vacío todo lo de antes. Lo que pueda pasar
// de mil filas se lee por aquí, a páginas. `pedir` devuelve la consulta entera
// salvo el .range(), con un orden TOTAL (desempatado por una clave única): con
// empates, dos páginas podrían repetir o saltarse filas.
const PAGINA = 1000;

//
// `aLaVez` páginas se piden juntas tras la primera: el historial de una tienda con
// movimiento son decenas de páginas y, una detrás de otra, el panel tardaba
// segundos en abrir. Las de más que salgan vacías no cuestan nada.
async function porPaginas(pedir, contexto, limite = Infinity, { aLaVez = 1 } = {}) {
  const filas = [];
  const pagina = async (desde) => {
    const cuantas = Math.min(PAGINA, limite - desde);
    return { cuantas, filas: sinError(await pedir().range(desde, desde + cuantas - 1), contexto) || [] };
  };
  const primera = await pagina(0);
  filas.push(...primera.filas);
  let sigue = primera.filas.length === primera.cuantas;
  while (sigue && filas.length < limite) {
    const inicio = filas.length;
    const desdes = [];
    for (let k = 0; k < aLaVez && inicio + k * PAGINA < limite; k += 1) desdes.push(inicio + k * PAGINA);
    const tanda = await Promise.all(desdes.map(pagina));
    for (const p of tanda) {
      filas.push(...p.filas);
      if (p.filas.length < p.cuantas) { sigue = false; break; }
    }
  }
  return filas;
}

// Lo que entra mientras se pasa de página empuja una fila de la anterior a la
// siguiente y saldría dos veces: se queda la primera.
function sinRepetir(filas, clave) {
  const vistas = new Set();
  return filas.filter((f) => !vistas.has(f[clave]) && vistas.add(f[clave]));
}

// ---------- Backend demo: ficheros JSON ----------
const dataDir = () => process.env.DATA_DIR || path.join(process.cwd(), ".data");
const fichero = (nombre) => path.join(dataDir(), `${nombre}.json`);

async function leer(nombre, fallback) {
  try {
    return JSON.parse(await fs.readFile(fichero(nombre), "utf8"));
  } catch (e) {
    // La web de dev arranca con datos inventados, no vacía (lib/datosDePrueba.js). Se cargan
    // aquí: en producción no se usan nunca y retrasaban el arranque de todas las rutas.
    if (e.code === "ENOENT") return (await import("./datosDePrueba")).semillaDe(nombre) ?? fallback;
    throw new Error(`No se pudo leer ${nombre}.json: ${e.message}`);
  }
}
async function escribir(nombre, data) {
  await fs.mkdir(dataDir(), { recursive: true });
  await fs.writeFile(fichero(nombre), JSON.stringify(data, null, 2));
}

// Todas las operaciones sobre ficheros pasan en fila: dos peticiones a la vez
// (p.ej. dos sellos seguidos) no pueden pisarse el read-modify-write ni leer un
// fichero a medio escribir. Solo afecta al modo demo (un proceso local).
let cola = Promise.resolve();
function enFila(fn) {
  const resultado = cola.then(fn, fn);
  cola = resultado.then(() => {}, () => {});
  return resultado;
}

const ahoraISO = () => new Date().toISOString();

// Trocea una lista larga. Una campaña a cientos de clientes no cabe en un solo
// `in (...)`: la URL que arma supabase-js se pasa de largo y la petición falla.
const LOTE = 200;
function* enLotes(lista, tam = LOTE) {
  for (let i = 0; i < lista.length; i += tam) yield lista.slice(i, i + tam);
}

// ============================ NEGOCIOS ============================
// Los negocios viven en la tabla `negocios` (slug, nombre, tipo, config). Las
// SEMILLAS de negocios.js solo se usan para que una base vacía traiga los tres
// de siempre: en cuanto hay fila, manda la fila.
//
// Un negocio archivado sigue en la base pero desaparece de todas partes: por
// eso `getNegocio` lo esconde salvo que se pida explícitamente.

// Fila guardada -> ficha completa. `null` si no hay fila ni semilla.
function componer(slug, fila) {
  // `hasOwn`: «constructor» es un slug válido y todo objeto «tiene» un constructor.
  if (!fila && !Object.hasOwn(SEMILLAS, slug)) return null;
  return componerNegocio(slug, fila);
}

// ---------------------------------------------------------- plataforma
// Lo que es de fiddle entero (tabla `plataforma`): hoy, qué lleva cada plan
// (lib/planes.js). Se lee con cada tienda, así que va en memoria un minuto: sin
// eso, cada petición que lee una tienda pagaría otra lectura de la base. Lo que
// cambie el admin tarda como mucho eso en llegar a las demás funciones.
const SEGUNDOS_PLANES = 60;
let planesEnMemoria = null; // { valor, hasta }

// La relación con Stripe nunca sale en la configuración pública de la tarjeta.
export const leerCobro = slug => clienteDePrueba(slug) ? leerPrueba(slug) : leerPlataforma("stripe_" + slug);
export const guardarCobro = (slug, ficha) => escribirPlataforma("stripe_" + slug, ficha);

async function leerPlataforma(clave) {
  if (hasSupabase()) {
    const fila = sinError(await supa().from("plataforma").select("valor").eq("clave", clave).maybeSingle(), `leer ${clave}`);
    return fila?.valor ?? null;
  }
  return (await enFila(() => leer("plataforma", {})))[clave]?.valor ?? null;
}

async function escribirPlataforma(clave, valor) {
  const fila = { clave, valor, actualizado: ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("plataforma").upsert(fila), `guardar ${clave}`);
    return;
  }
  await enFila(async () => escribir("plataforma", { ...(await leer("plataforma", {})), [clave]: fila }));
}

/** Apunta tiendas para que el reloj ponga al día sus tarjetas (se suman a lo apuntado). */
export async function pedirRefrescoDePases(slugs) {
  const antes = await leerPlataforma("refrescar_pases");
  await escribirPlataforma("refrescar_pases", [...new Set([...(Array.isArray(antes) ? antes : []), ...slugs])]);
}

/**
 * Las tiendas cuyas tarjetas hay que poner al día en silencio (fila `refrescar_pases`
 * de `plataforma`, una lista de slugs). Es la puerta para hacerlo sin entrar en
 * /admin: se apunta la tienda en la base y el reloj (cada 15 min) lo hace. La fila se
 * BORRA al leerla (delete … returning): dos pasadas a la vez no la cogen las dos.
 * @returns {Promise<string[]>}
 */
export async function tomarPasesPorRefrescar() {
  const lista = (valor) => (Array.isArray(valor) ? valor.filter((x) => typeof x === "string" && x) : []);
  if (hasSupabase()) {
    const filas = sinError(await supa().from("plataforma").delete().eq("clave", "refrescar_pases").select("valor"), "tomar refrescar_pases");
    return [...new Set((filas || []).flatMap((f) => lista(f.valor)))];
  }
  return enFila(async () => {
    const todo = await leer("plataforma", {});
    const valor = todo.refrescar_pases?.valor;
    if (valor === undefined) return [];
    delete todo.refrescar_pases;
    await escribir("plataforma", todo);
    return [...new Set(lista(valor))];
  });
}

// ---------------------------------------------------------- interesados
// Quien deja su contacto en «Diseña tu tarjeta» (lib/interesados.js): email,
// teléfono o los dos. Cada uno cifrado, atado a su fila, como el nombre de un
// cliente; lo elegido, tal cual.
const leerInteresado = (fila) => ({
  ...fila,
  email: descifrar(fila.email, { serial: fila.id, campo: "email" }),
  telefono: descifrar(fila.telefono, { serial: fila.id, campo: "telefono" }),
});

export async function addInteresado({ email, telefono, eleccion, ref = null }) {
  const id = randomUUID();
  const fila = {
    id,
    email: cifrar(email, { serial: id, campo: "email" }),
    telefono: cifrar(telefono, { serial: id, campo: "telefono" }),
    eleccion,
    creado: ahoraISO(),
    // De qué enlace llegó (`?ref=`, lib/analitica.js). Sin ref, sin columna: una base
    // que aún no tenga `ref` sigue guardando a quien llega sin él.
    ...(ref ? { ref } : {}),
  };
  if (hasSupabase()) {
    sinError(await supa().from("interesados").insert(fila), "guardar interesado");
    return id;
  }
  await enFila(async () => escribir("interesados", [...(await leer("interesados", [])), fila]));
  return id;
}

/** Los interesados, el último primero. */
export async function listInteresados() {
  if (hasSupabase()) {
    const filas = await porPaginas(() => supa().from("interesados").select("*").order("creado", { ascending: false }).order("id"), "listar interesados");
    return filas.map(leerInteresado);
  }
  const filas = await enFila(() => leer("interesados", []));
  return filas.map(leerInteresado).sort((a, b) => (a.creado < b.creado ? 1 : -1));
}

export async function borrarInteresado(id) {
  if (hasSupabase()) {
    sinError(await supa().from("interesados").delete().eq("id", id), "borrar interesado");
    return;
  }
  await enFila(async () => escribir("interesados", (await leer("interesados", [])).filter((f) => f.id !== id)));
}

// ---------------------------------------------------------- la web (lib/analitica.js)
// Una fila por cosa que pasa en /home, la demo y /alta. Sin datos personales: la
// huella del visitante cambia cada día y no se puede deshacer.

export async function addEventoWeb(evento) {
  const fila = { id: randomUUID(), ...evento, creado: ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("web").insert(fila), "guardar evento web");
    return;
  }
  await enFila(async () => escribir("web", [...(await leer("web", [])), fila]));
}

/** Los eventos desde `desde` (ISO), del más viejo al más nuevo. */
export async function listEventosWeb({ desde }) {
  if (hasSupabase()) {
    return porPaginas(() => supa().from("web").select("*").gte("creado", desde).order("creado").order("id"), "listar eventos web");
  }
  return (await enFila(() => leer("web", []))).filter((f) => f.creado >= desde);
}

/** Borra los de antes de `antesDe` (la pasada diaria). @returns cuántos */
export async function borrarEventosWeb({ antesDe }) {
  if (hasSupabase()) {
    const filas = sinError(await supa().from("web").delete().lt("creado", antesDe).select("id"), "borrar eventos web") || [];
    return filas.length;
  }
  return enFila(async () => {
    const todas = await leer("web", []);
    const quedan = todas.filter((f) => f.creado >= antesDe);
    if (quedan.length !== todas.length) await escribir("web", quedan);
    return todas.length - quedan.length;
  });
}

// ---------------------------------------------------------- el uso del panel (lib/uso.js)
// Una fila por pantalla o toque marcado en el panel de una tienda. Sin datos de
// clientes: la ruta va limpia y `que` es una etiqueta del código.

export async function addUso(evento) {
  const fila = { id: randomUUID(), ...evento, creado: ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("uso").insert(fila), "guardar uso");
    return;
  }
  await enFila(async () => escribir("uso", [...(await leer("uso", [])), fila]));
}

/** Lo de una tienda desde `desde` (ISO), del más viejo al más nuevo. */
export async function listUso(negocio, { desde }) {
  if (hasSupabase()) {
    return porPaginas(() => supa().from("uso").select("*").eq("negocio", negocio).gte("creado", desde).order("creado").order("id"), "listar uso");
  }
  return (await enFila(() => leer("uso", []))).filter((f) => f.negocio === negocio && f.creado >= desde);
}

/** La última vez que entró cada rol (`manager`, `caja`) en el panel de una tienda: ISO o null. */
export async function ultimoUso(negocio) {
  const roles = ["manager", "caja"];
  if (hasSupabase()) {
    const filas = await Promise.all(roles.map(async (rol) =>
      sinError(await supa().from("uso").select("creado").eq("negocio", negocio).eq("rol", rol).order("creado", { ascending: false }).limit(1), "último uso")?.[0]?.creado ?? null));
    return Object.fromEntries(roles.map((r, i) => [r, filas[i]]));
  }
  const todas = (await enFila(() => leer("uso", []))).filter((f) => f.negocio === negocio);
  const ultima = (rol) => todas.filter((f) => f.rol === rol).reduce((m, f) => (!m || f.creado > m ? f.creado : m), null);
  return Object.fromEntries(roles.map((r) => [r, ultima(r)]));
}

/** Borra lo de antes de `antesDe` (la pasada diaria). @returns cuántos */
export async function borrarUso({ antesDe }) {
  if (hasSupabase()) {
    const filas = sinError(await supa().from("uso").delete().lt("creado", antesDe).select("id"), "borrar uso") || [];
    return filas.length;
  }
  return enFila(async () => {
    const todas = await leer("uso", []);
    const quedan = todas.filter((f) => f.creado >= antesDe);
    if (quedan.length !== todas.length) await escribir("uso", quedan);
    return todas.length - quedan.length;
  });
}

// ---------------------------------------------------------- correos con seguimiento
// Los que mandamos a mano (a una cafetería, desde Gmail) con un píxel para saber si
// se abrieron (/admin → Correos, /api/abierto/<id>). `para` va cifrado: es un correo
// o el nombre de alguien. El id es la llave del píxel: largo y al azar.

const leerCorreoSeguido = (fila) => ({ ...fila, para: descifrar(fila.para, { serial: fila.id, campo: "para" }) });

export async function addCorreoSeguido({ para, asunto }) {
  const id = randomUUID().replace(/-/g, "");
  const fila = { id, para: cifrar(para, { serial: id, campo: "para" }), asunto: asunto || null, creado: ahoraISO(), aperturas: 0, abierto: null, ultima: null, clics: 0, clicado: null };
  if (hasSupabase()) sinError(await supa().from("correos").insert(fila), "guardar correo");
  else await enFila(async () => escribir("correos", [...(await leer("correos", [])), fila]));
  return leerCorreoSeguido(fila);
}

/** Los correos, el último primero. */
export async function listCorreosSeguidos() {
  const filas = hasSupabase()
    ? await porPaginas(() => supa().from("correos").select("*").order("creado", { ascending: false }).order("id"), "listar correos")
    : (await enFila(() => leer("correos", []))).sort((a, b) => (a.creado < b.creado ? 1 : -1));
  return filas.map(leerCorreoSeguido);
}

// Lo que cambia con una apertura o un clic, a partir de la fila de antes.
const cambioDeCorreo = (fila, que, ahora) => (que === "clic"
  ? { clics: (fila.clics || 0) + 1, clicado: fila.clicado || ahora }
  : { aperturas: (fila.aperturas || 0) + 1, abierto: fila.abierto || ahora, ultima: ahora });

/**
 * Apunta una apertura (el píxel) o un clic (el enlace). Un id que no existe no hace nada.
 * @param {"abierto"|"clic"} [que]
 */
export async function abrirCorreoSeguido(id, que = "abierto") {
  const ahora = ahoraISO();
  if (hasSupabase()) {
    const fila = sinError(await supa().from("correos").select("aperturas, abierto, clics, clicado").eq("id", id).maybeSingle(), "leer correo");
    if (!fila) return;
    sinError(await supa().from("correos").update(cambioDeCorreo(fila, que, ahora)).eq("id", id), "apuntar correo");
    return;
  }
  await enFila(async () => {
    const filas = await leer("correos", []);
    const f = filas.find((x) => x.id === id);
    if (!f) return;
    Object.assign(f, cambioDeCorreo(f, que, ahora));
    await escribir("correos", filas);
  });
}

export async function borrarCorreoSeguido(id) {
  if (hasSupabase()) {
    sinError(await supa().from("correos").delete().eq("id", id), "borrar correo");
    return;
  }
  await enFila(async () => escribir("correos", (await leer("correos", [])).filter((f) => f.id !== id)));
}

// ---------------------------------------------------------- lista de espera
// Quien quiso tarjeta de una tienda llena (lib/listaDeEspera.js). Solo el correo,
// cifrado y atado a su fila. Una fila vive hasta que se le manda el correo o hasta
// los MESES_ESPERA (lib/legal.js): nunca más.
const leerEspera = (fila) => ({ ...fila, email: descifrar(fila.email, { serial: fila.id, campo: "email" }) });

/** Los de una tienda, el más antiguo primero (en el orden en que se apuntaron). */
export async function listEspera(negocio) {
  if (hasSupabase()) {
    const filas = await porPaginas(() => supa().from("espera").select("*").eq("negocio", negocio).order("creado").order("id"), "listar espera");
    return filas.map(leerEspera);
  }
  const filas = await enFila(() => leer("espera", []));
  return filas.filter((f) => f.negocio === negocio).sort((a, b) => (a.creado < b.creado ? -1 : 1)).map(leerEspera);
}

/** Cuántos esperan en una tienda (sin descifrar a nadie). */
export async function contarEspera(negocio) {
  if (hasSupabase()) {
    return sinError(await supa().from("espera").select("id", { count: "exact", head: true }).eq("negocio", negocio), "contar espera") ?? 0;
  }
  return (await enFila(() => leer("espera", []))).filter((f) => f.negocio === negocio).length;
}

/** Las tiendas con alguien esperando: lo que mira el reloj antes de leer ninguna. */
export async function negociosConEspera() {
  if (hasSupabase()) {
    const filas = await porPaginas(() => supa().from("espera").select("negocio, id").order("id"), "tiendas con espera");
    return [...new Set(filas.map((f) => f.negocio))];
  }
  return [...new Set((await enFila(() => leer("espera", []))).map((f) => f.negocio))];
}

/**
 * Apunta un correo (ya validado y en minúsculas). `creado` solo para devolver a su
 * sitio de la cola a uno cuyo correo no salió (lib/listaDeEspera.js).
 * @returns {Promise<string>} su id
 */
export async function addEspera(negocio, email, { creado = null } = {}) {
  const id = randomUUID();
  const fila = { id, negocio, email: cifrar(email, { serial: id, campo: "email" }), creado: creado || ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("espera").insert(fila), "apuntar en espera");
    return id;
  }
  await enFila(async () => escribir("espera", [...(await leer("espera", [])), fila]));
  return id;
}

/**
 * Borra una fila y dice si la borró ESTA llamada: así, si el reloj y el admin
 * atienden la lista a la vez, solo uno se queda con cada persona y nadie recibe
 * dos correos.
 * @returns {Promise<boolean>}
 */
export async function borrarEspera(id) {
  if (hasSupabase()) {
    return (sinError(await supa().from("espera").delete({ count: "exact" }).eq("id", id), "borrar de la espera") ?? 0) > 0;
  }
  return enFila(async () => {
    const filas = await leer("espera", []);
    const quedan = filas.filter((f) => f.id !== id);
    await escribir("espera", quedan);
    return quedan.length < filas.length;
  });
}

/**
 * Borra los apuntados antes de `antesDe` (ISO), o todos los de una tienda.
 * @param {{antesDe?: string, negocio?: string}} filtro
 * @returns {Promise<number>} cuántos
 */
export async function vaciarEspera({ antesDe = null, negocio = null }) {
  if (!antesDe && !negocio) throw new Error("vaciarEspera: falta el filtro");
  const cae = (f) => (!antesDe || f.creado < antesDe) && (!negocio || f.negocio === negocio);
  if (hasSupabase()) {
    let q = supa().from("espera").delete({ count: "exact" });
    if (antesDe) q = q.lt("creado", antesDe);
    if (negocio) q = q.eq("negocio", negocio);
    return sinError(await q, "vaciar espera") ?? 0;
  }
  return enFila(async () => {
    const filas = await leer("espera", []);
    await escribir("espera", filas.filter((f) => !cae(f)));
    return filas.filter(cae).length;
  });
}

// ---------------------------------------------------------- tareas
// El tablero de Víctor y Diego (/admin → Tareas, lib/tareas.js). Una fila por
// tarea, no un JSON entero en `plataforma`: si los dos mueven a la vez, cada uno
// toca SU fila y nadie pisa lo del otro. Las etiquetas sí van en `plataforma`
// (`etiquetas_tareas`): son pocas y se guardan de una vez.

/** Todas, terminadas incluidas (la pantalla pliega las viejas). */
export async function listTareas() {
  if (hasSupabase()) {
    return porPaginas(() => supa().from("tareas").select("*").order("orden").order("id"), "listar tareas");
  }
  const filas = await enFila(() => leer("tareas", []));
  return filas.sort((a, b) => a.orden - b.orden || (a.id < b.id ? -1 : 1));
}

/** `tarea` ya pasada por `leerTarea`. */
export async function crearTarea(tarea, { autor = null } = {}) {
  const ahora = ahoraISO();
  const fila = {
    nota: null, etiqueta: null, quien: null,
    ...tarea,
    id: randomUUID(),
    orden: tarea.orden ?? Date.now(),
    autor,
    creado: ahora,
    actualizado: ahora,
    terminada: tarea.columna === HECHA ? ahora : null,
  };
  if (hasSupabase()) {
    sinError(await supa().from("tareas").insert(fila), "crear tarea");
    return fila;
  }
  await enFila(async () => escribir("tareas", [...(await leer("tareas", [])), fila]));
  return fila;
}

/**
 * Cambia lo que venga en `cambios` (ya pasado por `leerTarea` parcial). Pasar a
 * «Hecho» apunta cuándo; sacarla de ahí lo quita. `archivada` (sí o no) guarda
 * cuándo se archivó; `borrada`, igual (la lápida que lee la sincronía con el vault).
 * `null` si ya no existe.
 */
export async function cambiarTarea(id, cambios) {
  const ahora = ahoraISO();
  const conFechas = (antes) => {
    const fila = { ...cambios, actualizado: ahora };
    // Del navegador llega sí o no; lo guardado es cuándo (el archivo va por fecha).
    if ("archivada" in cambios) fila.archivada = cambios.archivada ? ahora : null;
    if ("borrada" in cambios) fila.borrada = cambios.borrada ? ahora : null;
    if ("columna" in cambios) {
      if (cambios.columna !== HECHA) fila.terminada = null;
      else if (antes?.columna !== HECHA) fila.terminada = ahora;
    }
    return fila;
  };
  if (hasSupabase()) {
    const antes = "columna" in cambios
      ? sinError(await supa().from("tareas").select("columna").eq("id", id).maybeSingle(), "leer tarea")
      : {};
    if (!antes) return null;
    const filas = sinError(await supa().from("tareas").update(conFechas(antes)).eq("id", id).select(), "cambiar tarea");
    return filas?.[0] ?? null;
  }
  return enFila(async () => {
    const todas = await leer("tareas", []);
    const i = todas.findIndex((t) => t.id === id);
    if (i < 0) return null;
    todas[i] = { ...todas[i], ...conFechas(todas[i]) };
    await escribir("tareas", todas);
    return todas[i];
  });
}

/** Quita la fila del todo. Desde el tablero se borra con `cambiarTarea(id, { borrada: true })`. */
export async function borrarTarea(id) {
  if (hasSupabase()) {
    sinError(await supa().from("tareas").delete().eq("id", id), "borrar tarea");
    return;
  }
  await enFila(async () => escribir("tareas", (await leer("tareas", [])).filter((t) => t.id !== id)));
}

/**
 * ¿Ha cambiado algo en el tablero? Cuántas hay, la última tocada y cuándo cambiaron las
 * etiquetas: tres consultas de una fila. La pantalla abierta pregunta esto cada pocos
 * segundos (useEnVivo) y solo pide el tablero entero si sale otra cosa. Borrar cambia la
 * cuenta; crear o mover, la última.
 */
export async function huellaDeTareas() {
  if (hasSupabase()) {
    const db = supa();
    const [cuantas, ultima, etiquetas] = await Promise.all([
      db.from("tareas").select("id", { count: "exact", head: true }),
      db.from("tareas").select("actualizado").order("actualizado", { ascending: false }).limit(1).maybeSingle(),
      db.from("plataforma").select("actualizado").eq("clave", "etiquetas_tareas").maybeSingle(),
    ]);
    const n = sinError(cuantas, "huella tareas: contar") ?? 0;
    const a = sinError(ultima, "huella tareas: última")?.actualizado ?? "";
    const e = sinError(etiquetas, "huella tareas: etiquetas")?.actualizado ?? "";
    return `${n}|${a}|${e}`;
  }
  const [tareas, plataforma] = await enFila(() => Promise.all([leer("tareas", []), leer("plataforma", {})]));
  const a = tareas.reduce((max, t) => ((t.actualizado || "") > max ? t.actualizado : max), "");
  return `${tareas.length}|${a}|${plataforma.etiquetas_tareas?.actualizado ?? ""}`;
}

/** Las etiquetas del tablero (las de partida hasta que alguien las cambie). */
export async function etiquetasDeTareas() {
  return (await leerPlataforma("etiquetas_tareas")) ?? ETIQUETAS_DE_PARTIDA;
}

/** `etiquetas` ya pasadas por `leerEtiquetas`. */
export async function guardarEtiquetasDeTareas(etiquetas) {
  await escribirPlataforma("etiquetas_tareas", etiquetas);
  return etiquetas;
}

// ---------------------------------------------------------- el CRM (cartera)
// Las cafeterías con las que hablamos (/admin/crm, lib/cartera.js). Como las tareas:
// una fila por cafetería y otra por cada cosa que pasó, para que los dos y la
// sincronía con el vault toquen cada uno la suya. `personas` (teléfono y correo de los
// dueños de las cafeterías) va EN CLARO a propósito (13-12-2026, lo decidió Víctor): son
// contactos de negocio que ya están en claro en el vault, la tabla es solo del admin y la
// sincronía corre en un ordenador sin la clave de producción. Las que cifró la web antes
// se siguen leyendo (`descifrar` deja pasar lo que no va cifrado).

const guardaPersonas = (personas) => (Array.isArray(personas) && personas.length ? JSON.stringify(personas) : null);
function leerCuentaGuardada(fila) {
  let personas = [];
  try {
    const t = descifrar(fila.personas, { serial: fila.id, campo: "personas" });
    if (t) personas = JSON.parse(t);
  } catch { personas = []; }
  return { ...fila, cuota: fila.cuota == null ? null : Number(fila.cuota), personas: Array.isArray(personas) ? personas : [] };
}
const conPersonas = (cambios) => ("personas" in cambios ? { ...cambios, personas: guardaPersonas(cambios.personas) } : cambios);

export async function listCartera() {
  if (hasSupabase()) {
    const filas = await porPaginas(() => supa().from("cartera").select("*").order("nombre").order("id"), "listar cartera");
    return filas.map(leerCuentaGuardada);
  }
  const filas = await enFila(() => leer("cartera", []));
  return filas.map(leerCuentaGuardada).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** `cuenta` ya pasada por `leerCuenta` (o la que arma la sincronía). */
export async function crearCuenta(cuenta, { autor = null } = {}) {
  const ahora = ahoraISO();
  // Con id: la que entra del vault, que ya lo escribió en su nota (`crm:`).
  const id = cuenta.id || randomUUID();
  const fila = conPersonas({
    etapa: "prospecto", prioridad: "media",
    ...cuenta,
    id, autor, creado: ahora, actualizado: ahora,
  });
  if (hasSupabase()) sinError(await supa().from("cartera").insert(fila), "crear cuenta");
  else await enFila(async () => escribir("cartera", [...(await leer("cartera", [])), fila]));
  return leerCuentaGuardada(fila);
}

/** Cambia lo que venga. `null` si ya no existe. `tocar: false` no mueve `actualizado` (la sincronía, que solo apunta la base). */
export async function cambiarCuenta(id, cambios, { tocar = true } = {}) {
  const fila = conPersonas(tocar ? { ...cambios, actualizado: ahoraISO() } : cambios);
  if (hasSupabase()) {
    const filas = sinError(await supa().from("cartera").update(fila).eq("id", id).select(), "cambiar cuenta");
    return filas?.[0] ? leerCuentaGuardada(filas[0]) : null;
  }
  return enFila(async () => {
    const todas = await leer("cartera", []);
    const i = todas.findIndex((c) => c.id === id);
    if (i < 0) return null;
    todas[i] = { ...todas[i], ...fila };
    await escribir("cartera", todas);
    return leerCuentaGuardada(todas[i]);
  });
}

/** Lo que pasó, de todas (la pantalla lo reparte), el más nuevo primero. */
export async function listActividades() {
  if (hasSupabase()) {
    return porPaginas(() => supa().from("cartera_actividad").select("*").order("fecha", { ascending: false }).order("id"), "listar actividad");
  }
  const filas = await enFila(() => leer("cartera_actividad", []));
  return filas.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
}

export async function crearActividad(actividad, { autor = null } = {}) {
  const fila = { texto: null, vault: null, ...actividad, id: actividad.id || randomUUID(), autor, creado: ahoraISO(), borrada: null };
  if (hasSupabase()) sinError(await supa().from("cartera_actividad").insert(fila), "apuntar actividad");
  else await enFila(async () => escribir("cartera_actividad", [...(await leer("cartera_actividad", [])), fila]));
  return fila;
}

/** `borrada` (sí o no) guarda cuándo: la lápida que lee la sincronía. */
export async function cambiarActividad(id, cambios) {
  const fila = { ...cambios };
  if ("borrada" in cambios) fila.borrada = cambios.borrada ? ahoraISO() : null;
  if (hasSupabase()) {
    const filas = sinError(await supa().from("cartera_actividad").update(fila).eq("id", id).select(), "cambiar actividad");
    return filas?.[0] ?? null;
  }
  return enFila(async () => {
    const todas = await leer("cartera_actividad", []);
    const i = todas.findIndex((a) => a.id === id);
    if (i < 0) return null;
    todas[i] = { ...todas[i], ...fila };
    await escribir("cartera_actividad", todas);
    return todas[i];
  });
}

/** Quita la fila del todo (la sincronía, tras quitar su línea del vault). */
export async function borrarActividad(id) {
  if (hasSupabase()) {
    sinError(await supa().from("cartera_actividad").delete().eq("id", id), "borrar actividad");
    return;
  }
  await enFila(async () => escribir("cartera_actividad", (await leer("cartera_actividad", [])).filter((a) => a.id !== id)));
}

/** ¿Cambió algo? Como `huellaDeTareas`: cuántas y la última tocada, de las dos tablas (cuatro consultas de una fila). */
export async function huellaDeCartera() {
  if (hasSupabase()) {
    const db = supa();
    const [n, u, na, ua] = await Promise.all([
      db.from("cartera").select("id", { count: "exact", head: true }),
      db.from("cartera").select("actualizado").order("actualizado", { ascending: false }).limit(1).maybeSingle(),
      db.from("cartera_actividad").select("id", { count: "exact", head: true }).is("borrada", null),
      db.from("cartera_actividad").select("creado").order("creado", { ascending: false }).limit(1).maybeSingle(),
    ]);
    // Las vivas, no todas: borrar y deshacer un borrado cambian la cuenta.
    return [sinError(n, "huella cartera"), sinError(u, "huella cartera")?.actualizado, sinError(na, "huella actividad"), sinError(ua, "huella actividad")?.creado].map((x) => x ?? "").join("|");
  }
  const [c, a] = await enFila(() => Promise.all([leer("cartera", []), leer("cartera_actividad", [])]));
  const max = (l, k) => l.reduce((m, x) => ((x[k] || "") > m ? x[k] : m), "");
  return [c.length, max(c, "actualizado"), a.filter((x) => !x.borrada).length, max(a, "creado")].join("|");
}

/** Los tres planes como están ahora (los de partida si nadie los ha tocado). */
export async function planesGlobales() {
  if (planesEnMemoria && planesEnMemoria.hasta > Date.now()) return planesEnMemoria.valor;
  let guardado = null;
  try {
    guardado = await leerPlataforma("planes");
  } catch (e) {
    // Sin la tabla (aún no creada en esa base) o sin base un momento: los de
    // partida. Ninguna tienda puede quedarse sin abrir por esto.
    console.error("[planes] no se pudieron leer, van los de partida:", e?.message || e);
  }
  const valor = normalizarPlanes(guardado);
  planesEnMemoria = { valor, hasta: Date.now() + SEGUNDOS_PLANES * 1000 };
  return valor;
}

/** Guarda los planes (ya validados con `validarPlanes`). */
export async function guardarPlanes(planes) {
  await escribirPlataforma("planes", planes);
  planesEnMemoria = null;
  return planesGlobales();
}

/** Solo tests: olvidar los planes en memoria. */
export const olvidarPlanes = () => { planesEnMemoria = null; };

// La tienda con lo que le deja su plan (`funciones`, `cupo`: lib/planes.js).
async function conSuPlan(n) {
  if (!n) return n;
  if (clienteDePrueba(n.slug)) n = { ...n, plan: (await leerPrueba(n.slug)).plan };
  return conPlan(n, await planesGlobales());
}

const visible = (n, incluirArchivados) => (n && (incluirArchivados || !n.archivado) ? n : null);

/**
 * @param {string} slug
 * @param {{incluirArchivados?: boolean}} [opciones] el admin sí quiere verlos
 */
export async function getNegocio(slug, { incluirArchivados = false } = {}) {
  if (!esSlug(slug)) return null;
  if (hasSupabase()) {
    const fila = sinError(
      await supa().from("negocios").select("nombre, tipo, config, creado").eq("slug", slug).maybeSingle(),
      "leer negocio",
    );
    return conSuPlan(visible(componer(slug, fila), incluirArchivados));
  }
  return conSuPlan(await enFila(async () => visible(componer(slug, normalizarFila((await leer("negocios", {}))[slug])), incluirArchivados)));
}

// El fichero de demo guardaba antes solo la config. Si no trae `config`, es del
// formato viejo y el objeto entero ES la config.
const normalizarFila = (v) => (v && typeof v === "object" ? ("config" in v ? v : { config: v }) : null);

export async function listNegocios({ incluirArchivados = false } = {}) {
  const filas = hasSupabase()
    ? Object.fromEntries(
        (sinError(await supa().from("negocios").select("slug, nombre, tipo, config, creado"), "listar negocios") || [])
          .map((f) => [f.slug, f]),
      )
    : Object.fromEntries(
        Object.entries(await enFila(() => leer("negocios", {}))).map(([k, v]) => [k, normalizarFila(v)]),
      );

  // Semillas que aún no están en la base, para que un arranque limpio no salga vacío.
  const slugs = [...new Set([...Object.keys(SEMILLAS), ...Object.keys(filas)])];
  const planes = await planesGlobales();
  return slugs
    .map((slug) => visible(componer(slug, filas[slug]), incluirArchivados))
    .filter(Boolean)
    .map((n) => conPlan(n, planes))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** Crea un negocio. Devuelve `{error}` si el slug ya está cogido o no vale. */
/**
 * `extra`: lo que la tienda tiene que llevar DESDE que existe (el alta sola: su
 * plan Gratis, su ubicación y quién la dio de alta). En la misma escritura: una
 * tienda sin plan es Pro (lib/planes.js) y no puede existir ni un momento así.
 */
export async function crearNegocio({ slug, nombre, tipo, meta, premio, acciones, tema, brief }, extra = {}) {
  if (!esSlug(slug)) return { error: "El identificador solo admite minúsculas, números y guiones" };
  if (await getNegocio(slug, { incluirArchivados: true })) return { error: `Ya existe un negocio con el identificador "${slug}"` };

  const config = conZonaDelLugar({ ...configInicial({ meta, premio, acciones, tema, brief }), ...extra });
  const fila = { slug, nombre, tipo, config, creado: ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("negocios").insert(fila), "crear negocio");
  } else {
    await enFila(async () => {
      const all = await leer("negocios", {});
      await escribir("negocios", { ...all, [slug]: fila });
    });
  }
  return { negocio: await conSuPlan(componer(slug, fila)) };
}

// Mezcla la config guardada con lo que llega del manager o del admin. Solo
// toca las claves presentes en el patch: lo demás se queda como estaba.
function fusionarConfig(actual, patch) {
  const config = {
    meta: patch.meta ?? actual.meta,
    premio: patch.premio ?? actual.premio,
    acciones: patch.acciones ?? actual.acciones,
    promo: patch.promo !== undefined ? patch.promo : actual.promo,
    // Puntos de regalo al darse de alta (lib/regalo.js). Del manager llega el número
    // (`regalo`) y se apunta con su fecha; nunca llena la cartilla.
    regalos: patch.regalo !== undefined
      ? conRegalo(actual.regalos, regaloValido(patch.regalo, patch.cartillas?.[0]?.meta ?? patch.meta ?? actual.meta))
      : patch.regalos ?? actual.regalos,
    // «Invita a un amigo» (lib/amigos.js): encendido y cuántos puntos.
    amigos: patch.amigos !== undefined ? patch.amigos : actual.amigos,
    ubicaciones: patch.ubicaciones ?? actual.ubicaciones,
    tema: patch.tema ? { ...actual.tema, ...patch.tema } : actual.tema,
    brief: patch.brief ?? actual.brief,
    cartillas: patch.cartillas !== undefined ? patch.cartillas : actual.cartillas,
    // La segunda cartilla de una tienda que volvió a una: se recupera tal cual.
    cartillasAparcadas: patch.cartillasAparcadas !== undefined ? patch.cartillasAparcadas : actual.cartillasAparcadas,
    notas: patch.notas ?? actual.notas,
    archivado: patch.archivado ?? actual.archivado,
    // Avisos automáticos (lib/automatizaciones.js) y el horario del que dependen.
    horario: patch.horario !== undefined ? patch.horario : actual.horario,
    automatizaciones: patch.automatizaciones ?? actual.automatizaciones,
    // Las metas de Avisos (lib/metasAvisos.js): el objeto entero cada vez. Sin
    // guardar aún, NO se escriben las que salen de las reglas de antes (metasDeConfig):
    // guardar la tarjeta no puede dejarlas fijadas con esas reglas aún encendidas
    // (saldrían dos veces). Eso solo lo hace /api/automatizaciones, apagándolas.
    metasAvisos: patch.metasAvisos ?? (actual.metasGuardadas ? actual.metasAvisos : undefined),
    pausaAvisos: patch.pausaAvisos ?? actual.pausaAvisos,
    limiteAvisosDia: patch.limiteAvisosDia ?? actual.limiteAvisosDia,
    avisosActivos: patch.avisosActivos ?? actual.avisosActivos,
    pedirNombre: patch.pedirNombre ?? actual.pedirNombre,
    caja: patch.caja ?? actual.caja,
    // Quién atiende la caja (lib/plantilla.js): la lista entera cada vez.
    plantilla: patch.plantilla ?? actual.plantilla,
    // Plantilla encendida para esta tienda: solo lo cambia el admin.
    plantillaActiva: patch.plantillaActiva ?? actual.plantillaActiva,
    // Grupo de comparación de los avisos (lib/comparacion.js): solo lo cambia el admin.
    comparacion: patch.comparacion !== undefined ? patch.comparacion : actual.comparacion,
    // Teléfono, web, Instagram y botones del reverso (lib/contacto.js). null lo quita.
    contacto: patch.contacto !== undefined ? patch.contacto : actual.contacto,
    // El último "ABIERTO hasta 14:00" que el reloj empujó a los pases (lib/motorAvisos.js).
    estadoPase: patch.estadoPase !== undefined ? patch.estadoPase : actual.estadoPase,
    // El último día que el reloj puso al día las tarjetas de los tipos nuevos (lib/motorAvisos.js).
    pasesDelDia: patch.pasesDelDia !== undefined ? patch.pasesDelDia : actual.pasesDelDia,
    // La tarjeta del dueño (lib/dueno/tarjeta.js): el objeto entero cada vez, lo escribe el servidor.
    tarjetaDueno: patch.tarjetaDueno !== undefined ? patch.tarjetaDueno : actual.tarjetaDueno,
    // Quién es la tienda ante la ley (lib/legal.js): lo pone el admin, lo lee /privacidad.
    legal: patch.legal !== undefined ? patch.legal : actual.legal,
    // Cuándo se archivó: a los DIAS_BAJA_TIENDA se borra sola (lib/limpieza.js).
    archivadoEn: patch.archivadoEn !== undefined ? patch.archivadoEn : actual.archivadoEn,
    // Automáticos y programados encendidos para esta tienda: solo lo cambia el admin.
    avisosAvanzados: patch.avisosAvanzados ?? actual.avisosAvanzados,
    // Su plan (lib/planes.js): solo lo cambia el admin. null = el de por defecto.
    plan: patch.plan !== undefined ? patch.plan : actual.plan,
    cortesia: patch.cortesia !== undefined ? patch.cortesia : actual.cortesia,
    // «Enviar a las…» (lib/envios.js) y lo que la tienda ha subido (lib/propios.js).
    enviosProgramados: patch.enviosProgramados ?? actual.enviosProgramados,
    propios: patch.propios ?? actual.propios,
    // «Cerrar todas las sesiones» (lib/sesionVigente.js): las firmadas antes no valen.
    sesionesDesde: patch.sesionesDesde ?? actual.sesionesDesde,
    // Cómo llegó la tienda si se dio de alta sola desde la web (lib/alta.js): quién
    // y dónde. Solo lo escribe /api/alta; lo ve el admin.
    alta: patch.alta !== undefined ? patch.alta : actual.alta,
    // Los primeros pasos del dueño (lib/primerosPasos.js): solo los tienen las tiendas
    // de /alta. Los escribe /api/primeros-pasos; sin la clave, la tienda no ve nada.
    primerosPasos: patch.primerosPasos !== undefined ? patch.primerosPasos : actual.primerosPasos,
    // Los correos al dueño (lib/correosDueno.js): el interruptor es suyo, el correo
    // de destino lo pone el admin y lo mandado lo apunta el servidor.
    correosApagados: patch.correosApagados ?? actual.correosApagados,
    correoDueno: patch.correoDueno !== undefined ? patch.correoDueno : actual.correoDueno,
    correosEnviados: patch.correosEnviados ?? actual.correosEnviados,
    // Los tipos de tarjeta nuevos (lib/tipos): la config de cada tipo por su clave (cambiar
    // de tipo no pierde la del otro) y el diseño a pantalla completa elegido.
    programas: patch.programas !== undefined ? { ...actual.programas, ...patch.programas } : actual.programas,
    poster: patch.poster !== undefined ? patch.poster : actual.poster,
    zona: actual.zona,
  };
  // La zona sale de dónde está el local, no de lo que mande el navegador.
  return conZonaDelLugar(config);
}

/**
 * Guarda cambios de un negocio. `patch` puede traer también `nombre` y `tipo`
 * (los edita el admin) además de la config que toca el manager.
 */
export async function saveNegocio(slug, patch) {
  const actual = await getNegocio(slug, { incluirArchivados: true });
  if (!actual) return null;

  const config = fusionarConfig(actual, patch);
  const nombre = patch.nombre ?? actual.nombre;
  const tipo = patch.tipo ?? actual.tipo;
  const fila = { slug, nombre, tipo, config };

  if (hasSupabase()) {
    // Un guardado de Ajustes iniciado antes del pago no debe restaurar el plan anterior.
    if (process.env.STRIPE_CUENTA && actual.plan) {
      sinError(await supa().from("negocios").update({ nombre, tipo, config })
        .eq("slug", slug).eq("config->>plan", actual.plan).select("slug").single(), "guardar negocio");
    } else {
      sinError(await supa().from("negocios").upsert(fila), "guardar negocio");
    }
    return conSuPlan(componer(slug, fila));
  }
  return conSuPlan(await enFila(async () => {
    const all = await leer("negocios", {});
    const creado = normalizarFila(all[slug])?.creado ?? ahoraISO();
    await escribir("negocios", { ...all, [slug]: { ...fila, creado } });
    return componer(slug, { ...fila, creado });
  }));
}

// ---------------------------------------------------------- imágenes propias
// Lo que sube una tienda para su tarjeta: el logo (lib/logoImagen.js), sus
// iconos y las fotos de la banda (lib/propios.js), ya preparados. En Supabase
// van a Storage, a un cubo PRIVADO que se crea solo la primera vez: los sirven
// /api/logo y /api/fondo, así que no hace falta que sea público ni tocar la
// consola. En la demo, un fichero en .data/logos/.
const CUBO_LOGOS = "logos";
const EXTENSIONES = { png: "image/png", jpg: "image/jpeg" };
const rutaImagen = (slug, id, ext) => `${slug}/${id}.${ext}`;
const imagenValida = (slug, id, ext) => esSlug(slug) && /^[0-9a-f]{16,64}$/.test(id) && Object.hasOwn(EXTENSIONES, ext);

/** Guarda una imagen ya preparada. Si ya existía la misma, no pasa nada. */
export async function guardarImagen(slug, id, datos, ext = "png") {
  if (!imagenValida(slug, id, ext)) throw new Error("Imagen no válida");
  if (hasSupabase()) {
    const almacen = supa().storage;
    const subir = () => almacen.from(CUBO_LOGOS).upload(rutaImagen(slug, id, ext), datos, { contentType: EXTENSIONES[ext], upsert: true });
    let { error } = await subir();
    if (error && /bucket not found|not found/i.test(error.message || "")) {
      const creado = await almacen.createBucket(CUBO_LOGOS, { public: false });
      if (creado.error && !/already exists/i.test(creado.error.message || "")) throw new Error(`Supabase crear cubo de logos: ${creado.error.message}`);
      ({ error } = await subir());
    }
    if (error) throw new Error(`Supabase subir imagen: ${error.message}`);
    return;
  }
  const dir = path.join(dataDir(), "logos");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${slug}-${id}.${ext}`), datos);
}

/** La imagen guardada, o null si no está. */
export async function leerImagen(slug, id, ext = "png") {
  if (!imagenValida(slug, id, ext)) return null;
  if (hasSupabase()) {
    const { data, error } = await supa().storage.from(CUBO_LOGOS).download(rutaImagen(slug, id, ext));
    if (error) {
      if (/not found|object not found/i.test(error.message || "") || error.statusCode === "404") return null;
      throw new Error(`Supabase leer imagen: ${error.message}`);
    }
    return Buffer.from(await data.arrayBuffer());
  }
  try {
    return await fs.readFile(path.join(dataDir(), "logos", `${slug}-${id}.${ext}`));
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}

/** El logo propio (PNG): como siempre. */
export const guardarLogo = (slug, id, png) => guardarImagen(slug, id, png, "png");
export const leerLogo = (slug, id) => leerImagen(slug, id, "png");

/**
 * Archiva (o desarchiva) un negocio: desaparece de todo, pero no se pierde nada
 * todavía. La fecha es la cuenta atrás del borrado (lib/limpieza.js).
 */
export const archivarNegocio = (slug, archivado = true) =>
  saveNegocio(slug, { archivado, archivadoEn: archivado ? ahoraISO() : null });

/**
 * Borra un negocio PARA SIEMPRE, con sus clientes y su historial. No se puede
 * deshacer: los pases que ya estén en un teléfono dejan de actualizarse.
 * @returns {Promise<{borrados:number}>} clientes eliminados
 */
export async function borrarNegocio(slug) {
  // TODAS sus tarjetas, también las fusionadas y las que esperan a borrarse:
  // listClientes las esconde, pero sus filas y su historial siguen ahí.
  const seriales = await serialesDeNegocio(slug);

  // Los teléfonos que tenían tarjetas de esta tienda: los que se queden sin
  // ningún pase se borran al final, con su push token.
  const dispositivos = await dispositivosDeNegocio(slug, seriales);

  if (hasSupabase()) {
    const db = supa();
    // `registros` cae solo por la FK; los eventos van por serial, sin FK.
    for (const lote of enLotes(seriales)) sinError(await db.from("eventos").delete().in("serial", lote), "borrar eventos");
    sinError(await db.from("eventos").delete().eq("negocio", slug), "borrar eventos del negocio");
    sinError(await db.from("registros").delete().eq("negocio", slug), "borrar registros");
    sinError(await db.from("campanas").delete().eq("negocio", slug), "borrar campañas");
    sinError(await db.from("tarjetas_de_dispositivo").delete().eq("negocio", slug), "borrar tarjetas de dispositivo");
    sinError(await db.from("accesos").delete().eq("negocio", slug), "borrar accesos");
    sinError(await db.from("invitaciones").delete().eq("negocio", slug), "borrar invitaciones");
    sinError(await db.from("tutoriales").delete().eq("negocio", slug), "borrar tutoriales");
    sinError(await db.from("espera").delete().eq("negocio", slug), "borrar la lista de espera");
    siHayAmigos(await db.from("amigos").delete().eq("negocio", slug), "borrar las invitaciones", null);
    sinError(await db.from("clientes").delete().eq("negocio", slug), "borrar clientes");
    sinError(await db.from("movimientos").delete().eq("negocio", slug), "borrar el libro de dinero");
    // Su vínculo con Stripe (ya cancelado quien llama): con la fila, la FK no deja borrar
    // la tienda. Antes de crear la tabla en la base, no hay nada que quitar.
    const vinculo = await db.from("cobros_stripe").delete().eq("tienda", slug);
    if (vinculo.error && !["42P01", "PGRST205"].includes(vinculo.error.code)) sinError(vinculo, "borrar el vínculo con Stripe");
    sinError(await db.from("plataforma").delete().eq("clave", "stripe_" + slug), "borrar la ficha de Stripe");
    sinError(await db.from("negocios").delete().eq("slug", slug), "borrar negocio");
    await borrarDispositivosSinRegistros(dispositivos);
    return { borrados: seriales.length };
  }
  return enFila(async () => {
    const negocios = await leer("negocios", {});
    delete negocios[slug];
    await escribir("negocios", negocios);
    const plataforma = await leer("plataforma", {});
    delete plataforma["stripe_" + slug];
    await escribir("plataforma", plataforma);

    const todos = await leer("clientes", {});
    await escribir("clientes", Object.fromEntries(Object.entries(todos).filter(([, c]) => c.negocio !== slug)));
    await escribir("eventos", (await leer("eventos", [])).filter((e) => !seriales.includes(e.serial) && e.negocio !== slug));

    const registros = await leer("registros", []);
    await escribir("registros", registros.filter((r) => !seriales.includes(r.serial) && r.negocio !== slug));
    await escribir("campanas", (await leer("campanas", [])).filter((c) => c.negocio !== slug));
    await escribir("espera", (await leer("espera", [])).filter((f) => f.negocio !== slug));
    await escribir("amigos", (await leer("amigos", [])).filter((a) => a.negocio !== slug));
    await escribir("movimientos", (await leer("movimientos", [])).filter((m) => m.negocio !== slug));
    // En la base caen solas con la tienda (on delete cascade).
    for (const tabla of TABLAS_CONECTOR) {
      const filas = await leer(tabla, {});
      await escribir(tabla, Object.fromEntries(Object.entries(filas).filter(([, f]) => f.negocio !== slug)));
    }
    const tarjetas = await leer("tarjetas_de_dispositivo", {});
    await escribir("tarjetas_de_dispositivo", Object.fromEntries(Object.entries(tarjetas).filter(([, t]) => t.negocio !== slug)));
    const accesos = await leer("accesos", {});
    await escribir("accesos", Object.fromEntries(Object.entries(accesos).filter(([, a]) => a.negocio !== slug)));
    for (const tabla of ["invitaciones", "tutoriales"]) {
      const filas = await leer(tabla, {});
      await escribir(tabla, Object.fromEntries(Object.entries(filas).filter(([, f]) => f.negocio !== slug)));
    }
    await quitarDispositivosSinRegistros(dispositivos);
    return { borrados: seriales.length };
  });
}

async function serialesDeNegocio(slug) {
  if (hasSupabase()) {
    return (await porPaginas(() => supa().from("clientes").select("serial").eq("negocio", slug).order("serial"), "leer tarjetas del negocio")).map((c) => c.serial);
  }
  return Object.values(await enFila(() => leer("clientes", {}))).filter((c) => c.negocio === slug).map((c) => c.serial);
}

// Dispositivos con algún registro de esta tienda (por negocio o por sus seriales).
async function dispositivosDeNegocio(slug, seriales) {
  const mios = new Set(seriales);
  if (hasSupabase()) {
    const filas = await porPaginas(
      () => supa().from("registros").select("dispositivo").eq("negocio", slug).order("serial").order("dispositivo").order("pass_type"),
      "leer dispositivos del negocio",
    );
    for (const lote of enLotes(seriales)) {
      filas.push(...(sinError(await supa().from("registros").select("dispositivo").in("serial", lote), "leer dispositivos de las tarjetas") || []));
    }
    return [...new Set(filas.map((r) => r.dispositivo))];
  }
  const registros = await enFila(() => leer("registros", []));
  return [...new Set(registros.filter((r) => r.negocio === slug || mios.has(r.serial)).map((r) => r.dispositivo))];
}

/**
 * Borra, de estos dispositivos, los que ya no tienen ningún registro. Un iPhone
 * sin pases no tiene por qué dejar aquí su push token: `registros` cae en
 * cascada al borrar un cliente, `dispositivos` no.
 */
export async function borrarDispositivosSinRegistros(ids) {
  if (!ids.length) return 0;
  if (hasSupabase()) {
    const db = supa();
    const conRegistro = new Set();
    for (const lote of enLotes(ids)) {
      for (const r of sinError(await db.from("registros").select("dispositivo").in("dispositivo", lote), "leer registros vivos") || []) {
        conRegistro.add(r.dispositivo);
      }
    }
    const fuera = ids.filter((id) => !conRegistro.has(id));
    for (const lote of enLotes(fuera)) sinError(await db.from("dispositivos").delete().in("id", lote), "borrar dispositivos huérfanos");
    return fuera.length;
  }
  return enFila(() => quitarDispositivosSinRegistros(ids));
}

// Lo mismo en ficheros, ya dentro de la fila (enFila no se puede anidar).
async function quitarDispositivosSinRegistros(ids) {
  const vivos = new Set((await leer("registros", [])).map((r) => r.dispositivo));
  const dispositivos = await leer("dispositivos", {});
  const fuera = ids.filter((id) => !vivos.has(id) && dispositivos[id]);
  if (fuera.length) await escribir("dispositivos", Object.fromEntries(Object.entries(dispositivos).filter(([id]) => !fuera.includes(id))));
  return fuera.length;
}

// ============================ CLIENTES ============================
const CAMPOS_CLIENTE =
  "serial, negocio, codigo, sellos, sellos2, sellos3, premios, nombre, auth_token, actualizado, creado, " +
  "visitas, ultima_visita, instalado, desinstalado, origen, mensaje, nota, guardados, guardados2, guardados3, fusionado_en, " +
  "promos_no, aviso_version, borrado_en, programa, programa_v";

// Datos personales de un cliente: van cifrados en la base (lib/cifrado.js). Se
// cifran al guardarlos y se descifran aquí, al leer: lo demás del código los ve
// en claro y no tiene que saber nada de esto.
const PERSONALES = ["nombre", "nota"];

// El saldo de la tarjeta: lo que mueve la caja y se guarda con guardado optimista.
export const SALDO = ["sellos", "sellos2", "sellos3", "premios", "guardados", "guardados2", "guardados3"];
const cifrarCampo = (serial, campo, valor) => cifrar(valor, { serial, campo });
const descifrarCampo = (c, campo) => descifrar(c[campo] ?? null, { serial: c.serial, campo });

function normalizarCliente(c) {
  return c
    ? {
        serial: c.serial,
        negocio: c.negocio,
        // Clientes creados antes del código corto: se deduce del serial (estable).
        codigo: c.codigo || codigoDesdeSerial(c.serial),
        sellos: c.sellos ?? 0,
        // La segunda y la tercera cartilla, en las tiendas que las llevan (ver lib/cartillas.js).
        sellos2: c.sellos2 ?? 0,
        sellos3: c.sellos3 ?? 0,
        premios: c.premios ?? 0,
        // Premios que el cliente se guardó sin gastar, uno por cartilla.
        guardados: c.guardados ?? 0,
        guardados2: c.guardados2 ?? 0,
        guardados3: c.guardados3 ?? 0,
        // Serial de la tarjeta que sustituyó a esta (mismo iPhone, ver unaTarjeta.js).
        fusionado_en: c.fusionado_en ?? null,
        nombre: descifrarCampo(c, "nombre"),
        auth_token: c.auth_token ?? null,
        actualizado: c.actualizado ?? c.creado ?? null,
        creado: c.creado ?? null,
        // CRM: resumen del historial que se mantiene al vuelo (ver registrarVisita).
        visitas: c.visitas ?? 0,
        ultima_visita: c.ultima_visita ?? null,
        instalado: c.instalado ?? null,
        desinstalado: c.desinstalado ?? null,
        origen: c.origen ?? null,
        mensaje: c.mensaje ?? null,
        nota: descifrarCampo(c, "nota"),
        // RGPD: cuándo dijo que no a las promos (null = las recibe), qué aviso de
        // privacidad vio al darse de alta y si se pidió borrarla (docs/RGPD.md).
        promos_no: c.promos_no ?? null,
        aviso_version: c.aviso_version ?? null,
        borrado_en: c.borrado_en ?? null,
        // Lo que lleva en los tipos de tarjeta nuevos (lib/tipos): { "<tipo>": estado }.
        programa: c.programa ?? null,
        programa_v: c.programa_v ?? 0,
      }
    : null;
}

/** Lo que puede salir hacia el navegador: sin auth_token. */
export const clientePublico = (c) =>
  c && {
    serial: c.serial, negocio: c.negocio, codigo: c.codigo, sellos: c.sellos, sellos2: c.sellos2 ?? 0, sellos3: c.sellos3 ?? 0, premios: c.premios,
    guardados: c.guardados ?? 0, guardados2: c.guardados2 ?? 0, guardados3: c.guardados3 ?? 0,
    nombre: c.nombre ?? null, creado: c.creado ?? null,
    // El CRM no es secreto para quien ya puede ver al cliente: la caja también
    // agradece saber que este viene cada tres días y lleva dos semanas sin pasar.
    visitas: c.visitas ?? 0, ultima_visita: c.ultima_visita ?? null,
    instalado: c.instalado ?? null, desinstalado: c.desinstalado ?? null,
    origen: c.origen ?? null, mensaje: c.mensaje ?? null, nota: c.nota ?? null,
    promos_no: c.promos_no ?? null, borrado_en: c.borrado_en ?? null,
    programa: c.programa ?? null, programa_v: c.programa_v ?? 0,
  };

/**
 * @param {{serial:string, negocio:string, authToken:string, origen?:string, nombre?:string|null}} datos
 *   `origen`: de dónde salió el pase ("tap" en el tag NFC, "manager" desde el
 *   mostrador). Responde a "¿de dónde vienen mis clientes?" sin preguntárselo.
 *   `nombre`: el que escribe el cliente al sacarla. Se guarda cifrado, como siempre.
 *   `sellos`: con cuántos puntos nace (los de regalo de la tienda, lib/regalo.js).
 */
/**
 * Un código de 3 letras que no tenga nadie en la tienda. Se pregunta solo por unos cuantos (el que
 * sale de su serial y otros al azar), no por todos los de la tienda: con más de mil tarjetas la
 * lista llegaba cortada sin avisar (ver porPaginas) y dos clientes podían acabar con el mismo.
 */
async function codigoParaNueva(negocio, serial) {
  const usados = async (filtrar) => new Set((await porPaginas(
    () => filtrar(supa().from("clientes").select("serial, codigo").eq("negocio", negocio)).order("serial"),
    "leer códigos del negocio",
  )).map((c) => c.codigo || codigoDesdeSerial(c.serial)));
  for (let intento = 0; intento < 5; intento++) {
    const candidatos = [...new Set([codigoDesdeSerial(serial), ...Array.from({ length: 24 }, codigoAleatorio)])];
    // Las de antes de guardarlo (sin `codigo`) también cuentan: el suyo sale de su serial.
    const cogidos = await usados((q) => q.or(`codigo.in.(${candidatos.join(",")}),codigo.is.null`));
    const libre = candidatos.find((c) => !cogidos.has(c));
    if (libre) return libre;
  }
  // Una tienda casi sin códigos libres: con todos delante.
  return codigoLibre(await usados((q) => q), serial);
}

export async function crearCliente({ serial, negocio, authToken, origen = null, nombre = null, avisoVersion = null, sellos = 0, programa = null }) {
  const ts = ahoraISO();
  const base = {
    serial, negocio, auth_token: authToken,
    // Los puntos de regalo con que nace (lib/regalo.js), en la primera cartilla.
    sellos: Math.max(0, Math.round(Number(sellos) || 0)), sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0,
    nombre: cifrarCampo(serial, "nombre", nombre), actualizado: ts, creado: ts,
    visitas: 0, ultima_visita: null, instalado: null, desinstalado: null,
    origen, mensaje: null, nota: null,
    promos_no: null, aviso_version: avisoVersion, borrado_en: null,
    // El estado con que nace en un tipo de tarjeta nuevo (lib/tipos); en los de siempre, null.
    programa, programa_v: 0,
  };
  // El código corto solo tiene que ser único DENTRO del negocio: se mira qué
  // códigos tiene ya esta tienda, no la plataforma entera.
  if (hasSupabase()) {
    const fila = { ...base, codigo: await codigoParaNueva(negocio, serial) };
    sinError(await supa().from("clientes").insert(fila), "crear cliente");
    return normalizarCliente(fila);
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const usados = new Set(
      Object.values(all).filter((c) => c.negocio === negocio).map((c) => c.codigo || codigoDesdeSerial(c.serial)),
    );
    const fila = { ...base, codigo: codigoLibre(usados, serial) };
    await escribir("clientes", { ...all, [serial]: fila });
    return normalizarCliente(fila);
  });
}

/**
 * Cliente por su código corto DENTRO de un negocio ("K7M" en nube). Devuelve
 * null si no existe: el mismo código en otra tienda es otro cliente distinto.
 */
export async function getClientePorCodigo(negocio, codigo) {
  const cod = normalizarCodigo(codigo);
  if (!cod || !esSlug(negocio)) return null;
  const lista = await listClientes(negocio);
  return lista.find((c) => c.codigo === cod) || null;
}

export async function getCliente(serial) {
  if (typeof serial !== "string" || !serial) return null;
  if (hasSupabase()) {
    const data = sinError(
      await supa().from("clientes").select(CAMPOS_CLIENTE).eq("serial", serial).maybeSingle(),
      "leer cliente",
    );
    return normalizarCliente(data);
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    return Object.hasOwn(all, serial) ? normalizarCliente(all[serial]) : null;
  });
}

/**
 * Guarda sellos y premios del cliente y marca `actualizado` (lo que Apple Wallet
 * consulta para saber si hay pase nuevo).
 *
 * Con `esperado` es un guardado OPTIMISTA: solo escribe si en la base sigue el
 * estado que se leyó. Así dos cajas que canjean a la vez no entregan el premio
 * dos veces: la segunda recibe `false` y debe reintentar con el estado nuevo.
 *
 * @param {{serial:string, sellos:number, sellos2?:number, premios:number, guardados?:number, guardados2?:number}} cliente
 * @param {{esperado?: {sellos:number, sellos2?:number, premios:number, guardados?:number, guardados2?:number}}} [opciones]
 * @returns {Promise<boolean>} true si se guardó
 */
export async function saveCliente(cliente, { esperado } = {}) {
  const patch = { actualizado: ahoraISO() };
  for (const k of SALDO) patch[k] = cliente[k] || 0;

  if (hasSupabase()) {
    let q = supa().from("clientes").update(patch).eq("serial", cliente.serial);
    if (esperado) for (const k of SALDO) q = q.eq(k, esperado[k] || 0);
    const filas = sinError(await q.select("serial"), "guardar cliente");
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const actual = all[cliente.serial];
    if (!actual) return false;
    if (esperado && SALDO.some((k) => (actual[k] || 0) !== (esperado[k] || 0))) {
      return false;
    }
    await escribir("clientes", { ...all, [cliente.serial]: { ...actual, ...patch } });
    return true;
  });
}

/**
 * Guarda el estado de un tipo de tarjeta nuevo (lib/tipos) y su línea en el libro de
 * dinero y bonos, las DOS cosas o ninguna (`mover_programa` en schema.sql). Optimista:
 * solo si la tarjeta sigue en `revision` (el `programa_v` que se leyó).
 * @param {{serial:string, programa:object}} cliente  con el estado nuevo
 * @param {{revision:number, movimientos?:{tipo:string, concepto:string, centimos?:number, cobrado?:number, unidades?:number, actor?:string|null, empleado?:string|null}[]}} o
 * @returns {Promise<boolean>} true si se guardó
 */
export async function guardarPrograma(cliente, { revision, movimientos = [] }) {
  if (hasSupabase()) {
    return sinError(
      await supa().rpc("mover_programa", { tarjeta: cliente.serial, revision, estado: cliente.programa, movimiento: movimientos.length ? movimientos : null }),
      "guardar programa",
    ) === true;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const actual = all[cliente.serial];
    if (!actual || actual.fusionado_en || actual.borrado_en || (actual.programa_v || 0) !== revision) return false;
    await escribir("clientes", { ...all, [cliente.serial]: { ...actual, programa: cliente.programa, programa_v: revision + 1, actualizado: ahoraISO() } });
    if (movimientos.length) {
      const libro = await leer("movimientos", []), ts = ahoraISO(), ultimo = libro.at(-1)?.id ?? 0;
      await escribir("movimientos", [...libro, ...movimientos.map(({ tipo, concepto, centimos = 0, cobrado = 0, unidades = 0, actor = null, empleado = null }, i) => (
        { id: ultimo + 1 + i, negocio: actual.negocio, serial: cliente.serial, tipo, concepto, centimos, cobrado, unidades, actor, empleado, ts }))]);
    }
    return true;
  });
}

const CAMPOS_MOVIMIENTO = "id, serial, tipo, concepto, centimos, cobrado, unidades, actor, empleado, ts";

/** El libro de una tarjeta desde `desde` (ISO), lo último primero. */
export async function movimientosDeCliente(serial, { desde = null, limite = 200 } = {}) {
  if (hasSupabase()) {
    const pedir = () => {
      const q = supa().from("movimientos").select(CAMPOS_MOVIMIENTO).eq("serial", serial);
      return (desde ? q.gte("ts", desde) : q).order("ts", { ascending: false }).order("id", { ascending: false });
    };
    // La descarga de los datos de un cliente pide todos: Supabase da mil como mucho, y sin error.
    if (limite > 1000) return porPaginas(pedir, "leer movimientos", limite);
    return sinError(await pedir().limit(limite), "leer movimientos") || [];
  }
  const all = await enFila(() => leer("movimientos", []));
  return all.filter((m) => m.serial === serial && (!desde || m.ts >= desde)).sort((a, b) => b.id - a.id).slice(0, limite);
}

/** El libro de una tienda en los últimos `dias` (lo de cuadrar la caja). Por páginas: pasa de mil. */
export async function movimientosDeNegocio(negocio, { dias = VENTANA_HISTORIAL.dias } = {}) {
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  if (hasSupabase()) {
    return porPaginas(() => supa().from("movimientos").select(CAMPOS_MOVIMIENTO).eq("negocio", negocio).gte("ts", desde)
      .order("ts", { ascending: false }).order("id", { ascending: false }), "leer movimientos de la tienda", VENTANA_HISTORIAL.limite);
  }
  const all = await enFila(() => leer("movimientos", []));
  return all.filter((m) => m.negocio === negocio && m.ts >= desde).sort((a, b) => b.id - a.id);
}

/**
 * «Deshacer cambios» de la caja (lib/deshacer.js): la tarjeta vuelve a como estaba
 * al escanearla, con su saldo, su contador de visitas, su última visita y el mensaje
 * que sumar la visita le quitó. Optimista como saveCliente: solo si el saldo sigue
 * siendo `esperado` (lo que se acaba de leer).
 * @param {string} serial
 * @param {{sellos:number, sellos2:number, premios:number, guardados:number, guardados2:number,
 *   visitas:number, ultima_visita:string|null, mensaje:string|null}} antes
 * @param {{esperado: object}} opciones
 * @returns {Promise<boolean>} true si se guardó
 */
export async function restaurarCliente(serial, antes, { esperado }) {
  const patch = { actualizado: ahoraISO(), visitas: antes.visitas || 0, ultima_visita: antes.ultima_visita ?? null, mensaje: antes.mensaje ?? null };
  for (const k of SALDO) patch[k] = antes[k] || 0;

  if (hasSupabase()) {
    let q = supa().from("clientes").update(patch).eq("serial", serial);
    for (const k of SALDO) q = q.eq(k, esperado[k] || 0);
    const filas = sinError(await q.select("serial"), "restaurar cliente");
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const actual = all[serial];
    if (!actual || SALDO.some((k) => (actual[k] || 0) !== (esperado[k] || 0))) return false;
    await escribir("clientes", { ...all, [serial]: { ...actual, ...patch } });
    return true;
  });
}

/**
 * Quita del historial lo que hizo la caja en una tarjeta desde `desde` (ISO), solo
 * de esos `tipos`: lo deshecho no pasó, y no puede contar como visita, sello ni
 * premio en ninguna cuenta. Lo demás (que instaló el pase, una campaña) se queda.
 * @returns {Promise<number>} cuántos quitó
 */
export async function quitarEventosDesde(serial, desde, tipos) {
  if (!tipos.length) return 0;
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("eventos").delete().eq("serial", serial).gte("ts", desde).in("tipo", tipos).select("id"),
      "quitar eventos",
    );
    return filas?.length ?? 0;
  }
  return enFila(async () => {
    const all = await leer("eventos", []);
    const quedan = all.filter((e) => !(e.serial === serial && e.ts >= desde && tipos.includes(e.tipo)));
    if (quedan.length !== all.length) await escribir("eventos", quedan);
    return all.length - quedan.length;
  });
}

/** Cambia SOLO el nombre (no pisa sellos que otra caja esté poniendo a la vez). */
export async function guardarNombre(serial, nombre) {
  const patch = { nombre: cifrarCampo(serial, "nombre", nombre), actualizado: ahoraISO() };
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("clientes").update(patch).eq("serial", serial).select("serial"),
      "guardar nombre",
    );
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    if (!all[serial]) return false;
    await escribir("clientes", { ...all, [serial]: { ...all[serial], ...patch } });
    return true;
  });
}

/** Marca como actualizados TODOS los pases de un negocio (promo, cambio de config). */
export async function tocarClientesDeNegocio(slug) {
  const ts = ahoraISO();
  if (hasSupabase()) {
    sinError(await supa().from("clientes").update({ actualizado: ts }).eq("negocio", slug), "tocar clientes");
    return;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const nuevos = Object.fromEntries(
      Object.entries(all).map(([k, c]) => [k, c.negocio === slug ? { ...c, actualizado: ts } : c]),
    );
    await escribir("clientes", nuevos);
  });
}

/** Marca como actualizadas SOLO esas tarjetas: sin esto, al preguntar, al iPhone se le dice que no hay nada nuevo. */
export async function tocarClientes(seriales) {
  if (!seriales.length) return;
  const ts = ahoraISO();
  if (hasSupabase()) {
    for (const lote of enLotes(seriales)) sinError(await supa().from("clientes").update({ actualizado: ts }).in("serial", lote), "tocar clientes");
    return;
  }
  return enFila(async () => {
    const all = await leer("clientes", {}), cuales = new Set(seriales);
    await escribir("clientes", Object.fromEntries(Object.entries(all).map(([k, c]) => [k, cuales.has(k) ? { ...c, actualizado: ts } : c])));
  });
}

/**
 * Clientes (recientes primero). `limite` para pantallas; sin él, todos (envíos masivos).
 * @param {string} [negocio] @param {{limite?: number}} [opciones]
 */
export async function listClientes(negocio, { limite } = {}) {
  if (hasSupabase()) {
    // Las tarjetas fusionadas en otra (ver unaTarjeta.js) ya no son clientes:
    // su historial y sus sellos viven en la que las sustituyó.
    // Tampoco las que se pidió borrar: esperan a la pasada diaria, ya vacías.
    const db = supa();
    const pedir = () => {
      const q = db.from("clientes").select(CAMPOS_CLIENTE).is("fusionado_en", null).is("borrado_en", null)
        .order("creado", { ascending: false }).order("serial");
      return negocio ? q.eq("negocio", negocio) : q;
    };
    return sinRepetir(await porPaginas(pedir, "listar clientes", limite || Infinity), "serial").map(normalizarCliente);
  }
  const all = await enFila(() => leer("clientes", {}));
  const lista = Object.values(all)
    .filter((c) => (!negocio || c.negocio === negocio) && !c.fusionado_en && !c.borrado_en)
    .sort((a, b) => (b.creado || "").localeCompare(a.creado || ""))
    .map(normalizarCliente);
  return limite ? lista.slice(0, limite) : lista;
}

/**
 * Cuántas tarjetas EN USO tiene una tienda: lo que mide el límite de su plan
 * (lib/planes.js). Ni fusionadas ni borradas, y tampoco las descartadas: sin
 * visitas, sin instalar nunca y de antes de `UMBRALES.descartadaDias` (la misma
 * regla que `perfil.descartada` de lib/crm.js, que las deja fuera de las cifras).
 * Quien escanea y se va no ocupa sitio; quien tiene puntos, sí, aunque no venga.
 * Solo cuenta: no lee ni descifra ninguna.
 */
export async function contarTarjetas(negocio, ahora = Date.now()) {
  const desde = new Date(ahora - UMBRALES.descartadaDias * 86400000).toISOString();
  if (hasSupabase()) {
    return sinError(
      await supa().from("clientes").select("serial", { count: "exact", head: true })
        .eq("negocio", negocio).is("fusionado_en", null).is("borrado_en", null)
        .or(`visitas.gt.0,instalado.not.is.null,programa_v.gt.0,creado.gte."${desde}"`),
      "contar tarjetas",
    ) ?? 0;
  }
  const all = await enFila(() => leer("clientes", {}));
  const enUso = (c) => (c.visitas || 0) > 0 || Boolean(c.instalado) || (c.programa_v || 0) > 0 || !c.creado || c.creado >= desde;
  return Object.values(all).filter((c) => c.negocio === negocio && !c.fusionado_en && !c.borrado_en && enUso(c)).length;
}

/**
 * Una firma corta de cómo está una tienda AHORA, para que una pantalla abierta
 * sepa si hay algo nuevo sin volver a leerlo todo (el panel del CRM pregunta cada
 * medio minuto, app/useEnVivo.js). Cambia con una tarjeta nueva o borrada (cuántas
 * hay), con cualquier cambio en una (`actualizado`: sellos, nombre, mensaje) y con
 * cualquier movimiento (el último evento: visitas, instalar, quitar). Tres
 * consultas de una fila, con índice: leer el CRM entero son miles.
 * @param {string} negocio
 * @returns {Promise<string>}
 */
export async function huellaDeTienda(negocio) {
  if (hasSupabase()) {
    const db = supa();
    const [cuantas, cliente, evento] = await Promise.all([
      db.from("clientes").select("serial", { count: "exact", head: true })
        .eq("negocio", negocio).is("fusionado_en", null).is("borrado_en", null),
      db.from("clientes").select("actualizado").eq("negocio", negocio)
        .order("actualizado", { ascending: false }).limit(1).maybeSingle(),
      db.from("eventos").select("ts").eq("negocio", negocio)
        .order("ts", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const n = sinError(cuantas, "huella: contar") ?? 0;
    const a = sinError(cliente, "huella: último cambio")?.actualizado ?? "";
    const t = sinError(evento, "huella: último evento")?.ts ?? "";
    return `${n}|${a}|${t}`;
  }
  const [clientes, eventos] = await enFila(() => Promise.all([leer("clientes", {}), leer("eventos", [])]));
  const mios = Object.values(clientes).filter((c) => c.negocio === negocio);
  const seriales = new Set(mios.map((c) => c.serial));
  const n = mios.filter((c) => !c.fusionado_en && !c.borrado_en).length;
  const a = mios.reduce((max, c) => ((c.actualizado || c.creado || "") > max ? c.actualizado || c.creado : max), "");
  const t = eventos.reduce((max, e) => ((e.negocio === negocio || seriales.has(e.serial)) && e.ts > max ? e.ts : max), "");
  return `${n}|${a}|${t}`;
}

/**
 * Solo las tarjetas vigentes de esos seriales, de esa tienda: para cuando ya se
 * sabe a quién se busca (los que han pasado hoy por la caja) y leer la tienda
 * entera sería descifrar cientos de nombres para quedarse con quince. Pocos
 * seriales cada vez: van en la URL de la consulta.
 * @param {string} negocio
 * @param {string[]} seriales
 */
export async function listClientesDeSeriales(negocio, seriales) {
  const lista = [...new Set(seriales || [])].filter((s) => typeof s === "string" && s);
  if (!lista.length) return [];
  if (hasSupabase()) {
    const q = supa().from("clientes").select(CAMPOS_CLIENTE).eq("negocio", negocio).in("serial", lista)
      .is("fusionado_en", null).is("borrado_en", null);
    return (sinError(await q, "clientes por serial") || []).map(normalizarCliente);
  }
  const all = await enFila(() => leer("clientes", {}));
  return lista.map((s) => all[s])
    .filter((c) => c && c.negocio === negocio && !c.fusionado_en && !c.borrado_en)
    .map(normalizarCliente);
}

// ============================ EVENTOS ============================
// El historial. `negocio` va desnormalizado porque el CRM pregunta siempre por
// tienda ("toda la actividad de nube"), y sin esa columna habría que leer antes
// sus miles de seriales solo para poder filtrar por ellos.

/**
 * @param {string} serial
 * @param {string} tipo    clave de acción, o `alta` / `instalado` / `desinstalado` / `campana`
 * @param {string} mensaje texto ya montado, tal cual se lee en la ficha
 * @param {{negocio?:string, actor?:string, empleado?:string|null}} [contexto]
 *   `actor`: caja, manager, admin, cliente, apple. `empleado`: quién de la
 *   plantilla atendía desde ese móvil (lib/plantilla.js), si lo eligió.
 */
export async function addEvento(serial, tipo, mensaje, { negocio = null, actor = null, empleado = null } = {}) {
  const fila = { serial, tipo, mensaje, negocio, actor, empleado };
  if (hasSupabase()) {
    sinError(await supa().from("eventos").insert(fila), "guardar evento");
    return;
  }
  return enFila(async () => {
    const all = await leer("eventos", []);
    await escribir("eventos", [...all, { ...fila, ts: ahoraISO() }]);
  });
}

/**
 * Varios eventos de golpe (una campaña deja rastro en la ficha de cada cliente).
 * Un insert por lote: cien clientes no pueden ser cien viajes a la base.
 * @param {{serial:string, tipo:string, mensaje:string, negocio?:string, actor?:string}[]} filas
 */
export async function addEventos(filas) {
  if (!filas.length) return;
  const completas = filas.map((f) => ({ negocio: null, actor: null, empleado: null, ...f }));
  if (hasSupabase()) {
    for (const lote of enLotes(completas)) {
      sinError(await supa().from("eventos").insert(lote), "guardar eventos");
    }
    return;
  }
  return enFila(async () => {
    const all = await leer("eventos", []);
    const ts = ahoraISO();
    await escribir("eventos", [...all, ...completas.map((f) => ({ ...f, ts }))]);
  });
}

const CAMPOS_EVENTO = "serial, tipo, mensaje, actor, empleado, ts";

export async function listEventos(serial, limit = 8) {
  if (hasSupabase()) {
    const data = sinError(
      await supa().from("eventos").select(CAMPOS_EVENTO).eq("serial", serial)
        .order("ts", { ascending: false }).limit(limit),
      "listar eventos",
    );
    return data || [];
  }
  const all = await enFila(() => leer("eventos", []));
  return all
    .filter((e) => e.serial === serial)
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, limit);
}

/**
 * El último evento de una tarjeta de alguno de esos tipos (la ficha de la caja
 * dice cuándo fue el último sello). null si nunca hubo.
 * @param {string} serial @param {string[]} tipos
 * @returns {Promise<{serial:string, tipo:string, mensaje:string, actor:string|null, empleado:string|null, ts:string}|null>}
 */
export async function ultimoEvento(serial, tipos) {
  if (!tipos?.length) return null;
  if (hasSupabase()) {
    return sinError(
      await supa().from("eventos").select(CAMPOS_EVENTO).eq("serial", serial).in("tipo", tipos)
        .order("ts", { ascending: false }).limit(1).maybeSingle(),
      "último evento",
    ) || null;
  }
  const all = await enFila(() => leer("eventos", []));
  return all
    .filter((e) => e.serial === serial && tipos.includes(e.tipo))
    .sort((a, b) => b.ts.localeCompare(a.ts))[0] || null;
}

/**
 * Historial de TODA una tienda, para las cuentas del CRM (visitas por día, a qué
 * horas viene la gente, si una campaña sirvió de algo).
 *
 * Va con tope a propósito: el panel mira una ventana de tiempo, no la historia
 * entera. Un negocio que roce el tope necesita cuentas en SQL, no más filas aquí.
 * `VENTANA_HISTORIAL` es la de TODO lo que mira el pasado (Resumen, Actividad,
 * Plantilla, avisos): con 5000 filas, La Delicantería (unas 4000 al mes) solo
 * llegaba a las últimas cinco semanas y el Resumen se quedaba sin curva de
 * vuelta, sin puente y sin flecha en las visitas (20-12-2026).
 *
 * @param {string} negocio
 * @param {{dias?:number, limite?:number}} [opciones]
 */
export const VENTANA_HISTORIAL = { dias: 120, limite: 40000 };

export async function listEventosDeNegocio(negocio, { dias = VENTANA_HISTORIAL.dias, limite = VENTANA_HISTORIAL.limite } = {}) {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  if (hasSupabase()) {
    const db = supa();
    // `id` desempata (una campaña apunta a todos con la misma hora) y quita la
    // fila repetida entre páginas; al panel no le hace falta.
    const filas = await porPaginas(
      () => db.from("eventos").select(`${CAMPOS_EVENTO}, id`).eq("negocio", negocio).gt("ts", desde)
        .order("ts", { ascending: false }).order("id", { ascending: false }),
      "listar eventos del negocio",
      limite,
      { aLaVez: 6 },
    );
    return sinRepetir(filas, "id").map(({ id, ...e }) => e);
  }
  // En ficheros no hay columna indexada: se filtra por los seriales de la tienda.
  const [eventos, clientes] = await enFila(() => Promise.all([leer("eventos", []), leer("clientes", {})]));
  const mios = new Set(Object.values(clientes).filter((c) => c.negocio === negocio).map((c) => c.serial));
  return eventos
    .filter((e) => (e.negocio === negocio || mios.has(e.serial)) && e.ts > desde)
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, limite);
}

// ============================ CRM ============================
// Lo que convierte el historial en algo consultable: el resumen de visitas que
// llevan los propios clientes, el mensaje personal de las campañas y la nota
// que la tienda apunta a mano.

/**
 * Suma una visita y pone la fecha. Se llama cuando la caja hace algo con el
 * cliente DELANTE (sellar, canjear, confirmar); una corrección no es una visita.
 *
 * De paso BORRA el mensaje de campaña: si le dijimos "hace tiempo que no te
 * vemos" y ha venido, el mensaje ya cumplió, y dejarlo puesto sería decírselo a
 * la cara cada vez que abre el pase. Va en el mismo UPDATE, sin viaje extra.
 *
 * Lo que pasa en el mostrador en un rato es UNA visita: un sello y el canje, o
 * tres sellos de una compra grande, no suman tres (UMBRALES.horasVisita). La
 * fecha sí se mueve: es la última vez que se le vio.
 *
 * Lee y escribe (Supabase no incrementa sin RPC). Si dos cajas sellan al mismo
 * cliente en el mismo instante se puede perder un +1: es un contador para
 * agrupar gente, no el saldo de la cartilla —eso sí va con guardado optimista.
 */
export async function registrarVisita(serial, ts = ahoraISO()) {
  const visitasTras = (c) => (mismaVisita(c.ultima_visita, ts) ? c.visitas || 0 : (c.visitas || 0) + 1);
  if (hasSupabase()) {
    const actual = sinError(
      await supa().from("clientes").select("visitas, ultima_visita").eq("serial", serial).maybeSingle(),
      "leer visitas",
    );
    if (!actual) return false;
    sinError(
      await supa().from("clientes")
        .update({ visitas: visitasTras(actual), ultima_visita: ts, mensaje: null })
        .eq("serial", serial),
      "registrar visita",
    );
    return true;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const c = all[serial];
    if (!c) return false;
    await escribir("clientes", {
      ...all,
      [serial]: { ...c, visitas: visitasTras(c), ultima_visita: ts, mensaje: null },
    });
    return true;
  });
}

const mismaVisita = (antes, ahora) => {
  const t = Date.parse(antes || "");
  return Boolean(t) && Date.parse(ahora) - t < UMBRALES.horasVisita * 60 * 60 * 1000;
};

/**
 * Marca cuándo el pase entró en un Wallet o salió del último iPhone que lo
 * tenía. Lo llama el web service de Apple, que es el único que se entera.
 *
 * `instalado` es la fecha en que se añadió por primera vez y no se reescribe;
 * `desinstalado` sí, y se limpia si el pase vuelve a entrar.
 *
 * @param {string} serial
 * @param {boolean} dentro true al registrarse, false al borrar el último registro
 */
export async function marcarInstalacion(serial, dentro) {
  const ts = ahoraISO();
  if (hasSupabase()) {
    const db = supa();
    if (dentro) {
      // `is null` en el where: la primera instalación pone fecha, las siguientes no.
      sinError(await db.from("clientes").update({ instalado: ts }).eq("serial", serial).is("instalado", null), "marcar instalado");
      sinError(await db.from("clientes").update({ desinstalado: null }).eq("serial", serial), "limpiar desinstalado");
    } else {
      sinError(await db.from("clientes").update({ desinstalado: ts }).eq("serial", serial), "marcar desinstalado");
    }
    return;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const c = all[serial];
    if (!c) return;
    const nuevo = dentro ? { ...c, instalado: c.instalado || ts, desinstalado: null } : { ...c, desinstalado: ts };
    await escribir("clientes", { ...all, [serial]: nuevo });
  });
}

/**
 * Escribe el mensaje personal que sale EN el pase de varios clientes a la vez
 * (una campaña a un grupo). Marca `actualizado` para que Apple lo recoja.
 *
 * Es lo que hace posible avisar a un grupo y no a toda la tienda: Apple no tiene
 * mensajes propios, el aviso lo dispara un campo del pase que cambia.
 *
 * @param {string[]} seriales @param {string|null} texto null lo quita
 * @returns {Promise<number>} cuántos se escribieron
 */
export async function guardarMensajes(seriales, texto) {
  if (!seriales.length) return 0;
  const patch = { mensaje: texto || null, actualizado: ahoraISO() };
  // Un mensaje de la tienda es una promo: a quien dijo que no, nunca. Quien
  // llama ya los ha quitado (para contar bien a quién llega); esto es la red.
  if (hasSupabase()) {
    let n = 0;
    for (const lote of enLotes(seriales)) {
      let q = supa().from("clientes").update(patch).in("serial", lote);
      if (texto) q = q.is("promos_no", null).is("borrado_en", null);
      const filas = sinError(await q.select("serial"), "guardar mensajes");
      n += filas?.length ?? 0;
    }
    return n;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const nuevos = { ...all };
    let n = 0;
    for (const serial of seriales) {
      if (!nuevos[serial]) continue;
      if (texto && (nuevos[serial].promos_no || nuevos[serial].borrado_en)) continue;
      nuevos[serial] = { ...nuevos[serial], ...patch };
      n += 1;
    }
    await escribir("clientes", nuevos);
    return n;
  });
}

// Se reserva ANTES de llamar a Wallet. Un corte de red no prueba que el móvil
// no lo recibiera, por eso no se libera la reserva al fallar el envío.
export async function reservarPromociones(tienda, tarjetas, dias, ahora = Date.now()) {
  if (!tarjetas.length) return [];
  if (hasSupabase()) {
    return sinError(await supa().rpc("reservar_promociones", { tienda, tarjetas, dias }), "reservar promociones");
  }
  return enFila(async () => {
    const clientes = await leer("clientes", {});
    const libres = [];
    for (const serial of new Set(tarjetas)) {
      const c = clientes[serial];
      if (c?.negocio !== tienda || c.promos_no || c.borrado_en || c.fusionado_en) continue;
      if (c.ultima_reserva_promo && Date.parse(c.ultima_reserva_promo) > ahora - Math.max(7, dias) * 86400000) continue;
      c.ultima_reserva_promo = new Date(ahora).toISOString();
      libres.push(serial);
    }
    if (libres.length) await escribir("clientes", clientes);
    return libres;
  });
}

/** Nota interna sobre un cliente ("sin lactosa", "el del perro"). NO sale en el pase. */
export async function guardarNota(serial, nota) {
  const patch = { nota: cifrarCampo(serial, "nota", nota) };
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("clientes").update(patch).eq("serial", serial).select("serial"),
      "guardar nota",
    );
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    if (!all[serial]) return false;
    await escribir("clientes", { ...all, [serial]: { ...all[serial], ...patch } });
    return true;
  });
}

/**
 * ¿Recibe promos? Es la casilla del soft opt-in (LSSI 21.2): de partida sí, y
 * decir que no lo puede el cliente (su página) o la tienda (la ficha). Dejarlas
 * quita también el mensaje que tenga puesto: era una promo. Marca `actualizado`
 * para que el pase se ponga al día (en silencio: un campo que desaparece no suena).
 * @returns {Promise<boolean>} true si existía
 */
export async function guardarPromos(serial, quiere) {
  const ts = ahoraISO();
  const patch = quiere ? { promos_no: null, actualizado: ts } : { promos_no: ts, mensaje: null, actualizado: ts };
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("clientes").update(patch).eq("serial", serial).is("borrado_en", null).select("serial"),
      "guardar promos",
    );
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    if (!all[serial] || all[serial].borrado_en) return false;
    await escribir("clientes", { ...all, [serial]: { ...all[serial], ...patch } });
    return true;
  });
}

// ------------------------------------------------- borrar a un cliente
// En DOS tiempos (docs/RGPD.md, 3.3). Apple baja el pase nuevo DESPUÉS del aviso:
// si la fila ya no estuviera, la tarjeta se quedaría congelada en el teléfono
// con pinta de válida. Así que primero se vacía y se anula (el pase sale
// `voided`), y la fila cae al día siguiente, en la pasada diaria.

/**
 * Primer tiempo: sin nombre, nota ni mensaje, saldo a cero y `borrado_en`. Ya
 * no es un cliente para nadie (listClientes, la caja, el tap, /p).
 * @returns {Promise<boolean>} true si se borró ahora (false: no existe o ya lo estaba)
 */
export async function marcarBorrado(serial) {
  const ts = ahoraISO();
  const patch = { borrado_en: ts, actualizado: ts, nombre: null, nota: null, mensaje: null, programa: null };
  for (const k of SALDO) patch[k] = 0;
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("clientes").update(patch).eq("serial", serial).is("borrado_en", null).select("serial"),
      "borrar cliente",
    );
    return (filas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    if (!all[serial] || all[serial].borrado_en) return false;
    await escribir("clientes", { ...all, [serial]: { ...all[serial], ...patch } });
    return true;
  });
}

/** Clientes marcados como borrados antes de `antesDe` (ISO): los que ya pueden caer. */
export async function borradosPendientes(antesDe) {
  if (hasSupabase()) {
    return porPaginas(
      () => supa().from("clientes").select("serial, negocio").not("borrado_en", "is", null).lt("borrado_en", antesDe).order("serial"),
      "leer borrados pendientes",
    );
  }
  const all = await enFila(() => leer("clientes", {}));
  return Object.values(all).filter((c) => c.borrado_en && c.borrado_en < antesDe).map(({ serial, negocio }) => ({ serial, negocio }));
}

/**
 * Segundo tiempo: la fila de verdad. Con ella caen las tarjetas que se fusionaron
 * en esta (su historial ya vive aquí), sus eventos, sus registros (en cascada),
 * los teléfonos que se queden sin ningún pase y lo que recordaba qué iPhone
 * tuvo esta tarjeta. Los seriales que queden en `campanas` ya no apuntan a nadie.
 * @returns {Promise<number>} tarjetas borradas (la suya y sus fusionadas)
 */
export async function purgarCliente(serial) {
  if (hasSupabase()) {
    const db = supa();
    const fusionadas = sinError(await db.from("clientes").select("serial").eq("fusionado_en", serial), "leer fusionadas") || [];
    const seriales = [serial, ...fusionadas.map((f) => f.serial)];
    const dispositivos = [...new Set((sinError(await db.from("registros").select("dispositivo").in("serial", seriales), "leer registros del cliente") || []).map((r) => r.dispositivo))];
    sinError(await db.from("eventos").delete().in("serial", seriales), "borrar eventos del cliente");
    sinError(await db.from("tarjetas_de_dispositivo").delete().in("serial", seriales), "borrar tarjetas de dispositivo");
    // El libro de dinero es de la tienda (sus cuentas): se queda, sin decir de quién era.
    sinError(await db.from("movimientos").update({ serial: null }).in("serial", seriales), "soltar movimientos del cliente");
    await quitarAmigos(seriales); // las que no llegaron a venir; las demás se quedan sin su nombre (la clave ajena)
    const filas = sinError(await db.from("clientes").delete().in("serial", seriales).select("serial"), "borrar fila del cliente");
    await borrarDispositivosSinRegistros(dispositivos);
    return filas?.length ?? 0;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const seriales = new Set([serial, ...Object.values(all).filter((c) => c.fusionado_en === serial).map((c) => c.serial)]);
    const quedan = Object.fromEntries(Object.entries(all).filter(([k]) => !seriales.has(k)));
    await escribir("clientes", quedan);
    await escribir("eventos", (await leer("eventos", [])).filter((e) => !seriales.has(e.serial)));
    await escribir("movimientos", (await leer("movimientos", [])).map((m) => (seriales.has(m.serial) ? { ...m, serial: null } : m)));
    // Lo que en Supabase hacen las claves ajenas de `amigos`: de quién era, fuera.
    const suelta = (x) => (seriales.has(x) ? null : x);
    await escribir("amigos", (await leer("amigos", [])).filter((a) => a.contado || !seriales.has(a.serial)).map((a) => ({ ...a, serial: suelta(a.serial), de: suelta(a.de) })));
    const registros = await leer("registros", []);
    const dispositivos = [...new Set(registros.filter((r) => seriales.has(r.serial)).map((r) => r.dispositivo))];
    await escribir("registros", registros.filter((r) => !seriales.has(r.serial)));
    const tarjetas = await leer("tarjetas_de_dispositivo", {});
    await escribir("tarjetas_de_dispositivo", Object.fromEntries(Object.entries(tarjetas).filter(([, t]) => !seriales.has(t.serial))));
    await quitarDispositivosSinRegistros(dispositivos);
    return Object.keys(all).length - Object.keys(quedan).length;
  });
}

/**
 * Clientes sin ninguna actividad desde `antesDe` (ISO): ni alta, ni visita, ni
 * instalación. El plazo de conservación (lib/limpieza.js) los borra. Una tarjeta con
 * algo PAGADO dentro (saldo, regalo, bono) no caduca por no usarse: es dinero de alguien.
 */
export async function clientesSinUso(antesDe) {
  const viejo = (f) => !f || Date.parse(f) < Date.parse(antesDe);
  if (hasSupabase()) {
    // Lo viejo por alta se filtra en SQL; visita e instalación, aquí (dos `or` no se combinan bien).
    const filas = await porPaginas(
      () => supa().from("clientes").select("serial, negocio, creado, ultima_visita, instalado, programa")
        .is("borrado_en", null).is("fusionado_en", null).lt("creado", antesDe).order("serial"),
      "leer clientes sin uso",
    );
    return filas.filter((c) => viejo(c.ultima_visita) && viejo(c.instalado) && !debeAlgo(c.programa)).map(({ serial, negocio }) => ({ serial, negocio }));
  }
  const all = await enFila(() => leer("clientes", {}));
  return Object.values(all)
    .filter((c) => !c.borrado_en && !c.fusionado_en && viejo(c.creado) && viejo(c.ultima_visita) && viejo(c.instalado) && !debeAlgo(c.programa))
    .map(({ serial, negocio }) => ({ serial, negocio }));
}

/** Historial más viejo que `antesDe` (ISO): fuera. @returns {Promise<number|null>} */
export async function recortarEventos(antesDe) {
  if (hasSupabase()) {
    sinError(await supa().from("eventos").delete().lt("ts", antesDe), "recortar eventos");
    return null;
  }
  return enFila(async () => {
    const all = await leer("eventos", []);
    const quedan = all.filter((e) => !(e.ts < antesDe));
    await escribir("eventos", quedan);
    return all.length - quedan.length;
  });
}

/**
 * "Este iPhone tuvo esta tarjeta" sirve para devolverle los sellos si la vuelve
 * a añadir; no para siempre. Lo que no se ha visto desde `antesDe`, fuera.
 */
export async function recortarTarjetasDeDispositivo(antesDe) {
  if (hasSupabase()) {
    sinError(await supa().from("tarjetas_de_dispositivo").delete().lt("visto", antesDe), "recortar tarjetas de dispositivo");
    return;
  }
  return enFila(async () => {
    const all = await leer("tarjetas_de_dispositivo", {});
    await escribir("tarjetas_de_dispositivo", Object.fromEntries(Object.entries(all).filter(([, t]) => !(t.visto < antesDe))));
  });
}

/**
 * Por qué canales tiene la tarjeta (Apple, Google, navegador) y desde cuándo.
 * Nunca los tokens: es lo que va en "Descargar sus datos".
 * @returns {Promise<{canal:string, desde:string|null}[]>}
 */
export async function canalesDeTarjeta(serial) {
  const canal = (t) => (t === "web" ? "navegador" : t === "google" ? "Google Wallet" : "Apple Wallet");
  if (hasSupabase()) {
    const filas = sinError(await supa().from("registros").select("pass_type, creado").eq("serial", serial), "leer canales") || [];
    return filas.map((r) => ({ canal: canal(r.pass_type), desde: r.creado ?? null }));
  }
  const registros = await enFila(() => leer("registros", []));
  return registros.filter((r) => r.serial === serial).map((r) => ({ canal: canal(r.pass_type), desde: r.creado ?? null }));
}

// ------------------------------------------------- constancia y auditoría
// `borrados`: lo que queda de un borrado, sin nada personal (el certificado que
// pide el contrato). `auditoria`: quién hizo qué fuera de las tarjetas.

/** @param {{negocio:string, tipo:"cliente"|"tienda", motivo:string, rol?:string|null, cuantos?:number}} b */
export async function registrarBorrado({ negocio, tipo, motivo, rol = null, cuantos = 1 }) {
  const fila = { negocio, tipo, motivo, rol, cuantos };
  if (hasSupabase()) {
    sinError(await supa().from("borrados").insert(fila), "apuntar borrado");
    return;
  }
  return enFila(async () => {
    const all = await leer("borrados", []);
    await escribir("borrados", [...all, { ...fila, id: (all.at(-1)?.id ?? 0) + 1, ts: ahoraISO() }]);
  });
}

/** Borrados de una tienda (o de todas), los últimos primero. */
export async function listBorrados(negocio = null, { limite = 50 } = {}) {
  if (hasSupabase()) {
    let q = supa().from("borrados").select("negocio, tipo, motivo, rol, cuantos, ts");
    if (negocio) q = q.eq("negocio", negocio);
    return sinError(await q.order("ts", { ascending: false }).limit(limite), "listar borrados") || [];
  }
  const all = await enFila(() => leer("borrados", []));
  return all.filter((b) => !negocio || b.negocio === negocio).sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limite);
}

/** @param {{negocio?:string|null, usuario?:string|null, rol?:string|null, accion:string, detalle?:string|null}} a */
export async function addAuditoria({ negocio = null, usuario = null, rol = null, accion, detalle = null }) {
  const fila = { negocio, usuario, rol, accion, detalle };
  if (hasSupabase()) {
    sinError(await supa().from("auditoria").insert(fila), "apuntar auditoría");
    return;
  }
  return enFila(async () => {
    const all = await leer("auditoria", []);
    await escribir("auditoria", [...all, { ...fila, id: (all.at(-1)?.id ?? 0) + 1, ts: ahoraISO() }]);
  });
}

/** Lo último que pasó en una tienda (o en todas), los más recientes primero. */
export async function listAuditoria(negocio = null, { limite = 100 } = {}) {
  if (hasSupabase()) {
    let q = supa().from("auditoria").select("ts, negocio, usuario, rol, accion, detalle");
    if (negocio) q = q.eq("negocio", negocio);
    return sinError(await q.order("ts", { ascending: false }).limit(limite), "listar auditoría") || [];
  }
  const all = await enFila(() => leer("auditoria", []));
  return all.filter((a) => !negocio || a.negocio === negocio).sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limite);
}

// ------------------------------------------------- datos de antes del cifrado
// Los nombres y notas que se guardaron sin CIFRADO_CLAVE siguen en claro: se
// leen igual, pero hay que cifrarlos una vez (botón del admin en el panel de
// estado). Solo se reescribe la columna que está en claro.

const enClaro = (c, campo) => c[campo] != null && c[campo] !== "" && !estaCifrado(c[campo]);
const estaEnClaro = (c) => PERSONALES.some((campo) => enClaro(c, campo));
const pendienteDeCifrar = (c) =>
  Object.fromEntries(
    PERSONALES.filter((campo) => enClaro(c, campo)).map((campo) => [campo, cifrarCampo(c.serial, campo, c[campo])]),
  );

async function clientesConDatosPersonales() {
  if (hasSupabase()) {
    return porPaginas(
      () => supa().from("clientes").select("serial, nombre, nota").or("nombre.not.is.null,nota.not.is.null").order("serial"),
      "leer datos personales",
    );
  }
  return Object.values(await enFila(() => leer("clientes", {})));
}

/** Cuántos clientes tienen nombre o nota sin cifrar. */
export async function contarSinCifrar() {
  return (await clientesConDatosPersonales()).filter(estaEnClaro).length;
}

/** Cifra los nombres y notas que siguen en claro. @returns {Promise<number>} clientes cifrados */
export async function cifrarPendientes() {
  if (!estadoClaveCifrado().ok) throw new Error("Falta una CIFRADO_CLAVE válida: sin ella no hay con qué cifrar");
  const pendientes = (await clientesConDatosPersonales()).filter(estaEnClaro);
  if (hasSupabase()) {
    let n = 0;
    for (const c of pendientes) {
      const patch = pendienteDeCifrar(c);
      // Solo si sigue el valor que se leyó: si la caja lo cambió mientras tanto,
      // el suyo ya se guardó cifrado y este (el viejo) no lo pisa.
      let q = supa().from("clientes").update(patch).eq("serial", c.serial);
      for (const campo of Object.keys(patch)) q = q.eq(campo, c[campo]);
      n += (sinError(await q.select("serial"), "cifrar datos")?.length ?? 0) > 0 ? 1 : 0;
    }
    return n;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const nuevos = { ...all };
    for (const c of pendientes) nuevos[c.serial] = { ...all[c.serial], ...pendienteDeCifrar(all[c.serial]) };
    await escribir("clientes", nuevos);
    return pendientes.length;
  });
}

// -------------------------------------------------------------- campañas
// Cada envío a un grupo se guarda con a quién fue. Sin eso no se puede
// responder a la única pregunta que importa: ¿volvió alguno?

/**
 * `excluidos`: los que se dejaron SIN el aviso para compararlos (lib/comparacion.js).
 * null = sin comparación; nunca se escribe la columna si es null, para que una
 * base sin ella siga creando campañas como siempre.
 * @param {{negocio:string, grupo:string, texto:string, seriales:string[], avisados?:number, excluidos?:string[]|null}} campana
 */
export async function crearCampana({ negocio, grupo, texto, seriales, avisados = 0, objetivo = null, hasta = null, excluidos = null }) {
  const fila = {
    negocio, grupo, texto, seriales,
    objetivo, hasta, destinatarios: seriales.length, avisados, creado: ahoraISO(),
    ...(Array.isArray(excluidos) ? { excluidos } : {}),
  };
  if (hasSupabase()) {
    const filas = sinError(await supa().from("campanas").insert(fila).select("id, creado"), "crear campaña");
    return { ...fila, id: filas?.[0]?.id ?? null, creado: filas?.[0]?.creado ?? fila.creado };
  }
  return enFila(async () => {
    const all = await leer("campanas", []);
    const id = (all.at(-1)?.id ?? 0) + 1;
    await escribir("campanas", [...all, { ...fila, id }]);
    return { ...fila, id };
  });
}

/**
 * Campañas de una tienda, la más reciente primero. `desde` (ISO) acota por
 * fecha: los avisos automáticos miran un año atrás para no repetirse.
 */
export async function listCampanas(negocio, { limite = 20, desde = null } = {}) {
  if (hasSupabase()) {
    let q = supa().from("campanas").select("id, grupo, texto, destinatarios, avisados, seriales, creado, objetivo, hasta, excluidos")
      .eq("negocio", negocio);
    if (desde) q = q.gt("creado", desde);
    const data = sinError(await q.order("creado", { ascending: false }).limit(limite), "listar campañas");
    return data || [];
  }
  const all = await enFila(() => leer("campanas", []));
  return all
    .filter((c) => c.negocio === negocio && (!desde || (c.creado || "") > desde))
    .sort((a, b) => (b.creado || "").localeCompare(a.creado || ""))
    .slice(0, limite);
}

/**
 * A quién se le ha mandado ALGUNA VEZ un grupo de una tienda, sin límite de tiempo: lo que
 * mira un aviso de una sola vez en la vida (la reseña de Google, lib/resenas.js). Quien juntó
 * su tarjeta con otra (lib/unaTarjeta.js) sigue siendo el mismo: cuenta también la nueva.
 * @returns {Promise<string[]>} seriales
 */
export async function serialesDelGrupo(negocio, grupo) {
  const [envios, fusionadas] = hasSupabase()
    ? await Promise.all([
        porPaginas(() => supa().from("campanas").select("id, seriales, excluidos").eq("negocio", negocio).eq("grupo", grupo).order("id"), "leer a quién se mandó"),
        porPaginas(() => supa().from("clientes").select("serial, fusionado_en").eq("negocio", negocio).not("fusionado_en", "is", null).order("serial"), "leer tarjetas fusionadas"),
      ])
    : await enFila(async () => [
        (await leer("campanas", [])).filter((c) => c.negocio === negocio && c.grupo === grupo),
        Object.values(await leer("clientes", {})).filter((c) => c.negocio === negocio && c.fusionado_en),
      ]);
  const pasoA = new Map(fusionadas.map((c) => [c.serial, c.fusionado_en]));
  const todos = new Set();
  for (const e of envios) {
    for (let s of [...(e.seriales || []), ...(e.excluidos || [])]) {
      // La cadena es corta (un salto por tarjeta juntada) y el `has` la corta si se repitiera.
      while (s && !todos.has(s)) { todos.add(s); s = pasoA.get(s); }
    }
  }
  return [...todos];
}

/**
 * Las tiendas con algún aviso automático desde `desde` (ISO). El reloj lo pregunta UNA vez por
 * pasada para saber a cuáles les puede quedar un mensaje de un día por quitar, en vez de pedir
 * las campañas de cada tienda, una detrás de otra, cada 15 minutos.
 * @returns {Promise<Set<string>>}
 */
export async function negociosConAvisosAutomaticos(desde) {
  if (hasSupabase()) {
    const filas = await porPaginas(
      () => supa().from("campanas").select("negocio, id").like("grupo", "auto:%").gt("creado", desde).order("id"),
      "tiendas con avisos automáticos",
    );
    return new Set(filas.map((f) => f.negocio));
  }
  const all = await enFila(() => leer("campanas", []));
  return new Set(all.filter((c) => c.grupo?.startsWith("auto:") && (c.creado || "") > desde).map((c) => c.negocio));
}

/** Qué tarjeta de la tienda está en qué canal ahora mismo: `{serial, pass_type}` (ver abajo). */
export async function registrosDeTienda(negocio) {
  if (hasSupabase()) {
    const db = supa();
    return porPaginas(
      () => db.from("registros").select("serial, pass_type").eq("negocio", negocio).order("serial").order("dispositivo").order("pass_type"),
      "leer registros del negocio",
    );
  }
  const registros = await enFila(() => leer("registros", []));
  return registros.filter((r) => r.negocio === negocio).map((r) => ({ serial: r.serial, pass_type: r.pass_type }));
}

/** Seriales de la tienda que tienen la tarjeta en algún teléfono, por cualquier canal (= avisables). */
export async function serialesRegistrados(negocio) {
  return new Set((await registrosDeTienda(negocio)).map((r) => r.serial));
}

// ================= DISPOSITIVOS Y REGISTROS (a quién avisar) =================
// Quién tiene cada tarjeta y cómo llegarle. Tres canales comparten las tablas y
// se distinguen por `pass_type`:
//   <Pass Type ID de Apple>  un iPhone (deviceLibraryIdentifier + push token APNs)
//   "web"                    un navegador Android con los avisos activados
//                            (id = hash del endpoint, token = la suscripción en JSON)
//   "google"                 el pase guardado en Google Wallet (token = id del objeto)
// Así "tiene la tarjeta en el teléfono" es una sola pregunta para el CRM, sin
// tablas nuevas que migrar.

/**
 * @returns {Promise<boolean>} true si el registro es nuevo, false si ya existía.
 */
export async function registrarPase({ dispositivo, pushToken, passType, serial, negocio }) {
  if (hasSupabase()) {
    const db = supa();
    sinError(
      await db.from("dispositivos").upsert({ id: dispositivo, push_token: pushToken }),
      "guardar dispositivo",
    );
    // ON CONFLICT DO NOTHING: si el iPhone repite el registro a la vez, no hay error
    // de clave duplicada; solo devuelve fila cuando el registro es nuevo.
    const nuevas = sinError(
      await db.from("registros")
        .upsert({ dispositivo, pass_type: passType, serial, negocio }, { onConflict: "dispositivo,pass_type,serial", ignoreDuplicates: true })
        .select("serial"),
      "crear registro",
    );
    return (nuevas?.length ?? 0) > 0;
  }
  return enFila(async () => {
    const dispositivos = await leer("dispositivos", {});
    await escribir("dispositivos", { ...dispositivos, [dispositivo]: { push_token: pushToken } });
    const registros = await leer("registros", []);
    const existe = registros.some(
      (r) => r.dispositivo === dispositivo && r.pass_type === passType && r.serial === serial,
    );
    if (existe) return false;
    await escribir("registros", [...registros, { dispositivo, pass_type: passType, serial, negocio }]);
    return true;
  });
}

/**
 * Quita un registro. Si el dispositivo se queda sin pases, se borra también.
 *
 * @returns {Promise<{ultimo:boolean}>} `ultimo`: ese pase ya no está en ningún
 *   iPhone. Es el momento en que un cliente borra la tarjeta, y el CRM quiere
 *   saberlo: es la señal de abandono más clara que existe.
 */
export async function borrarRegistro({ dispositivo, passType, serial }) {
  if (hasSupabase()) {
    const db = supa();
    sinError(
      await db.from("registros").delete().eq("dispositivo", dispositivo)
        .eq("pass_type", passType).eq("serial", serial),
      "borrar registro",
    );
    const quedan = sinError(
      await db.from("registros").select("serial", { count: "exact", head: true }).eq("dispositivo", dispositivo),
      "contar registros",
    );
    if (!quedan) sinError(await db.from("dispositivos").delete().eq("id", dispositivo), "borrar dispositivo");
    const delPase = sinError(
      await db.from("registros").select("serial", { count: "exact", head: true }).eq("serial", serial),
      "contar registros del pase",
    );
    return { ultimo: !delPase };
  }
  return enFila(async () => {
    const registros = (await leer("registros", [])).filter(
      (r) => !(r.dispositivo === dispositivo && r.pass_type === passType && r.serial === serial),
    );
    await escribir("registros", registros);
    if (!registros.some((r) => r.dispositivo === dispositivo)) {
      const { [dispositivo]: _borrado, ...resto } = await leer("dispositivos", {});
      await escribir("dispositivos", resto);
    }
    return { ultimo: !registros.some((r) => r.serial === serial) };
  });
}

/**
 * Los Pass Type ID con que esta tarjeta está metida en algún iPhone (sin los
 * canales "web" y "google"). Lo pregunta la descarga del .pkpass: si se firma
 * con otro, el iPhone lo toma por un pase distinto y el cliente acaba con dos.
 * @returns {Promise<string[]>}
 */
export async function tiposDePaseInstalados(serial) {
  const deApple = (t) => t && t !== "web" && t !== "google";
  if (hasSupabase()) {
    const data = sinError(
      await supa().from("registros").select("pass_type").eq("serial", serial),
      "leer pases instalados",
    );
    return [...new Set((data || []).map((r) => r.pass_type).filter(deApple))];
  }
  const registros = await enFila(() => leer("registros", []));
  return [...new Set(registros.filter((r) => r.serial === serial).map((r) => r.pass_type).filter(deApple))];
}

/**
 * En qué dispositivos está registrada esta tarjeta ahora mismo, de cualquier
 * canal (iPhone, navegador de Android, Google). Lo pregunta la fusión de
 * lib/unaTarjeta.js: una tarjeta viva en otro teléfono no se fusiona.
 * @returns {Promise<string[]>}
 */
export async function dispositivosDeTarjeta(serial) {
  if (hasSupabase()) {
    const data = sinError(
      await supa().from("registros").select("dispositivo").eq("serial", serial),
      "leer dispositivos de la tarjeta",
    );
    return [...new Set((data || []).map((r) => r.dispositivo))];
  }
  const registros = await enFila(() => leer("registros", []));
  return [...new Set(registros.filter((r) => r.serial === serial).map((r) => r.dispositivo))];
}

/**
 * Pases registrados en un dispositivo, con su fecha de actualización.
 * @returns {Promise<{serial:string, actualizado:string}[]>}
 */
export async function pasesDeDispositivo({ dispositivo, passType }) {
  if (hasSupabase()) {
    const data = sinError(
      await supa().from("registros").select("serial, clientes(actualizado)")
        .eq("dispositivo", dispositivo).eq("pass_type", passType),
      "leer pases del dispositivo",
    );
    return (data || [])
      .filter((r) => r.clientes)
      .map((r) => ({ serial: r.serial, actualizado: r.clientes.actualizado }));
  }
  const [registros, clientes] = await enFila(() => Promise.all([leer("registros", []), leer("clientes", {})]));
  return registros
    .filter((r) => r.dispositivo === dispositivo && r.pass_type === passType && clientes[r.serial])
    .map((r) => ({ serial: r.serial, actualizado: clientes[r.serial].actualizado }));
}

/**
 * A quién avisar: cada registro con el token de su dispositivo. Filtra por
 * seriales concretos, por negocio y por tipo de pase.
 *
 * `passType` separa los canales que comparten estas tablas: el Pass Type ID de
 * Apple (iPhone), "web" (avisos del navegador en Android) y "google" (Google
 * Wallet). Sin él salen todos, que es lo que quiere el CRM ("¿a quién le llega
 * algo?") y nunca lo que quiere un envío.
 *
 * @param {{seriales?: string[], negocio?: string, passType?: string}} filtro
 * @returns {Promise<{serial:string, dispositivo:string, token:string}[]>}
 */
export async function destinosDeAviso({ seriales, negocio, passType }) {
  if (hasSupabase()) {
    // A páginas: sin ellas, un aviso a toda la tienda se quedaba en los mil primeros teléfonos.
    const consulta = (lote) => porPaginas(() => {
      let q = supa().from("registros").select("serial, dispositivo, dispositivos(push_token)");
      if (lote) q = q.in("serial", lote);
      if (negocio) q = q.eq("negocio", negocio);
      if (passType) q = q.eq("pass_type", passType);
      return q.order("serial").order("dispositivo").order("pass_type");
    }, "leer push tokens");
    const filas = [];
    if (seriales) for (const lote of enLotes(seriales)) filas.push(...await consulta(lote));
    else filas.push(...await consulta(null));
    return filas
      .map((r) => ({ serial: r.serial, dispositivo: r.dispositivo, token: r.dispositivos?.push_token }))
      .filter((d) => d.token);
  }
  const [registros, dispositivos] = await enFila(() => Promise.all([leer("registros", []), leer("dispositivos", {})]));
  return registros
    .filter((r) => (!seriales || seriales.includes(r.serial)) && (!negocio || r.negocio === negocio))
    .filter((r) => !passType || r.pass_type === passType)
    .map((r) => ({ serial: r.serial, dispositivo: r.dispositivo, token: dispositivos[r.dispositivo]?.push_token }))
    .filter((d) => d.token);
}

/**
 * Push tokens (únicos) a avisar. Filtra por seriales concretos, negocio y tipo.
 * @param {{seriales?: string[], negocio?: string, passType?: string}} filtro
 * @returns {Promise<string[]>}
 */
export async function pushTokens(filtro) {
  return [...new Set((await destinosDeAviso(filtro)).map((d) => d.token))];
}

/** Borra dispositivos cuyo token Apple ya no acepta (410 / BadDeviceToken). */
export async function borrarDispositivosPorToken(tokens) {
  if (!tokens.length) return;
  if (hasSupabase()) {
    // registros se borra en cascada (FK on delete cascade).
    sinError(await supa().from("dispositivos").delete().in("push_token", tokens), "borrar dispositivos");
    return;
  }
  return enFila(async () => {
    const dispositivos = await leer("dispositivos", {});
    const muertos = Object.keys(dispositivos).filter((id) => tokens.includes(dispositivos[id].push_token));
    await escribir("dispositivos", Object.fromEntries(
      Object.entries(dispositivos).filter(([id]) => !muertos.includes(id)),
    ));
    const registros = await leer("registros", []);
    await escribir("registros", registros.filter((r) => !muertos.includes(r.dispositivo)));
  });
}

/**
 * Borra dispositivos por su id (y sus registros, en cascada). Es lo que usan los
 * avisos del navegador: su token es la suscripción en JSON, con comillas, y un
 * `in (...)` por token no sobrevive a eso. El id (`web-<hex>`) sí.
 */
export async function borrarDispositivos(ids) {
  if (!ids.length) return;
  if (hasSupabase()) {
    for (const lote of enLotes(ids)) {
      sinError(await supa().from("dispositivos").delete().in("id", lote), "borrar dispositivos por id");
    }
    return;
  }
  return enFila(async () => {
    const fuera = new Set(ids);
    const dispositivos = await leer("dispositivos", {});
    await escribir("dispositivos", Object.fromEntries(Object.entries(dispositivos).filter(([id]) => !fuera.has(id))));
    const registros = await leer("registros", []);
    await escribir("registros", registros.filter((r) => !fuera.has(r.dispositivo)));
  });
}

// ============================ ACCESOS (ver claves.js) ============================
// Contraseña de cada usuario de tienda (`nube` = manager, `nube-caja` = caja),
// como hash. Sin fila, el login cae a la variable de entorno de siempre.

const COLUMNAS_ACCESO = "usuario, negocio, rol, hash, actualizado, login";

/** @returns {Promise<{usuario:string, negocio:string, rol:string, hash:string, actualizado:string, login:string|null}|null>} */
export async function getAcceso(usuario) {
  if (hasSupabase()) {
    return sinError(
      await supa().from("accesos").select(COLUMNAS_ACCESO).eq("usuario", usuario).maybeSingle(),
      "leer acceso",
    ) ?? null;
  }
  return (await enFila(() => leer("accesos", {})))[usuario] ?? null;
}

/**
 * La fila de quien entra con ese nombre: el correo del dueño o el usuario que
 * eligió la caja (lib/accesos.js). `login` ya viene en minúsculas.
 */
export async function getAccesoPorLogin(login) {
  if (!login) return null;
  if (hasSupabase()) {
    return sinError(
      await supa().from("accesos").select(COLUMNAS_ACCESO).eq("login", login).maybeSingle(),
      "leer acceso por login",
    ) ?? null;
  }
  const todos = await enFila(() => leer("accesos", {}));
  return Object.values(todos).find((a) => a.login === login) ?? null;
}

/**
 * Las contraseñas de una tienda: cuándo se puso cada una y su hash (de él sale si
 * la eligió el dueño, lib/claves.js). Para el servidor: al navegador va lo que
 * saca `estadoAccesos` (lib/accesos.js), nunca esto.
 */
export async function accesosDeNegocio(negocio) {
  if (hasSupabase()) {
    return sinError(
      await supa().from("accesos").select("usuario, rol, hash, actualizado, login").eq("negocio", negocio),
      "leer accesos",
    ) || [];
  }
  const todos = await enFila(() => leer("accesos", {}));
  return Object.values(todos).filter((a) => a.negocio === negocio).map(({ usuario, rol, hash, actualizado, login = null }) => ({ usuario, rol, hash, actualizado, login }));
}

/**
 * Guarda la contraseña de un usuario de tienda. `login` (con qué nombre entra) solo
 * se toca si viene: cambiar la contraseña de la caja desde Ajustes no le quita el
 * usuario que eligió. Un `login` que ya es de otra fila choca con el índice único:
 * quien llama lo comprueba antes (lib/accesos.js).
 */
export async function guardarAcceso({ usuario, negocio, rol, hash, login }) {
  const fila = { usuario, negocio, rol, hash, actualizado: ahoraISO(), ...(login !== undefined ? { login } : {}) };
  if (hasSupabase()) {
    sinError(await supa().from("accesos").upsert(fila, { onConflict: "usuario" }), "guardar acceso");
    return;
  }
  return enFila(async () => {
    const todos = await leer("accesos", {});
    if (fila.login && Object.values(todos).some((a) => a.login === fila.login && a.usuario !== usuario)) {
      throw new Error("Ese nombre de acceso ya es de otro usuario");
    }
    await escribir("accesos", { ...todos, [usuario]: { ...todos[usuario], ...fila } });
  });
}

// ============================ INVITACIONES (ver invitaciones.js) ============================
// Un enlace por tienda para que su dueño elija sus contraseñas (`alcance` "alta":
// las dos) o solo la suya ("manager": la caja no se toca). Se guarda la huella
// del token, no el token: quien lea la tabla no puede usar el enlace.

/** Guarda la invitación nueva y anula las anteriores sin usar de esa tienda (del alcance que sean): solo vale el último enlace. */
export async function crearInvitacion({ huella, negocio, caduca, alcance = "alta" }) {
  const fila = { huella, negocio, caduca, alcance, creado: ahoraISO(), usada: null };
  if (hasSupabase()) {
    const db = supa();
    sinError(await db.from("invitaciones").delete().eq("negocio", negocio).is("usada", null), "anular invitaciones");
    sinError(await db.from("invitaciones").insert(fila), "crear invitación");
    return;
  }
  return enFila(async () => {
    const todas = await leer("invitaciones", {});
    const quedan = Object.fromEntries(Object.entries(todas).filter(([, i]) => i.negocio !== negocio || i.usada));
    await escribir("invitaciones", { ...quedan, [huella]: fila });
  });
}

/** @returns {Promise<{huella:string, negocio:string, caduca:string, alcance:string, creado:string, usada:string|null}|null>} */
export async function getInvitacion(huella) {
  const fila = hasSupabase()
    ? sinError(
        await supa().from("invitaciones").select("huella, negocio, caduca, alcance, creado, usada").eq("huella", huella).maybeSingle(),
        "leer invitación",
      )
    : (await enFila(() => leer("invitaciones", {})))[huella];
  // Las de antes de la columna son de alta: pedían las dos contraseñas.
  return fila ? { ...fila, alcance: fila.alcance || "alta" } : null;
}

/**
 * Las invitaciones de una tienda, las más nuevas primero, sin la huella: es para
 * decirle al admin si hay un enlace pendiente, no para usarlo.
 * @returns {Promise<{caduca:string, creado:string, usada:string|null}[]>}
 */
export async function invitacionesDeNegocio(negocio) {
  if (hasSupabase()) {
    return sinError(
      await supa().from("invitaciones").select("caduca, creado, usada").eq("negocio", negocio).order("creado", { ascending: false }),
      "listar invitaciones",
    ) || [];
  }
  const todas = await enFila(() => leer("invitaciones", {}));
  return Object.values(todas)
    .filter((i) => i.negocio === negocio)
    .map(({ caduca, creado, usada }) => ({ caduca, creado, usada }))
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

/**
 * Lo contrario de gastar: el enlace vuelve a valer. Solo para cuando se gastó y
 * guardar las contraseñas falló justo después (lib/invitaciones.js): sin esto el
 * dueño se quedaba con el enlace gastado y sin contraseñas.
 */
export async function reabrirInvitacion(huella) {
  if (hasSupabase()) {
    sinError(await supa().from("invitaciones").update({ usada: null }).eq("huella", huella), "reabrir invitación");
    return;
  }
  return enFila(async () => {
    const todas = await leer("invitaciones", {});
    if (!todas[huella]) return;
    await escribir("invitaciones", { ...todas, [huella]: { ...todas[huella], usada: null } });
  });
}

/**
 * Gasta la invitación. Condicional (solo si seguía sin usar): con dos pestañas
 * a la vez, solo una fija las contraseñas.
 * @returns {Promise<boolean>} true si era la primera vez
 */
export async function gastarInvitacion(huella) {
  const ts = ahoraISO();
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("invitaciones").update({ usada: ts }).eq("huella", huella).is("usada", null).select("huella"),
      "gastar invitación",
    );
    return Boolean(filas?.length);
  }
  return enFila(async () => {
    const todas = await leer("invitaciones", {});
    if (!todas[huella] || todas[huella].usada) return false;
    await escribir("invitaciones", { ...todas, [huella]: { ...todas[huella], usada: ts } });
    return true;
  });
}

// ============================ TUTORIALES VISTOS ============================
// Qué recorridos de bienvenida ha visto cada usuario (`nube`, `nube-caja`,
// `admin`). En la base y no en el navegador: la caja cambia de móvil y el
// dueño entra desde el ordenador y desde el teléfono.

/** @returns {Promise<string[]>} claves de los recorridos que ya vio */
export const tutorialesVistos = async (usuario) => (await tutorialesConFecha(usuario)).map((t) => t.recorrido);

/** Lo mismo con cuándo: el destello de una novedad se va a los días de haberla visto (lib/novedades.js). @returns {Promise<{recorrido: string, visto: string}[]>} */
export async function tutorialesConFecha(usuario) {
  if (hasSupabase()) {
    const filas = sinError(await supa().from("tutoriales").select("recorrido, visto").eq("usuario", usuario), "leer tutoriales");
    return (filas || []).map((f) => ({ recorrido: f.recorrido, visto: f.visto }));
  }
  const todos = await enFila(() => leer("tutoriales", {}));
  return Object.values(todos).filter((t) => t.usuario === usuario).map((t) => ({ recorrido: t.recorrido, visto: t.visto }));
}

export async function marcarTutorial({ usuario, negocio, recorrido }) {
  const fila = { usuario, negocio, recorrido, visto: ahoraISO() };
  if (hasSupabase()) {
    sinError(await supa().from("tutoriales").upsert(fila, { onConflict: "usuario,recorrido" }), "marcar tutorial");
    return;
  }
  return enFila(async () => {
    const todos = await leer("tutoriales", {});
    await escribir("tutoriales", { ...todos, [`${usuario}|${recorrido}`]: fila });
  });
}

// ================= UNA TARJETA POR TELÉFONO (ver unaTarjeta.js) =================
// Qué tarjeta tiene (o TUVO) cada iPhone en cada tienda. A diferencia de
// `registros`, no se borra cuando el cliente quita el pase: es justo lo que
// hace falta recordar para devolverle sus sellos cuando lo vuelva a añadir.

/** Serial de la tarjeta de este iPhone en esta tienda, o null. */
export async function tarjetaDeDispositivo({ dispositivo, negocio }) {
  if (hasSupabase()) {
    const fila = sinError(
      await supa().from("tarjetas_de_dispositivo").select("serial")
        .eq("dispositivo", dispositivo).eq("negocio", negocio).maybeSingle(),
      "leer tarjeta del dispositivo",
    );
    return fila?.serial ?? null;
  }
  const tarjetas = await enFila(() => leer("tarjetas_de_dispositivo", {}));
  return tarjetas[`${dispositivo}|${negocio}`]?.serial ?? null;
}

export async function apuntarTarjetaDeDispositivo({ dispositivo, negocio, serial }) {
  const fila = { dispositivo, negocio, serial, visto: ahoraISO() };
  if (hasSupabase()) {
    sinError(
      await supa().from("tarjetas_de_dispositivo").upsert(fila, { onConflict: "dispositivo,negocio" }),
      "apuntar tarjeta del dispositivo",
    );
    return;
  }
  return enFila(async () => {
    const tarjetas = await leer("tarjetas_de_dispositivo", {});
    await escribir("tarjetas_de_dispositivo", { ...tarjetas, [`${dispositivo}|${negocio}`]: fila });
  });
}

/**
 * Pasa la tarjeta `viejo` a `nuevo`: `nuevo` se queda con `campos` (ver
 * `fusionar()`) y el historial; `viejo` queda anulada, a cero y apuntando a
 * `nuevo`. Los códigos cortos se intercambian: la nueva conserva el que la
 * caja ya conocía y ninguno se repite dentro de la tienda.
 *
 * Primero se RECLAMA la vieja con un guardado condicional (sigue sin fusionar y
 * con el mismo saldo): si dos registros llegan a la vez, o una caja le pone un
 * sello justo ahora, solo uno gana y no se pierde ni se duplica nada. La nueva, igual:
 * es la que el cliente tiene en la mano, y la caja puede estar sellándola.
 *
 * @returns {Promise<boolean>} true si se fusionó
 */
export async function fusionarClientes(viejo, nuevo, campos) {
  const ts = ahoraISO();
  // Los datos personales se van con la tarjeta nueva: en la anulada no queda nada.
  const anulada = { fusionado_en: nuevo.serial, codigo: nuevo.codigo, actualizado: ts, mensaje: null, nombre: null, nota: null, programa: null };
  for (const k of SALDO) anulada[k] = 0;
  const patch = { actualizado: ts };
  for (const k of [...SALDO, "codigo", "visitas", "ultima_visita", "instalado", "origen", "creado", "promos_no"]) {
    if (k in campos) patch[k] = campos[k];
  }
  for (const k of PERSONALES) patch[k] = cifrarCampo(nuevo.serial, k, campos[k] ?? null);
  // Los tipos nuevos (lib/tipos): lo que llevaban las dos, junto. La revisión de la nueva
  // sube, y la vieja solo se reclama si nadie le ha movido el saldo desde que se leyó.
  if (campos.programa) Object.assign(patch, { programa: campos.programa, programa_v: (nuevo.programa_v || 0) + 1 });

  if (hasSupabase()) {
    const db = supa();
    let q = db.from("clientes").update(anulada).eq("serial", viejo.serial).is("fusionado_en", null).eq("programa_v", viejo.programa_v || 0);
    for (const k of SALDO) q = q.eq(k, viejo[k] || 0);
    const reclamada = sinError(await q.select("serial, ultima_reserva_promo"), "anular tarjeta fusionada");
    if (!reclamada?.length) return false;
    // Cuándo se le mandó lo último: la pausa entre avisos es de la persona, no de la tarjeta.
    if (reclamada[0].ultima_reserva_promo) patch.ultima_reserva_promo = reclamada[0].ultima_reserva_promo;
    // La vieja ya está a cero: si la nueva no se puede guardar, sus sellos se perderían. Se deja como estaba.
    const devolverVieja = async () => {
      const deshacer = { fusionado_en: null, codigo: viejo.codigo, actualizado: ts, mensaje: viejo.mensaje ?? null, programa: viejo.programa ?? null };
      for (const k of SALDO) deshacer[k] = viejo[k] || 0;
      for (const k of PERSONALES) deshacer[k] = cifrarCampo(viejo.serial, k, viejo[k] ?? null);
      await db.from("clientes").update(deshacer).eq("serial", viejo.serial);
    };
    let puesta;
    try {
      // Solo si nadie le ha movido el saldo a la nueva desde que se leyó: una recarga hecha justo
      // ahora se perdería debajo (quien llama vuelve a leer y lo intenta otra vez).
      let p = db.from("clientes").update(patch).eq("serial", nuevo.serial).eq("programa_v", nuevo.programa_v || 0);
      for (const k of SALDO) p = p.eq(k, nuevo[k] || 0);
      puesta = sinError(await p.select("serial"), "fusionar tarjeta");
    } catch (e) { await devolverVieja(); throw e; }
    if (!puesta?.length) { await devolverVieja(); return false; }
    sinError(await db.from("eventos").update({ serial: nuevo.serial }).eq("serial", viejo.serial), "mover historial");
    sinError(await db.from("movimientos").update({ serial: nuevo.serial }).eq("serial", viejo.serial), "mover el libro");
    return true;
  }
  return enFila(async () => {
    const all = await leer("clientes", {});
    const v = all[viejo.serial];
    if (v?.ultima_reserva_promo) patch.ultima_reserva_promo = v.ultima_reserva_promo;
    const movida = (guardada, leida) => (guardada.programa_v || 0) !== (leida.programa_v || 0) || SALDO.some((k) => (guardada[k] || 0) !== (leida[k] || 0));
    if (!v || v.fusionado_en || !all[nuevo.serial] || movida(v, viejo) || movida(all[nuevo.serial], nuevo)) return false;
    await escribir("clientes", {
      ...all,
      [viejo.serial]: { ...v, ...anulada },
      [nuevo.serial]: { ...all[nuevo.serial], ...patch },
    });
    const eventos = await leer("eventos", []);
    await escribir("eventos", eventos.map((e) => (e.serial === viejo.serial ? { ...e, serial: nuevo.serial } : e)));
    const libro = await leer("movimientos", []);
    if (libro.some((m) => m.serial === viejo.serial)) await escribir("movimientos", libro.map((m) => (m.serial === viejo.serial ? { ...m, serial: nuevo.serial } : m)));
    return true;
  });
}

// ============================ INVITA A UN AMIGO ============================
// Una fila por tarjeta sacada con la invitación de otra (lib/amigosServidor.js): `serial` es la
// del amigo; `de`, la de quien invitó. `puntos` es lo que se les prometió ese día: si la tienda lo
// cambia luego, lo prometido no cambia. `contado`, cuándo vino por primera vez; `puntos_de`, lo
// que se le dio a quien invitó (0 si ya había llegado a su tope o ya no estaba).
//
// Si el amigo borra su tarjeta, la fila ya contada se queda sin decir de quién era (`serial` null):
// si cayera con ella, borrar la tarjeta y sacar otra le devolvería a quien invita un hueco de su tope.
//
// Si la tabla aún no existe en la base (el código llegó antes que supabase/schema.sql), nadie ha
// invitado a nadie: se lee vacía y no se cae ni un punto en la caja.
const SIN_TABLA = ["42P01", "PGRST205"];
const siHayAmigos = (r, contexto, vacio) => (SIN_TABLA.includes(r.error?.code) ? vacio : sinError(r, contexto));
const tablaAmigos = () => supa().from("amigos");
/** Lo mismo en ficheros: `cambiar` recibe todas y devuelve cómo quedan (o null si no cambia nada). */
const enAmigos = (cambiar) => enFila(async () => {
  const quedan = cambiar(await leer("amigos", []));
  if (quedan) await escribir("amigos", quedan);
  return Boolean(quedan);
});
const leerAmigos = () => enFila(() => leer("amigos", []));

/** ¿Está la tabla? Antes de dejar que una tienda lo encienda. */
export async function hayTablaAmigos() {
  return !hasSupabase() || siHayAmigos(await tablaAmigos().select("serial").limit(0), "mirar la tabla de amigos", null) !== null;
}

/** La invitación con que se sacó esta tarjeta, o null. */
export async function getAmigo(serial) {
  if (hasSupabase()) return siHayAmigos(await tablaAmigos().select("*").eq("serial", serial).maybeSingle(), "leer la invitación", null);
  return (await leerAmigos()).find((a) => a.serial === serial) ?? null;
}

/** Apunta que `serial` se sacó con la invitación de `de`. @returns {Promise<boolean>} */
export async function apuntarAmigo({ serial, negocio, de, puntos }) {
  const fila = { serial, negocio, de, puntos, creado: ahoraISO(), contado: null, puntos_de: 0 };
  if (hasSupabase()) return siHayAmigos(await tablaAmigos().insert(fila).select("serial"), "apuntar la invitación", null) !== null;
  return enAmigos((all) => [...all.filter((a) => a.serial !== serial), fila]);
}

/** Cambia la fila de `serial` solo si está (o no está) ya contada, y dice si la cambió ESTA llamada. */
async function cambiarAmigo(serial, patch, { contada }) {
  if (hasSupabase()) {
    const q = tablaAmigos().update(patch).eq("serial", serial);
    const filas = siHayAmigos(await (contada ? q.not("contado", "is", null) : q.is("contado", null)).select("serial"), "guardar la invitación", []);
    return filas.length > 0;
  }
  const es = (a) => a.serial === serial && Boolean(a.contado) === contada;
  return enAmigos((all) => (all.some(es) ? all.map((a) => (es(a) ? { ...a, ...patch } : a)) : null));
}

/** Ha venido por primera vez. Una sola llamada se lo lleva: dos cajas a la vez no lo premian dos veces. */
export const contarAmigo = (serial, puntosDe) => cambiarAmigo(serial, { contado: ahoraISO(), puntos_de: puntosDe }, { contada: false });
/** Esa visita no pasó («Deshacer cambios»): la próxima volverá a ser la primera. */
export const descontarAmigo = (serial) => cambiarAmigo(serial, { contado: null, puntos_de: 0 }, { contada: true });

/** Cuántos amigos se le han premiado ya a quien invita. */
export async function amigosPremiados(de) {
  if (hasSupabase()) return siHayAmigos(await tablaAmigos().select("de", { count: "exact" }).eq("de", de).gt("puntos_de", 0).limit(1), "contar sus amigos", 0);
  return (await leerAmigos()).filter((a) => a.de === de && a.puntos_de > 0).length;
}

/** Los puntos que le han traído sus amigos a quien invita desde `desde` (ISO). */
export async function puntosDeAmigos(de, desde) {
  const filas = hasSupabase()
    ? siHayAmigos(await tablaAmigos().select("puntos_de").eq("de", de).gte("contado", desde), "leer los puntos de sus amigos", [])
    : (await leerAmigos()).filter((a) => a.de === de && a.contado && a.contado >= desde);
  return filas.reduce((s, a) => s + (a.puntos_de || 0), 0);
}

/** Cuántos clientes nuevos han venido con una invitación, en toda la tienda. */
export async function amigosDeTienda(negocio) {
  if (hasSupabase()) return siHayAmigos(await tablaAmigos().select("negocio", { count: "exact" }).eq("negocio", negocio).not("contado", "is", null).limit(1), "contar los amigos de la tienda", 0);
  return (await leerAmigos()).filter((a) => a.negocio === negocio && a.contado).length;
}

/** Quita las invitaciones sin contar de estas tarjetas: no eran de alguien nuevo, o ya no están. */
export async function quitarAmigos(seriales) {
  if (hasSupabase()) {
    siHayAmigos(await tablaAmigos().delete().in("serial", seriales).is("contado", null), "quitar la invitación", null);
    return;
  }
  await enAmigos((all) => all.filter((a) => a.contado || !seriales.includes(a.serial)));
}

/**
 * La tarjeta `viejo` se ha pasado a `nuevo` (lib/unaTarjeta.js): lo que invitó una lo invitó la
 * otra. Nadie se invita a sí mismo, así que la que las unía a las dos se quita antes.
 */
export async function pasarAmigos(viejo, nuevo) {
  if (hasSupabase()) {
    siHayAmigos(await tablaAmigos().delete().eq("serial", nuevo).eq("de", viejo).is("contado", null), "quitar la invitación a sí mismo", null);
    siHayAmigos(await tablaAmigos().update({ de: nuevo }).eq("de", viejo), "pasar sus invitaciones", null);
    return;
  }
  await enAmigos((all) => all.filter((a) => !(a.serial === nuevo && a.de === viejo && !a.contado)).map((a) => (a.de === viejo ? { ...a, de: nuevo } : a)));
}

// ============================ INTENTOS (límites de uso) ============================
// Contadores con ventana temporal para frenar abusos (lib/limitador.js):
// PINs fallidos ("login:nube:<huella>"), emisiones de pases ("tap:<huella>")...
// La huella sale de la IP, pero no es la IP (ver limitador.js).
//
// Nada cuenta más de un día atrás: lo de antes se borra al apuntar uno nuevo.
// Así la tabla no crece sin fin y no se guarda rastro de nadie más de lo necesario.
// Contra la base, como mucho una vez cada PODA_CADA_MS por función: borrar en cada
// apunte era una petición de más en cada tap, y casi siempre no había nada que borrar.
const RETENCION_INTENTOS_MS = 24 * 60 * 60 * 1000;
const PODA_CADA_MS = 15 * 60 * 1000;
let ultimaPoda = 0;

export async function registrarIntento(clave) {
  const limite = Date.now() - RETENCION_INTENTOS_MS;
  if (hasSupabase()) {
    const db = supa();
    if (Math.abs(Date.now() - ultimaPoda) >= PODA_CADA_MS) {
      sinError(await db.from("intentos").delete().lt("ts", new Date(limite).toISOString()), "limpiar intentos");
      ultimaPoda = Date.now();
    }
    sinError(await db.from("intentos").insert({ clave }), "registrar intento");
    return;
  }
  return enFila(async () => {
    const all = await leer("intentos", []);
    await escribir("intentos", [...all.filter((i) => Date.parse(i.ts) > limite), { clave, ts: ahoraISO() }]);
  });
}

/**
 * Cuándo se apuntó por última vez `clave` (ISO), o null. El reloj de los avisos
 * automáticos deja aquí su latido: así la pantalla sabe si está en marcha.
 */
export async function ultimoIntento(clave) {
  if (hasSupabase()) {
    const fila = sinError(
      await supa().from("intentos").select("ts").eq("clave", clave).order("ts", { ascending: false }).limit(1).maybeSingle(),
      "leer último intento",
    );
    return fila?.ts ?? null;
  }
  const all = await enFila(() => leer("intentos", []));
  return all.filter((i) => i.clave === clave).map((i) => i.ts).sort().at(-1) ?? null;
}

/** Intentos de cualquier clave que empiece por `prefijo` ("login:"): las alertas. */
export async function contarIntentosPorPrefijo(prefijo, desdeMs) {
  if (hasSupabase()) {
    return sinError(
      await supa().from("intentos").select("clave", { count: "exact", head: true })
        .like("clave", `${prefijo}%`).gt("ts", new Date(desdeMs).toISOString()),
      "contar intentos por prefijo",
    ) || 0;
  }
  const all = await enFila(() => leer("intentos", []));
  return all.filter((i) => i.clave.startsWith(prefijo) && Date.parse(i.ts) > desdeMs).length;
}

export async function contarIntentos(clave, desdeMs) {
  if (hasSupabase()) {
    return sinError(
      await supa().from("intentos").select("clave", { count: "exact", head: true })
        .eq("clave", clave).gt("ts", new Date(desdeMs).toISOString()),
      "contar intentos",
    ) || 0;
  }
  const all = await enFila(() => leer("intentos", []));
  return all.filter((i) => i.clave === clave && Date.parse(i.ts) > desdeMs).length;
}

// ============================ CONECTOR DE CLAUDE (ver conector/oauth.js) ============================
// `conector_conexiones`: cada vez que un dueño deja entrar a Claude en su tienda.
// `conector_claves`: lo que se enseña una vez y se guarda solo como huella (sha256): los códigos de
// entrada, los tokens y las confirmaciones de los avisos. Todo caduca, y lo caducado se borra en la
// pasada diaria. Las dos tablas caen con su tienda.

const CAMPOS_CONEXION = "id, negocio, usuario, cliente, destino, recurso, creado, caduca, usado, revocado";
const CAMPOS_CLAVE = "huella, tipo, negocio, conexion, datos, creado, caduca, usado";

export async function crearConexionConector(fila) {
  const entera = { usado: null, revocado: null, ...fila };
  if (hasSupabase()) {
    sinError(await supa().from("conector_conexiones").insert(entera), "crear conexión de Claude");
    return;
  }
  return enFila(async () => {
    await escribir("conector_conexiones", { ...(await leer("conector_conexiones", {})), [entera.id]: entera });
  });
}

/** @returns {Promise<{id:string, negocio:string, usuario:string, cliente:string, destino:string, recurso:string, creado:string, caduca:string, usado:string|null, revocado:string|null}|null>} */
export async function getConexionConector(id) {
  if (hasSupabase()) {
    return sinError(await supa().from("conector_conexiones").select(CAMPOS_CONEXION).eq("id", id).maybeSingle(), "leer conexión de Claude") ?? null;
  }
  return (await enFila(() => leer("conector_conexiones", {})))[id] ?? null;
}

/** Las de una tienda que nadie ha cortado ni han caducado, la más nueva primero. */
export async function listConexionesConector(negocio, ahora = Date.now()) {
  const iso = new Date(ahora).toISOString();
  if (hasSupabase()) {
    return sinError(
      await supa().from("conector_conexiones").select(CAMPOS_CONEXION).eq("negocio", negocio).is("revocado", null).gt("caduca", iso).order("creado", { ascending: false }).limit(100),
      "listar conexiones de Claude",
    ) || [];
  }
  const todas = Object.values(await enFila(() => leer("conector_conexiones", {})));
  return todas.filter((c) => c.negocio === negocio && !c.revocado && Date.parse(c.caduca) > ahora).sort((a, b) => b.creado.localeCompare(a.creado));
}

/** Cambia `usado` o `revocado` de unas conexiones. */
export async function marcarConexionesConector(ids, cambios) {
  if (!ids.length) return;
  if (hasSupabase()) {
    sinError(await supa().from("conector_conexiones").update(cambios).in("id", ids), "marcar conexión de Claude");
    return;
  }
  return enFila(async () => {
    const todas = await leer("conector_conexiones", {});
    for (const id of ids) if (todas[id]) todas[id] = { ...todas[id], ...cambios };
    await escribir("conector_conexiones", todas);
  });
}

/** Guarda unas claves (ya como huella). Todas o ninguna: un token sin el otro no sirve. */
export async function crearClavesConector(filas) {
  const enteras = filas.map((f) => ({ conexion: null, datos: {}, usado: null, ...f }));
  if (hasSupabase()) {
    sinError(await supa().from("conector_claves").insert(enteras), "guardar claves del conector");
    return;
  }
  return enFila(async () => {
    await escribir("conector_claves", { ...(await leer("conector_claves", {})), ...Object.fromEntries(enteras.map((f) => [f.huella, f])) });
  });
}

export async function getClaveConector(huella) {
  if (hasSupabase()) {
    return sinError(await supa().from("conector_claves").select(CAMPOS_CLAVE).eq("huella", huella).maybeSingle(), "leer clave del conector") ?? null;
  }
  return (await enFila(() => leer("conector_claves", {})))[huella] ?? null;
}

/**
 * Gasta una clave de un solo uso. Condicional, como `gastarInvitacion`: con dos peticiones
 * a la vez, solo una se queda con ella.
 * @returns {Promise<boolean>} true si era la primera vez
 */
export async function gastarClaveConector(huella) {
  const usado = ahoraISO();
  if (hasSupabase()) {
    const filas = sinError(
      await supa().from("conector_claves").update({ usado }).eq("huella", huella).is("usado", null).select("huella"),
      "gastar clave del conector",
    );
    return Boolean(filas?.length);
  }
  return enFila(async () => {
    const todas = await leer("conector_claves", {});
    if (!todas[huella] || todas[huella].usado) return false;
    await escribir("conector_claves", { ...todas, [huella]: { ...todas[huella], usado } });
    return true;
  });
}

/** Borra lo que caducó antes de `antesDe` (ISO). @returns {Promise<number>} cuántas filas */
export async function vaciarConector({ antesDe }) {
  if (hasSupabase()) {
    let borradas = 0;
    for (const tabla of ["conector_claves", "conector_conexiones"]) {
      borradas += sinError(await supa().from(tabla).delete({ count: "exact" }).lt("caduca", antesDe), `vaciar ${tabla}`) ?? 0;
    }
    return borradas;
  }
  return enFila(async () => {
    let borradas = 0;
    for (const tabla of ["conector_claves", "conector_conexiones"]) {
      const todas = Object.entries(await leer(tabla, {}));
      const quedan = todas.filter(([, f]) => f.caduca >= antesDe);
      borradas += todas.length - quedan.length;
      if (quedan.length < todas.length) await escribir(tabla, Object.fromEntries(quedan));
    }
    return borradas;
  });
}
