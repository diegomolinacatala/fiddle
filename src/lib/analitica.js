// ============================================================================
// LO QUE PASA EN LA WEB DE FIDDLE (/home, la demo, /alta)
// ----------------------------------------------------------------------------
// Nuestra propia cuenta de visitas, sin Google Analytics ni nada de fuera (01-12-2026,
// lo pidió Víctor): qué páginas se ven, qué se toca, de dónde llegan (`?ref=`) y
// cuántos acaban dejando su contacto o dándose de alta.
//
// Sin cookies ni nada guardado en el móvil del que mira (salvo el `ref` con que llegó,
// en esa pestaña y DIAS_REF días en el dispositivo, para atribuirle el alta), y sin IP: cada visitante es
// una huella del día (IP + navegador + fecha + secreto) que cambia a medianoche y no
// se puede deshacer. Así cuenta «personas distintas hoy» sin poder seguir a nadie.
//
// NUESTROS móviles y ordenadores no cuentan: el que entra en /admin queda marcado
// (localStorage `fiddle:yo`, lo pone el navegador), y cualquier otro se marca con
// `?yo=1` (y se desmarca con `?yo=0`). El servidor, además, ignora lo que llega con
// la sesión del admin.
//
// Pura: la usan el navegador (Analitica.js), la ruta (/api/web) y el admin.
// ============================================================================

/**
 * Lo que se apunta. `meta` es un objetivo cumplido (`alta` o `interesado`); `paso`, un
 * paso de la demo al que se llegó («3. Puntos»), para ver dónde se queda la gente.
 */
export const TIPOS = ["vista", "clic", "meta", "paso"];
export const METAS = ["alta", "interesado"];

/** La clave de localStorage que dice «este dispositivo es nuestro». */
export const CLAVE_YO = "fiddle:yo";
/** La clave de sessionStorage con el `ref` con que llegó esta pestaña. */
export const CLAVE_REF = "fiddle:ref";

/**
 * La de localStorage con el último `ref` con que llegó este dispositivo (10-12-2026, lo
 * pidió Víctor). Con solo la pestaña, quien veía un reel, se iba y volvía otro día
 * tecleando fiddle.es se daba de alta «sin ref». Se guarda solo el `ref` y hasta cuándo:
 * nada que diga quién es. Gana el último enlace: es el que le trajo esa vez.
 */
export const CLAVE_REF_RECORDADO = "fiddle:ref-recordado";
export const DIAS_REF = 30;

/** Lo que se guarda en localStorage para recordar `ref`. */
export const textoRefRecordado = (ref, ahora = Date.now()) =>
  JSON.stringify({ ref, hasta: ahora + DIAS_REF * 86_400_000 });

/** El `ref` recordado, o null si no hay, no vale o ya pasó su plazo. */
export function leerRefRecordado(texto, ahora = Date.now()) {
  try {
    const o = JSON.parse(texto);
    if (o && typeof o.hasta === "number" && o.hasta > ahora) return leerRef(o.ref);
  } catch { /* nada guardado o roto: sin ref */ }
  return null;
}

/** Los parámetros que dicen de dónde viene, en este orden. */
export const PARAMETROS_REF = ["ref", "utm_source"];

const MAX_RUTA = 120;
const MAX_QUE = 60;

/**
 * El `ref` de un enlace, limpio: minúsculas, letras, cifras, «-» y «_», hasta 40.
 * «Instagram» y «instagram» son el mismo; «<script>» no es nada.
 */
export function leerRef(texto) {
  if (typeof texto !== "string") return null;
  const r = texto.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return r || null;
}

/** El primer `ref` (o `utm_source`) que traiga una URL o sus parámetros. */
export function refDeParametros(params) {
  for (const p of PARAMETROS_REF) {
    const r = leerRef(params?.get?.(p));
    if (r) return r;
  }
  return null;
}

