import { catalogoReal, listo } from "./catalogoStripe";
import { leerVinculo } from "./vinculoStripe";
import { clienteDePrueba } from "./cobroDePrueba";
import Stripe from "stripe";
import { createHash } from "node:crypto";
import { appUrl, esProduccion } from "./url";
import { getNegocio, saveNegocio, leerCobro, guardarCobro } from "./store";

// Catálogo exclusivo del sandbox. Nunca aceptar importes, clientes ni precios del navegador.
export const precios = new Map([
  ["basico-mes", "price_1UmxwB9IiELpK8gt4cfXpOhh"],
  ["basico-anual", "price_1Umydg9IiELpK8gtYXgJkdCH"],
  ["pro-mes", "price_1UmxwJ9IiELpK8gt3OBg4th8"],
  ["pro-anual", "price_1Umydj9IiELpK8gtmpChFFn7"],
]);

export function enPruebas() {
  return !esProduccion() && !process.env.SUPABASE_URL &&
    /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY?.trim() || "");
}

export const habilitado = () => enPruebas() || listo();
export const admiteAltas = () => enPruebas() || (listo() && process.env.STRIPE_COBROS === "1");
export const catalogo = () => esProduccion() ? catalogoReal() : precios;
export const fichaDe = slug => esProduccion() ? leerVinculo("tienda", slug) : leerCobro(slug);

export function conectar() {
  if (!habilitado()) throw new Error("Facturación desactivada");
  return new Stripe(process.env.STRIPE_SECRET_KEY.trim(), { maxNetworkRetries: 2 });
}

export function origen() {
  const dominio = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return new URL(process.env.STRIPE_RETURN_ORIGIN || process.env.APP_URL?.trim() || (dominio ? "https://" + dominio : appUrl())).origin;
}

export async function clienteDe(stripe, n, turno) {
  const anterior = await fichaDe(n.slug);
  if (anterior) return anterior;
  const cliente = await stripe.customers.create({ metadata: { tienda: n.slug } }, {
    idempotencyKey: ["fiddle", origen(), n.slug, n.creado].join(":"),
  });
  const ficha = { cliente: cliente.id };
  if (turno) await turno.vincular(cliente.id);
  else await guardarCobro(n.slug, ficha);
  return ficha;
}

export async function contratar(stripe, slug, cliente, opcion, retorno = origen()) {
  const precio = catalogo().get(opcion);
  if (!precio) throw new Error("Precio desconocido");
  const volver = retorno + "/" + slug + "/ajustes";
  const abiertas = await stripe.checkout.sessions.list({ customer: cliente, status: "open" });
  for (const sesion of abiertas.data) {
    if (sesion.metadata?.tienda !== slug) continue;
    if (sesion.metadata.opcion === opcion && sesion.metadata.precio === precio &&
        sesion.cancel_url === volver + "#plan") return sesion.url;
    await stripe.checkout.sessions.expire(sesion.id);
  }
  // Dos pulsaciones simultáneas deben abrir la misma sesión, incluso en instancias distintas.
  const intento = [volver, cliente, opcion, Math.floor(Date.now() / 60000), ...abiertas.data.map(s => s.id)].join(":");
  const clave = createHash("sha256").update(intento).digest("hex");
  const sesion = await stripe.checkout.sessions.create({
    mode: "subscription", customer: cliente, locale: "es",
    integration_identifier: "fiddle_" + Array.from(Buffer.from(clave.slice(0, 16), "hex"), n => String.fromCharCode(97 + n % 26)).join(""),
    line_items: [{ price: precio, quantity: 1 }],
    automatic_tax: { enabled: true }, billing_address_collection: "required",
    customer_update: { address: "auto", name: "auto" }, tax_id_collection: { enabled: true },
    metadata: { tienda: slug, opcion, precio }, subscription_data: { metadata: { tienda: slug } },
    custom_text: { submit: { message: `Al pagar aceptas las [condiciones de fiddle](${retorno}/condiciones).` } },
    success_url: volver + "?cobro=volver#plan", cancel_url: volver + "#plan",
  }, { idempotencyKey: clave });
  return sesion.url;
}

