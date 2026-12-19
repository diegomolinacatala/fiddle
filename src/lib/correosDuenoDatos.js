import { leerEmail } from "./interesados";

// Lo que guarda la config de los correos al dueño (lib/correosDueno.js), limpio. Va
// aparte, sin nada del servidor: lo importa lib/negocios.js, que también llega al navegador.

/** Los recordatorios, en orden (su texto y cuándo tocan, en lib/correosDueno.js). */
export const IDS_RECORDATORIO = ["qr", "clientes", "ayuda"];

const fecha = (x) => (typeof x === "string" && !Number.isNaN(Date.parse(x)) ? x : null);

/** Lo mandado: `{bienvenida, recordatorios: {id: iso}, resumen: "AAAA-MM"}`. */
export function normalizarEnviados(v) {
  const o = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const recordatorios = {};
  for (const id of IDS_RECORDATORIO) if (fecha(o.recordatorios?.[id])) recordatorios[id] = o.recordatorios[id];
  return { bienvenida: fecha(o.bienvenida), recordatorios, resumen: /^\d{4}-\d{2}$/.test(o.resumen || "") ? o.resumen : null };
}

/** El correo que pone el admin: uno válido, en minúsculas, o null (lo quita). */
export const leerCorreoDueno = (v) => leerEmail(v)?.toLowerCase() || null;