/** Solo el dominio de quien nos enlazó (`instagram.com`), nunca la URL entera: lleva búsquedas y perfiles. */
export function origenDe(referrer, propio) {
  try {
    const u = new URL(referrer);
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (propio && host === propio.replace(/^www\./, "").toLowerCase()) return null;
    return host.slice(0, 80) || null;
  } catch {
    return null;
  }
}

/** Robots, vistas previas y comprobadores: no son personas. */
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pagespeed|curl|wget|python|axios|node-fetch|vercel/i;
export const esRobot = (ua) => !ua || ROBOT.test(ua);

/**
 * El país (y la región) de quien mira, de las cabeceras que pone Vercel al ver la IP
 * (11-12-2026, lo pidió Víctor). La IP no se guarda: solo «ES» y «VC». Sin Vercel (en
 * local) no hay cabeceras y no hay país.
 */
export function lugarDe(cabeceras) {
  const pais = (cabeceras?.get?.("x-vercel-ip-country") || "").toUpperCase();
  const region = (cabeceras?.get?.("x-vercel-ip-country-region") || "").toUpperCase();
  return {
    pais: /^[A-Z]{2}$/.test(pais) ? pais : null,
    region: /^[A-Z]{2}$/.test(pais) && /^[A-Z0-9]{1,3}$/.test(region) ? region : null,
  };
}

/** El nombre del país en español («España»), o el código si el navegador no lo sabe. */
export function nombrePais(codigo) {
  try { return new Intl.DisplayNames(["es"], { type: "region" }).of(codigo) || codigo; } catch { return codigo; }
}

/** ¿Es un móvil? Lo justo para partir las cuentas en dos. */
export const esMovil = (ua) => /mobi|iphone|android/i.test(ua || "");