// Releer Stripe evita aplicar una instantánea antigua ante reintentos o eventos desordenados.
export async function sincronizar(stripe, slug, cliente, turno) {
  const ficha = await fichaDe(slug);
  if (!ficha || ficha.cliente !== cliente) return null;
  const prueba = clienteDePrueba(slug);
  const n = prueba ? { planBase: ficha.plan } : await getNegocio(slug, { incluirArchivados: true });
  if (!n) return null;
  const { data, has_more } = await stripe.subscriptions.list({
    customer: cliente, status: "all", limit: 100, expand: ["data.latest_invoice"],
  });
  const propias = data.filter(s => s.metadata?.tienda === slug && s.customer === cliente && s.livemode === esProduccion());
  const abiertas = propias.filter(s => !["canceled", "incomplete_expired"].includes(s.status));
  if (esProduccion() && (has_more || abiertas.length > 1 || propias.length !== data.length)) {
    throw new Error("Revisar suscripciones de la tienda");
  }
  const vigente = abiertas[0];
  let plan = null;
  if (vigente) {
    const items = vigente.items.data;
    const opcion = [...catalogo()].find(([, id]) => id === items[0]?.price.id)?.[0];
    if (opcion && items.length === 1 && (!esProduccion() || items[0].quantity === 1) && vigente.status === "active" && vigente.latest_invoice?.status === "paid") {
      plan = opcion.split("-")[0];
      if (!turno && !prueba && ficha.suscripcion !== vigente.id) await guardarCobro(slug, { cliente, suscripcion: vigente.id });
    }
  }
  const previa = propias.find(s => s.id === ficha.suscripcion);
  if (!plan && previa && ["canceled", "unpaid"].includes(previa.status)) plan = "gratis";
  if (esProduccion()) {
    if (!turno) throw new Error("Falta el turno de facturación");
    if (plan) await turno.aplicar(cliente, plan === "gratis" ? null : vigente.id, plan);
    return { ocupada: !!vigente, plan: plan || n.planBase };
  }
  if (prueba) {
    const suscripcion = plan === "gratis" ? "" : vigente?.id;
    if (plan && (plan !== ficha.plan || suscripcion !== ficha.suscripcion)) {
      await stripe.customers.update(cliente, { metadata: { plan, suscripcion } });
    }
    return { ocupada: !!vigente, plan: plan || ficha.plan };
  }
  if (plan && plan !== n.planBase) await saveNegocio(slug, { plan });
  if (plan === "gratis") await guardarCobro(slug, { cliente });
  return { ocupada: !!vigente, plan: plan || n.planBase };
}

/**
 * Corta lo que Stripe le cobra a una tienda que se archiva o se borra: si no, seguiría
 * pagando un servicio que ya no le damos. Se corta al momento y sin prorratear (devolver
 * lo pagado lo decide una persona), y se cierran los pagos a medias para que no entre una
 * suscripción nueva después. Si Stripe falla, lanza: quien llama NO archiva ni borra.
 * Sin Stripe configurado no hay nada que cortar.
 * @returns {Promise<string[]>} las suscripciones canceladas
 */
export async function cortarSuscripcion(slug, stripe = null) {
  if (!habilitado()) return [];
  const ficha = await fichaDe(slug);
  if (!ficha?.cliente) return [];
  stripe ||= conectar();
  const abiertas = await stripe.checkout.sessions.list({ customer: ficha.cliente, status: "open", limit: 100 });
  for (const sesion of abiertas.data) {
    if (sesion.metadata?.tienda === slug) await stripe.checkout.sessions.expire(sesion.id);
  }
  const { data } = await stripe.subscriptions.list({ customer: ficha.cliente, status: "all", limit: 100 });
  const vivas = data.filter(s => s.metadata?.tienda === slug && !["canceled", "incomplete_expired"].includes(s.status));
  for (const s of vivas) await stripe.subscriptions.cancel(s.id);
  return vivas.map(s => s.id);
}
