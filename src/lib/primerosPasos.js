/**
 * Los pasos, en orden. `id` es también el hash de la página (`#qr`). `corto` es
 * lo que cabe en la barra de Tienda.
 */
export const PASOS = [
  { id: "tarjeta", nombre: "Tu tarjeta", corto: "Tarjeta" },
  { id: "qr", nombre: "El QR del mostrador", corto: "QR" },
  { id: "horario", nombre: "Tu horario", corto: "Horario" },
  { id: "clientes", nombre: "Tus clientes", corto: "Clientes" },
  { id: "promos", nombre: "Promociones", corto: "Promos" },
];

const PREPARACION = [
  PASOS[0],
  { id: "prueba", nombre: "Prueba tu tarjeta", corto: "Prueba" },
  PASOS[1], PASOS[2],
  { id: "lanzar", nombre: "Activa tu tarjeta", corto: "Activar" },
];

// Solo las altas nuevas pasan por pruebas. Una tienda anterior conserva su recorrido.
export const enPruebas = (n) => n?.primerosPasos?.enPruebas === true;
export const pasosDe = (n) => enPruebas(n) || n?.primerosPasos?.lanzadoEn ? PREPARACION : PASOS;
const idsDe = (pp) => pasosDe({ primerosPasos: pp }).map((p) => p.id);

export const IDS = PASOS.map((p) => p.id);
/** La pantalla del final: no es un paso, no se cuenta ni se marca. */
export const FINAL = "listo";
/** La bienvenida, antes del primer paso: tampoco se cuenta ni se marca. */
export const INICIO = "hola";

const fecha = (v) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * Lo guardado en la config, limpio, o null si la tienda no tiene primeros pasos.
 * @returns {{ desde: string|null, hechos: string[], oculto: boolean } | null}
 */
export function normalizarPrimerosPasos(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const hechos = Array.isArray(v.hechos) ? idsDe(v).filter((id) => v.hechos.includes(id)) : [];
  const base = { desde: fecha(v.desde), hechos, oculto: v.oculto === true };
  const lanzadoEn = fecha(v.lanzadoEn);
  if (lanzadoEn) return { ...base, enPruebas: false, lanzadoEn };
  return v.enPruebas === true ? { ...base, enPruebas: true, oculto: false } : base;
}

/** Lo que pone /api/alta en una tienda nueva. */
export const altaEnPruebas = (ahora) => ({ ...primerosPasosNuevos(ahora), enPruebas: true });
export const primerosPasosNuevos = (ahora = new Date()) => ({ desde: ahora.toISOString(), hechos: [], oculto: false });

/** ¿Lo que pide este paso ya está en la tienda, se haya pasado por aquí o no? */
function hechoFuera(id, n) {
  if (id === "horario") return Boolean(n?.horario);
  if (id === "promos") return typeof n?.promo === "string" && n.promo.trim() !== "";
  return false;
}

/**
 * Cómo va una tienda: null si no tiene primeros pasos.
 * @returns {null | { hechos: string[], total: number, siguiente: string|null, terminado: boolean, oculto: boolean }}
 *   `siguiente`: el primer paso sin hacer (null si están todos).
 */
export function avanceDe(n) {
  const pp = normalizarPrimerosPasos(n?.primerosPasos);
  if (!pp) return null;
  const ids = idsDe(pp);
  const hechos = ids.filter((id) => {
    if (pp.lanzadoEn) return true;
    if (pp.enPruebas && id === "horario") return Boolean(n.horario);
    return pp.hechos.includes(id) || hechoFuera(id, n);
  });
  const siguiente = ids.find((id) => !hechos.includes(id)) ?? null;
  return { hechos, total: ids.length, siguiente, terminado: siguiente === null, oculto: pp.oculto };
}

/** ¿Sale la barra en Tienda? Con primeros pasos, sin terminar y sin ocultar. */
export function mostrarAviso(n) {
  const a = avanceDe(n);
  return Boolean(a && !a.terminado && !a.oculto);
}

/**
 * La config tras marcar un paso como hecho (sin repetir y en orden). Un id que no
 * es un paso deja todo igual. Devuelve un objeto nuevo.
 */
export function marcarHecho(pp, id) {
  const base = normalizarPrimerosPasos(pp) ?? primerosPasosNuevos();
  if (id === "lanzar" || !idsDe(base).includes(id) || base.hechos.includes(id)) return base;
  const hechos = idsDe(base).filter((x) => x === id || base.hechos.includes(x));
  return { ...base, hechos };
}

/** La config con el aviso de Tienda oculto o a la vista. */
export function conOculto(pp, oculto) {
  const base = normalizarPrimerosPasos(pp) ?? primerosPasosNuevos();
  return { ...base, oculto: oculto === true };
}

/**
 * El paso que dice un hash (`#horario`): uno desconocido o vacío es `null`, y la
 * página decide (el siguiente sin hacer). `#listo` es la pantalla del final.
 */
export function pasoDeHash(hash, pp) {
  const id = String(hash || "").replace(/^#/, "");
  if (id === FINAL || id === INICIO) return id;
  return idsDe(pp).includes(id) ? id : null;
}

/** El que sigue a `id` (el final tras el último). */
export function siguienteDe(id, pp) {
  const ids = idsDe(pp);
  return id === FINAL ? FINAL : id === INICIO ? ids[0] : ids[ids.indexOf(id) + 1] ?? FINAL;
}

/** El anterior a `id`, o null en el primero. */
export function anteriorDe(id, pp) {
  const ids = idsDe(pp);
  if (id === FINAL) return ids.at(-1);
  const i = ids.indexOf(id);
  return i > 0 ? ids[i - 1] : null;
}

/** La activación exige una petición explícita, nunca se marca como un paso ordinario. */
export function leerCambio(body, pp) {
  const b = body && typeof body === "object" ? body : {};
  if (typeof b.hecho === "string") return b.hecho !== "lanzar" && idsDe(pp).includes(b.hecho) ? { hecho: b.hecho } : { error: "Paso desconocido" };
  if (b.lanzar === true) return { lanzar: true };
  if (typeof b.oculto === "boolean") return { oculto: b.oculto };
  return { error: "Nada que cambiar" };
}

export function activarTienda(n, ahora = new Date()) {
  if (!enPruebas(n) || avanceDe(n)?.siguiente !== "lanzar") return null;
  return { ...normalizarPrimerosPasos(n.primerosPasos), enPruebas: false,
    lanzadoEn: ahora.toISOString(), hechos: idsDe(n.primerosPasos) };
}
