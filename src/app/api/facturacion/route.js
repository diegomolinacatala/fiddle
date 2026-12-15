import { exigirTienda, jsonError } from "@/lib/http";
import { leerCobro } from "@/lib/store";
import { conectar, enPruebas, origen, precios, clienteDe, contratar, sincronizar } from "@/lib/facturacion";

export async function POST(request) {
  const { respuesta, sesion, negocio, slug } = await exigirTienda(request, "manager");
  if (respuesta) return respuesta;
  if (sesion.rol !== "manager") return jsonError("Solo el dueño", 403);
  if (!enPruebas()) return jsonError("Facturación desactivada", 404);
  if (request.headers.get("origin") !== origen()) return jsonError("Origen incorrecto", 403);
  const { accion } = await request.json().catch(() => null) || {};
  try {
    const stripe = conectar();
    const volver = origen() + "/" + slug + "/ajustes?cobro=volver#plan";
    if (accion === "portal" || accion === "comprobar") {
      const ficha = await leerCobro(slug);
      if (!ficha) return jsonError("No hay cuenta vinculada en esta prueba.", 409);
      if (accion === "comprobar") return Response.json(await sincronizar(stripe, slug, ficha.cliente));
      const portal = await stripe.billingPortal.sessions.create({ customer: ficha.cliente, return_url: volver });
      return Response.json({ url: portal.url });
    }
    if (!precios.has(accion) || negocio.planId !== "gratis") return jsonError("Plan no disponible", 400);
    const { cliente } = await clienteDe(stripe, negocio);
    const estado = await sincronizar(stripe, slug, cliente);
    if (!estado || estado.ocupada) return jsonError("Ya hay una suscripción. Actualiza la página para gestionarla.", 409);
    return Response.json({ url: await contratar(stripe, slug, cliente, accion) });
  } catch (e) {
    console.error("[facturación]", e.type, e.code);
    return jsonError("No se pudo conectar con Stripe. Vuelve a intentarlo en unos minutos.", 502);
  }
}
