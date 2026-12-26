import { getNegocio } from "@/lib/store";
import { esSlug } from "@/lib/negocios";
import { versionDe } from "@/lib/rutasImagen";
import { posterDe } from "@/lib/poster/render";
import { conDisenoPedido } from "@/lib/poster/pedido";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";
import { webpDe } from "../arte";
import { muestraDe } from "../muestra";

export const runtime = "nodejs";

const LIMITE = { max: 120, ventanaMs: 60 * 1000 };

// GET /api/poster/muestra?b=<slug>&v=<huella> -> cómo es la tarjeta de una tienda (WebP), con
// lo que lleva el primer ejemplo de su tipo. Pública: es lo que ve quien aún no la tiene, en
// la página de la tienda. De ningún cliente.
//
// Como /api/imagen: solo se dibuja la URL canónica (la huella del diseño de ahora) y lo demás
// se manda a ella. Un día y no un año: los ejemplos llevan fechas («hasta el 5 mar»).
export async function GET(request) {
  const url = new URL(request.url), q = url.searchParams;
  const slug = q.get("b");
  if (!esSlug(slug)) return jsonError("Falta ?b=<negocio>", 400);
  try {
    if (limiteEnMemoria(`muestra:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const guardado = await getNegocio(slug);
    const muestra = guardado ? muestraDe(guardado) : null;
    if (!muestra) return jsonError("Negocio desconocido", 404);

    const negocio = conDisenoPedido(guardado, q);
    const pedido = negocio === guardado ? {} : { diseno: negocio.poster.diseno, ...(negocio.poster.paleta ? { paleta: negocio.poster.paleta } : {}) };
    const canonica = `/api/poster/muestra?${new URLSearchParams({ b: slug, v: versionDe(guardado), ...pedido })}`;
    if (`${url.pathname}${url.search}` !== canonica) {
      return new Response(null, { status: 308, headers: { location: new URL(canonica, request.url).toString(), "cache-control": "public, max-age=300, s-maxage=300" } });
    }
    return new Response(await webpDe(posterDe(muestra, negocio)), {
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400, s-maxage=86400" },
    });
  } catch (e) {
    return errorInterno("poster muestra", e);
  }
}
