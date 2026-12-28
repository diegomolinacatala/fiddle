import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// ============================================================================
// LA CAJA DE LOS TIPOS NUEVOS (app/w/[serial]/programa.js y /api/accion): aquí hay
// dinero. Lo tecleado es lo que se manda, un toque se apunta UNA vez aunque llegue dos, y
// lo que no se sabe se dice que no se sabe.
// ============================================================================

// Un tipo de mentira sobre el cashback, con lo que la caja tiene que respetar en cualquiera:
// algo solo del dueño y algo que pide el PIN de la tarjeta.
vi.mock("@/lib/tipos/indice", async () => {
  const { default: cashback } = await import("@/lib/tipos/cashback");
  const { sumar, usar } = cashback.acciones;
  const prueba = {
    ...cashback, clave: "prueba", prepago: true,
    acciones: {
      ...cashback.acciones,
      recargar: { ...sumar, titulo: "Recargar", papel: "secundaria", visita: false, soloDueno: () => true, entrada: { ...sumar.entrada, rapidos: [1000, 2000], grupo: undefined } },
      pagar: { ...sumar, titulo: "Pagar", papel: "secundaria", entrada: { ...sumar.entrada, grupo: undefined }, pin: (e, c, v) => v > 1000 },
      invitar: { ...sumar, titulo: "Invitar", papel: "secundaria", entrada: null, aplicar: (e, c, v, ctx) => usar.aplicar(e, c, 100, ctx) },
    },
  };
  return { TIPOS: { cashback, prueba } };
});
// Y sus claves, que en cual.js van a mano: las de los dos que hay aquí.
vi.mock("@/lib/tipos/cual", async (original) => {
  const claves = ["cashback", "prueba"];
  return {
    ...(await original()), CLAVES_TIPOS: claves,
    conPrograma: (negocio) => claves.includes(String(negocio?.tipo)),
    esTipo: (clave) => ["sellos", "descuento", ...claves].includes(String(clave)),
  };
});
vi.mock("@/lib/wallet", async (original) => ({ ...(await original()), notificarCliente: vi.fn(async () => ({ proveedor: "demo" })) }));

// El motor ya lo cargaron los setupFiles, con los tipos de verdad: otra vez, con el de mentira.
vi.resetModules();
await import("./tiendasDePrueba");
const store = await import("@/lib/store");
const { firmarSesion } = await import("@/lib/auth");
const { emitirPase, notificarCliente } = await import("@/lib/wallet");
const { pinDeTarjeta } = await import("@/lib/pinTarjeta");
const { accionesDePrograma, normalizarPrograma } = await import("@/lib/tipos/motor");
const { MAX_FALLOS_PIN } = await import("@/lib/limitador");
const { POST } = await import("@/app/api/accion/route");
const { bloqueDePartida, bloquesDeCaja, junto, mandarToque, nuevoIdem, partirMensaje, pedir, teclaFisica, teclear, textoDe, valorPara } = await import("@/app/w/[serial]/programa");

const escribir = (teclas) => [...teclas].reduce(teclear, "");

describe("teclear un importe", () => {
  it("como se dice: 3 , 4 0", () => {
    expect([escribir("3,40"), escribir("3.4"), escribir(",5"), escribir("12"), escribir("007")]).toEqual(["3,40", "3,4", "0,5", "12", "7"]);
  });
  it("ni dos comas ni tres decimales, y borrar deshace la última", () => {
    expect([escribir("1,2,3"), escribir("1,239"), teclear("12,", "borrar"), teclear("1", "borrar"), teclear("", "borrar"), teclear("12,5", "vaciar")]).toEqual(["1,23", "1,23", "12", "", "", ""]);
  });
  it("una cifra no se traga por pasar del máximo: sale entera y el botón dice por qué no", () => {
    expect(escribir("1500")).toBe("1500");
    const a = { entrada: { tipo: "euros", min: 100, max: 100_000 }, motivo: null };
    expect(valorPara(a, { texto: "1500" })).toEqual({ valor: null, motivo: "Como mucho 1.000 €" });
    expect(valorPara(a, { texto: "0,99" })).toEqual({ valor: null, motivo: "Desde 1 €" });
    expect(valorPara(a, { texto: "12," })).toEqual({ valor: 1200, motivo: null });
    for (const nada of ["", "0", "0,", "0,00"]) expect(valorPara(a, { texto: nada })).toEqual({ valor: null, motivo: "" });
    // Sin tope en la acción, el del motor: 5.000 €.
    expect(valorPara({ entrada: { tipo: "euros" }, motivo: null }, { texto: "999999" }).valor).toBeNull();
  });
  it("un importe rápido es como si se hubiera tecleado", () => {
    for (const c of [500, 1250, 1205, 100_000]) expect(valorPara({ entrada: { tipo: "euros" }, motivo: null }, { texto: textoDe(c) }).valor).toBe(c);
  });
  it("el teclado de verdad, sin robarle los atajos al navegador", () => {
    expect([{ key: "3" }, { key: "." }, { key: "Backspace" }, { key: "Escape" }, { key: "a" }, { key: "r", ctrlKey: true }, { key: "1", metaKey: true }].map(teclaFisica)).toEqual(["3", ".", "borrar", "vaciar", null, null, null]);
  });
});

