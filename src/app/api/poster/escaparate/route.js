import sharp from "sharp";
import { escaparateDe } from "@/lib/poster/galeria";
import { simular } from "@/lib/poster/simular";
import { especialesActivos } from "@/lib/tipos/disponibles";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { urlWeb } from "@/lib/url";
import { jsonError, errorInterno } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMITE = { max: 90, ventanaMs: 60 * 1000 };

// GET /api/poster/escaparate?d=<diseño> -> una tarjeta entera, como en el iPhone (con su QR y sus
// campos), para «A medida» en la web. Pública: solo se elige cuál, de los que hay, así que son treinta
// y pico imágenes y las sirve la CDN. En producción no existe hasta encender ESPECIALES.
export async function GET(request) {
  if (!especialesActivos()) return jsonError("No encontrado", 404);
  try {
    if (limiteEnMemoria(`escaparate:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const carta = escaparateDe(new URL(request.url).searchParams.get("d"));
    if (!carta) return jsonError("Ese diseño no existe", 404);
    const png = await simular(carta.poster, { campos: carta.campos, qr: `${urlWeb()}/home`, codigo: "K7M", escala: 2 });
    return new Response(await sharp(png).webp({ quality: 82 }).toBuffer(), {
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400, s-maxage=31536000" },
    });
  } catch (err) {
    return errorInterno("poster escaparate", err);
  }
}
