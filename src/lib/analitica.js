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
//
// 20-12-2026, lo pidió Víctor: la pantalla era una pila de listas («qué miran», «qué
// tocan») sin ninguna conclusión, y el embudo de la demo mezclaba tres versiones de la
// demo y pasaba del 100 %. Ahora todo sale de VISITAS (una persona en un día: la huella
// cambia a medianoche) con lo que hizo en ellas, y así se puede decir de qué canal llega
// quien se da de alta, quién prueba la demo y dónde se va la gente.

const DIA = 86_400_000;
const diaDe = (f) => f.creado.slice(0, 10);
const claveVisita = (f) => `${diaDe(f)}:${f.visitante}`;

const contar = (filas, clave) => {
  const m = new Map();
  for (const f of filas) {
    const k = clave(f);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n || (a.nombre < b.nombre ? -1 : 1));
};

// Como `contar`, pero una visita una vez: si no, quien toca 30 cosas pesa 30.
const contarVisitas = (filas, clave) => {
  const m = new Map();
  for (const f of filas) {
    const k = clave(f);
    if (!k) continue;
    if (!m.has(k)) m.set(k, new Set());
    m.get(k).add(claveVisita(f));
  }
  return [...m].map(([nombre, s]) => ({ nombre, n: s.size })).sort((a, b) => b.n - a.n || (a.nombre < b.nombre ? -1 : 1));
};

/** Los dominios que son nuestros (o de nuestros despliegues): pasar de una página a otra no es «llegar». */
const PROPIOS = /(^|\.)fiddle\.es$|\.vercel\.app$|^localhost$/;

/**
 * El canal de una visita, en palabras: el `ref` si lo trae (es el que pusimos a propósito);
 * si no, de qué web venía, con las grandes por su nombre; si no, «Sin saber».
 */
export function canalDe(ref, origen) {
  if (ref) return ref;
  if (!origen || PROPIOS.test(origen)) return "Sin saber";
  if (/(^|\.)instagram\.com$/.test(origen)) return "Instagram (sin ref)";
  if (/(^|\.)facebook\.com$|^fb\.me$/.test(origen)) return "Facebook (sin ref)";
  if (/(^|\.)google\./.test(origen)) return "Google";
  if (/(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org)$/.test(origen)) return "Otros buscadores";
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(origen)) return "LinkedIn (sin ref)";
  if (/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|perplexity\.ai$|claude\.ai$|gemini\.google/.test(origen)) return "Asistentes (IA)";
  return origen;
}
export const SIN_SABER = "Sin saber";

