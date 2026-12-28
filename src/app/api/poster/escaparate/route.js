import { escaparateDe } from "@/lib/poster/galeria";
import { svgArte } from "@/lib/poster/dibujar";
import { simular, svgDeWallet } from "@/lib/poster/simular";
import { especialesActivos } from "@/lib/tipos/disponibles";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { urlWeb } from "@/lib/url";
import { jsonError, errorInterno } from "@/lib/http";
import { guardado } from "../arte";

export const runtime = "nodejs";
// Sin `dynamic = "force-dynamic"`: con él, Next se salta la caché de datos (`guardado`). Leer la petición ya la
// hace dinámica.

const LIMITE = { max: 90, ventanaMs: 60 * 1000 };

// GET /api/poster/escaparate?d=<diseño> -> una tarjeta entera, como en el iPhone (con su QR y sus
// campos), para «A medida» en la web. Pública: solo se elige cuál, de los que hay, así que son treinta
// y pico imágenes y las sirve la CDN, que se vacía con cada despliegue: dibujarlas todas otra vez era un
// segundo de CPU por tarjeta, así que se guardan también fuera. En producción no existe hasta encender ESPECIALES.
export async function GET(request) {
  if (!especialesActivos()) return jsonError("No encontrado", 404);
  try {
    if (limiteEnMemoria(`escaparate:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const carta = escaparateDe(new URL(request.url).searchParams.get("d"));
    if (!carta) return jsonError("Ese diseño no existe", 404);
    const { poster } = carta, encima = { campos: carta.campos, qr: `${urlWeb()}/home`, codigo: "K7M", escala: 2 };
    const webp = await guardado(["escaparate", poster.paleta.fondo, svgArte(poster), svgDeWallet(poster, encima)], async () => {
      const [{ default: sharp }, png] = await Promise.all([import("sharp"), simular(poster, encima)]);
      return sharp(png).webp({ quality: 82 }).toBuffer();
    });
    return new Response(webp, {
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400, s-maxage=31536000" },
    });
  } catch (err) {
    return errorInterno("poster escaparate", err);
  }
}
