import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// ============================================================================
// LOS CORREOS AL DUEÑO (lib/correosDueno.js): bienvenida, recordatorios a quien no
// la usa y el resumen del mes. Las reglas, puras; y una vuelta con el backend de
// ficheros y un Resend de mentira (fetch).
// ============================================================================

const store = await import("@/lib/store");
const { emitirPase } = await import("@/lib/wallet");
const C = await import("@/lib/correosDueno");
const { IDS_RECORDATORIO } = await import("@/lib/correosDuenoDatos");
const { POST: baja } = await import("@/app/api/correos/baja/route");

const DIA = 86400000;
const CREADO = "2026-12-20T10:00:00.000Z";
const tienda = (extra = {}) => ({ slug: "cafe", nombre: "Café Luna", creado: CREADO, horario: { zona: "Europe/Madrid" }, primerosPasos: { desde: CREADO, hechos: [], oculto: false }, ...extra });
const dias = (n) => Date.parse(CREADO) + n * DIA;

describe("a quién", () => {
  it("al correo del login; el del admin manda; un usuario sin @ no vale", () => {
    expect(C.destinoDe(tienda(), [{ rol: "manager", login: "ana@luna.test" }])).toBe("ana@luna.test");
    expect(C.destinoDe(tienda({ correoDueno: "jesus@deli.test" }), [{ rol: "manager", login: "ana@luna.test" }])).toBe("jesus@deli.test");
    expect(C.destinoDe(tienda(), [{ rol: "manager", login: null }, { rol: "caja", login: "luna-caja" }])).toBeNull();
    expect(C.destinoDe(tienda(), [{ rol: "manager", login: "luna" }])).toBeNull();
  });

  it("los recordatorios guardados son los de la lista", () => {
    expect(C.RECORDATORIOS.map((r) => r.id)).toEqual(IDS_RECORDATORIO);
  });
});

describe("recordatorios", () => {
  it("día 2 sin QR; antes, nada", () => {
    expect(C.recordatorioQueToca(tienda(), { ahora: dias(1) })).toBeNull();
    expect(C.recordatorioQueToca(tienda(), { ahora: dias(2.1) })).toBe("qr");
  });

  it("con el QR hecho no se le recuerda el QR", () => {
    const n = tienda({ primerosPasos: { desde: CREADO, hechos: ["tarjeta", "qr"], oculto: false } });
    expect(C.recordatorioQueToca(n, { ahora: dias(3) })).toBeNull();
  });

  it("día 7 sin clientes que vuelvan, y tres días entre dos", () => {
    const n = tienda({ correosEnviados: { recordatorios: { qr: new Date(dias(6)).toISOString() } } });
    expect(C.recordatorioQueToca(n, { conVisitas: 0, ahora: dias(7.5) })).toBeNull();
    expect(C.recordatorioQueToca(n, { conVisitas: 0, ahora: dias(9.1) })).toBe("clientes");
    expect(C.recordatorioQueToca(n, { conVisitas: 5, ahora: dias(9.1) })).toBeNull();
  });

  it("día 21 sin nadie en dos semanas; con visitas recientes, nada", () => {
    const n = tienda({ correosEnviados: { recordatorios: { qr: new Date(dias(2)).toISOString(), clientes: new Date(dias(7)).toISOString() } } });
    expect(C.recordatorioQueToca(n, { conVisitas: 9, ultimaVisita: new Date(dias(3)).toISOString(), ahora: dias(21) })).toBe("ayuda");
    expect(C.recordatorioQueToca(n, { conVisitas: 9, ultimaVisita: new Date(dias(18)).toISOString(), ahora: dias(21) })).toBeNull();
  });

  it("como mucho tres en su vida, nunca pasado el día 45, nunca a las de antes ni con los correos apagados", () => {
    const todos = Object.fromEntries(IDS_RECORDATORIO.map((id) => [id, new Date(dias(1)).toISOString()]));
    expect(C.recordatorioQueToca(tienda({ correosEnviados: { recordatorios: todos } }), { ahora: dias(30) })).toBeNull();
    expect(C.recordatorioQueToca(tienda(), { ahora: dias(46) })).toBeNull();
    expect(C.recordatorioQueToca(tienda({ creado: "2026-12-10T10:00:00Z" }), { ahora: dias(3) })).toBeNull();
    expect(C.recordatorioQueToca(tienda({ correosApagados: true }), { ahora: dias(3) })).toBeNull();
  });
});

