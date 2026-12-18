import { beforeEach, afterEach, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { listo, verificarVenta, tarifaValida } from "@/lib/catalogoStripe";
import { admiteAltas, catalogo, enPruebas, sincronizar } from "@/lib/facturacion";
import { POST } from "@/app/api/stripe/webhook/route";

vi.mock("@/lib/store", () => ({
  getNegocio: async () => ({ planBase: "gratis" }), guardarCobro: vi.fn(), leerCobro: vi.fn(), saveNegocio: vi.fn(),
}));
vi.mock("@/lib/vinculoStripe", () => ({
  leerVinculo: async () => ({ cliente: "cus_a" }), conTurno: vi.fn(),
}));

beforeEach(() => {
  for (const [k,v] of Object.entries({
    VERCEL_ENV: "production", SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_KEY: "prueba",
    STRIPE_CUENTA: "acct_simulada", STRIPE_SECRET_KEY: "sk_live_simulada", STRIPE_WEBHOOK_SECRET: "whsec_simulada",
    STRIPE_RETURN_ORIGIN: "https://www.fiddle.es", STRIPE_COBROS: "1",
    STRIPE_PRECIO_BASICO_MES: "price_a", STRIPE_PRECIO_BASICO_ANUAL: "price_b",
    STRIPE_PRECIO_PRO_MES: "price_c", STRIPE_PRECIO_PRO_ANUAL: "price_d",
  })) vi.stubEnv(k,v);
});
afterEach(() => vi.unstubAllEnvs());

const precio = {
  active: true, livemode: true, currency: "eur", tax_behavior: "exclusive", unit_amount: 29000,
  recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
  billing_scheme: "per_unit", product: { active: true, tax_code: "txcd_10103001" },
};

it("separa la venta de la recepción de eventos", () => {
  expect(admiteAltas()).toBe(true);
  expect(enPruebas()).toBe(false);
  expect(catalogo().get("basico-anual")).toBe("price_b");
  vi.stubEnv("STRIPE_COBROS","0");
  expect(admiteAltas()).toBe(false);
  expect(listo()).toBe(true);
});

it.each([["STRIPE_SECRET_KEY","sk_test_simulada"],["STRIPE_PRECIO_PRO_MES","price_b"],
  ["STRIPE_RETURN_ORIGIN","https://otro.example"],["VERCEL_ENV","preview"],
  ["STRIPE_WEBHOOK_SECRET",""],["SUPABASE_SERVICE_KEY",""]])("rechaza %s incorrecto", (k,v) => {
  vi.stubEnv(k,v);
  expect(admiteAltas()).toBe(false);
});

it("rechaza catálogo incorrecto o un registro de IVA ausente", async () => {
  const stripe = {
    prices: { retrieve: async () => precio },
    accounts: { retrieve: async () => ({ id: "acct_simulada", charges_enabled: true, payouts_enabled: true }) },
    tax: { settings: { retrieve: async () => ({ status:"active", head_office:{ address:{ country:"ES" } } }) },
      registrations: { list: async () => ({ data: [] }) } },
  };
  expect(tarifaValida(precio,"basico-anual")).toBe(true);
  expect(tarifaValida(precio,"basico-mes")).toBe(false);
  expect(tarifaValida({ ...precio, tax_behavior: "inclusive" },"basico-anual")).toBe(false);
  await expect(verificarVenta(stripe,"basico-anual")).rejects.toThrow();
  stripe.tax.registrations.list = async () => ({ data: [{country:"ES",status:"active",livemode:true}] });
  await expect(verificarVenta(stripe,"basico-anual")).resolves.toBeUndefined();
});

it("rechaza un evento de prueba incluso con firma válida", async () => {
  const body = JSON.stringify({ livemode:false, type:"invoice.paid" });
  const firma = Stripe.webhooks.generateTestHeaderString({payload:body, secret:"whsec_simulada"});
  const r = await POST(new Request("https://example.org", { method:"POST", body, headers:{"stripe-signature":firma} }));
  expect(r.status).toBe(400);
});

it("solo aplica al cliente vinculado una suscripción real y pagada", async () => {
  const sub = { id:"sub_a", metadata:{ tienda:"nube" }, customer:"cus_a", livemode:true,
    status:"active", items:{ data:[{ price:{ id:"price_b" }, quantity:1 }] }, latest_invoice:{ status:"paid" } };
  const stripe = { subscriptions:{ list:async () => ({ data:[sub] }) } };
  const turno = { aplicar: vi.fn() };
  await sincronizar(stripe,"nube","cus_b",turno);
  expect(turno.aplicar).not.toHaveBeenCalled();
  await sincronizar(stripe,"nube","cus_a",turno);
  expect(turno.aplicar).toHaveBeenCalledWith("cus_a","sub_a","basico");
  sub.livemode=false;
  await expect(sincronizar(stripe,"nube","cus_a",turno)).rejects.toThrow();
});
