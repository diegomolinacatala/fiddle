import { conectar, habilitado, sincronizar } from "@/lib/facturacion";
import { conTurno, leerVinculo } from "@/lib/vinculoStripe";
import { esProduccion } from "@/lib/url";
import { esSlug } from "@/lib/negocios";

const eventos = new Set([
  "checkout.session.completed", "checkout.session.async_payment_succeeded",
  "invoice.paid", "invoice.payment_failed", "customer.subscription.updated",
  "customer.subscription.deleted",
]);

export async function POST(request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!habilitado() || !secreto) return new Response(null, { status: 503 });
  const stripe = conectar();
  let evento;
  try {
    evento = stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature"), secreto);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (evento.livemode !== esProduccion()) return new Response(null, { status: 400 });
  if (eventos.has(evento.type)) {
    const id = evento.data.object.customer;
    if (typeof id === "string") {
      try {
        // En producción solo manda el vínculo guardado en la base de Fiddle.
        const slug = esProduccion() ? (await leerVinculo("cliente", id))?.tienda
          : (await stripe.customers.retrieve(id)).metadata?.tienda;
        if (slug && esSlug(slug)) {
          await conTurno(slug, turno => sincronizar(stripe, slug, id, turno));
        }
      } catch {
        // Stripe reintenta si otra entrega tiene el turno o la base no está disponible.
        return new Response(null, { status: 503 });
      }
    }
  }
  return Response.json({ recibido: true });
}
