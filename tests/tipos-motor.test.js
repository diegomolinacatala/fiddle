import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as store from "@/lib/store";
import { TIPOS, accionesDePrograma, aplicarPrograma, camposDePrograma, contexto, debeAlgo, estadoDePrograma, normalizarPrograma, vistaDePrograma } from "@/lib/tipos/motor";
import { CONCEPTOS, aCentimos, euros, sumarMeses } from "@/lib/tipos/contrato";
import { deshacerCambios, firmarInstantanea, leerInstantanea } from "@/lib/deshacer";
import { emitirPase } from "@/lib/wallet";
import { unificarTarjeta } from "@/lib/unaTarjeta";
import { refrescarLoDelDia } from "@/lib/motorAvisos";
import { POST as accionar } from "@/app/api/accion/route";
import { firmarSesion } from "@/lib/auth";
import { NextRequest } from "next/server";

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const tienda = (tipo, extra = {}) => ({ slug: "prueba", nombre: "Prueba", tipo, tema: {}, programa: normalizarPrograma(tipo, null), ...extra });

// Lo que cumple CUALQUIER tipo: un tipo nuevo pasa por aquí sin escribir un test.
describe.each(Object.keys(TIPOS))("contrato del tipo %s", (clave) => {
  const tipo = TIPOS[clave], negocio = tienda(clave), ctx = contexto(negocio, AHORA);
  const estados = [["recién sacada", tipo.inicial(negocio.programa, ctx)], ...tipo.ejemplos(negocio.programa, ctx).map((e) => [e.nombre, e.estado])];

  it("la config de partida está completa y normalizar no la cambia ni lanza con basura", () => {
    expect(tipo.normalizar(tipo.partida)).toEqual(tipo.partida);
    for (const basura of [null, undefined, {}, { porcentaje: "x", premios: 7, niveles: [null] }, "hola"]) {
      expect(tipo.normalizar(tipo.normalizar(basura))).toEqual(tipo.normalizar(basura));
    }
    for (const s of Object.values(tipo.sectores)) expect(tipo.normalizar({ ...tipo.partida, ...s })).toMatchObject(s);
    for (const a of tipo.ajustes) expect(Object.hasOwn(tipo.partida, a.clave), a.clave).toBe(true);
    expect(tipo.frase(tipo.partida).length).toBeGreaterThan(20);
  });

  it.each(estados)("%s: textos que caben, vista completa y claves sin repetir", (_n, estado) => {
    const c = { serial: "s", creado: new Date(AHORA).toISOString(), programa: { [clave]: estado } };
    const campos = camposDePrograma(c, negocio, ctx), v = vistaDePrograma(c, negocio, ctx);
    expect(campos.principales.length).toBeGreaterThan(0);
    expect(campos.principales.length).toBeLessThanOrEqual(2);
    const claves = [...campos.principales, ...campos.reverso].map((f) => f.key);
    expect(new Set(claves).size).toBe(claves.length);
    for (const k of claves) expect(k).not.toMatch(/^(aviso|cabecera|como|premios|codigo|datos|privacidad|pin|contacto.*|pie)$/);
    expect(campos.principales.some((f) => f.changeMessage?.includes("%@"))).toBe(true);
    expect(String(campos.cabecera.value).length).toBeLessThanOrEqual(11);
    expect(String(campos.pie.value).length).toBeLessThanOrEqual(36);
    for (const f of campos.principales) expect(String(f.value).length, f.key).toBeLessThanOrEqual(campos.principales.length === 1 ? 26 : 15);
    expect(v.etiqueta.length).toBeLessThanOrEqual(16);
    expect(String(v.titular).length).toBeLessThanOrEqual(8);
    expect(v.detalle.length).toBeLessThanOrEqual(42);
    expect(["nueva", "activa", "premio", "gastada", "caducada"]).toContain(v.estado);
    for (const k of ["progreso", "meta", "marcas", "piezas", "nivel", "ocasion", "unidad"]) expect(v[k], k).not.toBeUndefined();
    if (v.progreso !== null) { expect(v.progreso).toBeGreaterThanOrEqual(0); expect(v.progreso).toBeLessThanOrEqual(1); }
    if (v.piezas) { expect(v.piezas.total).toBeLessThanOrEqual(24); expect(v.piezas.llenas).toBeLessThanOrEqual(v.piezas.total); }
    expect(JSON.stringify([campos, v])).not.toMatch(/undefined|NaN|\bsellos?\b/i);
    expect(tipo.alDia(estado, negocio.programa, ctx)).toEqual(tipo.alDia(tipo.alDia(estado, negocio.programa, ctx), negocio.programa, ctx));
    expect(tipo.detalle(tipo.alDia(estado, negocio.programa, ctx), negocio.programa, ctx).length).toBeGreaterThan(0);
  });

  it.each(estados)("%s: cada acción que se ofrece funciona con lo mínimo, y el libro cuadra con lo que se debe", (_n, estado) => {
    const c = { serial: "s", creado: new Date(AHORA).toISOString(), programa: { [clave]: estado }, programa_v: 3 };
    for (const a of accionesDePrograma(c, negocio, ctx)) {
      if (a.motivo) { expect(aplicarPrograma(c, negocio, a.clave, { valor: 1 }, ctx).ok).toBe(false); continue; }
      const valor = !a.entrada ? null : a.entrada.tipo === "opcion" ? (a.entrada.opciones.find((o) => o.listo !== false) ?? a.entrada.opciones[0]).valor : a.entrada.rapidos?.[0] ?? a.entrada.min ?? 1;
      const r = aplicarPrograma(c, negocio, a.clave, { valor, idem: "toque-12345" }, ctx);
      expect(r, a.clave).toMatchObject({ ok: true, tipoEvento: `${clave}.${a.clave}` });
      expect(r.mensaje).toBeTruthy();
      expect(r.cliente.programa_v).toBe(4);
      expect(c.programa[clave]).toEqual(estado); // pura: no toca lo que recibe
      expect(tipo.alDia(r.cliente.programa[clave], negocio.programa, ctx)).toEqual(r.cliente.programa[clave]);
      for (const m of r.movimientos) expect(CONCEPTOS).toHaveProperty(m.concepto);
      const antes = tipo.debe(estadoDePrograma(c, negocio, ctx), ctx), despues = tipo.debe(r.cliente.programa[clave], ctx);
      if (tipo.dinero) expect(despues.centimos - antes.centimos, a.clave).toBe(r.movimiento?.centimos ?? 0);
      // El mismo toque otra vez no hace nada.
      expect(aplicarPrograma(r.cliente, negocio, a.clave, { valor, idem: "toque-12345" }, ctx)).toMatchObject({ ok: true, repetido: true });
    }
  });

  it("fusionar no pierde ni duplica lo que se debe", () => {
    const [a, b] = [estados.at(-1)[1], estados[1][1]].map((e) => tipo.alDia(e, negocio.programa, ctx));
    const junto = tipo.fusionar(a, b, negocio.programa, ctx);
    expect(tipo.debe(junto, ctx).centimos).toBeLessThanOrEqual(tipo.debe(a, ctx).centimos + tipo.debe(b, ctx).centimos);
    if (tipo.prepago) expect(tipo.debe(junto, ctx).centimos).toBe(tipo.debe(a, ctx).centimos + tipo.debe(b, ctx).centimos);
    expect(tipo.alDia(junto, negocio.programa, ctx)).toEqual(junto);
  });

  it("cifras y crm salen con la lista vacía y con los ejemplos", () => {
    for (const lista of [[], estados.map(([, e]) => tipo.alDia(e, negocio.programa, ctx))]) {
      const cifras = tipo.cifras(lista, negocio.programa, ctx, []);
      expect(cifras.length).toBeGreaterThan(0);
      expect(JSON.stringify(cifras)).not.toMatch(/undefined|NaN/);
    }
    expect(tipo.crm(estados[1][1], negocio.programa, ctx)).toMatchObject({ listo: expect.any(Boolean), cerca: expect.any(Boolean), frase: expect.any(String) });
  });
});

