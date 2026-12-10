import { describe, it, expect, afterEach, vi } from "vitest";
import { correoDeAlta, enlacesDeAlta, destinoDeAltas, pngDelQr, avisarDeAlta, CID_QR } from "@/lib/avisoDeAlta";
import { CORREO } from "@/app/home/datos";

// Una tienda inventada, recién dada de alta.
const tienda = {
  slug: "cafe-pruebas",
  nombre: "Café <Pruebas> & Co",
  plan: "gratis",
  alta: {
    fecha: "2026-12-10T17:42:00.000Z",
    nombre: "Ana Inventada",
    email: "ana@ejemplo.test",
    telefono: "600000000",
    lugar: { lat: 39.47, lng: -0.37, direccion: "Calle Falsa 1, Valencia" },
    ref: "instagram",
  },
};
const BASE = "https://app.ejemplo.test";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("correoDeAlta", () => {
  it("lleva la tienda, cuándo, el plan, el ref y los dos enlaces", () => {
    const c = correoDeAlta(tienda, BASE);
    expect(c.asunto).toBe("Nueva alta: Café <Pruebas> & Co");
    expect(c.texto).toContain("Café <Pruebas> & Co (cafe-pruebas)");
    // 17:42 en UTC son las 18:42 en Madrid en diciembre.
    expect(c.texto).toMatch(/Cuándo: 10 dic 2026, 18:42/);
    expect(c.texto).toContain("Plan: Gratis");
    expect(c.texto).toContain("Llegó por: instagram");
    expect(c.texto).toContain(`${BASE}/admin/cafe-pruebas`);
    expect(c.texto).toContain(`${BASE}/api/tap?b=cafe-pruebas`);
    expect(c.texto).toContain("ana@ejemplo.test");
    expect(c.html).toContain(`cid:${CID_QR}`);
    expect(c.html).toContain(`href="${BASE}/admin/cafe-pruebas"`);
  });

  it("escapa lo que escribió la persona en el html", () => {
    const { html } = correoDeAlta(tienda, BASE);
    expect(html).not.toContain("<Pruebas>");
    expect(html).toContain("Café &lt;Pruebas&gt; &amp; Co");
  });

  it("sin ref lo dice, y sin datos opcionales no deja filas vacías", () => {
    const c = correoDeAlta({ slug: "x", nombre: "X", plan: "gratis", alta: { fecha: "2026-12-10T10:00:00Z" } }, BASE);
    expect(c.texto).toContain("Llegó por: sin ref");
    expect(c.texto).not.toMatch(/Teléfono:|Email:|Local:/);
  });
});

describe("enlaces y destino", () => {
  it("el enlace de los clientes es el del QR del manager", () => {
    expect(enlacesDeAlta("a-b", BASE)).toEqual({ admin: `${BASE}/admin/a-b`, clientes: `${BASE}/api/tap?b=a-b` });
  });

  it("va a CORREO_ALTAS o, sin ella, al correo de la empresa", () => {
    expect(destinoDeAltas()).toBe(CORREO);
    vi.stubEnv("CORREO_ALTAS", "altas@ejemplo.test");
    expect(destinoDeAltas()).toBe("altas@ejemplo.test");
  });

  it("el QR es un PNG", async () => {
    const png = await pngDelQr("cafe-pruebas");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
  });
});

describe("avisarDeAlta", () => {
  it("sin Resend no hace nada", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await avisarDeAlta(tienda)).toEqual({ ok: false });
    expect(f).not.toHaveBeenCalled();
  });

  it("con Resend manda el correo con el QR dentro y adjunto", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("CORREO_DESDE", "fiddle <hola@ejemplo.test>");
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect(await avisarDeAlta(tienda)).toEqual({ ok: true });
    const cuerpo = JSON.parse(f.mock.calls[0][1].body);
    expect(cuerpo.to).toEqual([CORREO]);
    expect(cuerpo.attachments).toHaveLength(1);
    expect(cuerpo.attachments[0]).toMatchObject({ filename: "qr-cafe-pruebas.png", content_id: CID_QR });
    expect(Buffer.from(cuerpo.attachments[0].content, "base64").subarray(1, 4).toString()).toBe("PNG");
  });

  it("si Resend falla, no lanza", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_prueba");
    vi.stubEnv("CORREO_DESDE", "fiddle <hola@ejemplo.test>");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("red"); }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await avisarDeAlta(tienda)).toEqual({ ok: false });
  });
});
