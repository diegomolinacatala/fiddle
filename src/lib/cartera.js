// ============================================================================
// EL CRM DE VÍCTOR Y DIEGO (/admin/crm)
// ----------------------------------------------------------------------------
// Las cafeterías con las que hablamos: en qué punto está cada una, qué toca hacer
// y cuándo, y qué pasó. Una «cuenta» es una cafetería, sea ya tienda en fiddle
// (`negocio`, su slug) o no. Es de la plataforma: no llega a ninguna tienda.
//
// Es una pantalla para MIRAR más que para escribir (13-12-2026, lo pidió Víctor):
// lo apunta sobre todo Claude, que junta el vault, nuestras conversaciones y el
// grupo de WhatsApp. A mano se puede crear una cafetería, moverla de etapa, poner
// el próximo paso y apuntar algo que pasó; nada más.
//
// Va a la par con `Tiendas/` del vault (lib/sincroniaCartera.js, `npm run cartera`):
// las etapas son los `estado` de allí, con el mismo nombre, para no traducir.
//
// Puro y sin nada del servidor: lo usan la pantalla, la ruta y la sincronía.
// ============================================================================

import { PERSONAS, RESPONSABLES } from "./tareas.js";

export { PERSONAS, RESPONSABLES };

/**
 * Las etapas, en orden. `abierta`: se le está vendiendo o ya es cliente (cuenta para
 * «Hoy» y para enfriarse). `dias`: a partir de cuántos días sin nada se enfría.
 * `vault`: cómo se escribe en el `estado` de la nota.
 *
 * «Quiere pagar» (13-12-2026) es de AHORA: ha dicho que sí y aún no podemos facturar
 * (Forn Almenar). Puede que se quite pronto: quitarla es borrar su entrada de aquí, y
 * las que estén en ella pasan solas a «Probando» (`RETIRADAS`), en la pantalla y en
 * la siguiente vuelta con el vault. Nada más que tocar.
 */
export const ETAPAS = [
  { id: "prospecto", nombre: "Por contactar", vault: "prospecto", abierta: true, dias: 30, color: "#868e96" },
  { id: "contactada", nombre: "Contactada", vault: "contactada", abierta: true, dias: 14, color: "#1c7ed6" },
  { id: "interesada", nombre: "Interesada", vault: "interesada", abierta: true, dias: 10, color: "#7048e8" },
  { id: "prueba", nombre: "Probando", vault: "prueba", abierta: true, dias: 10, color: "#e8590c" },
  { id: "quiere_pagar", nombre: "Quiere pagar", vault: "quiere pagar", abierta: true, dias: 7, color: "#d6336c" },
  { id: "cliente", nombre: "Cliente", vault: "cliente", abierta: true, dias: 30, color: "#2f9e44" },
  { id: "pausada", nombre: "En pausa", vault: "pausada", abierta: false, color: "#adb5bd" },
  { id: "baja", nombre: "No sigue", vault: "baja", abierta: false, color: "#495057" },
];
/** Etapas que ya no existen y a cuál pasan. */
export const RETIRADAS = { quiere_pagar: "prueba" };
export const ETAPA_DE_PARTIDA = "prospecto";

/**
 * Lo importante que es. No todas las cafeterías que visitamos importan igual: a
 * muchas no vamos a volver. Las de `baja` no salen de partida (ni en Hoy, ni en el
 * embudo, ni se enfrían): se ven con «Todas».
 */
export const PRIORIDADES = [
  { id: "alta", nombre: "Importante" },
  { id: "media", nombre: "Normal" },
  { id: "baja", nombre: "No volvemos" },
];
export const PRIORIDAD_DE_PARTIDA = "media";

/** Lo que se apunta en el historial. `etapa` lo pone el servidor al cambiarla. */
export const TIPOS = [
  { id: "visita", nombre: "Visita", vault: "Visita" },
  { id: "llamada", nombre: "Llamada", vault: "Llamada" },
  { id: "whatsapp", nombre: "WhatsApp", vault: "WhatsApp" },
  { id: "correo", nombre: "Correo", vault: "Correo" },
  { id: "reunion", nombre: "Reunión", vault: "Reunión" },
  { id: "nota", nombre: "Nota", vault: "Nota" },
  { id: "etapa", nombre: "Etapa", vault: "Etapa", solo: "servidor" },
];
export const TIPOS_A_MANO = TIPOS.filter((t) => !t.solo);

/** Los campos de la cuenta que se escriben aquí y van a la par con el vault. */
export const CAMPOS = [
  "nombre", "etapa", "prioridad", "quien", "proximo", "proxima_fecha", "negocio",
  "sector", "direccion", "origen", "competencia", "plan", "cuota", "motivo",
];

