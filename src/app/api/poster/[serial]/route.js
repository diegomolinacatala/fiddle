import { getCliente, getNegocio } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { conPrograma } from "@/lib/tipos/motor";
import { posterDe } from "@/lib/poster/render";
import { conDisenoPedido } from "@/lib/poster/pedido";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";
import { webpDe } from "../arte";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// La tarjeta abierta pide una imagen por cada cambio, no cada tres segundos: 90 por
// minuto da para muchas en la misma wifi de la tienda y corta un bucle.
const LIMITE = { max: 90, ventanaMs: 60 * 1000 };

// GET /api/poster/<serial>?v=<programa_v> -> el dibujo de la tarjeta de ese cliente (WebP),
// en las tiendas con uno de los tipos de lib/tipos. Pública como /p/<serial>: el serial es la
// llave de la tarjeta. El dibujo no lleva el nombre de nadie, solo lo que enseña el pase.
//
// `v` no cambia lo que se dibuja (sale siempre de lo guardado): es para que el navegador
// pida otra cuando la tarjeta cambia. Solo se deja guardar la que está al día, en privado y
// cinco minutos: también cambia sola (un saldo que caduca a medianoche).
export async function GET(request, { params }) {
  try {
    if (limiteEnMemoria(`poster:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const { serial } = await params;
    const pedida = await getCliente(serial);
    if (!pedida) return jsonError("Tarjeta no encontrada", 404);
    if (pedida.borrado_en) return jsonError("Esta tarjeta se ha borrado", 410);
    // La de una tarjeta ya fusionada es la vigente: con ella está lo suyo (lib/unaTarjeta.js).
    const cliente = pedida.fusionado_en ? await clienteVigente(getCliente, serial) : pedida;
    const guardado = cliente ? await getNegocio(cliente.negocio) : null;
    if (!guardado || !conPrograma(guardado)) return jsonError("Tarjeta no encontrada", 404);

    const q = new URL(request.url).searchParams;
    const imagen = await webpDe(posterDe(cliente, conDisenoPedido(guardado, q)));
    const alDia = q.get("v") === String(cliente.programa_v ?? 0);
    return new Response(imagen, {
      headers: { "content-type": "image/webp", "cache-control": alDia ? "private, max-age=300" : "private, no-store" },
    });
  } catch (e) {
    return errorInterno("poster", e);
  }
}