describe("dinero y fechas", () => {
  it("euros y lo tecleado", () => {
    expect([euros(1250), euros(1200), euros(1200, { siempre: true }), euros(123456), euros(-5)]).toEqual(["12,50 €", "12 €", "12,00 €", "1.234,56 €", "-0,05 €"]);
    expect([aCentimos("12,5"), aCentimos("12.50 €"), aCentimos("12"), aCentimos("1,234"), aCentimos("-3"), aCentimos("")]).toEqual([1250, 1250, 1200, null, null, null]);
  });
  it("meses de calendario", () => expect([sumarMeses("2027-01-31", 1), sumarMeses("2026-12-15", 1), sumarMeses("2026-12-15", 12)]).toEqual(["2027-02-28", "2027-01-15", "2027-12-15"]));
});

describe("la tarjeta de verdad: guardar, repetir y deshacer", () => {
  let dir;
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "tipos-")); process.env.DATA_DIR = dir; });
  afterEach(() => { delete process.env.DATA_DIR; rmSync(dir, { recursive: true, force: true }); });

  const crear = async (tipo) => { await store.crearNegocio({ slug: "prueba", nombre: "Prueba", tipo, meta: 1, premio: "x", acciones: [], tema: {} }); return (await emitirPase("prueba", { origen: "tap" })).cliente; };
  const pedir = async (body, rol = "manager") => {
    const sesion = await firmarSesion("prueba", rol);
    const r = await accionar(new NextRequest("http://x/api/accion", { method: "POST", headers: { cookie: `sesion=${sesion}` }, body: JSON.stringify(body) }));
    return { status: r.status, ...(await r.json()) };
  };

  it("nace con su estado, la acción lo mueve y el libro lo apunta; el mismo toque no cobra dos veces", async () => {
    const c = await crear("cashback");
    expect(c.programa.cashback.saldo).toBe(100);
    const r = await pedir({ serial: c.serial, accion: "sumar", valor: 2000, idem: "toque-0001" });
    expect(r).toMatchObject({ ok: true, cliente: { programa: { cashback: { saldo: 200 } }, programa_v: 1, visitas: 0 } });
    expect(await pedir({ serial: c.serial, accion: "sumar", valor: 2000, idem: "toque-0001" })).toMatchObject({ ok: true, repetido: true });
    const guardado = await store.getCliente(c.serial);
    expect(guardado).toMatchObject({ programa_v: 1, visitas: 1 });
    expect((await store.movimientosDeCliente(c.serial)).map((m) => [m.concepto, m.centimos])).toEqual([["cashback", 100]]);
    expect(await pedir({ serial: c.serial, accion: "sumar", valor: "2000" })).toMatchObject({ ok: false });
    expect((await pedir({ serial: c.serial, accion: "sellar" })).ok).not.toBe(true);
  });

  it("deshacer compensa el libro sin borrar nada, y la revisión nunca retrocede", async () => {
    const c = await crear("cashback");
    const foto = await leerInstantanea(await firmarInstantanea(c), c.serial);
    await pedir({ serial: c.serial, accion: "sumar", valor: 2000 });
    await pedir({ serial: c.serial, accion: "sumar", valor: 1000 });
    const r = await deshacerCambios(await store.getCliente(c.serial), foto, { actor: "manager", toques: 2 });
    expect(r).toMatchObject({ ok: true, cambiado: true, quitados: 2 });
    const queda = await store.getCliente(c.serial);
    expect(queda).toMatchObject({ programa: { cashback: { saldo: 100 } }, programa_v: 3, visitas: 0 });
    const libro = await store.movimientosDeCliente(c.serial);
    expect(libro.map((m) => m.concepto)).toEqual(["anulacion", "cashback", "cashback"]);
    expect(libro.reduce((s, m) => s + m.centimos, 0)).toBe(0);
  });

  it("deshacer no pisa lo que hizo otro: otra caja, el dueño o una tarjeta que se juntó", async () => {
    const c = await crear("saldo");
    await pedir({ serial: c.serial, accion: "recargar", valor: 5000 });
    const foto = await leerInstantanea(await firmarInstantanea(await store.getCliente(c.serial)), c.serial);
    await pedir({ serial: c.serial, accion: "cobrar", valor: 200 }, "caja");
    const intento = async (toques, actor = "caja") => deshacerCambios(await store.getCliente(c.serial), foto, { actor, toques });
    // Otra caja cobra 9 € entre medias: deshacer los devolvería.
    await pedir({ serial: c.serial, accion: "cobrar", valor: 900 }, "caja");
    expect(await intento(1)).toEqual({ ok: false, conflicto: true });
    // El dueño le devuelve el dinero: aunque la caja diga que los toques son suyos, no.
    await pedir({ serial: c.serial, accion: "reembolsar" }, "manager");
    expect(await intento(3)).toEqual({ ok: false, conflicto: true });
    expect(TIPOS.saldo.debe((await store.getCliente(c.serial)).programa.saldo).centimos).toBe(0);
    // El dueño sí puede con todo lo de su ficha.
    expect(await intento(3, "manager")).toMatchObject({ ok: true });
    // Se perdió la respuesta y vuelve a deslizar: ya está como en la foto, no es un conflicto.
    expect(await intento(3, "manager")).toMatchObject({ ok: true, cambiado: false });
  });

  it("lo que hace el dueño y no va al libro tampoco lo deshace la caja", async () => {
    const c = await crear("niveles"), foto = await leerInstantanea(await firmarInstantanea(c), c.serial);
    const oro = accionesDePrograma(c, await store.getNegocio("prueba")).find((a) => a.clave === "cambiar").entrada.opciones.at(-1).valor;
    expect(await pedir({ serial: c.serial, accion: "cambiar", valor: oro }, "manager")).toMatchObject({ ok: true });
    expect(await deshacerCambios(await store.getCliente(c.serial), foto, { actor: "caja", toques: 1 })).toEqual({ ok: false, conflicto: true });
  });

  it("usar cashback deja dos líneas en el libro: lo gastado y lo que vuelve", async () => {
    const c = await crear("cashback");
    await pedir({ serial: c.serial, accion: "sumar", valor: 20000 });
    await pedir({ serial: c.serial, accion: "usar", valor: 30000 });
    const libro = (await store.movimientosDeCliente(c.serial)).map((m) => [m.concepto, m.centimos]).reverse();
    expect(libro).toEqual([["cashback", 1000], ["pago", -1100], ["cashback", 1445]]);
  });

  it("juntar dos tarjetas no pisa una recarga hecha justo entonces, ni pierde los puntos de cuando era cartilla", async () => {
    const [vieja, nueva] = [await crear("saldo"), (await emitirPase("prueba", { origen: "tap" })).cliente];
    await pedir({ serial: vieja.serial, accion: "recargar", valor: 1000 });
    await store.saveCliente({ ...(await store.getCliente(vieja.serial)), sellos: 5, guardados: 2 });
    let recargada = false;
    const deps = {
      ...store, notificarCliente: async () => null,
      // La caja recarga la nueva entre que se lee y se junta.
      fusionarClientes: async (...a) => { if (!recargada) { recargada = true; await pedir({ serial: nueva.serial, accion: "recargar", valor: 2000 }); } return store.fusionarClientes(...a); },
    };
    await store.apuntarTarjetaDeDispositivo({ dispositivo: "iphone-1", negocio: "prueba", serial: vieja.serial });
    expect(await unificarTarjeta(deps, { serial: nueva.serial, dispositivo: "iphone-1", negocio: "prueba" })).toEqual({ fusionada: vieja.serial });
    const queda = await store.getCliente(nueva.serial);
    expect(queda.programa.saldo).toMatchObject({ pagado: 3000 });
    expect(queda).toMatchObject({ sellos: 5, guardados: 2 });
    const libro = await store.movimientosDeCliente(nueva.serial);
    expect(libro.reduce((s, m) => s + m.centimos, 0)).toBe(TIPOS.saldo.debe(queda.programa.saldo).centimos);
  });

  it("al pasar el día, el reloj pone al día solo las tarjetas que cambian, y una vez", async () => {
    const c = await crear("socio");
    await pedir({ serial: c.serial, accion: "activar" });
    const manana = Date.now() + 86_400_000, tienda = () => store.getNegocio("prueba");
    const sinSocio = (await emitirPase("prueba", { origen: "tap" })).cliente;
    expect(await refrescarLoDelDia(await tienda(), manana)).toBe(1);
    expect(await refrescarLoDelDia(await tienda(), manana)).toBe(0);
    expect((await store.getCliente(sinSocio.serial)).actualizado).toBe(sinSocio.actualizado);
  });

  it("dos cajas a la vez: solo una guarda", async () => {
    const c = await crear("cashback");
    const nuevo = { ...c, programa: { cashback: { ...c.programa.cashback, saldo: 999 } } };
    expect(await store.guardarPrograma(nuevo, { revision: 0 })).toBe(true);
    expect(await store.guardarPrograma(nuevo, { revision: 0 })).toBe(false);
  });

  it("solo lo pagado protege a una tarjeta de borrarse por vieja", () => {
    expect(debeAlgo({ cashback: { saldo: 500 } })).toBe(false);
    expect(debeAlgo(null)).toBe(false);
  });
});
