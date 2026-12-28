import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// Lo que pasa DESPUÉS de guardar un punto (historial, visita, aviso al teléfono).
vi.mock("@/lib/wallet", async (original) => ({ ...(await original()), notificarCliente: vi.fn(async () => ({ proveedor: "demo" })) }));
vi.mock("@/lib/store", async (original) => {
  const real = await original();
  return { ...real, addEvento: vi.fn(real.addEvento), registrarVisita: vi.fn(real.registrarVisita) };
});

const store = await import("@/lib/store");
const { firmarSesion } = await import("@/lib/auth");
const { notificarCliente } = await import("@/lib/wallet");
const accion = await import("@/app/api/accion/route.js");

const SERIAL = "8a1f6c2e-0000-4000-8000-0000000000aa";
let dir;
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-accion-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  await store.crearCliente({ serial: SERIAL, negocio: "nube", authToken: "t".repeat(32) });
  vi.mocked(notificarCliente).mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const hacer = async (clave) => {
  const r = await accion.POST(new NextRequest("http://x/api/accion", {
    method: "POST",
    headers: { cookie: `sesion=${await firmarSesion("nube", "caja")}`, "content-type": "application/json" },
    body: JSON.stringify({ serial: SERIAL, accion: clave }),
  }));
  return { status: r.status, ...(await r.json()) };
};

describe("un punto ya guardado", () => {
  it("quita el «Para ti» también de Google: la visita ya lo ha cumplido", async () => {
    await store.guardarMensajes([SERIAL], "Hace tiempo que no te vemos");
    const r = await hacer("sellar");
    expect(r.cliente.mensaje).toBeNull();
    // Lo que se manda a los teléfonos es la tarjeta como ha quedado, sin el mensaje.
    expect(vi.mocked(notificarCliente).mock.calls[0][0]).toMatchObject({ sellos: 1, mensaje: null });
    expect((await store.getCliente(SERIAL)).mensaje).toBeNull();
  });

  it("una corrección no es una visita: el mensaje sigue", async () => {
    await store.saveCliente({ ...(await store.getCliente(SERIAL)), sellos: 2 });
    await store.guardarMensajes([SERIAL], "Hoy, 2x1");
    expect((await hacer("restar")).cliente.mensaje).toBe("Hoy, 2x1");
    expect(vi.mocked(notificarCliente).mock.calls[0][0].mensaje).toBe("Hoy, 2x1");
  });

  it("si falla el historial o la visita no se dice que no se guardó: la caja lo sumaría otra vez", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(store.addEvento).mockRejectedValueOnce(new Error("base ocupada"));
    vi.mocked(store.registrarVisita).mockRejectedValueOnce(new Error("base ocupada"));
    const r = await hacer("sellar");
    expect(r).toMatchObject({ status: 200, ok: true, cliente: { sellos: 1 } });
    expect((await store.getCliente(SERIAL)).sellos).toBe(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
