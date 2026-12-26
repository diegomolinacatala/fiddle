import { NextResponse } from "next/server";
import { getCliente, getNegocio } from "@/lib/store";
import { accesoATarjeta } from "@/lib/gestion";
import { cambiarPromos, borrarCliente, datosDeCliente, ficheroDeDatos } from "@/lib/derechos";
import { cookieDeTarjeta } from "@/lib/recordar";
import { jsonError, errorInterno } from "@/lib/http";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { llevaPin } from "@/lib/apple/pase";
import { pinDeTarjeta } from "@/lib/pinTarjeta";
import { TIPOS, CLAVES_TIPOS, camposDePrograma, conPrograma, contexto, debeAlgo, vistaDePrograma } from "@/lib/tipos/motor";
import { euros } from "@/lib/tipos/contrato";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Probar llaves a ciegas no lleva a ningún sitio (32 caracteres al azar), pero
// tampoco hace falta dejarlo: 30 por minuto sobran para quien la usa de verdad.
const LIMITE = { max: 30, ventanaMs: 60 * 1000 };

// Recién sacada, gastada o caducada: no hay nada que perder.
const SIN_NADA = ["nueva", "gastada", "caducada"];

/**
 * Lo que se pierde al borrar una tarjeta de los tipos de lib/tipos, para decirlo ANTES: con
 * las palabras del propio pase («Tu bono ahora: 7 cafés»). También lo que quede de otro tipo que
 * la tienda llevara antes, que sigue guardado. `pagado`: hay algo que el cliente ya pagó.
 * null si no lleva nada de esto (la de puntos ya dice lo suyo).
 * @returns {{lineas:string[], pagado:boolean}|null}
 */
function loQuePierde(cliente, negocio) {
  const ctx = contexto(negocio), lineas = [];
  const vista = conPrograma(negocio) ? vistaDePrograma(cliente, negocio, ctx) : null;
  if (vista && !SIN_NADA.includes(vista.estado)) {
    const campo = camposDePrograma(cliente, negocio, ctx).principales.find((f) => f.changeMessage);
    const frase = campo ? campo.changeMessage.replace("%@", () => String(campo.value)).replace(/\.$/, "") : "";
    // A veces lo que suena no es lo que lleva sino lo que le falta («Te faltan 160 puntos»):
    // entonces, primero la cifra grande de la tarjeta («340 puntos»).
    const { titular, unidad } = vista;
    if (unidad && unidad !== "€" && !(frase.match(/\d[\d.,]*/g) || []).includes(titular)) lineas.push(`${titular} ${unidad}`);
    if (frase) lineas.push(frase);
  }
  for (const clave of CLAVES_TIPOS) {
    if (clave === negocio.tipo || !cliente.programa?.[clave]) continue;
    const { centimos, unidades } = TIPOS[clave].debe(cliente.programa[clave], ctx);
    if (centimos > 0) lineas.push(`${TIPOS[clave].nombre}: ${euros(centimos, { siempre: true })}`);
    else if (unidades > 0) lineas.push(`${TIPOS[clave].nombre}: ${unidades} sin usar`);
  }
  return lineas.length || conPrograma(negocio) ? { lineas, pagado: debeAlgo(cliente.programa, ctx) } : null;
}

/**
 * "Tu tarjeta y tus datos" (/p/<serial>/datos): lo que el cliente hace solo.
 * POST /api/tarjeta/<serial>/datos  { llave?, accion, quiere? }
 *   accion "ver"        cómo está: código, si recibe promos; en los tipos de lib/tipos, qué
 *                       perdería al borrarla y, si lleva dinero, el PIN que pide la caja
 *   accion "promos"     { quiere: true|false }
 *   accion "descargar"  todo lo que guardamos (arts. 15 y 20), en JSON
 *   accion "borrar"     la tarjeta y sus datos (art. 17)
 *
 * Entra quien trae la LLAVE (la del reverso del pase, tras el #) o la COOKIE del
 * teléfono que la sacó (lib/gestion.js). El serial solo no: va en el QR.
 */
export async function POST(request, { params }) {
  try {
    if (limiteEnMemoria(`datos:${ipDe(request) || "?"}`, LIMITE)) return jsonError("Demasiados intentos. Prueba en un minuto.", 429);
    // Solo desde nuestra propia página: otra web no puede borrar la tarjeta de quien la visita.
    if (request.headers.get("sec-fetch-site") === "cross-site") return jsonError("No permitido", 403);

    const { serial } = await params;
    const { llave, accion, quiere } = await request.json().catch(() => ({}));
    const cliente = await getCliente(serial);
    const via = accesoATarjeta(cliente, { cookies: request.cookies, llave });
    if (!via) {
      return jsonError(cliente?.borrado_en ? "Esta tarjeta ya está borrada." : "No podemos comprobar que esta tarjeta es tuya.", cliente?.borrado_en ? 410 : 403);
    }
    const negocio = await getNegocio(cliente.negocio);
    if (!negocio) return jsonError("Tienda no encontrada", 404);

    if (accion === "ver") {
      const pierde = loQuePierde(cliente, negocio);
      return NextResponse.json({
        codigo: cliente.codigo, promos: !cliente.promos_no,
        ...(pierde ? { pierde } : {}),
        // Solo aquí, con la llave o la cookie comprobadas: /p/<serial> se abre con lo que va en el QR.
        ...(llevaPin(negocio) ? { pin: pinDeTarjeta(cliente) } : {}),
      }, { headers: { "cache-control": "no-store" } });
    }
    if (accion === "promos" && typeof quiere === "boolean") {
      const nuevo = await cambiarPromos(cliente, negocio, quiere, "cliente");
      return NextResponse.json({ promos: !nuevo?.promos_no });
    }
    if (accion === "descargar") {
      return new NextResponse(JSON.stringify(await datosDeCliente(cliente, negocio), null, 2), {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "content-disposition": `attachment; filename="${ficheroDeDatos(cliente)}"`,
          "cache-control": "no-store",
        },
      });
    }
    if (accion === "borrar") {
      await borrarCliente(cliente, negocio, { motivo: "cliente", rol: "cliente" });
      const respuesta = NextResponse.json({ ok: true });
      // Este teléfono ya no tiene tarjeta aquí: el próximo escaneo le da una nueva.
      respuesta.cookies.set(cookieDeTarjeta(cliente.negocio), "", { path: "/", maxAge: 0 });
      return respuesta;
    }
    return jsonError("Acción no válida", 400);
  } catch (e) {
    return errorInterno("tarjeta datos", e);
  }
}
