import { permisoDe, cabeceraSinPermiso } from "@/lib/conector/oauth";
import { HERRAMIENTAS, CON_TOPE, NoSePuede } from "@/lib/conector/herramientas";
import { atender } from "@/lib/conector/mcp";
import { json, puerta, cuerpoDe } from "@/lib/conector/respuestas";
import { limiteEnMemoria, usoExcedido, LIMITES } from "@/lib/limitador";
import { tiene } from "@/lib/planes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // mandar un aviso a cientos de tarjetas tarda; Claude espera hasta 240

// ============================================================================
// EL CONECTOR DE CLAUDE (servidor MCP, docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// POST /api/mcp  con `Authorization: Bearer <token>`: Claude pregunta y cambia cosas de la tienda
// del dueño que le dio permiso en /conectar. La tienda sale SIEMPRE del token: ninguna herramienta
// la recibe, así que no hay cómo pedir la de otro.
// Sin permiso, 401 con dónde pedirlo; apagado (lib/conector/disponible.js), 404.
// ============================================================================

export async function POST(request) {
  const fuera = puerta(request, "mcp");
  if (fuera) return fuera;

  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? null;
  let permiso;
  try {
    permiso = token && (await permisoDe(token));
  } catch (e) {
    // Un 401 haría que Claude tirara un permiso bueno: es la base, que vuelva a probar.
    console.error("[mcp] no se pudo comprobar el permiso:", e);
    return json({ error: "Ahora mismo no se puede. Prueba en un momento." }, 503, { "Retry-After": "10" });
  }
  if (!permiso) return json({ error: "Falta permiso" }, 401, { "WWW-Authenticate": cabeceraSinPermiso(Boolean(token)) });
  if (limiteEnMemoria(`mcp:${permiso.conexion.id}`, { max: 120, ventanaMs: 60_000 })) return json({ error: "Demasiadas peticiones" }, 429, { "Retry-After": "60" });

  const texto = await cuerpoDe(request);
  if (texto === null) return json({ error: "Demasiado grande" }, 413);
  let cuerpo;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    return json({ jsonrpc: "2.0", error: { code: -32700, message: "Eso no es JSON" } }, 400);
  }

  const { status, cuerpo: respuesta } = await atender(cuerpo, {
    cabecera: (nombre) => request.headers.get(nombre),
    herramientas: HERRAMIENTAS,
    llamar: (h, args) => llamar(h, args, permiso),
  });
  return json(respuesta, status);
}

async function llamar(h, args, permiso) {
  // Con otro plan el permiso no se corta: se queda parado y, si vuelve a Pro, sigue donde estaba.
  if (!tiene(permiso.tienda, "claude")) return { error: "El plan de esta tienda ya no lleva el conector de Claude: no se ha mirado ni cambiado nada. El dueño lo ve en fiddle, en Ajustes → Plan." };
  try {
    if (CON_TOPE.has(h.name) && (await usoExcedido("conector", permiso.tienda.slug))) {
      return { error: `Ya van ${LIMITES.conector.max} cambios en una hora desde Claude. Espera un rato o hazlo en el panel.` };
    }
    return { datos: await h.hacer(permiso, args) };
  } catch (e) {
    if (e instanceof NoSePuede) return { error: e.message };
    console.error(`[mcp ${h.name}] ${permiso.tienda.slug}:`, e);
    return { error: "Ha fallado algo en fiddle. Antes de repetirlo, mira con las herramientas de ver si se ha llegado a hacer." };
  }
}

// Sin conexiones abiertas ni sesiones que cerrar: solo POST (lo dice el protocolo).
const soloPost = (request) => puerta(request, "mcp") ?? json({ error: "Solo POST" }, 405, { Allow: "POST" });
export { soloPost as GET, soloPost as DELETE };
