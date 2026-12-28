import { pedirTokens } from "@/lib/conector/oauth";
import { json, puerta, formularioDe } from "@/lib/conector/respuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/oauth/token (formulario, RFC 6749): Claude cambia su código por los tokens de una
// tienda, o el token de renovar por otros. Las reglas, en lib/conector/oauth.js.
export async function POST(request) {
  const fuera = puerta(request, "token");
  if (fuera) return fuera;
  const datos = await formularioDe(request);
  if (!datos) return json({ error: "invalid_request", error_description: "Se espera un formulario, con cada dato una vez" }, 400);
  try {
    const r = await pedirTokens(datos);
    return json(r, r.error ? (r.error === "invalid_client" ? 401 : 400) : 200);
  } catch (e) {
    console.error("[oauth token]", e);
    // Nunca `invalid_grant` por un fallo nuestro: Claude tiraría el permiso.
    return json({ error: "server_error", error_description: "Prueba en un momento" }, 503, { "Retry-After": "10" });
  }
}