export const MAX = { nombre: 80, texto: 140, largo: 1500 };

const texto = (v) => (typeof v === "string" ? v.trim() : "");
const recorta = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() : s);
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9-]{1,60}$/;

export const etapaDe = (id) => ETAPAS.find((e) => e.id === (RETIRADAS[id] && !ETAPAS.some((x) => x.id === id) ? RETIRADAS[id] : id))
  || ETAPAS.find((e) => e.id === ETAPA_DE_PARTIDA);
/** La etapa que vale hoy: una retirada pasa a la suya; una que no se conoce, a la de partida. */
export const etapaVigente = (id) => etapaDe(id).id;
export const nombreDeEtapa = (id) => etapaDe(id).nombre;
export const nombreDeTipo = (id) => TIPOS.find((t) => t.id === id)?.nombre || "Nota";
export const prioridadVigente = (id) => (PRIORIDADES.some((p) => p.id === id) ? id : PRIORIDAD_DE_PARTIDA);

/**
 * Lo que llega del navegador para crear (`parcial` false) o cambiar una cuenta.
 * @returns {{cuenta: object} | {error: string}}
 */
export function leerCuenta(cuerpo, { parcial = false } = {}) {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return { error: "Datos no válidos" };
  const c = {};
  const hay = (k) => k in cuerpo;
  if (hay("nombre") || !parcial) {
    const n = recorta(texto(cuerpo.nombre), MAX.nombre);
    if (!n) return { error: "Falta el nombre" };
    c.nombre = n;
  }
  if (hay("etapa")) {
    if (!ETAPAS.some((e) => e.id === cuerpo.etapa)) return { error: "Esa etapa no existe" };
    c.etapa = cuerpo.etapa;
  } else if (!parcial) c.etapa = ETAPA_DE_PARTIDA;
  if (hay("prioridad")) {
    if (!PRIORIDADES.some((p) => p.id === cuerpo.prioridad)) return { error: "Esa prioridad no existe" };
    c.prioridad = cuerpo.prioridad;
  } else if (!parcial) c.prioridad = PRIORIDAD_DE_PARTIDA;
  if (hay("quien")) {
    if (cuerpo.quien !== null && !RESPONSABLES.some((r) => r.id === cuerpo.quien)) return { error: "¿Quién la lleva?" };
    c.quien = cuerpo.quien;
  }
  if (hay("proxima_fecha")) {
    const f = cuerpo.proxima_fecha || null;
    if (f !== null && !(typeof f === "string" && FECHA.test(f))) return { error: "Fecha no válida" };
    c.proxima_fecha = f;
  }
  if (hay("negocio")) {
    const s = texto(cuerpo.negocio).toLowerCase().replace(/^\//, "") || null;
    if (s !== null && !SLUG.test(s)) return { error: "La tienda va como su dirección (/forn-almenar)" };
    c.negocio = s;
  }
  if (hay("cuota")) {
    const v = cuerpo.cuota === "" || cuerpo.cuota == null ? null : Number(String(cuerpo.cuota).replace(",", "."));
    if (v !== null && !(Number.isFinite(v) && v >= 0 && v < 100000)) return { error: "La cuota va en € al mes" };
    c.cuota = v;
  }
  for (const k of ["proximo", "sector", "direccion", "origen", "competencia", "plan"]) {
    if (hay(k)) c[k] = recorta(texto(cuerpo[k]), MAX.texto) || null;
  }
  if (hay("motivo")) c.motivo = recorta(texto(cuerpo.motivo), MAX.largo) || null;
  return { cuenta: c };
}

/** Lo que llega para apuntar algo en el historial. */
export function leerActividad(cuerpo, { hoy }) {
  if (!cuerpo || typeof cuerpo !== "object") return { error: "Datos no válidos" };
  if (!TIPOS_A_MANO.some((t) => t.id === cuerpo.tipo)) return { error: "¿Qué fue?" };
  const t = recorta(texto(cuerpo.texto), MAX.largo);
  if (!t) return { error: "Escribe qué pasó" };
  const fecha = cuerpo.fecha || hoy;
  if (!FECHA.test(fecha)) return { error: "Fecha no válida" };
  if (typeof cuerpo.cuenta !== "string" || !cuerpo.cuenta) return { error: "Falta la cafetería" };
  return { actividad: { cuenta: cuerpo.cuenta, tipo: cuerpo.tipo, texto: t, fecha } };
}

// ------------------------------------------------------------ las cuentas
const DIA = 864e5;
const fechaLocal = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Cada cuenta con lo que se le calcula: la última vez que pasó algo, si se ha enfriado
 * y cómo va su próximo paso. `hoy` en AAAA-MM-DD (del navegador: la hora de aquí).
 */
export function conEstado(cuentas, actividades, { hoy = fechaLocal(Date.now()) } = {}) {
  const ultima = new Map();
  for (const a of actividades) {
    if (a.borrada) continue;
    if (a.fecha > hoy) continue; // una cita programada no es contacto
    if ((ultima.get(a.cuenta) || "") < a.fecha) ultima.set(a.cuenta, a.fecha);
  }
  const hoyMs = Date.parse(`${hoy}T12:00:00Z`);
  return cuentas.map((c) => {
    const etapa = etapaDe(c.etapa);
    const prioridad = prioridadVigente(c.prioridad);
    // Sin nada apuntado, cuenta desde que se creó aquí (o la última vez que se tocó).
    const desde = ultima.get(c.id) || (c.creado || "").slice(0, 10) || null;
    const diasSin = desde ? Math.max(0, Math.round((hoyMs - Date.parse(`${desde}T12:00:00Z`)) / DIA)) : null;
    const enJuego = etapa.abierta && prioridad !== "baja";
    const fecha = c.proxima_fecha || null;
    return {
      ...c,
      etapa: etapa.id,
      prioridad,
      ultimo: ultima.get(c.id) || null,
      diasSin,
      enJuego,
      fria: enJuego && etapa.dias != null && diasSin != null && diasSin >= etapa.dias,
      vencida: Boolean(enJuego && fecha && fecha < hoy),
      paraHoy: Boolean(enJuego && fecha && fecha === hoy),
      sinPaso: enJuego && etapa.id !== "cliente" && !c.proximo,
    };
  });
}

const PESO_PRIORIDAD = { alta: 0, media: 1, baja: 2 };
/** Lo importante primero; luego lo que tiene fecha (la más cercana); luego por nombre. */
export function ordenar(a, b) {
  return (PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad])
    || ((a.proxima_fecha || "9999") < (b.proxima_fecha || "9999") ? -1 : (a.proxima_fecha || "9999") > (b.proxima_fecha || "9999") ? 1 : 0)
    || a.nombre.localeCompare(b.nombre, "es");
}