/** Las visitas, una por persona y día, con lo que hizo. Ordenadas por hora. */
export function visitasDe(filas) {
  const m = new Map();
  for (const f of [...filas].sort((a, b) => (a.creado < b.creado ? -1 : 1))) {
    if (!f.visitante) continue;
    const k = claveVisita(f);
    let v = m.get(k);
    if (!v) {
      v = { clave: k, dia: diaDe(f), ref: null, origen: null, movil: false, pais: null, demo: false, alta: false, altas: 0, interesados: 0, pasos: [], escribe: new Set(), dejada: null, fallo: false, entrada: null };
      m.set(k, v);
    }
    if (!v.ref && f.ref) v.ref = f.ref;
    if (f.tipo === "vista") {
      if (!v.entrada) v.entrada = f.ruta;
      if (!v.origen && f.origen) v.origen = f.origen;
      if (f.movil) v.movil = true;
      if (f.ruta.startsWith("/home/tarjeta")) v.demo = true;
      if (f.ruta.startsWith("/alta")) v.alta = true;
    }
    if (f.pais && !v.pais) v.pais = f.pais === "ES" && f.region ? `${nombrePais(f.pais)} · ${f.region}` : nombrePais(f.pais);
    if (f.tipo === "paso") { v.demo = true; if (!v.pasos.includes(f.que)) v.pasos.push(f.que); }
    if (f.tipo === "meta" && f.que === "alta") { v.altas++; v.alta = true; }
    if (f.tipo === "meta" && f.que === "interesado") v.interesados++;
    if (f.tipo === "clic" && f.que?.startsWith("Alta escribe: ")) { v.alta = true; v.escribe.add(f.que.slice(14)); }
    if (f.tipo === "clic" && f.que?.startsWith("Alta dejada tras: ")) v.dejada = f.que.slice(18).replace(/\s*\(.*$/, "");
    if (f.tipo === "clic" && f.que?.startsWith("Alta fallida")) v.fallo = true;
  }
  for (const v of m.values()) {
    v.canal = canalDe(v.ref, v.origen);
    v.convierte = v.altas > 0 || v.interesados > 0;
  }
  return [...m.values()];
}

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

/** Lo que va arriba, de un trozo de visitas. */
function cifras(visitas) {
  return {
    visitas: visitas.length,
    prueban: visitas.filter((v) => v.demo).length,
    abrenAlta: visitas.filter((v) => v.alta).length,
    altas: visitas.reduce((s, v) => s + v.altas, 0),
    interesados: visitas.reduce((s, v) => s + v.interesados, 0),
    convierten: visitas.filter((v) => v.convierte).length,
  };
}

/**
 * La demo de ahora, paso a paso. Solo cuentan las visitas que hicieron la demo de AHORA
 * (todos sus pasos son de `pasosDemo`): las de antes tenían otros pasos con los mismos
 * números («3. Puntos» está en las tres) y mezcladas daban 1500 %. Cada paso cuenta a quien
 * llegó a él o a uno posterior (con el enlace se puede saltar uno), así nunca sube.
 */
function demoDe(visitas, pasosDemo) {
  const hicieron = visitas.filter((v) => v.pasos.length);
  if (!pasosDemo?.length) {
    const nombres = [...new Set(hicieron.flatMap((v) => v.pasos))].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    pasosDemo = nombres;
  }
  const actual = new Set(pasosDemo);
  const deAhora = hicieron.filter((v) => v.pasos.every((p) => actual.has(p)));
  const pasos = pasosDemo.map((nombre, i) => ({
    nombre,
    n: deAhora.filter((v) => Math.max(...v.pasos.map((p) => pasosDemo.indexOf(p))) >= i).length,
  }));
  return {
    pasos,
    desde: deAhora.length ? deAhora.map((v) => v.dia).sort()[0] : null,
    otras: hicieron.length - deAhora.length,
    convierten: deAhora.filter((v) => v.convierte).length,
  };
}

/** El formulario de alta: cuántos lo abren, qué campos rellenan y dónde lo dejan. */
function formularioDe(visitas) {
  const abren = visitas.filter((v) => v.alta);
  return {
    abren: abren.length,
    escriben: abren.filter((v) => v.escribe.size).length,
    terminan: abren.filter((v) => v.altas > 0).length,
    campos: contar(abren.flatMap((v) => [...v.escribe].map((c) => ({ c }))), (x) => x.c),
    dejan: contar(abren.filter((v) => v.dejada && !v.altas), (v) => v.dejada),
    fallos: abren.filter((v) => v.fallo).length,
  };
}

/** Cada canal: cuántas visitas trae, cuántas prueban la demo y cuántas acaban en algo. */
function canalesDe(visitas) {
  const m = new Map();
  for (const v of visitas) {
    if (!m.has(v.canal)) m.set(v.canal, { canal: v.canal, visitas: 0, demo: 0, altas: 0, interesados: 0, convierten: 0, movil: 0 });
    const c = m.get(v.canal);
    c.visitas++;
    if (v.demo) c.demo++;
    if (v.movil) c.movil++;
    c.altas += v.altas;
    c.interesados += v.interesados;
    if (v.convierte) c.convierten++;
  }
  return [...m.values()].sort((a, b) => b.convierten - a.convierten || b.visitas - a.visitas || (a.canal < b.canal ? -1 : 1));
}

/**
 * Lo que dicen los números: reglas fijas, cada frase con la cifra de la que sale y solo
 * con datos suficientes para no contar casualidades. `tono` pinta el punto: bien, mal u ojo.
 */
export function lecturasWeb({ total, anterior, canales, demo, formulario, visitas }) {
  const l = [];
  const MIN = 5;

  if (anterior && anterior.visitas >= 10 && total.visitas) {
    const d = pct(total.visitas - anterior.visitas, anterior.visitas);
    if (Math.abs(d) >= 15) l.push({ tono: d > 0 ? "bien" : "mal", texto: `${d > 0 ? "+" : ""}${d} % de visitas que en el periodo anterior (${anterior.visitas} → ${total.visitas}).` });
  }

  if (total.visitas >= 20) {
    l.push({ tono: "nada", texto: `De cada 100 que llegan, ${pct(total.prueban, total.visitas)} prueban la demo y ${pct(total.convierten, total.visitas)} se dan de alta o dejan su contacto.` });
  }

  const medibles = canales.filter((c) => c.visitas >= MIN && c.canal !== SIN_SABER);
  const mejor = [...medibles].filter((c) => c.convierten >= 2).sort((a, b) => b.convierten / b.visitas - a.convierten / a.visitas)[0];
  if (mejor) l.push({ tono: "bien", texto: `«${mejor.canal}» es el que mejor convierte: ${mejor.convierten} de ${mejor.visitas} visitas (${pct(mejor.convierten, mejor.visitas)} %).` });
  for (const c of medibles.filter((c) => c.visitas >= 10 && !c.convierten).slice(0, 2)) {
    l.push({ tono: "ojo", texto: `De «${c.canal}» llegaron ${c.visitas} y nadie se dio de alta${c.demo ? ` (${c.demo} probaron la demo)` : ""}.` });
  }
  const sinSaber = canales.find((c) => c.canal === SIN_SABER);
  if (sinSaber && total.visitas >= 20 && sinSaber.visitas / total.visitas >= 0.4) {
    l.push({ tono: "ojo", texto: `El ${pct(sinSaber.visitas, total.visitas)} % llega sin ref ni web de origen: un enlace con ?ref= en cada sitio diría de dónde.` });
  }

  const conDemo = visitas.filter((v) => v.demo);
  const sinDemo = visitas.filter((v) => !v.demo);
  if (conDemo.length >= MIN && sinDemo.length >= MIN) {
    const a = pct(conDemo.filter((v) => v.convierte).length, conDemo.length);
    const b = pct(sinDemo.filter((v) => v.convierte).length, sinDemo.length);
    if (a !== b) l.push({ tono: a > b ? "bien" : "ojo", texto: `Quien prueba la demo se da de alta el ${a} % de las veces; quien no, el ${b} %.` });
  }

  const p = demo.pasos;
  let caida = null;
  for (let i = 1; i < p.length; i++) {
    if (p[i - 1].n < MIN) continue;
    const perdidos = p[i - 1].n - p[i].n;
    if (!caida || perdidos > caida.perdidos) caida = { perdidos, de: p[i - 1], a: p[i] };
  }
  if (caida && caida.perdidos > 0) {
    l.push({ tono: "mal", texto: `En la demo, la mayor caída es al pasar de «${caida.de.nombre}» a «${caida.a.nombre}»: se van ${caida.perdidos} de ${caida.de.n} (${pct(caida.perdidos, caida.de.n)} %).` });
  }

  if (formulario.abren >= MIN) {
    const donde = formulario.dejan[0];
    l.push({
      tono: formulario.terminan / formulario.abren >= 0.5 ? "bien" : "ojo",
      texto: `De ${formulario.abren} que abren el alta, ${formulario.terminan} la terminan${donde ? `; quien la deja, sobre todo tras «${donde.nombre}»` : ""}.`,
    });
  }
  if (formulario.fallos) l.push({ tono: "mal", texto: `${formulario.fallos} ${formulario.fallos === 1 ? "alta falló" : "altas fallaron"} al enviar (error o sin conexión).` });

  const movil = visitas.filter((v) => v.movil);
  const orden = visitas.filter((v) => !v.movil);
  if (movil.length >= 10 && orden.length >= 10) {
    const a = pct(movil.filter((v) => v.convierte).length, movil.length);
    const b = pct(orden.filter((v) => v.convierte).length, orden.length);
    if (Math.abs(a - b) >= 3) l.push({ tono: "nada", texto: `En el móvil se da de alta el ${a} %; en el ordenador, el ${b} % (${pct(movil.length, visitas.length)} % llega desde el móvil).` });
  }
  return l;
}

/**
 * Las cuentas de /admin → Web, de los eventos de los últimos `dias`. Con filas de antes
 * (la ruta pide el doble), compara con los `dias` anteriores si había datos entonces.
 * `pasosDemo`: los pasos de la demo de ahora («1. Premio»…), en orden.
 */
export function resumenWeb(filas, { dias = 30, ahora = Date.now(), pasosDemo = null } = {}) {
  const desde = ahora - dias * DIA;
  const dentro = filas.filter((f) => Date.parse(f.creado) >= desde);
  const antes = filas.filter((f) => Date.parse(f.creado) >= desde - dias * DIA && Date.parse(f.creado) < desde);
  const vistas = dentro.filter((f) => f.tipo === "vista");
  const visitas = visitasDe(dentro);
  const total = cifras(visitas);
  // Solo hay periodo anterior si los datos lo cubren entero (la cuenta empezó el 01-12-2026).
  const primero = filas.length ? Math.min(...filas.map((f) => Date.parse(f.creado))) : Infinity;
  const anterior = primero <= desde - dias * DIA + DIA ? cifras(visitasDe(antes)) : null;

  const porDia = [];
  for (let i = dias - 1; i >= 0; i--) {
    const dia = new Date(ahora - i * DIA).toISOString().slice(0, 10);
    const delDia = visitas.filter((v) => v.dia === dia);
    porDia.push({ dia, visitantes: delDia.length, convierten: delDia.filter((v) => v.convierte).length });
  }

  const canales = canalesDe(visitas);
  const demo = demoDe(visitas, pasosDemo);
  const formulario = formularioDe(visitas);

  return {
    dias,
    ...total,
    vistas: vistas.length,
    enMovil: pct(visitas.filter((v) => v.movil).length, visitas.length),
    anterior,
    porDia,
    canales: canales.slice(0, 20),
    demo,
    formulario,
    lecturas: lecturasWeb({ total, anterior, canales, demo, formulario, visitas }),
    entradas: contar(visitas, (v) => v.entrada).slice(0, 10),
    paginas: contarVisitas(vistas, (f) => f.ruta).slice(0, 15),
    clics: contarVisitas(dentro.filter((f) => f.tipo === "clic" && !/^(Alta (escribe|dejada|fallida)|button$)/.test(f.que || "")), (f) => f.que).slice(0, 20),
    origenes: contar(visitas, (v) => v.origen).slice(0, 10),
    paises: contar(visitas, (v) => v.pais).slice(0, 12),
  };
}
