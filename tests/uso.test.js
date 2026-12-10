import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { rutaDeUso, leerUso, resumenUso, MINUTOS_VISITA } from "@/lib/uso";

describe("el uso del panel (lib/uso.js)", () => {
  it("la ruta va sin la tienda y sin ids", () => {
    expect(rutaDeUso("/forn/crm", "forn")).toBe("/crm");
    expect(rutaDeUso("/forn", "forn")).toBe("/");
    expect(rutaDeUso("/forn/caja?x=1#t", "forn")).toBe("/caja");
    expect(rutaDeUso("/w/8a1f6c2e-0000-4000-8000-000000000001", "forn")).toBe("/w/:id");
    expect(rutaDeUso("crm", "forn")).toBe(null);
  });

  it("solo lo que se sabe leer; un toque sin etiqueta no vale", () => {
    expect(leerUso({ tipo: "vista", ruta: "/forn/avisos" }, "forn")).toEqual({ tipo: "vista", ruta: "/avisos", que: null });
    expect(leerUso({ tipo: "vista", ruta: "/forn/avisos", que: "Ana García" }, "forn").que).toBe(null);
    expect(leerUso({ tipo: "clic", ruta: "/forn/manager" }, "forn")).toBe(null);
    expect(leerUso({ tipo: "clic", ruta: "/forn/manager", que: "  Editar   tarjeta " }, "forn").que).toBe("Editar tarjeta");
    expect(leerUso({ tipo: "otro", ruta: "/forn" }, "forn")).toBe(null);
    expect(leerUso(null, "forn")).toBe(null);
  });

  it("parte en visitas por huecos y por rol", () => {
    const t = (min) => new Date(Date.parse("2026-12-10T18:00:00Z") + min * 60_000).toISOString();
    const filas = [
      { tipo: "vista", rol: "manager", ruta: "/manager", creado: t(0), movil: true },
      { tipo: "clic", rol: "manager", ruta: "/manager", que: "Editar tarjeta", creado: t(2), movil: true },
      { tipo: "vista", rol: "manager", ruta: "/crm", creado: t(5), movil: true },
      { tipo: "sale", rol: "manager", ruta: "/crm", creado: t(12), movil: true },
      { tipo: "vista", rol: "caja", ruta: "/caja", creado: t(6), movil: false },
      { tipo: "vista", rol: "manager", ruta: "/manager", creado: t(12 + MINUTOS_VISITA + 1), movil: false },
    ];
    const r = resumenUso(filas);
    expect(r.manager).toMatchObject({ visitas: 2, dias: 1 });
    expect(r.caja).toMatchObject({ visitas: 1 });
    const primera = r.visitas.find((v) => v.rol === "manager" && v.minutos === 12);
    expect(primera.pantallas).toEqual(["Tienda", "Clientes"]);
    expect(primera.acciones).toEqual(["Editar tarjeta"]);
    expect(r.pantallas[0]).toEqual({ nombre: "Tienda", n: 2 });
    expect(r.visitas[0].desde).toBe(t(12 + MINUTOS_VISITA + 1)); // la última primero
  });
});

const store = await import("@/lib/store");
const { firmarSesion } = await import("@/lib/auth");
const { POST } = await import("@/app/api/uso/route");

describe("POST /api/uso", () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "sellos-uso-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  const pedir = async (cuerpo, como) => new NextRequest("http://x/api/uso", {
    method: "POST",
    headers: { "user-agent": "Mozilla/5.0 (iPhone)", ...(como ? { cookie: `sesion=${await firmarSesion(...como)}` } : {}) },
    body: JSON.stringify(cuerpo),
  });
  const desde = "2000-01-01T00:00:00Z";

  it("apunta en la tienda de la SESIÓN, aunque la ruta diga otra", async () => {
    const r = await POST(await pedir({ tipo: "vista", ruta: "/nube/crm" }, ["fade", "manager"]));
    expect(r.status).toBe(204);
    expect(await store.listUso("nube", { desde })).toEqual([]);
    const [fila] = await store.listUso("fade", { desde });
    expect(fila).toMatchObject({ negocio: "fade", rol: "manager", tipo: "vista", ruta: "/nube/crm", movil: true });
  });

  it("sin sesión o con la del admin, nada", async () => {
    await POST(await pedir({ tipo: "vista", ruta: "/fade/crm" }, null));
    await POST(await pedir({ tipo: "vista", ruta: "/fade/crm" }, ["plataforma", "admin", Date.now(), { usuario: "victor" }]));
    expect(await store.listUso("fade", { desde })).toEqual([]);
  });

  it("la caja también cuenta", async () => {
    await POST(await pedir({ tipo: "vista", ruta: "/fade/caja" }, ["fade", "caja"]));
    const [fila] = await store.listUso("fade", { desde });
    expect(fila).toMatchObject({ rol: "caja", ruta: "/caja" });
  });
});
