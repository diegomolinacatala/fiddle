import { conectorActivo } from "./disponible";
import { esLocal, DESTINOS_DE_CLAUDE } from "./clientes";
import { limiteEnMemoria, ipDe } from "../limitador";
import { urlWeb } from "../url";

// Lo que comparten las rutas del conector (/api/mcp, /api/oauth/*, /.well-known/oauth-*).

export const json = (cuerpo, status = 200, cabeceras = {}) =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), {
    status, headers: { ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", ...cabeceras },
  });

/** Apagado, no existe: ni un mensaje que diga que está ahí. */
const noExiste = () => new Response(null, { status: 404 });

/**
 * ¿Quién llama desde un navegador? Claude llama desde sus servidores, sin `Origin`. Con él, solo
 * nosotros, Claude o un programa de este ordenador: lo pide el protocolo contra webs de otros.
 */
function origenValido(origen) {
  if (!origen) return true;
  return origen === new URL(urlWeb()).origin || DESTINOS_DE_CLAUDE.some((d) => new URL(d).origin === origen) || esLocal(origen);
}

/** Lo de antes de atender: encendido, origen y un tope por IP que solo corta un bucle (Claude comparte las suyas entre todos). */
export function puerta(request, que, max = 600) {
  if (!conectorActivo()) return noExiste();
  if (!origenValido(request.headers.get("origin"))) return json({ error: "Origen no permitido" }, 403);
  if (limiteEnMemoria(`conector:${que}:${ipDe(request)}`, { max, ventanaMs: 60_000 })) return json({ error: "Demasiadas peticiones" }, 429, { "Retry-After": "60" });
  return null;
}

const MAX_CUERPO = 64 * 1024;
/** El cuerpo como texto, o null si es demasiado grande para ser de Claude. */
export async function cuerpoDe(request) {
  if (Number(request.headers.get("content-length")) > MAX_CUERPO) return null;
  const texto = await request.text();
  return texto.length > MAX_CUERPO ? null : texto;
}

/** Un formulario como objeto (RFC 6749), o null si no lo es o trae un dato repetido. */
export async function formularioDe(request) {
  if (!/^application\/x-www-form-urlencoded\b/i.test(request.headers.get("content-type") || "")) return null;
  const texto = await cuerpoDe(request);
  if (texto === null) return null;
  const pares = [...new URLSearchParams(texto)];
  return new Set(pares.map(([k]) => k)).size === pares.length ? Object.fromEntries(pares) : null;
}
