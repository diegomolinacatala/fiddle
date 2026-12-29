// La lista de Clientes y su hoja salen de lo que datosCrm manda al navegador: lo que ahí
// falte, la pantalla lo da por cero (o por «sí»).
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

let dir, store, datosCrm, csvClientes;
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "fiddle-crm-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SERVICE_KEY", "");
  vi.resetModules();
  await import("./tiendasDePrueba");
  store = await import("@/lib/store");
  ({ datosCrm } = await import("@/lib/crmDatos"));
  ({ csvClientes } = await import("@/lib/exportar"));
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

/** La hoja, como la baja el panel: { columna: valor } de su única fila. */
const hojaDe = (d) => {
  const [titulos, fila] = csvClientes(d.clientes.map((c) => ({ cliente: c, perfil: c.perfil })), d.negocio).replace(/^\uFEFF/, "").trim().split("\r\n").map((l) => l.split(";"));
  return Object.fromEntries(titulos.map((t, i) => [t, fila[i]]));
};

describe("la lista de Clientes", () => {
  it("con tres cartillas, lleva la cuenta y los guardados de la tercera", async () => {
    await store.saveNegocio("nube", { cartillas: [
      { nombre: "Dulces", marca: "trozo", meta: 6, premio: "dulce gratis" },
      { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
      { nombre: "Navidad", marca: "arbol", meta: 5, premio: "turrón gratis" },
    ] });
    const c = await store.crearCliente({ serial: "a", negocio: "nube", auth_token: "t" });
    await store.saveCliente({ ...c, sellos3: 4, guardados3: 2 });
    const d = await datosCrm("nube");
    expect(d.clientes[0]).toMatchObject({ sellos3: 4, guardados3: 2 });
    expect(hojaDe(d)).toMatchObject({ "Puntos navidad (de 5)": "4", "Premios guardados": "2" });
  });

  it("en la hoja, quien dijo que no a las promos sale con «No»", async () => {
    await store.crearCliente({ serial: "a", negocio: "nube", auth_token: "t" });
    expect(hojaDe(await datosCrm("nube"))["Recibe promos"]).toBe("Sí");
    await store.guardarPromos("a", false);
    expect(hojaDe(await datosCrm("nube"))["Recibe promos"]).toBe("No");
  });
});
