import { beforeEach, afterEach, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { sincronizar, contratar, enPruebas, precios, cortarSuscripcion } from "@/lib/facturacion";
import { POST } from "@/app/api/stripe/webhook/route";
import { getNegocio, saveNegocio, leerCobro, guardarCobro } from "@/lib/store";

vi.mock("@/lib/store", () => ({
  getNegocio: vi.fn(async () => ({ planBase: "gratis" })),
  leerCobro: vi.fn(), guardarCobro: vi.fn(), saveNegocio: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_simulada");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_prueba");
  leerCobro.mockResolvedValue({ cliente: "cus_1" });
});
afterEach(() => vi.unstubAllEnvs());

function doble(extra = {}) {
  const sub = {
    metadata: { tienda: "nube" }, id: "sub_1", customer: "cus_1", status: "active", livemode: false,
    items: { data: [{ price: { id: precios.get("pro-mes") } }] },
    latest_invoice: { status: "paid" }, ...extra,
  };
  return { subscriptions: { list: async () => ({ data: [sub] }) } };
}

it("solo activa el plan confirmado por Stripe", async () => {
  await sincronizar(doble(), "nube", "cus_1");
  expect(saveNegocio).toHaveBeenCalledWith("nube", { plan: "pro" });
  expect(guardarCobro).toHaveBeenCalledWith("nube", { cliente: "cus_1", suscripcion: "sub_1" });
});

it.each([{ status: "past_due" }, { latest_invoice: { status: "open" } },
  { metadata: { tienda: "otra" } }, { items: { data: [] } }, { livemode: true }])("ignora %o", async extra => {
  await sincronizar(doble(extra), "nube", "cus_1");
  expect(saveNegocio).not.toHaveBeenCalled();
});
it("no acepta un cliente ajeno", async () => {
  expect(await sincronizar(doble(), "nube", "cus_2")).toBeNull();
});
it("una baja solo revierte su propia suscripción", async () => {
  getNegocio.mockResolvedValueOnce({ planBase: "pro" });
  leerCobro.mockResolvedValue({ cliente: "cus_1", suscripcion: "sub_1" });
  await sincronizar(doble({ status: "canceled" }), "nube", "cus_1");
  expect(saveNegocio).toHaveBeenCalledWith("nube", { plan: "gratis" });
});
it("verifica la firma sobre el cuerpo original", async () => {
  const payload = JSON.stringify({ type: "ping", livemode: false });
  const firma = Stripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_prueba" });
  const enviar = body => POST(new Request("https://example.org", { method: "POST", body, headers: { "stripe-signature": firma } }));
  expect((await enviar(payload)).status).toBe(200);
  expect((await enviar(payload + " ")).status).toBe(400);
});
it("bloquea producción y claves reales", () => {
  expect(enPruebas()).toBe(true);
  vi.stubEnv("VERCEL_ENV", "production");
  expect(enPruebas()).toBe(false);
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_simulada");
  expect(enPruebas()).toBe(false);
});
it("Checkout usa el catálogo cerrado e IVA automático", async () => {
  const create = vi.fn(async () => ({ url: "prueba" }));
  const stripe = { checkout: { sessions: { list: async () => ({ data: [] }), create } } };
  await expect(contratar(stripe, "nube", "cus_1", "precio_ajeno")).rejects.toThrow();
  await contratar(stripe, "nube", "cus_1", "basico-anual");
  expect(create.mock.calls[0][0]).toMatchObject({
    customer: "cus_1", automatic_tax: { enabled: true }, mode: "subscription",
    line_items: [{ price: precios.get("basico-anual"), quantity: 1 }],
  });
});

it("en Preview, el cobro de la tienda ficticia sobrevive a otra instancia", async () => {
  vi.stubEnv("DATOS_DE_PRUEBA", "1");
  vi.stubEnv("STRIPE_CLIENTE_PRUEBAS", "cus_1");
  vi.stubEnv("CLAVE_PRUEBAS_COBRO_MANAGER", "prueba");
  leerCobro.mockResolvedValue({ cliente: "cus_1", plan: "gratis" });
  const stripe = doble({ metadata: { tienda: "pruebas-cobro" } });
  stripe.customers = { update: vi.fn() };
  await sincronizar(stripe, "pruebas-cobro", "cus_1");
  expect(stripe.customers.update).toHaveBeenCalledWith("cus_1", { metadata: { plan: "pro", suscripcion: "sub_1" } });
  expect(saveNegocio).not.toHaveBeenCalled();
  leerCobro.mockResolvedValue({ cliente: "cus_1", plan: "pro", suscripcion: "sub_1" });
  stripe.subscriptions = doble({ status: "canceled", metadata: { tienda: "pruebas-cobro" } }).subscriptions;
  await sincronizar(stripe, "pruebas-cobro", "cus_1");
  expect(stripe.customers.update).toHaveBeenLastCalledWith("cus_1", { metadata: { plan: "gratis", suscripcion: "" } });
});

it("admite una clave limitada de prueba solo fuera de producción", () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "rk_test_simulada");
  expect(enPruebas()).toBe(true);
  vi.stubEnv("VERCEL_ENV", "production");
  expect(enPruebas()).toBe(false);
});

it("archivar o borrar corta lo que Stripe le cobra a esa tienda, y nada más", async () => {
  const canceladas = [], caducadas = [];
  const stripe = {
    checkout: { sessions: {
      list: async () => ({ data: [{ id: "cs_1", metadata: { tienda: "nube" } }, { id: "cs_2", metadata: { tienda: "otra" } }] }),
      expire: async id => caducadas.push(id),
    } },
    subscriptions: {
      list: async () => ({ data: [
        { id: "sub_1", status: "active", metadata: { tienda: "nube" } },
        { id: "sub_2", status: "past_due", metadata: { tienda: "nube" } },
        { id: "sub_3", status: "canceled", metadata: { tienda: "nube" } },
        { id: "sub_4", status: "active", metadata: { tienda: "otra" } },
      ] }),
      cancel: async id => canceladas.push(id),
    },
  };
  expect(await cortarSuscripcion("nube", stripe)).toEqual(["sub_1", "sub_2"]);
  expect(canceladas).toEqual(["sub_1", "sub_2"]);
  expect(caducadas).toEqual(["cs_1"]);
});
it("sin ficha de Stripe no hay nada que cortar", async () => {
  leerCobro.mockResolvedValue(null);
  expect(await cortarSuscripcion("nube", {})).toEqual([]);
});
it("si Stripe falla, lanza: quien llama no archiva", async () => {
  const stripe = { checkout: { sessions: { list: async () => { throw new Error("caído"); } } } };
  await expect(cortarSuscripcion("nube", stripe)).rejects.toThrow("caído");
});
