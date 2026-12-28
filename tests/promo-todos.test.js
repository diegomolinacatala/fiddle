import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// La promo para todos, hasta el teléfono: el iPhone recibe un empujón vacío y pregunta qué
// tarjetas suyas han cambiado. Si a la suya no se le apunta el cambio, se le contesta «ninguna»
// y la promo no sale nunca.
vi.mock("@/lib/apple/apns", () => ({ enviarAvisos: vi.fn(async (tokens) => ({ enviados: tokens.length, invalidos: [], errores: [] })) }));

const { enviarAvisos } = await import("@/lib/apple/apns");
const store = await import("@/lib/store");
const { emitirPase } = await import("@/lib/wallet");
const { ponerPromo } = await import("@/lib/campanas");
const { pasesActualizados } = await import("@/lib/apple/servicio");
const { olvidarEstado } = await import("@/lib/google/api");
const { cadenaDePrueba, aBase64, generarClave } = await import("../scripts/lib/certs.mjs");

const cadena = cadenaDePrueba();
let dir;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-promo-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APP_URL", "https://fiddle.test");
  vi.mocked(enviarAvisos).mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rmSync(dir, { recursive: true, force: true });
});

describe("la promo para todos", () => {
  it("en iPhone: a quien se le empuja, al preguntar, se le dice que su tarjeta ha cambiado", async () => {
    vi.stubEnv("APPLE_PASS_TYPE_ID", cadena.passTypeId);
    vi.stubEnv("APPLE_TEAM_ID", cadena.teamId);
    vi.stubEnv("APPLE_PASS_CERT", aBase64(cadena.certPem));
    vi.stubEnv("APPLE_PASS_KEY", aBase64(cadena.keyPem));
    vi.stubEnv("APPLE_WWDR_CERT", aBase64(cadena.wwdrPem));
    const { cliente } = await emitirPase("nube");
    await store.registrarPase({ dispositivo: "iphone-ana", pushToken: "aa11", passType: cadena.passTypeId, serial: cliente.serial, negocio: "nube" });
    const pregunta = (desde) => pasesActualizados({ pasesDeDispositivo: store.pasesDeDispositivo }, { dispositivo: "iphone-ana", passType: cadena.passTypeId, desde });
    const { json: { lastUpdated } } = await pregunta(undefined);
    expect((await pregunta(lastUpdated)).status).toBe(204); // al día: nada nuevo
    await new Promise((r) => setTimeout(r, 5));

    expect(await ponerPromo("nube", "2x1 esta tarde")).toMatchObject({ destinatarios: 1, avisados: 1 });
    expect(vi.mocked(enviarAvisos)).toHaveBeenCalledTimes(1);
    expect(await pregunta(lastUpdated)).toMatchObject({ status: 200, json: { serialNumbers: [cliente.serial] } });
  });

  it("en Google: suena como «Promo» y no se queda escrita dos veces en la tarjeta", async () => {
    olvidarEstado();
    vi.stubEnv("APPLE_PASS_TYPE_ID", "");
    vi.stubEnv("GOOGLE_WALLET_ISSUER_ID", "3388000000022123456");
    vi.stubEnv("GOOGLE_WALLET_SA_EMAIL", "sa@p.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_WALLET_SA_KEY", generarClave().keyPem);
    const llamadas = [];
    vi.stubGlobal("fetch", vi.fn(async (url, init = {}) => {
      const token = String(url).includes("oauth2");
      if (!token) llamadas.push({ metodo: init.method, url: String(url), cuerpo: JSON.parse(init.body) });
      return { ok: true, status: 200, json: async () => (token ? { access_token: "t", expires_in: 3600 } : {}) };
    }));
    const { cliente } = await emitirPase("nube");
    await store.registrarPase({ dispositivo: `google-${cliente.serial}`, pushToken: "id", passType: "google", serial: cliente.serial, negocio: "nube" });

    await ponerPromo("nube", "2x1 esta tarde");
    const objeto = llamadas.find((l) => l.metodo === "PUT" && l.url.includes("/loyaltyObject/")).cuerpo;
    expect(objeto).not.toHaveProperty("messages");
    expect(llamadas.filter((l) => l.url.endsWith("/addMessage")).map((l) => l.cuerpo.message)).toEqual([
      expect.objectContaining({ id: "promo", header: "Promo", body: "2x1 esta tarde", messageType: "TEXT_AND_NOTIFY" }),
    ]);
  });
});
