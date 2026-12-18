import { exigirTienda, jsonError } from "@/lib/http";
import { conTurno } from "@/lib/vinculoStripe";
import { verificarVenta, listo } from "@/lib/catalogoStripe";
import { conectar, habilitado, admiteAltas, fichaDe, origen, catalogo, clienteDe, contratar, sincronizar } from "@/lib/facturacion";

export async function POST(request) {
  const { respuesta, sesion, negocio, slug } = await exigirTienda(request, "manager");
  if (respuesta) return respuesta;
  if (sesion.rol !== "manager") return jsonError("Solo el dueño", 403);
  if (!habilitado()) return jsonError("Facturación desactivada", 404);
  const retorno = request.headers.get("origin");
  if (retorno !== origen() && !(listo() && retorno === "https://www.fiddle.es")) return jsonError("Origen incorrecto", 403);
  const { accion } = await request.json().catch(() => null) || {};
  try {
    return await conTurno(slug, async turno => {
      const stripe = conectar();
      const volver = retorno + "/" + slug + "/ajustes?cobro=volver#plan";
      if (accion === "portal" || accion === "comprobar") {
        const ficha = await fichaDe(slug);
        if (!ficha) return jsonError("No hay cuenta vinculada a esta tienda.", 409);
        if (accion === "comprobar") return Response.json(await sincronizar(stripe, slug, ficha.cliente, turno));
        const portal = await stripe.billingPortal.sessions.create({ customer: ficha.cliente, return_url: volver, locale: "es" });
        return Response.json({ url: portal.url });
      }
      if (!admiteAltas() || !catalogo().has(accion) || negocio.planBase !== "gratis") return jsonError("Plan no disponible", 400);
      if (listo()) await verificarVenta(stripe, accion);
      const { cliente } = await clienteDe(stripe, negocio, turno);
      const estado = await sincronizar(stripe, slug, cliente, turno);
      if (!estado || estado.ocupada) return jsonError("Ya hay una suscripción. Actualiza la página para gestionarla.", 409);
      return Response.json({ url: await contratar(stripe, slug, cliente, accion, retorno) });
    });
  } catch (e) {
    console.error("[facturación]", e.type, e.code);
    return jsonError("No se pudo conectar con Stripe. Vuelve a intentarlo en unos minutos.", 502);
  }
}
