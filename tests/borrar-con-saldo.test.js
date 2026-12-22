import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

vi.mock("@/lib/facturacion", async (original) => ({ ...(await original()), cortarSuscripcion: vi.fn(async () => []) }));

import * as store from "@/lib/store";
import { firmarSesion } from "@/lib/auth";
import { cortarSuscripcion } from "@/lib/facturacion";
import { TIPOS, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { DELETE as borrar } from "@/app/api/admin/negocios/route";
import { avisoDelBorrado } from "@/app/api/admin/negocios/cambioDeTipo";

// «Vaciar tarjetas» y «Borrar del todo» con clientes que han pagado por adelantado: el servidor
// dice cuántos y cuánto, y sin un segundo sí no toca nada (ni la suscripción).

// Un estado con algo pagado, y lo que se debe, sacado de los ejemplos de cada tipo.
const conDeuda = (tipo, negocio) => {
  const config = negocio.programa || normalizarPrograma(tipo, null), ctx = contexto(negocio);
  const { estado } = TIPOS[tipo].ejemplos(config, ctx).find((e) => { const d = TIPOS[tipo].debe(e.estado, ctx); return d.centimos > 0 || d.unidades > 0; });
  return { estado, debe: TIPOS[tipo].debe(estado, ctx) };
};

describe("borrar con saldo dentro", () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "fiddle-borrar-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    cortarSuscripcion.mockClear();
  });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  const pedir = async (modo, extra = "&confirmar=nube") => {
    const cookie = `sesion=${await firmarSesion("plataforma", "admin", undefined, { usuario: "victor" })}`;
    const r = await borrar(new NextRequest(`http://localhost/api/admin/negocios?slug=nube&modo=${modo}${extra}`, { method: "DELETE", headers: { cookie } }));
    return { status: r.status, ...(await r.json()) };
  };
  const cliente = (serial, programa) => store.crearCliente({ serial, negocio: "nube", authToken: "t".repeat(20), programa });

  it.each(["vaciar", "borrar"])("%s: con saldo pagado se para y dice cuánto; con el segundo sí, sigue", async (modo) => {
    await store.saveNegocio("nube", { tipo: "saldo" });
    const { estado, debe } = conDeuda("saldo", await store.getNegocio("nube"));
    await cliente("a", { saldo: estado });
    await cliente("b", { saldo: estado });
    await cliente("c", null);

    const no = await pedir(modo);
    expect(no).toMatchObject({ status: 409, confirmar: true, debe: { tarjetas: 2, centimos: debe.centimos * 2 } });
    expect(no.error).toMatch(/^2 tarjetas tienen algo pagado sin gastar: [\d.,]+ €.* no se puede recuperar/);
    expect(await store.listClientes("nube")).toHaveLength(3);
    expect(cortarSuscripcion).not.toHaveBeenCalled();
    // El segundo sí no vale por el primero: el identificador sigue haciendo falta.
    expect((await pedir(modo, "&perder=1")).status).toBe(400);

    expect(await pedir(modo, "&confirmar=nube&perder=1")).toMatchObject({ status: 200, ok: true, clientes: 3 });
    expect(await store.listClientes("nube")).toHaveLength(0);
  });

  it("sin nada pagado no pregunta más: puntos, cashback (que es un regalo) y tarjetas sin tocar", async () => {
    await cliente("a", null);
    expect((await pedir("vaciar")).status).toBe(200);
    await store.saveNegocio("nube", { tipo: "cashback" });
    await cliente("b", { cashback: { saldo: 900 } });
    expect((await pedir("vaciar")).status).toBe(200);
  });
});

describe("cuánto se debe, suelto", () => {
  it("cuenta lo de un tipo que la tienda ya no lleva, y una tarjeta con dos cosas es una", () => {
    const n = { slug: "x", tipo: "sellos", programa: null, programas: {} };
    const saldo = conDeuda("saldo", n), bono = conDeuda("bono", n);
    const { debe, texto } = avisoDelBorrado(n, [{ programa: { saldo: saldo.estado, bono: bono.estado } }, { programa: null }, {}]);
    expect(debe).toEqual({ tarjetas: 1, centimos: saldo.debe.centimos + bono.debe.centimos, unidades: saldo.debe.unidades + bono.debe.unidades });
    expect(texto).toMatch(/^1 tarjeta tiene algo pagado sin gastar: .* y \d+ usos? o cuotas?\./);
    expect(avisoDelBorrado(n, [{ programa: null }])).toEqual({ debe: { tarjetas: 0, centimos: 0, unidades: 0 }, texto: null });
  });
});
