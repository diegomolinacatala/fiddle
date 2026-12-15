import { conectar, enPruebas, sincronizar } from "@/lib/facturacion";
import { esSlug } from "@/lib/negocios";

export async function POST(request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!enPruebas() || !secreto) return new Response(null, { status: 503 });
  const stripe = conectar();
  let evento;
  try {
    evento = stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature"), secreto);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!evento.livemode && [
    "checkout.session.completed", "checkout.session.async_payment_succeeded",
    "invoice.paid", "invoice.payment_failed", "customer.subscription.updated",
    "customer.subscription.deleted",
  ].includes(evento.type)) {
    const id = evento.data.object.customer;
    if (id) {
      const cliente = await stripe.customers.retrieve(id);
      const slug = cliente.metadata?.tienda;
      if (slug && esSlug(slug)) await sincronizar(stripe, slug, id);
    }
  }
  return Response.json({ recibido: true });
}