/**
 * «Hoy»: lo que hay que hacer. Vencidas, para hoy, esta semana; las que se enfrían
 * sin nada previsto, y las que no tienen próximo paso. Cada cuenta sale UNA vez, en
 * el primer grupo que la pide.
 */
export function agenda(cuentas, { hoy = fechaLocal(Date.now()) } = {}) {
  const semana = fechaLocal(Date.parse(`${hoy}T12:00:00Z`) + 7 * DIA);
  const vivas = cuentas.filter((c) => c.enJuego).sort(ordenar);
  const usadas = new Set();
  const grupo = (id, nombre, pista, filtro) => {
    const lista = vivas.filter((c) => !usadas.has(c.id) && filtro(c));
    lista.forEach((c) => usadas.add(c.id));
    return { id, nombre, pista, cuentas: lista };
  };
  return [
    grupo("vencidas", "Se pasó la fecha", "El próximo paso era antes de hoy", (c) => c.vencida),
    grupo("hoy", "Hoy", "Lo previsto para hoy", (c) => c.paraHoy),
    grupo("semana", "Esta semana", "Lo previsto para los próximos 7 días", (c) => c.proxima_fecha && c.proxima_fecha <= semana),
    grupo("frias", "Se enfrían", "Hace días que no pasa nada y no hay fecha", (c) => c.fria && !c.proxima_fecha),
    grupo("sinpaso", "Sin próximo paso", "En marcha, pero nadie ha dicho qué toca", (c) => c.sinPaso),
  ].filter((g) => g.cuentas.length);
}

/** Cuántas hay en cada etapa (de las que importan) y lo que suman las cuotas. */
export function cifras(cuentas) {
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e.id, 0]));
  let mensual = 0;
  let prometido = 0;
  for (const c of cuentas) {
    if (c.prioridad === "baja" && !["cliente", "quiere_pagar"].includes(c.etapa)) continue;
    porEtapa[c.etapa] = (porEtapa[c.etapa] || 0) + 1;
    if (c.etapa === "cliente") mensual += Number(c.cuota) || 0;
    if (c.etapa === "quiere_pagar") prometido += Number(c.cuota) || 0;
  }
  return { porEtapa, mensual, prometido };
}

const plano = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** ¿Sale con esta búsqueda? Nombre, sector, dirección, próximo paso, plan, tienda y personas. */
export function coincide(c, busca) {
  const b = plano(busca).trim();
  if (!b) return true;
  const personas = (c.personas || []).map((p) => `${p.nombre} ${p.rol || ""}`).join(" ");
  return [c.nombre, c.sector, c.direccion, c.proximo, c.plan, c.negocio, c.competencia, c.origen, personas].some((x) => plano(x).includes(b));
}
