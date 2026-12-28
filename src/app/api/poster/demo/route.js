import { limpiar, tarjetaDe, PUNTOS_WEB } from "@/app/home/tarjeta/opciones";
import { especialesActivos } from "@/lib/tipos/disponibles";
import { posterDe } from "@/lib/poster/armar";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";
import { webpDe, ESCALA_MOVIL } from "../arte";

export const runtime = "nodejs";
// Sin `dynamic = "force-dynamic"`: con él, Next se salta la caché de datos (`fuera`). Leer la petición ya la
// hace dinámica.

// Elegir colores de uno en uno son muchas imágenes seguidas, y casi todas salen ya de la CDN.
const LIMITE = { max: 150, ventanaMs: 60 * 1000 };

// GET /api/poster/demo?d=<especial>&p=<paleta>&i=<icono>[&j=<segundo icono>]&s=<puntos>[&x=1][&n=<nombre>]
// -> una tarjeta especial con lo elegido en la demo de la web (WebP). Pública y sin tiendas: todo pasa
// por limpiar(), así que fuera del nombre solo hay lo que está en las listas. Va a la CDN: la misma
// elección es la misma imagen para todos. En producción no existe hasta encender ESPECIALES.
export async function GET(request) {
  if (!especialesActivos()) return jsonError("No encontrado", 404);
  try {
    if (limiteEnMemoria(`demo:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const q = new URL(request.url).searchParams;
    const e = limpiar({ diseno: q.get("d"), paleta: q.get("p"), icono: q.get("i"), icono2: q.get("j"), cartillas: q.get("j") ? 2 : 1, nombre: q.get("n") || "" });
    if (!e.diseno) return jsonError("Ese diseño no existe", 404);
    const puntos = q.get("s"), { negocio, cliente } = tarjetaDe(e, { ...(puntos ? { puntos } : {}), premios: q.get("x") ? 1 : 0 });
    const poster = posterDe(cliente, negocio);
    // Lo que piden todos al llegar a «¿Cómo la quieres?» (sin nombre todavía, un premio y los puntos de partida)
    // se guarda también fuera: son 1.520 dibujos y salen de nuestras listas. Lo demás no, y menos con un nombre
    // escrito: serían infinitos y esta dirección es pública.
    const fuera = !e.nombre.trim() && e.cartillas === 1 && cliente.sellos === PUNTOS_WEB && !q.get("x");
    return new Response(await webpDe({ ...poster, clave: `demo:${JSON.stringify(e)}` }, ESCALA_MOVIL, { fuera }), {
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400, s-maxage=31536000" },
    });
  } catch (err) {
    return errorInterno("poster demo", err);
  }
}
