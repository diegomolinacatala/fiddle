// ============================================================================
// CÓMO USA UNA TIENDA SU PANEL (el del dueño y la caja)
// ----------------------------------------------------------------------------
// Lo pidió Víctor (10-12-2026), con Forn Almenar recién dada de alta sola: saber si
// una tienda nueva entra, qué mira y qué no encuentra, para ayudarla antes de que
// lo deje. Lo ve solo el admin, en la ficha de la tienda (/admin/<slug> → Uso).
//
// Es la cuenta de la web (lib/analitica.js) llevada al panel, con dos diferencias:
//   · La tienda y el rol salen de la SESIÓN en el servidor, nunca del navegador.
//   · Nada de lo que se ve en pantalla: el panel enseña nombres, notas y textos de
//     clientes. Solo la RUTA (sin el slug y sin seriales) y lo que el código marca a
//     propósito con `data-uso` (un texto escrito en el código: «Editar tarjeta»,
//     «Pestaña: Grupos»). Nunca el texto de lo tocado ni lo que se escribe.
// Lo nuestro no cuenta: la sesión del admin se ignora en el servidor y los
// dispositivos marcados (`fiddle:yo`) no mandan nada. Se borra a los MESES_USO.
//
// Pura: la usan el navegador (UsoPanel.js), la ruta (/api/uso) y el admin.
// ============================================================================

/** `vista`: una pantalla; `clic`: algo marcado con data-uso; `sale`: la pestaña se esconde o se cierra. */
export const TIPOS_USO = ["vista", "clic", "sale"];
/** Lo que se cuenta: el panel del dueño y la caja. El admin, no. */
export const ROLES_USO = ["manager", "caja"];

const MAX_RUTA = 80;
const MAX_QUE = 60;

/** Un trozo de ruta que es un id (serial, uuid, token), no una pantalla. */
const ES_ID = /^[0-9a-f-]{16,}$|^[A-Za-z0-9_-]{24,}$/i;

/**
 * La ruta de una pantalla del panel, sin la tienda y sin ids: `/forn/crm` → `/crm`,
 * `/w/8a1f…` → `/w/:id`. null si no vale.
 */
export function rutaDeUso(ruta, slug) {
  if (typeof ruta !== "string" || !ruta.startsWith("/")) return null;
  const partes = ruta.split(/[?#]/)[0].split("/").filter(Boolean);
  if (slug && partes[0] === slug) partes.shift();
  const limpia = "/" + partes.map((p) => (ES_ID.test(p) ? ":id" : p)).join("/");
  return limpia.slice(0, MAX_RUTA);
}

/** La etiqueta de un toque, en una línea y corta. */
export function leerQueUso(texto) {
  if (typeof texto !== "string") return null;
  const t = texto.replace(/\s+/g, " ").trim().slice(0, MAX_QUE);
  return t || null;
}

/**
 * Lo que manda el navegador, comprobado. null si no vale.
 * @returns {{tipo:string, ruta:string, que:string|null}|null}
 */
export function leerUso(cuerpo, slug) {
  if (!cuerpo || typeof cuerpo !== "object") return null;
  const tipo = TIPOS_USO.includes(cuerpo.tipo) ? cuerpo.tipo : null;
  const ruta = rutaDeUso(cuerpo.ruta, slug);
  if (!tipo || !ruta) return null;
  const que = tipo === "clic" ? leerQueUso(cuerpo.que) : null;
  if (tipo === "clic" && !que) return null;
  return { tipo, ruta, que };
}

// --------------------------------------------------------------- el resumen

/** Sin nada en este rato, lo siguiente es otra visita. */
export const MINUTOS_VISITA = 30;

/** El nombre de una pantalla para el admin. */
const PANTALLAS = {
  "/": "Su página pública",
  "/manager": "Tienda",
  "/crm": "Clientes",
  "/avisos": "Avisos",
  "/plantilla": "Plantilla",
  "/ajustes": "Ajustes",
  "/caja": "Caja (escáner)",
  "/primeros-pasos": "Primeros pasos",
};
export const nombrePantalla = (ruta) => PANTALLAS[ruta] || ruta;

const contar = (lista) => {
  const m = new Map();
  for (const k of lista) if (k) m.set(k, (m.get(k) || 0) + 1);
  return [...m].map(([nombre, n]) => ({ nombre, n })).sort((a, b) => b.n - a.n || (a.nombre < b.nombre ? -1 : 1));
};

/**
 * Las cuentas de la ficha del admin. Una VISITA es una racha de un rol sin huecos de
 * más de MINUTOS_VISITA; dura de su primer evento al último (con `sale` si lo hay).
 * Una visita de un solo evento dura 0: se enseña como «un momento», no como cero.
 * @param {Array<{tipo, rol, ruta, que, movil, creado}>} filas del más viejo al más nuevo
 */
export function resumenUso(filas) {
  const orden = [...filas].sort((a, b) => (a.creado < b.creado ? -1 : 1));
  const visitas = [];
  const abierta = {};
  for (const f of orden) {
    const t = Date.parse(f.creado);
    let v = abierta[f.rol];
    if (!v || t - v.hasta > MINUTOS_VISITA * 60_000) {
      v = { rol: f.rol, desde: t, hasta: t, movil: f.movil, pantallas: [], acciones: [] };
      visitas.push(v);
      abierta[f.rol] = v;
    }
    v.hasta = t;
    if (f.tipo === "vista") {
      const p = nombrePantalla(f.ruta);
      if (v.pantallas.at(-1) !== p) v.pantallas.push(p);
    }
    if (f.tipo === "clic") v.acciones.push(f.que);
  }
  const de = (rol) => orden.filter((f) => f.rol === rol);
  const dias = (rol) => new Set(de(rol).map((f) => f.creado.slice(0, 10))).size;
  const ultima = (rol) => de(rol).at(-1)?.creado ?? null;
  return {
    visitas: visitas
      .map((v) => ({ ...v, desde: new Date(v.desde).toISOString(), minutos: Math.round((v.hasta - v.desde) / 60_000), hasta: undefined }))
      .reverse(),
    manager: { ultima: ultima("manager"), dias: dias("manager"), visitas: visitas.filter((v) => v.rol === "manager").length },
    caja: { ultima: ultima("caja"), dias: dias("caja"), visitas: visitas.filter((v) => v.rol === "caja").length },
    pantallas: contar(orden.filter((f) => f.tipo === "vista" && f.rol === "manager").map((f) => nombrePantalla(f.ruta))),
    acciones: contar(orden.filter((f) => f.tipo === "clic").map((f) => f.que)),
    enMovil: orden.length ? Math.round((100 * orden.filter((f) => f.movil).length) / orden.length) : 0,
  };
}
