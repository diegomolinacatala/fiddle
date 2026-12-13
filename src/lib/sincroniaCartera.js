import { CAMPOS, ETAPAS, TIPOS, MAX, etapaVigente, prioridadVigente, PRIORIDADES } from "./cartera.js";
import { quienDeResponsable } from "./sincronia.js";

// ============================================================================
// EL CRM Y EL VAULT, A LA PAR
// ----------------------------------------------------------------------------
// Las cafeterías viven en dos sitios: el CRM de /admin/crm (tablas `cartera` y
// `cartera_actividad`) y las notas de `Tiendas/` del vault. Claude las junta con
// `npm run cartera` (scripts/sincronizar-cartera.mjs), igual que las tareas
// (lib/sincronia.js): aquí está la cuenta, pura; leer y escribir es cosa del script.
//
// - Cada pareja se reconoce por `crm: <id>` en la nota y, en la fila, `vault =
//   { archivo, base }`. `base` dice quién cambió cada campo desde la última vuelta;
//   si los dos, gana el que se tocó más tarde (y se avisa).
// - Van a la par los campos de `CAMPOS` (lib/cartera.js): etapa ↔ `estado`, quién ↔
//   `responsable`, próximo paso ↔ `proxima_accion`, la tienda de fiddle ↔ `slug`, y
//   los demás con su nombre. El nombre es el del archivo: cambiarlo aquí renombra.
// - Solo del vault (aquí se leen, no se escriben): el `## Resumen` y las personas de
//   `Personas/` que enlazan a la tienda. Las citas de `Citas/` entran en el historial.
// - El historial de aquí va a la nota, en `## Historial`, una línea por cosa:
//   `- 2026-12-13 · WhatsApp · Víctor: lo que pasó ^crm-<id>`. Una línea que escribe
//   Claude sin `^crm-…` entra aquí y se le pone. Quitar la línea en el vault la quita
//   aquí; borrar aquí deja lápida y la siguiente vuelta quita la línea y la fila.
// - Una cafetería nueva en cualquiera de los dos entra en el otro. Las cuentas no se
//   borran en ningún lado (el vault no borra notas): «No sigue» o «No volvemos».
// ============================================================================

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/;
const plano = (s) => String(s ?? "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const recorta = (s, n) => (s.length > n ? s.slice(0, n).trimEnd() : s);

/** De la nota a la clave de la fila. */
const PROPIEDAD = {
  etapa: "estado", prioridad: "prioridad", quien: "responsable", proximo: "proxima_accion",
  proxima_fecha: "proxima_fecha", negocio: "slug", sector: "sector", direccion: "direccion",
  origen: "origen", competencia: "competencia", plan: "plan", cuota: "cuota", motivo: "motivo",
};
const RESPONSABLE = { victor: "Víctor", diego: "Diego", ambos: "Ambos" };
const AUTOR = { victor: "Víctor", diego: "Diego" };

function valorYaml(bruto) {
  const v = bruto.trim();
  if (/^".*"$/.test(v)) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}
/** Lo que se escribe tras `clave:`: entre comillas si YAML lo leería mal. */
function aYaml(v) {
  if (v == null || v === "") return "";
  const s = String(v);
  return /^[\s[{"'!&*#?|>%@`-]|: | #|:$|\s$/.test(s) ? JSON.stringify(s) : s;
}

export function leerPropiedades(texto) {
  const fm = FRONTMATTER.exec(texto);
  const props = {};
  for (const linea of (fm?.[1] || "").split(/\r?\n/)) {
    const m = /^([A-Za-z_]+):[ \t]*(.*)$/.exec(linea);
    if (m) props[m[1]] = valorYaml(m[2]);
  }
  return { props, cuerpo: fm ? texto.slice(fm[0].length) : texto };
}

function seccion(cuerpo, nombre) {
  const lineas = cuerpo.split(/\r?\n/);
  const i = lineas.findIndex((l) => l.trim() === `## ${nombre}`);
  if (i < 0) return null;
  let j = i + 1;
  while (j < lineas.length && !/^##? /.test(lineas[j])) j++;
  return lineas.slice(i + 1, j).join("\n").trim();
}

/** Los `[[enlaces]]` de una propiedad (`"[[A]]"` o `["[[A]]", "[[B]]"]`), sin alias. */
const enlaces = (v) => [...String(v || "").matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim());

// ------------------------------------------------------------ el historial en la nota
const LINEA = /^- (\d{4}-\d{2}-\d{2}) · ([^·:]+?)(?: · ([^:]+?))?: (.*?)(?:\s+\^crm-([A-Za-z0-9-]+))?\s*$/;
const tipoDe = (nombre) => TIPOS.find((t) => plano(t.vault) === plano(nombre) || plano(t.nombre) === plano(nombre))?.id || "nota";
const nombreTipo = (id) => TIPOS.find((t) => t.id === id)?.vault || "Nota";

export function leerHistorial(cuerpo) {
  return (seccion(cuerpo, "Historial") || "").split(/\r?\n/).map((l) => {
    const m = LINEA.exec(l.trim());
    return m ? { linea: l.trim(), fecha: m[1], tipo: tipoDe(m[2]), autor: m[3]?.trim() || null, texto: m[4].trim(), id: m[5] || null } : null;
  }).filter(Boolean);
}

export const lineaDe = (a) => {
  const quien = AUTOR[a.autor] ? ` · ${AUTOR[a.autor]}` : "";
  return `- ${a.fecha} · ${nombreTipo(a.tipo)}${quien}: ${String(a.texto || "").replace(/\s*\n\s*/g, " ").trim()} ^crm-${a.id}`;
};
const autorDe = (nombre) => Object.entries(AUTOR).find(([, n]) => plano(n) === plano(nombre))?.[0] || null;

// ------------------------------------------------------------ leer una nota
export function leerTienda(texto, archivo) {
  const { props, cuerpo } = leerPropiedades(texto);
  const nombre = archivo.split("/").pop().replace(/\.md$/i, "");
  const estado = plano(props.estado);
  const etapa = ETAPAS.find((e) => plano(e.vault) === estado || e.id === estado)?.id || null;
  const cuota = props.cuota === "" || props.cuota == null ? null : Number(String(props.cuota).replace(",", "."));
  const txt = (k, n = MAX.texto) => recorta(String(props[k] ?? "").trim(), n) || null;
  return {
    archivo,
    tipo: props.tipo || "",
    crm: props.crm || null,
    nombre: recorta(nombre, MAX.nombre),
    campos: {
      nombre: recorta(nombre, MAX.nombre),
      etapa,
      prioridad: PRIORIDADES.some((p) => p.id === plano(props.prioridad)) ? plano(props.prioridad) : "media",
      quien: quienDeResponsable(props.responsable),
      proximo: txt("proxima_accion"),
      proxima_fecha: /^\d{4}-\d{2}-\d{2}$/.test(props.proxima_fecha || "") ? props.proxima_fecha : null,
      negocio: /^[a-z0-9-]{1,60}$/.test(props.slug || "") ? props.slug : null,
      sector: txt("sector"),
      direccion: txt("direccion"),
      origen: txt("origen"),
      competencia: txt("competencia"),
      plan: txt("plan"),
      cuota: Number.isFinite(cuota) ? cuota : null,
      motivo: txt("motivo", MAX.largo),
    },
    resumen: recorta(seccion(cuerpo, "Resumen") || "", 4000) || null,
    historial: leerHistorial(cuerpo),
  };
}

// ------------------------------------------------------------ escribir una nota
/**
 * La nota con estas propiedades (`props`, por su nombre en el vault; "" o null la
 * deja vacía) y estos cambios en el historial; lo demás, tal cual.
 * `historial`: { anadir: [línea], quitar: [id], marcar: [{ linea, id }] }.
 */
export function escribirTienda(texto, { props = {}, historial = null } = {}) {
  const nl = texto.includes("\r\n") ? "\r\n" : "\n";
  const fm = FRONTMATTER.exec(texto);
  const cabecera = fm ? fm[1].split(/\r?\n/) : ["tipo: tienda"];
  let cuerpo = fm ? texto.slice(fm[0].length) : texto;
  for (const [clave, valor] of Object.entries(props)) {
    const linea = `${clave}: ${aYaml(valor)}`.trimEnd();
    const i = cabecera.findIndex((l) => l.startsWith(`${clave}:`));
    if (i >= 0) cabecera[i] = linea;
    else {
      // Antes de `tags` (que va al final en la plantilla), si está; si no, al final.
      const t = cabecera.findIndex((l) => l.startsWith("tags:"));
      if (t >= 0) cabecera.splice(t, 0, linea); else cabecera.push(linea);
    }
  }
  const algo = historial && (historial.anadir?.length || historial.quitar?.length || historial.marcar?.length);
  if (algo) {
    const lineas = cuerpo.split(/\r?\n/);
    let i = lineas.findIndex((l) => l.trim() === "## Historial");
    if (i < 0) {
      if (!historial.anadir?.length) return `---${nl}${cabecera.join(nl)}${nl}---${nl}${cuerpo}`;
      // Antes de las vistas incrustadas (## Tareas), como en la plantilla.
      let donde = lineas.findIndex((l) => l.trim() === "## Tareas");
      if (donde < 0) { while (lineas.length && lineas.at(-1) === "") lineas.pop(); lineas.push(""); donde = lineas.length; }
      lineas.splice(donde, 0, "## Historial", "", "");
      i = donde;
    }
    let j = i + 1;
    while (j < lineas.length && !/^##? /.test(lineas[j])) j++;
    let dentro = lineas.slice(i + 1, j);
    const quitar = new Set(historial.quitar || []);
    dentro = dentro.filter((l) => { const m = LINEA.exec(l.trim()); return !(m?.[5] && quitar.has(m[5])); });
    for (const { linea, id } of historial.marcar || []) {
      const k = dentro.findIndex((l) => l.trim() === linea);
      if (k >= 0) dentro[k] = `${dentro[k].trimEnd()} ^crm-${id}`;
    }
    while (dentro.length && dentro.at(-1).trim() === "") dentro.pop();
    while (dentro.length && dentro[0].trim() === "") dentro.shift();
    dentro.push(...(historial.anadir || []));
    lineas.splice(i + 1, j - i - 1, "", ...dentro, "");
    cuerpo = lineas.join(nl);
  }
  return `---${nl}${cabecera.join(nl)}${nl}---${nl}${cuerpo}`;
}

/** Las propiedades de la nota para estos campos (por su nombre en el vault). */
export function propsDe(campos) {
  const out = {};
  for (const [k, prop] of Object.entries(PROPIEDAD)) {
    if (!(k in campos)) continue;
    const v = campos[k];
    if (k === "etapa") out[prop] = ETAPAS.find((e) => e.id === v)?.vault || "prospecto";
    else if (k === "quien") out[prop] = RESPONSABLE[v] || "";
    else out[prop] = v ?? "";
  }
  return out;
}

/** Una nota nueva para una cafetería que solo estaba en el CRM, con la plantilla del vault. */
export function notaNueva(cuenta, { hoy }) {
  const p = propsDe(Object.fromEntries(CAMPOS.map((c) => [c, cuenta[c] ?? null])));
  const l = (k, v) => `${k}: ${aYaml(v)}`.trimEnd();
  return [
    "---",
    "tipo: tienda",
    l("estado", p.estado),
    l("sector", p.sector),
    l("direccion", p.direccion),
    "horario:",
    "contacto: []",
    l("plan", p.plan),
    `inicio: ${cuenta.etapa === "cliente" ? hoy : ""}`.trimEnd(),
    l("proxima_accion", p.proxima_accion),
    l("proxima_fecha", p.proxima_fecha),
    l("prioridad", cuenta.prioridad || "media"),
    l("responsable", p.responsable),
    l("slug", p.slug),
    l("origen", p.origen),
    l("competencia", p.competencia),
    l("cuota", p.cuota),
    l("motivo", p.motivo),
    "tags: []",
    `crm: ${cuenta.id}`,
    "---",
    `# ${cuenta.nombre}`,
    "",
    "## Resumen",
    "",
    "## Notas",
    "",
    "## Historial",
    "",
    "## Tareas",
    "![[Tareas.base#Por tienda]]",
    "",
    "## Citas",
    "![[Citas.base#Por tienda]]",
    "",
    "## Personas, ideas y documentos",
    "![[Relacionado.base#Por tienda]]",
    "",
  ].join("\n");
}

export function archivoPara(nombre, ocupados) {
  const base = recorta(String(nombre).replace(/[\\/:*?"<>|#^[\]]/g, "").replace(/\s+/g, " ").trim(), 100) || "Tienda";
  const libres = new Set([...ocupados].map((a) => a.toLowerCase()));
  let archivo = `Tiendas/${base}.md`;
  for (let i = 2; libres.has(archivo.toLowerCase()); i++) archivo = `Tiendas/${base} (${i}).md`;
  return archivo;
}

// ------------------------------------------------------------ personas y citas (solo del vault)
/** Las de `Personas/` por tienda (el nombre de su nota). */
export function personasPorTienda(personas) {
  const por = new Map();
  for (const { archivo, texto } of personas) {
    const { props } = leerPropiedades(texto);
    if (props.tipo !== "persona") continue;
    const nombre = archivo.split("/").pop().replace(/\.md$/i, "");
    const p = { nombre, rol: props.rol || null, telefono: props.telefono || null, email: props.email || null };
    for (const t of enlaces(props.tienda)) {
      if (!por.has(plano(t))) por.set(plano(t), []);
      por.get(plano(t)).push(p);
    }
  }
  for (const lista of por.values()) lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return por;
}

/** Cada cita hecha o programada, una por tienda que enlaza: { clave, tienda, tipo, fecha, texto }. */
export function citasPorTienda(citas) {
  const salida = [];
  for (const { archivo, texto, editado } of citas) {
    const { props, cuerpo } = leerPropiedades(texto);
    if (props.tipo !== "cita" || plano(props.estado) === "cancelada") continue;
    const nombre = archivo.split("/").pop().replace(/\.md$/i, "");
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(props.fecha || "") ? props.fecha
      : /(\d{4}-\d{2}-\d{2})/.exec(nombre)?.[1] || (editado || "").slice(0, 10) || null;
    if (!fecha) continue;
    const tipo = /^visita/i.test(nombre) ? "visita" : /^llamada/i.test(nombre) ? "llamada" : "reunion";
    const que = seccion(cuerpo, "Qué pasó") || seccion(cuerpo, "Objetivo") || "";
    const limpio = que.replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => b || a).replace(/\s*\n+\s*/g, " ").trim();
    const programada = plano(props.estado) === "programada";
    const textoCita = recorta(`${programada ? "Prevista: " : ""}${nombre}${limpio ? ` — ${limpio}` : ""}`, MAX.largo);
    for (const t of enlaces(props.tienda)) salida.push({ clave: `${archivo}#${plano(t)}`, archivo, tienda: t, tipo, fecha, texto: textoCita });
  }
  return salida;
}

// ------------------------------------------------------------ la cuenta
const igual = (a, b) => (a ?? null) === (b ?? null) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Qué hay que tocar en cada lado.
 * @param {object} p
 * @param {{archivo, texto, editado?}[]} p.notas      las de `Tiendas/`
 * @param {{archivo, texto}[]} p.personas             las de `Personas/`
 * @param {{archivo, texto, editado?}[]} p.citas      las de `Citas/`
 * @param {object[]} p.cuentas       filas de `cartera`
 * @param {object[]} p.actividades   filas de `cartera_actividad`, lápidas incluidas
 * @param {string} p.hoy  AAAA-MM-DD
 * @param {() => string} p.nuevoId   para las filas y líneas que nacen aquí
 */
export function planDeCartera({ notas, personas = [], citas = [], cuentas, actividades, hoy, nuevoId }) {
  const plan = {
    importar: [], cambiarFila: [], crearNota: [], cambiarNota: new Map(), renombrar: [],
    crearActividad: [], cambiarActividad: [], borrarActividad: [],
    conflictos: [], avisos: [],
  };
  const tocaNota = (archivo) => {
    if (!plan.cambiarNota.has(archivo)) plan.cambiarNota.set(archivo, { props: {}, historial: { anadir: [], quitar: [], marcar: [] } });
    return plan.cambiarNota.get(archivo);
  };

  const leidas = notas.map((n) => ({ ...leerTienda(n.texto, n.archivo), editado: n.editado || null })).filter((n) => n.tipo === "tienda");
  const porId = new Map(cuentas.map((c) => [c.id, c]));
  const usadas = new Set();
  // Una nota que perdió su `crm:` se reconoce por el archivo o, si no, por el nombre.
  for (const n of leidas) {
    if (n.crm && porId.has(n.crm)) { usadas.add(n.crm); continue; }
    const libre = (c) => !usadas.has(c.id) && !leidas.some((x) => x.crm === c.id);
    const pareja = cuentas.find((c) => libre(c) && c.vault?.archivo === n.archivo)
      || cuentas.find((c) => libre(c) && plano(c.nombre) === plano(n.nombre));
    if (pareja) { n.crm = pareja.id; n.reenlazada = true; usadas.add(pareja.id); }
    else n.crm = null;
  }

  const gente = personasPorTienda(personas);
  const ocupados = new Set(leidas.map((n) => n.archivo));
  const cuentaDeNota = new Map(); // archivo -> id de la cuenta (las que se importan, con id nuevo)

  for (const n of leidas) {
    const fila = n.crm ? porId.get(n.crm) : null;
    const suyas = gente.get(plano(n.nombre)) || [];
    if (!fila) {
      const id = nuevoId();
      const campos = { ...n.campos, etapa: n.campos.etapa || "prospecto" };
      plan.importar.push({ archivo: n.archivo, cuenta: { id, ...campos, resumen: n.resumen, personas: suyas, vault: { archivo: n.archivo, base: campos } } });
      tocaNota(n.archivo).props.crm = id;
      cuentaDeNota.set(n.archivo, id);
      continue;
    }
    cuentaDeNota.set(n.archivo, fila.id);
    const v = n.campos;
    const t = Object.fromEntries(CAMPOS.map((c) => [c, c === "etapa" ? etapaVigente(fila.etapa) : c === "prioridad" ? prioridadVigente(fila.prioridad) : fila[c] ?? null]));
    const base = fila.vault?.base || null;
    const masNuevaLaFila = Boolean(fila.actualizado && (!n.editado || Date.parse(fila.actualizado) > Date.parse(n.editado)));
    const final = {};
    for (const c of CAMPOS) {
      if (igual(v[c], t[c])) { final[c] = t[c]; continue; }
      // Un `estado` que aquí no existe: se queda el de la fila (y se escribe allí).
      if (c === "etapa" && v[c] === null) { final[c] = t[c]; continue; }
      const cambioVault = !base || !igual(v[c], base[c]);
      const cambioFila = !base || !igual(t[c], base[c]);
      const gana = cambioVault && !cambioFila ? "vault" : cambioFila && !cambioVault ? "crm" : masNuevaLaFila ? "crm" : "vault";
      if (cambioVault && cambioFila) plan.conflictos.push({ archivo: n.archivo, campo: c, vault: v[c], crm: t[c], gana });
      final[c] = gana === "vault" ? v[c] : t[c];
    }

    let archivo = n.archivo;
    if (final.nombre !== v.nombre) {
      ocupados.delete(n.archivo);
      archivo = archivoPara(final.nombre, ocupados);
      ocupados.add(archivo);
      if (archivo !== n.archivo) plan.renombrar.push({ de: n.archivo, a: archivo });
    }

    const aFila = {};
    for (const c of CAMPOS) if (!igual(final[c], fila[c] ?? null)) aFila[c] = final[c];
    if (!igual(n.resumen, fila.resumen)) aFila.resumen = n.resumen;
    // Sin nadie en `Personas/` no se borra lo que hay: una tienda dada de alta sola trae
    // el contacto de su alta («Meter en el CRM») y en el vault aún no tiene nota de persona.
    if (suyas.length && !igual(suyas, fila.personas || [])) aFila.personas = suyas;
    const nuevaBase = Object.fromEntries(CAMPOS.map((c) => [c, final[c] ?? null]));
    const vaultCambia = !igual(nuevaBase, base) || fila.vault?.archivo !== archivo;
    if (Object.keys(aFila).length || vaultCambia) {
      plan.cambiarFila.push({ id: fila.id, cambios: { ...aFila, vault: { archivo, base: nuevaBase } }, tocar: Object.keys(aFila).length > 0 });
    }

    const aNota = {};
    for (const c of CAMPOS) if (c !== "nombre" && !igual(final[c], v[c])) Object.assign(aNota, propsDe({ [c]: final[c] }));
    if (n.reenlazada) aNota.crm = fila.id;
    if (Object.keys(aNota).length) Object.assign(tocaNota(n.archivo).props, aNota);
  }

  // Cafeterías del CRM sin nota: se escribe la suya.
  for (const c of cuentas) {
    if (usadas.has(c.id)) continue;
    const archivo = archivoPara(c.nombre, ocupados);
    ocupados.add(archivo);
    const campos = Object.fromEntries(CAMPOS.map((k) => [k, k === "etapa" ? etapaVigente(c.etapa) : c[k] ?? null]));
    plan.crearNota.push({ id: c.id, archivo, texto: notaNueva({ ...c, ...campos }, { hoy }), base: campos });
    cuentaDeNota.set(archivo, c.id);
  }

  // ---------------- el historial
  const archivoDeCuenta = new Map([...cuentaDeNota].map(([a, id]) => [id, a]));
  const renombrada = new Map(plan.renombrar.map((r) => [r.de, r.a]));
  const deNota = (archivo) => renombrada.get(archivo) || archivo;
  const filasPorId = new Map(actividades.map((a) => [a.id, a]));
  const lineasVistas = new Set();

  for (const n of leidas) {
    const cuenta = cuentaDeNota.get(n.archivo);
    if (!cuenta) continue;
    for (const h of n.historial) {
      if (h.id) {
        lineasVistas.add(h.id);
        const fila = filasPorId.get(h.id);
        if (!fila) {
          plan.crearActividad.push({ id: h.id, cuenta, tipo: h.tipo, fecha: h.fecha, texto: recorta(h.texto, MAX.largo), autor: autorDe(h.autor), vault: { archivo: deNota(n.archivo) } });
        } else if (fila.borrada) {
          tocaNota(n.archivo).historial.quitar.push(h.id);
          plan.borrarActividad.push({ id: h.id });
        } else {
          const cambios = {};
          if (fila.fecha !== h.fecha) cambios.fecha = h.fecha;
          if (fila.tipo !== h.tipo && fila.tipo !== "etapa") cambios.tipo = h.tipo;
          if ((fila.texto || "") !== recorta(h.texto, MAX.largo)) cambios.texto = recorta(h.texto, MAX.largo);
          if (fila.cuenta !== cuenta) cambios.cuenta = cuenta;
          if (fila.vault?.archivo !== deNota(n.archivo)) cambios.vault = { archivo: deNota(n.archivo) };
          if (Object.keys(cambios).length) plan.cambiarActividad.push({ id: h.id, cambios });
        }
      } else {
        // Escrita en el vault (Claude o a mano): entra aquí y la línea se marca.
        const id = nuevoId();
        plan.crearActividad.push({ id, cuenta, tipo: h.tipo, fecha: h.fecha, texto: recorta(h.texto, MAX.largo), autor: autorDe(h.autor), vault: { archivo: deNota(n.archivo) } });
        tocaNota(n.archivo).historial.marcar.push({ linea: h.linea, id });
      }
    }
  }

  const deCitas = new Map(citasPorTienda(citas).map((c) => [c.clave, c]));
  const cuentaPorNombre = new Map(leidas.map((n) => [plano(n.nombre), cuentaDeNota.get(n.archivo)]));
  const citasVistas = new Set();
  for (const a of actividades) {
    if (a.vault?.cita) {
      const cita = deCitas.get(a.vault.cita);
      const cuenta = cita && cuentaPorNombre.get(plano(cita.tienda));
      if (!cita || !cuenta) { plan.borrarActividad.push({ id: a.id }); continue; }
      citasVistas.add(a.vault.cita);
      const cambios = {};
      for (const k of ["tipo", "fecha", "texto"]) if (a[k] !== cita[k]) cambios[k] = cita[k];
      if (a.cuenta !== cuenta) cambios.cuenta = cuenta;
      if (Object.keys(cambios).length) plan.cambiarActividad.push({ id: a.id, cambios });
      continue;
    }
    if (lineasVistas.has(a.id)) continue;
    if (a.borrada) { plan.borrarActividad.push({ id: a.id }); continue; } // lápida sin línea: solo cae la fila
    if (a.vault?.archivo) {
      // Estuvo en el vault y su línea ya no está: la quitaron allí.
      plan.borrarActividad.push({ id: a.id });
      plan.avisos.push(`Quitada del vault, sale del historial: ${a.fecha} ${recorta(a.texto || "", 60)}`);
      continue;
    }
    // Nació aquí: su línea va a la nota.
    const archivo = archivoDeCuenta.get(a.cuenta);
    if (!archivo) continue;
    const nueva = plan.crearNota.find((c) => c.archivo === archivo);
    if (nueva) nueva.lineas = [...(nueva.lineas || []), lineaDe(a)];
    else tocaNota(archivo).historial.anadir.push(lineaDe(a));
    plan.cambiarActividad.push({ id: a.id, cambios: { vault: { archivo: deNota(archivo) } } });
  }
  for (const [clave, cita] of deCitas) {
    if (citasVistas.has(clave)) continue;
    const cuenta = cuentaPorNombre.get(plano(cita.tienda));
    if (!cuenta) continue;
    plan.crearActividad.push({ id: nuevoId(), cuenta, tipo: cita.tipo, fecha: cita.fecha, texto: cita.texto, autor: null, vault: { cita: clave } });
  }

  // Lo que no cambia nada, fuera.
  for (const [archivo, c] of plan.cambiarNota) {
    const h = c.historial;
    if (!Object.keys(c.props).length && !h.anadir.length && !h.quitar.length && !h.marcar.length) plan.cambiarNota.delete(archivo);
  }
  plan.cambiarNota = [...plan.cambiarNota].map(([archivo, c]) => ({ archivo, ...c }));
  return plan;
}

export function resumenDelPlan(plan) {
  const lineas = [];
  const n = (lista, texto) => lista.length && lineas.push(`${texto}: ${lista.length}`);
  n(plan.importar, "Cafeterías del vault que entran en el CRM");
  n(plan.crearNota, "Cafeterías del CRM que pasan al vault");
  n(plan.cambiarNota, "Notas del vault que cambian");
  n(plan.cambiarFila.filter((c) => c.tocar), "Cafeterías del CRM que cambian");
  n(plan.renombrar, "Notas que cambian de nombre");
  n(plan.crearActividad, "Cosas nuevas en el historial del CRM");
  n(plan.cambiarActividad.filter((c) => Object.keys(c.cambios).some((k) => k !== "vault")), "Cosas del historial que cambian");
  n(plan.borrarActividad, "Cosas que salen del historial");
  for (const c of plan.conflictos) lineas.push(`Cambiado en los dos sitios: ${c.archivo} (${c.campo}); se queda lo del ${c.gana}.`);
  for (const a of plan.avisos) lineas.push(a);
  return lineas.length ? lineas.join("\n") : "Todo a la par: nada que cambiar.";
}