describe("las acciones, en bloques", () => {
  const negocio = { slug: "x", tipo: "prueba", tema: {}, programa: normalizarPrograma("prueba", null) };
  const con = (saldo) => ({ creado: null, programa: { prueba: { saldo, ganado: saldo, ultimo: 0, visto: null } } });
  const bloques = (saldo, rol) => bloquesDeCaja(accionesDePrograma(con(saldo), negocio), rol);

  it("las del mismo grupo comparten importe, lo principal primero y corregir lo último", () => {
    const b = bloques(500, "manager");
    expect(b[0]).toMatchObject({ papel: "principal", util: true });
    expect(b[0].acciones.map((a) => a.clave)).toEqual(["sumar", "usar"]);
    expect(b.at(-1)).toMatchObject({ papel: "correccion" });
    expect(bloqueDePartida(b)).toBe(b[0]);
  });
  it("lo del dueño no le sale a la caja", () => {
    const claves = (rol) => bloques(500, rol).flatMap((b) => b.acciones.map((a) => a.clave));
    expect(claves("manager")).toContain("recargar");
    expect(claves("admin")).toContain("recargar");
    expect(claves("caja")).not.toContain("recargar");
  });
  it("lo que no se puede sale apagado con su porqué, y no quita lo que sí", () => {
    const [b] = bloques(50, "caja"), usar = b.acciones.find((a) => a.clave === "usar");
    expect(valorPara(usar, { texto: "12" })).toEqual({ valor: null, motivo: "Se usa a partir de 1 €" });
    expect(valorPara(b.acciones[0], { texto: "12" })).toEqual({ valor: 1200, motivo: null });
  });

  const suelta = (clave, papel, entrada = null, mas = {}) => ({ clave, papel, entrada, titulo: clave, icono: "mas", soloDueno: false, motivo: null, ...mas });
  const euros_ = { tipo: "euros", etiqueta: "Importe" }, cual = { tipo: "opcion", etiqueta: "Cuál", opciones: [{ valor: "a", titulo: "A" }, { valor: "b", titulo: "B", listo: false, detalle: "Le faltan 20" }] };
  it("si lo de cada visita es un botón suelto, ninguna casilla sale abierta", () => {
    expect(bloqueDePartida(bloquesDeCaja([suelta("visita", "principal"), suelta("premio", "premio", cual), suelta("poner", "secundaria", euros_)], "caja"))).toBeNull();
  });
  it("si lo principal no se puede, se abre el premio; y si solo hay una cosa, esa", () => {
    const apagada = suelta("usar", "principal", { tipo: "cantidad" }, { motivo: "No le quedan" });
    expect(bloqueDePartida(bloquesDeCaja([apagada, suelta("premio", "premio", cual)], "caja")).id).toBe("premio");
    expect(bloqueDePartida(bloquesDeCaja([apagada, suelta("vender", "secundaria", cual)], "caja")).id).toBe("vender");
    expect(bloqueDePartida(bloquesDeCaja([apagada, suelta("quitar", "correccion", euros_)], "caja"))).toBeNull();
    expect(bloqueDePartida([])).toBeNull();
  });
  it("una corrección no se cuela en el bloque de cada visita por compartir grupo", () => {
    const g = { ...euros_, grupo: "compra" };
    expect(bloquesDeCaja([suelta("quitar", "correccion", g), suelta("sumar", "principal", g)], "caja").map((b) => b.papel)).toEqual(["principal", "correccion"]);
  });
  it("opciones y cantidades", () => {
    expect(valorPara(suelta("p", "premio", cual), { opcion: "a" })).toEqual({ valor: "a", motivo: null });
    expect(valorPara(suelta("p", "premio", cual), { opcion: "b" })).toEqual({ valor: null, motivo: "Le faltan 20" });
    expect(valorPara(suelta("p", "premio", cual), { opcion: null })).toEqual({ valor: null, motivo: "" });
    expect(valorPara(suelta("u", "principal", { tipo: "cantidad", min: 1, max: 3, inicial: 2 }), {})).toEqual({ valor: 2, motivo: null });
    expect(valorPara(suelta("u", "principal", { tipo: "cantidad", min: 1, max: 3 }), { cantidad: 4 })).toEqual({ valor: null, motivo: "Como mucho 3" });
    expect(valorPara(suelta("v", "principal"), {})).toEqual({ valor: null, motivo: null });
  });
  it("el mensaje: lo que hay que hacer, aparte, sin partir una cifra", () => {
    expect(partirMensaje("Cobra 1.234,56 €. Ha usado 1 € y le quedan 0,55 €.")).toEqual({ titular: "Cobra 1.234,56 €", resto: "Ha usado 1 € y le quedan 0,55 €." });
    expect(partirMensaje("Visita apuntada.")).toEqual({ titular: "Visita apuntada", resto: "" });
    expect(partirMensaje(undefined)).toEqual({ titular: "", resto: "" });
    expect(junto("Usa 1 € y cobra 11,50 €")).toBe("Usa 1\u00a0€ y cobra 11,50\u00a0€");
  });
});

