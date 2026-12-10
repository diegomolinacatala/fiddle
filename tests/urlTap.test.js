import { describe, it, expect, afterEach, vi } from "vitest";
import { urlTap, TAP_EN_APP } from "@/lib/url";

// El enlace del mostrador (QR y NFC): www.fiddle.es en producción, salvo las tiendas
// que ya lo tienen impreso o grabado con la dirección de la app.
afterEach(() => vi.unstubAllEnvs());

describe("urlTap", () => {
  it("en producción, la tienda nueva va a www.fiddle.es", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("WEB_URL", "");
    vi.stubEnv("APP_URL", "https://app.ejemplo.test");
    expect(urlTap("cafe-nuevo")).toBe("https://www.fiddle.es/api/tap?b=cafe-nuevo");
  });

  it("la que ya tiene el QR impreso sigue con la dirección de la app", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("APP_URL", "https://app.ejemplo.test");
    for (const slug of TAP_EN_APP) expect(urlTap(slug)).toBe(`https://app.ejemplo.test/api/tap?b=${slug}`);
  });

  it("fuera de producción, la de cada entorno", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("WEB_URL", "");
    vi.stubEnv("APP_URL", "https://dev.ejemplo.test");
    expect(urlTap("cafe-nuevo")).toBe("https://dev.ejemplo.test/api/tap?b=cafe-nuevo");
  });
});
