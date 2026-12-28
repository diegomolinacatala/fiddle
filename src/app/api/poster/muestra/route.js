import { getNegocio } from "@/lib/store";
import { esSlug, normalizarPoster } from "@/lib/negocios";
import { versionDe } from "@/lib/rutasImagen";
import { posterDe } from "@/lib/poster/armar";
import { conDisenoPedido } from "@/lib/poster/pedido";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";
import { clasicaDe, conPosterClasico, cuentasDeVersion, versionClasica } from "@/lib/poster/clasicas";
import { especialDe } from "@/lib/poster/especiales";
import { posterValido } from "@/lib/poster/catalogo";
import { conEspeciales } from "@/lib/tipos/disponibles";
import { clienteDeVista } from "@/app/[negocio]/manager/clienteDeVista";
import { webpDe, coloresDe, ESCALA_MOVIL, ESCALA_VISTA } from "../arte";
import { muestraDe } from "../muestra";

export const runtime = "nodejs";

const LIMITE = { max: 120, ventanaMs: 60 * 1000 };

// GET /api/poster/muestra?b=<slug>&v=<huella> -> cómo es la tarjeta de una tienda (WebP), con
// lo que lleva el primer ejemplo de su tipo. Pública: es lo que ve quien aún no la tiene, en
// la página de la tienda. De ningún cliente.
//
// Con `&s=<cuentas>` (rutaDeVista en lib/poster/clasicas.js), la cartilla con esos puntos y lo que las vistas
// previas del panel necesitan: { imagen, paleta }, como /api/poster/previa pero de lo GUARDADO. Así «Tu
// tarjeta», los avisos y la ficha la sacan de la CDN y no la vuelve a dibujar cada visita. Sin serial: dos
// clientes con las mismas cuentas son la misma dirección. Con `&diseno=&paleta=`, cómo quedaría con otra de las
// especiales (la galería del editor, mientras no se ha tocado nada): solo esas, que son las que se ofrecen.
//
// Como /api/imagen: solo se dibuja la URL canónica (la huella del diseño de ahora) y lo demás
// se manda a ella. Un día y no un año: los ejemplos llevan fechas («hasta el 5 mar»).
//
// La muestra y la de «Tu tarjeta» (una por tienda y diseño) se guardan también fuera de la función, que la CDN
// se vacía con cada despliegue. Las de otras cuentas no: cualquiera podría ir pidiéndolas todas.
export async function GET(request) {
  const url = new URL(request.url), q = url.searchParams;
  const slug = q.get("b");
  if (!esSlug(slug)) return jsonError("Falta ?b=<negocio>", 400);
  try {
    if (limiteEnMemoria(`muestra:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const guardado = await getNegocio(slug);
    const especial = guardado && q.get("s") ? especialPedida(guardado, q) : null;
    const negocio = especial ? { ...guardado, poster: especial } : guardado && conDisenoPedido(guardado, q);
    const muestra = guardado ? muestraDe(especial ? negocio : guardado) : null;
    if (!muestra) return jsonError("Negocio desconocido", 404);

    const pedido = negocio === guardado ? {} : { diseno: negocio.poster.diseno, ...(negocio.poster.paleta ? { paleta: negocio.poster.paleta } : {}) };
    const cuentas = q.get("s") && conPosterClasico(negocio) ? cuentasDeVersion(q.get("s"), guardado) : null;
    const canonica = `/api/poster/muestra?${new URLSearchParams({ b: slug, v: versionDe(guardado), ...(cuentas ? { s: versionClasica(cuentas) } : {}), ...pedido })}`;
    if (`${url.pathname}${url.search}` !== canonica) {
      return new Response(null, { status: 308, headers: { location: new URL(canonica, request.url).toString(), "cache-control": "public, max-age=300, s-maxage=300" } });
    }
    const guardable = { "cache-control": "public, max-age=86400, s-maxage=86400" };
    if (cuentas) {
      const fuera = versionClasica(cuentas) === versionClasica(cuentasDeVersion(versionClasica(clienteDeVista(guardado)), guardado));
      const poster = posterDe({ ...muestra, ...cuentas }, negocio), imagen = await webpDe(poster, ESCALA_VISTA, { fuera });
      return Response.json({ imagen: `data:image/webp;base64,${imagen.toString("base64")}`, paleta: coloresDe(poster) }, { headers: guardable });
    }
    return new Response(await webpDe(posterDe(muestra, negocio), ESCALA_MOVIL, { fuera: true }), { headers: { "content-type": "image/webp", ...guardable } });
  } catch (e) {
    return errorInterno("poster muestra", e);
  }
}

/** La especial que se pide, si a esa tienda se le ofrecen y existe con esos colores. */
function especialPedida(negocio, q) {
  const poster = normalizarPoster({ diseno: q.get("diseno"), paleta: q.get("paleta") });
  return poster && clasicaDe(negocio) && conEspeciales(negocio) && especialDe(poster.diseno) && posterValido(poster) ? poster : null;
}
