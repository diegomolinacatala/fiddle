// ============================================================================
// LOS PRIMEROS PASOS DE UNA TIENDA NUEVA (18-12-2026, lo decidió Víctor)
// ----------------------------------------------------------------------------
// Guían, no bloquean: la tienda funciona de verdad desde el primer minuto (su QR
// da tarjetas reales). Así la demo en el mostrador es la de verdad (escanear,
// sumar un punto desde la caja, que suene el aviso) y ningún cliente que escanee
// antes de tiempo se queda sin tarjeta. Hubo un «modo de prueba» que bloqueaba
// las tarjetas hasta «Activar» (Codex, 15-12-2026): se quitó por eso.
//
// Lo que se exige es poco: el diseño y el QR del mostrador. Hasta tener el QR,
// el aviso de Tienda no se puede ocultar. Probarla y el horario se pueden saltar.
// ============================================================================

/**
 * Los pasos, en orden. `id` es también el hash de la página (`#qr`). `corto` es
 * lo que cabe en la barra de Tienda. `opcional`: no hace falta para terminar.
 */
export const PASOS = [
  { id: "tarjeta", nombre: "Tu tarjeta", corto: "Tarjeta" },
  { id: "qr", nombre: "El QR del mostrador", corto: "QR" },
  { id: "prueba", nombre: "Pruébala en tu móvil", corto: "Prueba", opcional: true },
  { id: "horario", nombre: "Tu horario", corto: "Horario", opcional: true },
];

export const IDS = PASOS.map((p) => p.id);
const OBLIGATORIOS = PASOS.filter((p) => !p.opcional).map((p) => p.id);
/** La pantalla del final: no es un paso, no se cuenta ni se marca. */
export const FINAL = "listo";
/** La bienvenida, antes del primer paso: tampoco se cuenta ni se marca. */
export const INICIO = "hola";

const fecha = (v) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

/**
 * Lo guardado en la config, limpio, o null si la tienda no tiene primeros pasos.
 * Lo de antes (los pasos «clientes» y «promos», el `enPruebas` del modo de prueba)
 * se ignora: una tienda que lo tenía funciona igual que las demás.
 * @returns {{ desde: string|null, hechos: string[], oculto: boolean } | null}
 */
export function normalizarPrimerosPasos(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const hechos = Array.isArray(v.hechos) ? IDS.filter((id) => v.hechos.includes(id)) : [];
  return { desde: fecha(v.desde), hechos, oculto: v.oculto === true };
}

/** Lo que ponen /api/alta y el admin al crear una tienda. */
export const primerosPasosNuevos = (ahora = new Date()) => ({ desde: ahora.toISOString(), hechos: [], oculto: false });

/** ¿Lo que pide este paso ya está en la tienda, se haya pasado por aquí o no? */
function hechoFuera(id, n) {
  if (id === "horario") return Boolean(n?.horario);
  return false;
}

/**
 * Cómo va una tienda: null si no tiene primeros pasos.
 * @returns {null | { hechos: string[], total: number, siguiente: string|null, terminado: boolean, oculto: boolean, qr: boolean }}
 *   `siguiente`: el primer paso sin hacer (null si están todos). `terminado`: los
 *   obligatorios hechos (lo opcional que falte sale en el final, sin reñir).
 */
export function avanceDe(n) {
  const pp = normalizarPrimerosPasos(n?.primerosPasos);
  if (!pp) return null;
  const hechos = IDS.filter((id) => pp.hechos.includes(id) || hechoFuera(id, n));
  const siguiente = IDS.find((id) => !hechos.includes(id)) ?? null;
  const terminado = OBLIGATORIOS.every((id) => hechos.includes(id));
  return { hechos, total: IDS.length, siguiente, terminado, oculto: pp.oculto, qr: hechos.includes("qr") };
}

/** ¿Sale la barra en Tienda? Con primeros pasos, sin terminar y sin ocultar. */
export function mostrarAviso(n) {
  const a = avanceDe(n);
  return Boolean(a && !a.terminado && !a.oculto);
}

/** ¿Puede quitar el aviso de Tienda? Solo con el QR: sin él nadie saca la tarjeta. */
export function sePuedeOcultar(n) {
  return Boolean(avanceDe(n)?.qr);
}

/**
 * La config tras marcar un paso como hecho (sin repetir y en orden). Un id que no
 * es un paso deja todo igual. Devuelve un objeto nuevo.
 */
export function marcarHecho(pp, id) {
  const base = normalizarPrimerosPasos(pp) ?? primerosPasosNuevos();
  if (!IDS.includes(id) || base.hechos.includes(id)) return base;
  const hechos = IDS.filter((x) => x === id || base.hechos.includes(x));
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
export function pasoDeHash(hash) {
  const id = String(hash || "").replace(/^#/, "");
  if (id === FINAL || id === INICIO) return id;
  return IDS.includes(id) ? id : null;
}

/** El que sigue a `id` (el final tras el último). */
export function siguienteDe(id) {
  return id === FINAL ? FINAL : id === INICIO ? IDS[0] : IDS[IDS.indexOf(id) + 1] ?? FINAL;
}

/** El anterior a `id`, o null en el primero. */
export function anteriorDe(id) {
  if (id === FINAL) return IDS.at(-1);
  const i = IDS.indexOf(id);
  return i > 0 ? IDS[i - 1] : null;
}

/** Lo que pide POST /api/primeros-pasos, o `{ error }`. */
export function leerCambio(body) {
  const b = body && typeof body === "object" ? body : {};
  if (typeof b.hecho === "string") return IDS.includes(b.hecho) ? { hecho: b.hecho } : { error: "Paso desconocido" };
  if (typeof b.oculto === "boolean") return { oculto: b.oculto };
  return { error: "Nada que cambiar" };
}
