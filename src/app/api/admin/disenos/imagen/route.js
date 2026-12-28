import { dibujoDe } from "@/lib/poster/galeria";
import { webpPorPartes, ESCALA_VISTA } from "@/app/api/poster/arte";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
// Sin `dynamic = "force-dynamic"`: con él, Next se salta la caché de datos (webpPorPartes) y vuelve a dibujar
// cada una en cada despliegue. Leer la sesión ya la hace dinámica.

const ESCALA_BALDA = 1.4; // unos 450 px: nítida a 200 en una pantalla de 2×

// GET /api/admin/disenos/imagen?d=<diseño>&t=<tipo>&e=<estado>&p=<paleta>&n=<nombre>&m=<marca>&a=<color>&c=1&g=1
// -> el dibujo de una carta de la galería (WebP). `c`: solo la cabecera (el icono y el nombre de la tienda),
// transparente; sin él, todo lo demás, que no lleva el nombre. CaraPoster pone una encima de otra. `g`: en grande. Solo el admin. `v` (la versión)
// no se lee: está para que el navegador pueda guardarla y pida otra tras un despliegue.
export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const q = new URL(request.url).searchParams;
    const dibujo = dibujoDe({ diseno: q.get("d"), tipo: q.get("t"), estado: q.get("e"), paleta: q.get("p"), nombre: q.get("n"), marca: q.get("m"), accent: q.get("a") });
    if (!dibujo) return jsonError("Ese diseño no existe", 404);
    return new Response(await webpPorPartes(dibujo, q.get("g") ? ESCALA_VISTA : ESCALA_BALDA, q.get("c") === "1"), {
      headers: { "content-type": "image/webp", "cache-control": q.get("v") ? "private, max-age=604800" : "private, no-store" },
    });
  } catch (e) {
    return errorInterno("admin disenos imagen", e);
  }
}