describe("mandar un toque: hecho, no hecho o no se sabe", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  const toque = { serial: "s", accion: "sumar", valor: 1200, idem: "toque-0001" };
  const contesta = (status, cuerpo) => { const f = vi.fn(async () => new Response(typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), { status })); vi.stubGlobal("fetch", f); return f; };

  it("lo que diga el servidor", async () => {
    const f = contesta(200, { ok: true, mensaje: "Le vuelven 1 €", cliente: {} });
    expect(await mandarToque(toque)).toMatchObject({ clase: "hecho" });
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ ...toque, pin: null });
    contesta(200, { ok: false, mensaje: "Ese importe no vale", cliente: {} });
    expect(await mandarToque(toque)).toMatchObject({ clase: "no", firme: true, mensaje: "Ese importe no vale" });
    contesta(409, { ok: false, mensaje: "Otra caja…", cliente: {} });
    expect(await mandarToque(toque)).toMatchObject({ clase: "no", firme: true });
    contesta(422, { ok: false, pin: true, mensaje: "Pídele el PIN", cliente: {} });
    expect(await mandarToque(toque)).toMatchObject({ clase: "pin" });
    contesta(428, { ok: false, elegir: true });
    expect(await mandarToque(toque)).toMatchObject({ clase: "elegir" });
  });
  it("una sesión caducada es un no, pero no dice nada del intento de antes", async () => {
    contesta(401, { error: "No autorizado" });
    expect(await mandarToque(toque)).toMatchObject({ clase: "no", firme: false, mensaje: "No autorizado" });
  });
  it("sin red, con el servidor caído o con basura, no se sabe", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    expect(await mandarToque(toque)).toEqual({ clase: "incierto" });
    contesta(500, { error: "Error interno" });
    expect(await mandarToque(toque)).toEqual({ clase: "incierto" });
    contesta(504, "<html>");
    expect(await mandarToque(toque)).toEqual({ clase: "incierto" });
    contesta(200, "<html>el portal de la wifi</html>");
    expect(await mandarToque(toque)).toEqual({ clase: "incierto" });
  });
  it("si nadie contesta, deja de esperar", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_u, { signal }) => new Promise((_r, mal) => signal.addEventListener("abort", () => mal(new Error("corte"))))));
    const p = pedir("/x", {}, { espera: 100 });
    await vi.advanceTimersByTimeAsync(101);
    expect(await p).toEqual({ sabido: false });
  });
  it("cada toque lleva su identificador, también sin https", () => {
    const con = nuevoIdem();
    const { getRandomValues } = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: getRandomValues.bind(globalThis.crypto) });
    const sin = nuevoIdem();
    for (const i of [con, sin, nuevoIdem()]) expect(i).toMatch(/^[\w-]{8,64}$/);
    expect(new Set([con, sin, nuevoIdem()]).size).toBe(3);
  });
});

