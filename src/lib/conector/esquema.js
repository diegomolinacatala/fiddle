// ============================================================================
// COMPROBAR LO QUE MANDA CLAUDE contra el esquema de la herramienta
// ----------------------------------------------------------------------------
// Solo lo que usan nuestras herramientas (lib/conector/herramientas.js) de JSON Schema: tipo,
// obligatorios, lista de valores, largos, mínimos y máximos, y nada que no esté en la lista. Con
// una librería serían 120 KB para nueve esquemas nuestros. El error se escribe para que Claude
// sepa arreglarlo solo: qué campo y qué se esperaba.
// ============================================================================

const TIPOS = {
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === "string",
  integer: Number.isInteger,
  boolean: (v) => typeof v === "boolean",
  null: (v) => v === null,
};
const EN_LLANO = { object: "un objeto", array: "una lista", string: "un texto", integer: "un número entero", boolean: "true o false", null: "null" };

/** @returns {string|null} qué está mal, o null si vale */
export function problemaDe(esquema, valor, donde = "") {
  const mal = (que) => `${donde || "Los datos"}: ${que}`;
  const dentro = (k) => (donde ? `${donde}.${k}` : k);
  const tipos = [esquema.type].flat();
  if (!tipos.some((t) => TIPOS[t](valor))) return mal(`tiene que ser ${tipos.map((t) => EN_LLANO[t]).join(" o ")}`);
  if (esquema.enum && !esquema.enum.includes(valor)) return mal(`tiene que ser uno de: ${esquema.enum.join(", ")}`);
  if (typeof valor === "string") {
    if (esquema.maxLength && valor.length > esquema.maxLength) return mal(`como mucho ${esquema.maxLength} caracteres, y tiene ${valor.length}`);
    if (esquema.minLength && valor.trim().length < esquema.minLength) return mal("no puede ir vacío");
    if (esquema.pattern && !new RegExp(esquema.pattern, "u").test(valor)) return mal(esquema.description || "no tiene la forma que toca");
  }
  if (typeof valor === "number" && (valor < (esquema.minimum ?? -Infinity) || valor > (esquema.maximum ?? Infinity))) return mal(`de ${esquema.minimum} a ${esquema.maximum}`);
  if (Array.isArray(valor)) {
    if (valor.length < (esquema.minItems ?? 0) || valor.length > (esquema.maxItems ?? Infinity)) return mal(`de ${esquema.minItems ?? 0} a ${esquema.maxItems} elementos`);
    for (const [i, v] of valor.entries()) { const p = problemaDe(esquema.items, v, `${donde}[${i + 1}]`); if (p) return p; }
  } else if (tipos.includes("object") && valor) {
    const propias = esquema.properties ?? {};
    for (const k of esquema.required ?? []) if (valor[k] === undefined) return mal(`falta «${k}»`);
    for (const [k, v] of Object.entries(valor)) {
      if (!Object.hasOwn(propias, k)) return mal(`«${k.slice(0, 40)}» no existe. Vale: ${Object.keys(propias).join(", ") || "nada"}`);
      const p = problemaDe(propias[k], v, dentro(k));
      if (p) return p;
    }
  }
  return null;
}
