import { getCliente, getNegocio } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { aPantallaCompleta, versionDeTarjeta } from "@/lib/poster/clasicas";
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
// en las tiendas que la llevan a pantalla completa. Pública como /p/<serial>: el serial es la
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
    const q = new URL(request.url).searchParams, negocio = guardado && conDisenoPedido(guardado, q);
    if (!negocio || !aPantallaCompleta(negocio)) return jsonError("Tarjeta no encontrada", 404);

    const imagen = await webpDe(posterDe(cliente, negocio));
    const alDia = q.get("v") === String(versionDeTarjeta(cliente, negocio));
    return new Response(imagen, {
      headers: { "content-type": "image/webp", "cache-control": alDia ? "private, max-age=300" : "private, no-store" },
    });
  } catch (e) {
    return errorInterno("poster", e);
  }
}
