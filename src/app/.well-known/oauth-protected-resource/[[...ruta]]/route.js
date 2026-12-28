import { fichaDelRecurso } from "@/lib/conector/oauth";
import { json, puerta } from "@/lib/conector/respuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /.well-known/oauth-protected-resource[/api/mcp] (RFC 9728): qué es /api/mcp y quién da sus
// permisos. A ella apunta el 401 de /api/mcp; la de sin ruta es por si un programa la prueba.
export async function GET(request, { params }) {
  const { ruta = [] } = await params;
  const fuera = puerta(request, "ficha");
  if (fuera) return fuera;
  return ["", "api/mcp"].includes(ruta.join("/")) ? json(fichaDelRecurso(), 200, { "Cache-Control": "public, max-age=300" }) : json({ error: "No existe" }, 404);
}
