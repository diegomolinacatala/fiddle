import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { cadenaDePrueba, aBase64 } from "../scripts/lib/certs.mjs";
import { todas } from "@/lib/aLaVez";

// ============================================================================
// EL SERVIDOR, CON MENOS CPU Y SIN QUE CAMBIE NADA (28-12-2026)
// ----------------------------------------------------------------------------
// Lo que se fija aquí es lo que se rompería sin que se notara: que se guarde fuera de la función algo que
// escribe cualquiera, que el iPhone se entere antes de tiempo, o que una ruta vuelva a cargar lo que no usa.
// ============================================================================

// La caché de datos de Vercel, de mentira: lo que hay y cuántas veces se ha tenido que hacer.
const fuera = vi.hoisted(() => ({ hay: new Map() }));
vi.mock("next/cache", () => ({
  unstable_cache: (hacer, clave) => async () => {
    const k = clave.join("|");
    if (!fuera.hay.has(k)) fuera.hay.set(k, await hacer());
    return fuera.hay.get(k);
  },
}));

const cadena = cadenaDePrueba();
let dir, ip = 0;
/** Como una función recién arrancada: sin nada de lo que se recuerda en memoria (y con las tiendas de prueba). */
const arrancar = async () => { vi.resetModules(); await import("./tiendasDePrueba.js"); };
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-servidor-"));
  for (const [k, v] of [["DATA_DIR", dir], ["SUPABASE_URL", ""], ["AUTH_SECRET", "secreto-de-prueba-largo-largo-largo"], ["APPLE_PASS_TYPE_ID", ""], ["GOOGLE_WALLET_ISSUER_ID", ""]]) vi.stubEnv(k, v);
  fuera.hay.clear();
  await arrancar();
  ip++;
});
afterEach(() => { vi.unstubAllEnvs(); vi.doUnmock("@/lib/apple/firmar"); vi.doUnmock("@/lib/apple/apns"); rmSync(dir, { recursive: true, force: true }); });

const pedir = (ruta, o = {}) => new NextRequest(`https://sellos.app${ruta}`, { ...o, headers: { "x-forwarded-for": `10.8.0.${ip}`, ...o.headers } });
const conApple = () => { for (const [k, v] of [["APPLE_PASS_TYPE_ID", cadena.passTypeId], ["APPLE_TEAM_ID", cadena.teamId], ["APPLE_PASS_CERT", aBase64(cadena.certPem)], ["APPLE_PASS_KEY", aBase64(cadena.keyPem)], ["APPLE_WWDR_CERT", aBase64(cadena.wwdrPem)]]) vi.stubEnv(k, v); };