describe("/api/accion con dinero", () => {
  let dir, cliente;
  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "caja-programa-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    await store.crearNegocio({ slug: "prueba", nombre: "Prueba", tipo: "prueba", meta: 1, premio: "x", acciones: [], tema: {} });
    cliente = (await emitirPase("prueba", { origen: "tap" })).cliente;
    vi.mocked(notificarCliente).mockClear();
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); rmSync(dir, { recursive: true, force: true }); });

  const pide = async (cuerpo, { rol = "caja", tienda = "prueba" } = {}) => {
    const r = await POST(new NextRequest("http://x/api/accion", { method: "POST", headers: { cookie: `sesion=${await firmarSesion(tienda, rol)}` }, body: JSON.stringify(cuerpo) }));
    return { status: r.status, ...(await r.json()) };
  };
  const toque = (accion, valor, mas = {}) => ({ serial: cliente.serial, accion, valor, idem: nuevoIdem(), ...mas });
  const libro = () => store.movimientosDeCliente(cliente.serial);
  const saldo = async () => (await store.getCliente(cliente.serial)).programa.prueba.saldo;

  it("el mismo toque dos veces A LA VEZ se apunta una, y a la que pierde no se le dice que repita", async () => {
    const t = toque("sumar", 2000);
    const r = await Promise.all([pide(t), pide(t), pide(t)]);
    expect(r.map((x) => x.ok)).toEqual([true, true, true]);
    expect(r.filter((x) => x.repetido)).toHaveLength(2);
    expect(await libro()).toHaveLength(1);
    expect(await saldo()).toBe(200);
  });
  it("al repetir dice QUÉ se apuntó: a la caja no le llegó", async () => {
    const t = toque("usar", 1200);
    await pide(t);
    expect((await pide(t)).mensaje).toBe("Ya estaba apuntado. Usó 1 € de cashback en una compra de 12 €");
  });
  it("dos toques distintos a la vez: uno entra y al otro se le pide repetir", async () => {
    const r = await Promise.all([pide(toque("sumar", 2000)), pide(toque("sumar", 2000))]);
    expect(r.map((x) => x.status).sort()).toEqual([200, 409]);
    expect(await libro()).toHaveLength(1);
  });
  it("un importe que no es un entero de céntimos dentro de lo que se pide, no se apunta", async () => {
    for (const v of [-500, 0, -0, 12.5, "1200", [1200], { a: 1 }, true, null, 1e9, 100_001]) expect(await pide(toque("sumar", v)), String(v)).toMatchObject({ ok: false });
    expect(await libro()).toHaveLength(0);
    expect(await saldo()).toBe(100);
  });
  it("un identificador que no es un texto corto, tampoco", async () => {
    for (const idem of [["toque-0001"], 12345678, "corto", "x".repeat(65), "con espacios y más"]) expect((await pide(toque("sumar", 100, { idem }))).status).toBe(400);
    expect(await libro()).toHaveLength(0);
  });
  it("un cuerpo que no es un objeto no tumba nada", async () => {
    expect((await pide(null)).status).toBe(400);
    expect((await pide([])).status).toBe(400);
  });
  it("la caja de otra tienda no toca esta tarjeta", async () => {
    expect((await pide(toque("sumar", 2000), { tienda: "nube", rol: "manager" })).status).toBe(403);
    expect((await pide(toque("sumar", 2000), { tienda: "nube" })).status).toBe(403);
    expect(await libro()).toHaveLength(0);
  });
  it("lo del dueño, solo el dueño", async () => {
    expect(await pide(toque("recargar", 2000))).toMatchObject({ status: 403, ok: false });
    expect(await saldo()).toBe(100);
    expect(await pide(toque("recargar", 2000), { rol: "manager" })).toMatchObject({ status: 200, ok: true });
  });
  it("el PIN: se pide, se comprueba, y a los pocos fallos se cierra también con el bueno", async () => {
    const pin = pinDeTarjeta(await store.getCliente(cliente.serial)), malo = pin === "0000" ? "1111" : "0000";
    expect((await pide(toque("pagar", 1000))).ok).toBe(true); // hasta el tope, sin PIN
    expect(await pide(toque("pagar", 1001))).toMatchObject({ status: 422, ok: false, pin: true });
    expect(await pide(toque("pagar", 1001, { pin }))).toMatchObject({ status: 200, ok: true });
    for (let i = 0; i < MAX_FALLOS_PIN; i += 1) expect(await pide(toque("pagar", 1001, { pin: malo }))).toMatchObject({ status: 422, pin: true });
    expect(await pide(toque("pagar", 1001, { pin }))).toMatchObject({ status: 429, ok: false, pin: true });
    expect(await libro()).toHaveLength(2);
  });
  it("probar muchos PIN a la vez no se salta el límite", async () => {
    const pin = pinDeTarjeta(await store.getCliente(cliente.serial)), malo = pin === "0000" ? "1111" : "0000";
    const r = await Promise.all(Array.from({ length: 60 }, () => pide(toque("pagar", 1001, { pin: malo }))));
    expect(r.filter((x) => x.status === 422).length).toBeLessThanOrEqual(30);
    expect(r.some((x) => x.ok)).toBe(false);
  });
  it("lo que falla DESPUÉS de guardar no convierte un cobro hecho en error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(notificarCliente).mockRejectedValueOnce(new Error("Google caído"));
    expect(await pide(toque("sumar", 2000))).toMatchObject({ status: 200, ok: true, cliente: { programa: { prueba: { saldo: 200 } } } });
    expect(await libro()).toHaveLength(1);
  });
  it("sin casilla, el valor que llegue no cuenta", async () => {
    expect(await pide(toque("invitar", 999_999))).toMatchObject({ ok: true });
    expect(await saldo()).toBe(0);
  });
});