describe("el resumen del mes", () => {
  const n = tienda({ creado: "2026-10-03T10:00:00Z" });
  it("del día 1 al 3, el mes de antes, una vez", () => {
    expect(C.resumenQueToca(n, Date.parse("2027-01-01T09:30:00Z"))).toBe("2026-12");
    expect(C.resumenQueToca(n, Date.parse("2027-01-04T09:30:00Z"))).toBeNull();
    expect(C.resumenQueToca({ ...n, correosEnviados: { resumen: "2026-12" } }, Date.parse("2027-01-02T09:30:00Z"))).toBeNull();
  });

  it("con la hora de la tienda: las 23:30 UTC del 31 ya son el día 1 en Madrid", () => {
    expect(C.resumenQueToca(n, Date.parse("2026-12-31T23:30:00Z"))).toBe("2026-12");
    expect(C.resumenQueToca(n, Date.parse("2026-12-31T22:30:00Z"))).toBeNull();
  });

  it("una tienda creada este mes no tiene mes de antes", () => {
    expect(C.resumenQueToca(tienda({ creado: "2027-01-01T08:00:00Z" }), Date.parse("2027-01-01T10:00:00Z"))).toBeNull();
  });

  it("las cifras: visitas (no puntos), nuevos, premios y el mes de antes", () => {
    const clientes = [
      { serial: "a", creado: "2026-12-02T10:00:00Z", visitas: 3, ultima_visita: "2026-12-20T10:00:00Z", sellos: 2 },
      { serial: "b", creado: "2026-11-10T10:00:00Z", visitas: 1, ultima_visita: "2026-11-10T10:00:00Z", sellos: 1 },
      { serial: "c", creado: "2026-12-05T10:00:00Z", visitas: 0, sellos: 0 }, // sacó la tarjeta y se fue: no es nuevo
    ];
    const eventos = [
      { serial: "a", tipo: "sellar", ts: "2026-12-02T10:00:00Z" },
      { serial: "a", tipo: "sellar", ts: "2026-12-02T10:01:00Z" }, // misma visita
      { serial: "a", tipo: "sellar", ts: "2026-12-10T10:00:00Z" },
      { serial: "a", tipo: "canjear", ts: "2026-12-20T10:00:00Z" },
      { serial: "b", tipo: "sellar", ts: "2026-11-10T10:00:00Z" },
    ];
    const r = C.cifrasDelMes(n, clientes, eventos, "2026-12", Date.parse("2027-01-01T10:00:00Z"));
    expect(r.actual).toEqual({ visitas: 3, nuevos: 1, premios: 1 });
    expect(r.antes).toEqual({ visitas: 1, nuevos: 1, premios: 0 });
  });

  it("el correo dice el mes, compara y no dice «sello»", () => {
    const cifras = { mes: "2026-12", actual: { visitas: 40, nuevos: 6, premios: 3 }, antes: { visitas: 30, nuevos: 6, premios: 5 }, siguenViniendo: 22 };
    const c = C.correoDeResumen(tienda(), cifras, { baja: "https://x.test/baja", base: "https://x.test" });
    expect(c.asunto).toBe("Café Luna en diciembre");
    expect(c.texto).toContain("Visitas: 40 (+10 que en noviembre)");
    expect(c.texto).toContain("Clientes nuevos: 6 (igual que en noviembre)");
    expect(c.texto).toContain("Premios dados: 3 (−2 que en noviembre)");
    expect(c.html).toContain("https://x.test/cafe/crm");
    expect(`${c.texto}${c.html}`).not.toMatch(/sello/i);
  });
});

describe("mirar poco", () => {
  it("puedeTocarRecordatorio nunca descarta uno que toca", () => {
    const base = Date.parse("2026-12-20T10:00:00Z");
    const enviados = [{}, { qr: "2026-12-22T10:00:00Z" }, { qr: "2026-12-22T10:00:00Z", clientes: "2026-12-28T10:00:00Z" }];
    for (const recordatorios of enviados) {
      const n = tienda({ creado: new Date(base).toISOString(), correosEnviados: { recordatorios } });
      for (let d = 0; d < 50; d += 0.5) {
        const ahora = base + d * 86400000;
        for (const caso of [{ conVisitas: 0 }, { conVisitas: 9 }, { conVisitas: 9, ultimaVisita: new Date(ahora - 86400000).toISOString() }]) {
          if (C.recordatorioQueToca(n, { ...caso, ahora })) expect(C.puedeTocarRecordatorio(n, ahora)).toBe(true);
        }
      }
    }
  });

  it("cada hora tiene una pasada que los mira, pase el reloj cada 15 minutos por donde pase", () => {
    for (let desfase = 0; desfase < 15; desfase++) {
      const pasadas = [0, 15, 30, 45].map((m) => Date.parse("2026-12-22T10:00:00Z") + (m + desfase) * 60000);
      expect(pasadas.filter((t) => C.tocaMirarRecordatorios(t))).toHaveLength(1);
    }
  });
});

