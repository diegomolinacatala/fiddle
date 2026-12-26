import { dibujoDe } from "@/lib/poster/galeria";
import { webpDe, ESCALA_VISTA } from "@/app/api/poster/arte";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ESCALA_BALDA = 1.4; // unos 450 px: nítida a 200 en una pantalla de 2×

// GET /api/admin/disenos/imagen?d=<diseño>&t=<tipo>&e=<estado>&p=<paleta>&n=<nombre>&m=<marca>&a=<color>&g=1
// -> el dibujo de una carta de la galería (WebP). `g`: en grande. Solo el admin. `v` (la versión)
// no se lee: está para que el navegador pueda guardarla y pida otra tras un despliegue.
export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const q = new URL(request.url).searchParams;
    const dibujo = dibujoDe({ diseno: q.get("d"), tipo: q.get("t"), estado: q.get("e"), paleta: q.get("p"), nombre: q.get("n"), marca: q.get("m"), accent: q.get("a") });
    if (!dibujo) return jsonError("Ese diseño no existe", 404);
    return new Response(await webpDe(dibujo, q.get("g") ? ESCALA_VISTA : ESCALA_BALDA), {
      headers: { "content-type": "image/webp", "cache-control": q.get("v") ? "private, max-age=604800" : "private, no-store" },
    });
  } catch (e) {
    return errorInterno("admin disenos imagen", e);
  }
}
