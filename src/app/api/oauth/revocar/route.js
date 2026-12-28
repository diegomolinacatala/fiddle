import { revocarToken } from "@/lib/conector/oauth";
import { json, puerta, formularioDe } from "@/lib/conector/respuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/oauth/revocar (RFC 7009): Claude avisa de que el dueño lo ha desconectado allí.
// Contesta 200 también a un token que no existe: a quien pregunta no le dice cuáles valen.
export async function POST(request) {
  const fuera = puerta(request, "revocar");
  if (fuera) return fuera;
  const datos = await formularioDe(request);
  if (!datos?.token) return json({ error: "invalid_request" }, 400);
  try {
    await revocarToken(datos.token);
    return json(undefined, 200);
  } catch (e) {
    console.error("[oauth revocar]", e);
    return json({ error: "server_error" }, 503, { "Retry-After": "10" });
  }
}
