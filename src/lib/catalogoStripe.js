import { PLANES } from "@/app/home/datos";
import { esProduccion } from "./url";

export const tarifas = new Map(PLANES.filter(p => ["basico", "pro"].includes(p.id)).flatMap(p => [
  [p.id + "-mes", { importe: p.precio * 100, intervalo: "month" }],
  [p.id + "-anual", { importe: p.anual * 100, intervalo: "year" }],
]));

export function catalogoReal() {
  return new Map([...tarifas.keys()].map(opcion => [
    opcion, process.env["STRIPE_PRECIO_" + opcion.toUpperCase().replace("-", "_")]?.trim(),
  ]));
}

export function listo() {
  const ids = [...catalogoReal().values()];
  return esProduccion() && !!process.env.SUPABASE_URL?.trim() && !!process.env.SUPABASE_SERVICE_KEY?.trim() &&
    /^https:\/\/(www\.fiddle\.es|fiddle\.es|fiddle-zeta\.vercel\.app)$/.test(process.env.STRIPE_RETURN_ORIGIN?.trim() || "") &&
    /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY?.trim() || "") &&
    !!process.env.STRIPE_WEBHOOK_SECRET?.trim().startsWith("whsec_") &&
    !!process.env.STRIPE_CUENTA?.trim().startsWith("acct_") &&
    ids.every(id => /^price_[a-zA-Z0-9]+$/.test(id || "")) && new Set(ids).size === 4;
}

export function tarifaValida(p, opcion) {
  const t = tarifas.get(opcion);
  return !!t && p?.active && p.livemode && p.currency === "eur" && p.tax_behavior === "exclusive" &&
    p.unit_amount === t.importe && p.recurring?.interval === t.intervalo && p.recurring.interval_count === 1 &&
    p.recurring.usage_type === "licensed" && p.billing_scheme === "per_unit" && !p.transform_quantity &&
    p.product?.active && p.product.tax_code === "txcd_10103001";
}

// La configuración de impuestos puede cambiar después del despliegue.
export async function verificarVenta(stripe, opcion) {
  const [cuenta, precio, sede, registros] = await Promise.all([
    stripe.accounts.retrieve(),
    stripe.prices.retrieve(catalogoReal().get(opcion), { expand: ["product"] }),
    stripe.tax.settings.retrieve(),
    stripe.tax.registrations.list({ status: "active", limit: 100 }),
  ]);
  if (cuenta.id !== process.env.STRIPE_CUENTA.trim() || !cuenta.charges_enabled || !cuenta.payouts_enabled ||
      sede.status !== "active" || sede.head_office?.address?.country !== "ES" ||
      !registros.data.some(r => r.country === "ES" && r.status === "active" && r.livemode) ||
      !tarifaValida(precio, opcion)) throw new Error("Configuración de venta incompleta");
}
