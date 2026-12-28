import { fichaDelEmisor } from "@/lib/conector/oauth";
import { json, puerta } from "@/lib/conector/respuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /.well-known/oauth-authorization-server (RFC 8414): dónde se pide permiso (/conectar), dónde
// se cambia por tokens y qué se admite. Con /api/mcp detrás la piden los programas de antes de 2025-06.
export async function GET(request, { params }) {
  const { ruta = [] } = await params;
  const fuera = puerta(request, "ficha");
  if (fuera) return fuera;
  return ["", "api/mcp"].includes(ruta.join("/")) ? json(fichaDelEmisor(), 200, { "Cache-Control": "public, max-age=300" }) : json({ error: "No existe" }, 404);
}