/** La ruta, sin la parte de después de `?` ni `#` (ahí van `ref` y tokens). */
export function leerRuta(ruta) {
  if (typeof ruta !== "string" || !ruta.startsWith("/")) return null;
  return ruta.split(/[?#]/)[0].slice(0, MAX_RUTA) || null;
}

/** El texto de lo que se tocó, en una línea y corto. */
export function leerQue(texto) {
  if (typeof texto !== "string") return null;
  const t = texto.replace(/\s+/g, " ").trim().slice(0, MAX_QUE);
  return t || null;
}

/**
 * Lo que manda el navegador, comprobado. null si no vale.
 * @returns {{tipo:string, ruta:string, que:string|null, ref:string|null, origen:string|null}|null}
 */
export function leerEvento(cuerpo, propio) {
  if (!cuerpo || typeof cuerpo !== "object") return null;
  const tipo = TIPOS.includes(cuerpo.tipo) ? cuerpo.tipo : null;
  const ruta = leerRuta(cuerpo.ruta);
  if (!tipo || !ruta) return null;
  let que = leerQue(cuerpo.que);
  if (tipo === "meta" && !METAS.includes(que)) return null;
  if ((tipo === "clic" || tipo === "paso") && !que) return null;
  if (tipo === "vista") que = null;
  return {
    tipo,
    ruta,
    que,
    ref: leerRef(cuerpo.ref),
    origen: tipo === "vista" ? origenDe(cuerpo.origen, propio) : null,
  };
}

// --------------------------------------------------------------- el resumen

const DIA = 86_400_000;

const contar = (filas, clave) => {
  const m = new Map();
  for (const f of filas) {
    const k = clave(f);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n || (a.nombre < b.nombre ? -1 : 1));
};

// Como `contar`, pero una persona por día: si no, quien toca 30 cosas pesa 30.
const contarVisitantes = (filas, clave) => {
  const m = new Map();
  for (const f of filas) {
    const k = clave(f);
    if (!k) continue;
    if (!m.has(k)) m.set(k, new Set());
    m.get(k).add(`${f.creado.slice(0, 10)}:${f.visitante}`);
  }
  return [...m].map(([nombre, s]) => ({ nombre, n: s.size })).sort((a, b) => b.n - a.n || (a.nombre < b.nombre ? -1 : 1));
};

const distintos = (filas) => new Set(filas.map((f) => f.visitante).filter(Boolean)).size;

/**
 * Las cuentas de /admin → Web, de los eventos de los últimos `dias`.
 * Las visitas son personas distintas por día (la huella cambia cada día): sumar los
 * días da «visitas», no personas, y así se dice en la pantalla.
 */
export function resumenWeb(filas, { dias = 30, ahora = Date.now() } = {}) {
  const desde = ahora - dias * DIA;
  const dentro = filas.filter((f) => Date.parse(f.creado) >= desde);
  const vistas = dentro.filter((f) => f.tipo === "vista");
  const clics = dentro.filter((f) => f.tipo === "clic");
  const metas = dentro.filter((f) => f.tipo === "meta");

  // Por día (UTC: es una gráfica de tendencia, la hora exacta da igual).
  const porDia = [];
  for (let i = dias - 1; i >= 0; i--) {
    const dia = new Date(ahora - i * DIA).toISOString().slice(0, 10);
    const delDia = vistas.filter((f) => f.creado.slice(0, 10) === dia);
    porDia.push({ dia, vistas: delDia.length, visitantes: distintos(delDia) });
  }

  // Un visitante del día con su `ref` (el primero que trajo ese día).
  const refDe = new Map();
  for (const f of [...dentro].sort((a, b) => (a.creado < b.creado ? -1 : 1))) {
    const k = `${f.creado.slice(0, 10)}:${f.visitante}`;
    if (f.ref && !refDe.has(k)) refDe.set(k, f.ref);
  }
  const visitasDeRef = new Map();
  for (const [, ref] of refDe) visitasDeRef.set(ref, (visitasDeRef.get(ref) || 0) + 1);
  const refs = [...new Set([...visitasDeRef.keys(), ...metas.map((m) => m.ref).filter(Boolean)])].map((ref) => ({
    ref,
    visitas: visitasDeRef.get(ref) || 0,
    altas: metas.filter((m) => m.ref === ref && m.que === "alta").length,
    interesados: metas.filter((m) => m.ref === ref && m.que === "interesado").length,
  })).sort((a, b) => b.visitas - a.visitas || b.altas - a.altas);

  // La demo, paso a paso: cuántas personas (una por día) llegaron a cada uno. Los
  // pasos llegan numerados («1. Plantilla»; hasta el 18-12-2026 eran otros: «1. Tu cafetería»,
  // «2. Premios»…, y mientras duren en la ventana salen mezclados con los de ahora), y en ese orden se enseñan.
  const llegaron = new Map();
  for (const f of dentro.filter((x) => x.tipo === "paso")) {
    if (!llegaron.has(f.que)) llegaron.set(f.que, new Set());
    llegaron.get(f.que).add(`${f.creado.slice(0, 10)}:${f.visitante}`);
  }
  const pasos = [...llegaron].map(([nombre, quienes]) => ({ nombre, n: quienes.size }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }));

  const visitas = porDia.reduce((s, d) => s + d.visitantes, 0);
  return {
    dias,
    visitas,
    vistas: vistas.length,
    enMovil: visitas ? Math.round((100 * distintos(vistas.filter((f) => f.movil)) ) / Math.max(1, distintos(vistas))) : 0,
    altas: metas.filter((m) => m.que === "alta").length,
    interesados: metas.filter((m) => m.que === "interesado").length,
    porDia,
    paginas: contar(vistas, (f) => f.ruta).slice(0, 10),
    clics: contar(clics, (f) => `${f.que}`).slice(0, 15),
    refs: refs.slice(0, 15),
    origenes: contar(vistas, (f) => f.origen).slice(0, 10),
    // Personas (una por día) de cada país; España, además, por región.
    paises: contarVisitantes(dentro, (f) => f.pais && (f.pais === "ES" && f.region ? `${nombrePais(f.pais)} · ${f.region}` : nombrePais(f.pais))).slice(0, 12),
    pasos,
  };
}