describe("los dibujos que se guardan fuera de la función", () => {
  const ver = async (cual, q) => {
    const r = await (await import(`@/app/api/poster/${cual}/route.js`)).GET(pedir(`/api/poster/${cual}?${q}`));
    expect(r.status, q).toBe(200);
    return Buffer.from(await r.arrayBuffer());
  };
  beforeEach(() => vi.stubEnv("NEXT_RUNTIME", "nodejs"));

  it("otra función recién arrancada da la misma tarjeta sin volver a dibujarla", async () => {
    const antes = await ver("escaparate", "d=bloques");
    expect(fuera.hay.size).toBe(1);
    await arrancar();
    vi.doMock("@/lib/poster/render", () => { throw new Error("no hacía falta dibujar nada"); });
    try { expect((await ver("escaparate", "d=bloques")).equals(antes)).toBe(true); } finally { vi.doUnmock("@/lib/poster/render"); }
  });

  it("sale igual que sin guardar", async () => {
    const guardado = await ver("demo", "d=pop&p=verde&i=taza&s=5");
    expect(fuera.hay.size).toBe(1);
    vi.stubEnv("NEXT_RUNTIME", "");
    await arrancar();
    expect((await ver("demo", "d=pop&p=verde&i=taza&s=5")).equals(guardado)).toBe(true);
  });

  it("de la demo, solo lo que sale de las listas: ni con un nombre escrito, ni con otros puntos, ni con dos premios", async () => {
    for (const q of ["n=Bar+Pepe", "s=6", "s=9e9", "x=1", "j=galleta"]) await ver("demo", `d=pop&p=verde&i=taza&s=5&${q}`.replace(/s=5&(s=)/, "$1"));
    expect(fuera.hay.size).toBe(0);
    // Lo que no está en ninguna lista cae en lo de partida: no estrena otro dibujo.
    await ver("demo", "d=pop&p=no-existe&i=tampoco&s=5&z=1");
    await ver("demo", "d=pop&p=verde&i=taza&s=5&z=2");
    expect(fuera.hay.size).toBe(1);
  });

  it("de la muestra de una tienda, la suya y la de «Tu tarjeta»; las de otras cuentas, no", async () => {
    const store = await import("@/lib/store"), { rutaDeVista } = await import("@/lib/poster/clasicas"), { clienteDeVista } = await import("@/app/[negocio]/manager/clienteDeVista");
    await store.saveNegocio("nube", { poster: { diseno: "pop", paleta: null } });
    const n = await store.getNegocio("nube"), q = (c) => rutaDeVista(c, n).split("?")[1];
    await ver("muestra", q({ ...clienteDeVista(n), sellos: 1 }));
    await ver("muestra", q({ ...clienteDeVista(n), guardados: 7 }));
    expect(fuera.hay.size).toBe(0);
    await ver("muestra", q(clienteDeVista(n)));
    expect(fuera.hay.size).toBe(1);
    await ver("muestra", q({}).replace(/&s=[\d-]+/, ""));
    expect(fuera.hay.size).toBe(2);
  });

  it("ninguna de esas rutas es `force-dynamic`: Next se saltaría lo guardado y nadie lo notaría", async () => {
    const rutas = await Promise.all([import("@/app/api/poster/escaparate/route"), import("@/app/api/poster/demo/route"), import("@/app/api/poster/muestra/route"), import("@/app/api/admin/disenos/imagen/route")]);
    expect(rutas.map((r) => r.dynamic)).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe("lo que carga cada ruta del iPhone", () => {
  it("preguntar qué ha cambiado no carga passkit ni sharp; bajar el pase, sí", async () => {
    conApple();
    let cargada = 0;
    vi.doMock("@/lib/apple/firmar", () => { cargada++; return { generarPkpass: async () => Buffer.from("pase") }; });
    const { emitirPase } = await import("@/lib/wallet"), { cliente } = await emitirPase("nube");
    const lista = await import("@/app/api/wallet/v1/devices/[dispositivo]/registrations/[passType]/route"), pase = await import("@/app/api/wallet/v1/passes/[passType]/[serial]/route");
    const p = { dispositivo: "d1", passType: cadena.passTypeId, serial: cliente.serial };
    expect((await lista.GET(pedir("/x"), { params: Promise.resolve(p) })).status).toBe(204);
    expect(cargada).toBe(0);
    const r = await pase.GET(pedir("/x", { headers: { authorization: `ApplePass ${cliente.auth_token}` } }), { params: Promise.resolve(p) });
    expect([r.status, await r.text(), cargada]).toEqual([200, "pase", 1]);
  });
});

describe("la caja", () => {
  it("cuando al iPhone le llega el aviso, el punto, la visita y el historial ya están guardados", async () => {
    conApple();
    let alAvisar = null, serial = null;
    vi.doMock("@/lib/apple/apns", () => ({
      enviarAvisos: async () => { const s = await import("@/lib/store"); alAvisar = { cliente: await s.getCliente(serial), eventos: await s.listEventos(serial) }; return { enviados: 1, invalidos: [], errores: [] }; },
    }));
    const store = await import("@/lib/store"), { emitirPase } = await import("@/lib/wallet"), { firmarSesion } = await import("@/lib/auth");
    serial = (await emitirPase("nube")).cliente.serial;
    await store.registrarPase({ dispositivo: "d1", pushToken: "aa11", passType: cadena.passTypeId, serial, negocio: "nube" });
    await store.guardarMensajes([serial], "Vuelve pronto");
    const { POST } = await import("@/app/api/accion/route");
    const r = await POST(pedir("/api/accion", { method: "POST", headers: { cookie: `sesion=${await firmarSesion("nube", "caja")}`, "content-type": "application/json" }, body: JSON.stringify({ serial, accion: "sellar" }) }));
    expect((await r.json()).aviso).toMatchObject({ avisados: 1 });
    // Con el mensaje aún puesto, el pase que baja el iPhone volvería a decirlo.
    expect(alAvisar.cliente).toMatchObject({ sellos: 1, visitas: 1, mensaje: null });
    expect(alAvisar.eventos.map((e) => e.tipo)).toContain("sellar");
  });
});

describe("todas", () => {
  it("espera a la lenta aunque otra falle, y lanza el fallo; sin fallos, los resultados en orden", async () => {
    let acabada = false;
    await expect(todas([Promise.reject(new Error("mal")), new Promise((ok) => setTimeout(() => { acabada = true; ok(); }, 20))])).rejects.toThrow("mal");
    expect(acabada).toBe(true);
    expect(await todas([Promise.resolve(1), false, new Promise((ok) => setTimeout(() => ok(3), 5))])).toEqual([1, false, 3]);
  });
});