describe("los textos", () => {
  it("ninguno dice «sello» y todos llevan la baja", () => {
    const correos = [
      C.correoDeBienvenida(tienda({ alta: { nombre: "Ana López" } }), { baja: "https://x.test/baja", cajaLogin: "luna-caja" }),
      ...IDS_RECORDATORIO.map((id) => C.correoDeRecordatorio(id, tienda(), { baja: "https://x.test/baja" })),
    ];
    for (const c of correos) {
      expect(`${c.asunto}${c.texto}${c.html}`).not.toMatch(/sello/i);
      expect(c.html).toContain("https://x.test/baja");
    }
    expect(correos[0].texto).toContain("Hola, Ana:");
    expect(correos[0].texto).toContain("usuario: luna-caja");
  });

  it("escapa lo que escribió la tienda", () => {
    expect(C.correoDeBienvenida(tienda({ nombre: "<b>Luna</b>" }), { baja: null }).html).not.toContain("<b>Luna</b>");
  });
});

// --------------------------------------------------------------- con el store

let dir;
let mandados;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "fiddle-correos-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  vi.stubEnv("GOOGLE_WALLET_ISSUER_ID", "");
  vi.stubEnv("RESEND_API_KEY", "re_prueba");
  vi.stubEnv("CORREO_DESDE", "fiddle <hola@ejemplo.test>");
  vi.stubEnv("APP_URL", "https://fiddle.test");
  vi.stubEnv("AUTH_SECRET", "secreto-de-pruebas-de-los-correos-0123456789");
  store.olvidarPlanes();
  mandados = [];
  vi.stubGlobal("fetch", vi.fn(async (url, opciones) => {
    if (String(url).startsWith("https://api.resend.com/")) {
      mandados.push(JSON.parse(opciones.body));
      return new Response("{}", { status: 200 });
    }
    throw new Error(`fetch inesperado: ${url}`);
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  store.olvidarPlanes();
  rmSync(dir, { recursive: true, force: true });
});

const conLogin = () => store.guardarAcceso({ usuario: "nube", negocio: "nube", rol: "manager", hash: "scrypt-elegida$x", login: "dueno@nube.test" });

describe("mandarlos", () => {
  it("la bienvenida sale una vez, al correo verificado, con la baja de un toque", async () => {
    await conLogin();
    expect((await C.mandarBienvenida("nube")).ok).toBe(true);
    expect((await C.mandarBienvenida("nube")).ok).toBe(false);
    expect(mandados).toHaveLength(1);
    expect(mandados[0].to).toEqual(["dueno@nube.test"]);
    expect(mandados[0].headers["List-Unsubscribe"]).toMatch(/^<https:\/\/fiddle\.test\/api\/correos\/baja\?t=/);
  });

  it("sin correo verificado no sale nada", async () => {
    expect((await C.mandarBienvenida("nube")).ok).toBe(false);
    expect(mandados).toHaveLength(0);
  });

  it("el resumen sale el día 1 una sola vez, y nunca de madrugada", async () => {
    await conLogin();
    const { cliente } = await emitirPase("nube", { origen: "tap" });
    await store.addEvento(cliente.serial, "sellar", "Punto", { negocio: "nube" });
    const mes = new Date().toISOString().slice(0, 7);
    const [a, m] = mes.split("-").map(Number);
    const siguiente = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
    expect((await C.repasarCorreos(Date.parse(`${siguiente}-01T02:00:00Z`))).resumenes).toBe(0);
    expect((await C.repasarCorreos(Date.parse(`${siguiente}-01T10:00:00Z`))).resumenes).toBe(1);
    expect((await C.repasarCorreos(Date.parse(`${siguiente}-01T10:15:00Z`))).resumenes).toBe(0);
    // (Nube se crea hoy en el backend de ficheros: también le toca un recordatorio.)
    const resumenes = mandados.filter((m) => m.subject.startsWith("Nube Café en "));
    expect(resumenes).toHaveLength(1);
    expect(resumenes[0].text).toContain("Visitas: 1");
  });

  it("el enlace de baja los apaga, y solo con su firma", async () => {
    const enlace = await C.enlaceDeBaja("nube");
    const t = new URL(enlace).searchParams.get("t");
    expect((await baja(new Request("https://fiddle.test/api/correos/baja?t=falso", { method: "POST" }))).status).toBe(400);
    expect((await store.getNegocio("nube")).correosApagados).toBe(false);
    expect((await baja(new Request(`https://fiddle.test/api/correos/baja?t=${encodeURIComponent(t)}`, { method: "POST" }))).status).toBe(200);
    expect((await store.getNegocio("nube")).correosApagados).toBe(true);
    // Apagados, el resumen no sale.
    await conLogin();
    expect(C.resumenQueToca(await store.getNegocio("nube"), Date.parse("2027-01-01T10:00:00Z"))).toBeNull();
  });
});
