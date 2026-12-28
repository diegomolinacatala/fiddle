import { NextResponse } from "next/server";
import { getCliente, getNegocio, clientePublico } from "@/lib/store";
import { deshacerCambios, leerInstantanea, MINUTOS_DESHACER_CAMBIOS } from "@/lib/deshacer";
import { notificarCliente } from "@/lib/wallet";
import { plantillaDeCaja } from "@/lib/plantilla";
import { quienDeRequest } from "@/lib/quien";
import { conPrograma } from "@/lib/tipos/motor";
import { jsonError, errorInterno, exigirNegocio } from "@/lib/http";
import { todas } from "@/lib/aLaVez";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// «Deshacer cambios» de la ficha de la caja (lib/deshacer.js): la tarjeta vuelve
// a como estaba al escanearla y lo hecho desde entonces sale del historial.
// POST /api/accion/deshacer  body: { serial, instantanea, toques? }  (`toques`: lo hecho en esta ficha, lib/deshacer.js)
export async function POST(request) {
  try {
    const { serial, instantanea, toques } = (await request.json().catch(() => null)) || {};
    if (typeof serial !== "string" || typeof instantanea !== "string") return jsonError("Falta serial o instantanea", 400);

    const cliente = await getCliente(serial);
    if (!cliente) return jsonError("Cliente no encontrado", 404);
    if (cliente.fusionado_en) return jsonError("Esta tarjeta se pasó a una nueva. Vuelve a escanear al cliente.", 409);
    if (cliente.borrado_en) return jsonError("Esta tarjeta se borró a petición del cliente.", 410);

    const leida = getNegocio(cliente.negocio);
    const [{ sesion, respuesta }, negocio] = await todas([exigirNegocio(request, cliente.negocio, "caja", { leida }), leida]);
    if (respuesta) return respuesta;
    if (!negocio) return jsonError("Negocio no encontrado", 404);

    const antes = await leerInstantanea(instantanea, serial);
    if (!antes) {
      return NextResponse.json(
        { ok: false, caducada: true, mensaje: `Ya no se puede deshacer: la ficha lleva abierta más de ${MINUTOS_DESHACER_CAMBIOS} minutos. ${conPrograma(negocio) ? "Usa «Corregir»." : "Corrígelo con «−»."}`, cliente: clientePublico(cliente) },
        { status: 410 },
      );
    }

    // Quién lo deshizo, si se sabe; no se pide el PIN para dejar algo como estaba.
    const quien = sesion.rol === "caja" ? await quienDeRequest(request, negocio.slug, plantillaDeCaja(negocio)) : null;
    const r = await deshacerCambios(cliente, antes, { actor: sesion.rol, empleado: quien?.id ?? null, toques: Number.isInteger(toques) ? toques : 0 });
    if (!r.ok) {
      return NextResponse.json(
        {
          ok: false,
          // Junta con la de antes no hay vuelta atrás: el botón se quita (`caducada`), que reintentar daría lo mismo.
          ...(r.junta ? { caducada: true } : {}),
          mensaje: r.junta
            ? `Esta tarjeta acaba de juntarse con la que el cliente tenía antes: ya no se puede deshacer. ${conPrograma(negocio) ? "Usa «Corregir»." : "Corrígelo con «−»."}`
            : "Otra caja acaba de tocar a este cliente. Míralo y vuelve a intentarlo.",
          cliente: clientePublico(await getCliente(serial)),
        },
        { status: 409 },
      );
    }
    // La tarjeta de su teléfono vuelve con ella, sin `antes`: deshacer un canje parecería una
    // cartilla recién llena, y Android sonaría con «tu premio te espera».
    const aviso = r.cambiado ? await notificarCliente(r.cliente, negocio) : null;
    return NextResponse.json({ ok: true, cliente: clientePublico(r.cliente), quitados: r.quitados, aviso });
  } catch (e) {
    return errorInterno("deshacer", e);
  }
}
