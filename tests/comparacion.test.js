import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { apartar, repartirEnvio, compararEnvios, comparacionDeTienda, vueltaTrasEnvios, vueltaDeTienda, normalizarComparacion, conComparacion } from "@/lib/comparacion";
import { enviosDe } from "@/lib/automatizaciones";
import { patchNegocio } from "@/lib/validacion";
import { negocioDelPersonal } from "@/lib/tarjeta";

// El grupo de comparación de los avisos (lib/comparacion.js).

/** Un azar de mentira: devuelve los valores en orden, y luego 0. */
const azarDe = (...v) => () => (v.length ? v.shift() : 0);
const seriales = (n) => Array.from({ length: n }, (_, i) => `s${i}`);

describe("apartar", () => {
  it("aparta el porcentaje justo cuando sale entero, sin repetir ni perder a nadie", () => {
    const { reciben, apartados } = apartar(seriales(10), 20);
    expect(apartados).toHaveLength(2);
    expect(reciben).toHaveLength(8);
    expect(new Set([...reciben, ...apartados]).size).toBe(10);
  });

  it("redondea al azar: con 13 y un 20 % (2,6), tres si el dado sale por debajo de 0,6", () => {
    expect(apartar(seriales(13), 20, { azar: azarDe(0.59) }).apartados).toHaveLength(3);
    expect(apartar(seriales(13), 20, { azar: azarDe(0.61) }).apartados).toHaveLength(2);
  });

  it("sumando muchos envíos, sale cerca del porcentaje", () => {
    let fuera = 0;
    for (let i = 0; i < 2000; i++) fuera += apartar(seriales(13), 20).apartados.length;
    expect(fuera / (2000 * 13)).toBeGreaterThan(0.19);
    expect(fuera / (2000 * 13)).toBeLessThan(0.21);
  });

  it("un envío de menos de 10 sale a todos y no compara; sin la comparación, tampoco", () => {
    const tienda = { comparacion: { activo: true, porcentaje: 50 } };
    expect(repartirEnvio(tienda, seriales(9))).toEqual({ reciben: seriales(9), apartados: null });
    expect(repartirEnvio(tienda, seriales(10)).apartados).toHaveLength(5);
    expect(repartirEnvio({}, seriales(40))).toEqual({ reciben: seriales(40), apartados: null });
  });
});

describe("la config", () => {
  it("apagada salvo que se encienda, y el porcentaje solo de la lista", () => {
    expect(normalizarComparacion(undefined)).toBeNull();
    expect(normalizarComparacion({ activo: true, porcentaje: 33 })).toEqual({ activo: true, porcentaje: 20 });
    expect(conComparacion({ comparacion: { activo: false, porcentaje: 20 } })).toBe(false);
    expect(conComparacion({ comparacion: { activo: true, porcentaje: 10 } })).toBe(true);
  });

  it("el manager no puede tocarla y al navegador del personal no llega", () => {
    const r = patchNegocio({ comparacion: { activo: true, porcentaje: 50 } }, []);
    expect(r.patch?.comparacion).toBeUndefined();
    expect(negocioDelPersonal({ slug: "x", comparacion: { activo: true, porcentaje: 20 } })).not.toHaveProperty("comparacion");
  });
});

describe("compararEnvios", () => {
  const DIA = 86400000;
  const envio = Date.parse("2026-10-01T10:00:00Z");
  const ts = (dias, hora = 0) => new Date(envio + dias * DIA + hora * 3600000).toISOString();
  const sellar = (serial, dias, tipo = "sellar") => ({ serial, tipo, ts: ts(dias) });
  const campana = { creado: new Date(envio).toISOString(), grupo: "auto:x", seriales: ["a", "b", "c", "d"], excluidos: ["e", "f"] };
  const eventos = [
    sellar("a", 1), { serial: "a", tipo: "sellar2", ts: ts(1, 1) }, // mismo día: una visita
    sellar("a", 10),             // dentro de 30, fuera de 7
    sellar("b", 3),
    sellar("c", -1),             // antes del envío: no cuenta
    { serial: "d", tipo: "canjear", ts: ts(2) }, // no es «sellar…»: no es visita
    sellar("e", 20),
    sellar("f", 5),
  ];
  const ahora = envio + 40 * DIA;

  it("cuenta días con puntos después del envío, por grupo y por ventana", () => {
    const [siete, treinta] = compararEnvios([campana], eventos, { zona: "Europe/Madrid", ahora }).ventanas;
    expect(siete.reciben).toMatchObject({ n: 4, vinieron: 2, visitas: 2 });
    expect(siete.apartados).toMatchObject({ n: 2, vinieron: 1, visitas: 1 });
    expect(siete.diferencia.tasa).toBeCloseTo(0.5 - 0.5);
    expect(treinta.reciben).toMatchObject({ n: 4, vinieron: 2, visitas: 3, porPersona: 0.75 });
    expect(treinta.apartados).toMatchObject({ n: 2, vinieron: 2, visitas: 2, porPersona: 1 });
    expect(treinta.diferencia.extra).toBe(-1);
    expect(treinta.pocos).toBe(true);
    expect(treinta.clara).toBe(false);
  });

  it("solo los que siguen siendo clientes, en los dos grupos", () => {
    const [siete] = compararEnvios([campana], eventos, { ahora, vigentes: new Set(["a", "b", "e"]) }).ventanas;
    expect(siete.reciben.n).toBe(2);
    expect(siete.apartados.n).toBe(1);
  });

  it("una ventana que no ha acabado espera; la de 7 ya sale", () => {
    const [siete, treinta] = compararEnvios([campana], eventos, { ahora: envio + 8 * DIA }).ventanas;
    expect(siete.envios).toBe(1);
    expect(treinta).toMatchObject({ envios: 0, listaEl: new Date(envio + 30 * DIA).toISOString() });
  });

  it("sin historial que cubra el envío, ni lo cuenta", () => {
    const [siete] = compararEnvios([campana], eventos, { ahora, historialDesde: envio + DIA }).ventanas;
    expect(siete.envios).toBe(0);
  });

  it("con muchos y una diferencia grande, es clara", () => {
    const reciben = seriales(100);
    const excluidos = seriales(100).map((s) => `x${s}`);
    const ev = [...reciben.slice(0, 60).map((s) => sellar(s, 2)), ...excluidos.slice(0, 30).map((s) => sellar(s, 2))];
    const [siete] = compararEnvios([{ ...campana, seriales: reciben, excluidos }], ev, { ahora }).ventanas;
    expect(siete).toMatchObject({ pocos: false, clara: true, diferencia: { extra: 30 } });
    expect(siete.diferencia.tasa).toBeCloseTo(0.3);
  });

  it("las reglas suman sus envíos; lo de a mano, cada uno; sin comparación, fuera", () => {
    const filas = comparacionDeTienda([
      { ...campana, id: 3, creado: ts(1) },
      { ...campana, id: 2 },
      { ...campana, id: 1, grupo: "premio_listo", texto: "Hola" },
      { ...campana, id: 0, grupo: "auto:y", excluidos: null },
    ], eventos, { etiqueta: (g) => g, ahora });
    expect(filas.map((f) => [f.clave, f.automatico, f.veces])).toEqual([["auto:x", true, 2], ["c1", false, 1]]);
    expect(filas[0].ventanas[0].reciben.n).toBe(8);
    // Ningún serial va a la pantalla.
    expect(JSON.stringify(filas)).not.toMatch(/"[a-f]"/);
  });

  it("sin comparación: cuántos de los que lo recibieron sumaron un punto en 48 h", () => {
    const ev = [
      { serial: "a", tipo: "sellar", ts: ts(0, 3) },   // a las 3 h
      { serial: "b", tipo: "sellar", ts: ts(2, -1) },  // a las 47 h
      { serial: "c", tipo: "sellar", ts: ts(2, 1) },   // a las 49 h: tarde
      { serial: "d", tipo: "canjear", ts: ts(1) },     // no suma un punto
      { serial: "e", tipo: "sellar", ts: ts(1) },      // apartado: no cuenta
    ];
    expect(vueltaTrasEnvios([campana], ev, { ahora })).toMatchObject({ envios: 1, n: 4, volvieron: 2, tasa: 0.5 });
    expect(vueltaTrasEnvios([campana], ev, { ahora: envio + 3600000 })).toMatchObject({ envios: 0, listaEl: new Date(envio + 48 * 3600000).toISOString() });
    const filas = vueltaDeTienda([
      { ...campana, id: 3, creado: ts(1) }, { ...campana, id: 2 }, { ...campana, id: 1, grupo: "premio_listo", texto: "Hola" },
      { ...campana, id: 0, grupo: "premio_listo", seriales: [] },
    ], ev, { etiqueta: (g) => g, ahora });
    expect(filas.map((f) => [f.clave, f.veces, f.n])).toEqual([["auto:x", 2, 8], ["c1", 1, 4]]);
  });

  it("para la regla, al apartado ya se le dijo; para la pausa, no", () => {
    const { porRegla, ultimo } = enviosDe([campana]);
    expect(porRegla.has("x|e")).toBe(true);
    expect(ultimo.has("e")).toBe(false);
  });
});

// ------------------------------------------------- con el store de ficheros
const store = await import("@/lib/store");
const motor = await import("@/lib/motorAvisos");
const { mandarAhora } = await import("@/lib/campanas");
const { SEMILLAS } = await import("@/lib/negocios");

const valencia = (fecha, hora) => new Date(`${fecha}T${hora}:00+02:00`);
let dir;
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-comparacion-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  await store.saveNegocio("delicanteria", {
    metasAvisos: {},
    avisosActivos: true,
    automatizaciones: SEMILLAS.delicanteria.automatizaciones.map((r) => ({ ...r, activa: true })),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

/** n clientes con el pase en el teléfono que vinieron el 1 de septiembre. */
async function clientes(n) {
  const lista = [];
  for (let i = 0; i < n; i++) {
    vi.setSystemTime(valencia("2026-08-01", "09:00"));
    const serial = `c-${i}`;
    await store.crearCliente({ serial, negocio: "delicanteria", authToken: "t".repeat(24) });
    await store.registrarPase({ dispositivo: `web-${i}`, pushToken: "{}", passType: "web", serial, negocio: "delicanteria" });
    vi.setSystemTime(valencia("2026-09-01", "09:00"));
    await store.addEvento(serial, "sellar", "Sello", { negocio: "delicanteria", actor: "caja" });
    await store.registrarVisita(serial);
    lista.push(serial);
  }
  return lista;
}

const regla = async () => motor.repasarNegocio(await store.getNegocio("delicanteria"), { soloRegla: "te-echamos-de-menos" });

describe("al mandar", () => {
  it("apagada, todo como siempre: a todos, sin `excluidos`, y la pantalla dice cuántos volvieron en 48 h", async () => {
    const todos = await clientes(10);
    vi.setSystemTime(valencia("2026-09-24", "12:05"));
    expect((await regla()).envios[0]).toEqual(expect.not.objectContaining({ apartados: expect.anything() }));
    const [c] = await store.listCampanas("delicanteria");
    expect(c.seriales).toHaveLength(10);
    expect(c).not.toHaveProperty("excluidos");
    vi.setSystemTime(valencia("2026-09-25", "09:00"));
    await store.addEvento(todos[0], "sellar", "Sello", { negocio: "delicanteria", actor: "caja" });
    vi.setSystemTime(valencia("2026-09-27", "09:00"));
    const d = await motor.datosAvisos("delicanteria");
    expect(d).not.toHaveProperty("comparacion");
    expect(d.vuelta.filas).toEqual([expect.objectContaining({ etiqueta: "Te echamos de menos", n: 10, volvieron: 1 })]);
  });

  it("encendida, un envío de menos de 10 sale a todos y no compara", async () => {
    await clientes(9);
    await store.saveNegocio("delicanteria", { comparacion: { activo: true, porcentaje: 50 } });
    vi.setSystemTime(valencia("2026-09-24", "12:05"));
    expect((await regla()).envios[0]).toMatchObject({ destinatarios: 9 });
    const [c] = await store.listCampanas("delicanteria");
    expect(c).not.toHaveProperty("excluidos");
    expect((await motor.datosAvisos("delicanteria")).comparacion.filas).toEqual([]);
  });

  it("encendida, aparta su parte, la apunta, no le escribe nada y no se lo repite", async () => {
    const todos = await clientes(10);
    await store.saveNegocio("delicanteria", { comparacion: { activo: true, porcentaje: 30 } });
    vi.setSystemTime(valencia("2026-09-24", "12:05"));
    expect((await regla()).envios[0]).toMatchObject({ destinatarios: 7, apartados: 3 });
    const [c] = await store.listCampanas("delicanteria");
    expect(c.seriales).toHaveLength(7);
    expect(c.excluidos).toHaveLength(3);
    expect(new Set([...c.seriales, ...c.excluidos])).toEqual(new Set(todos));
    for (const s of c.excluidos) {
      expect((await store.getCliente(s)).mensaje).toBeFalsy();
      expect((await store.listEventos(s)).some((e) => e.tipo === "campana")).toBe(false);
    }
    // El reloj vuelve a pasar: a los apartados tampoco se les manda.
    vi.setSystemTime(valencia("2026-09-28", "12:05"));
    expect((await regla()).envios[0]).toMatchObject({ destinatarios: 0 });

    // Una semana después vuelve uno de cada grupo; la pantalla lo compara.
    vi.setSystemTime(valencia("2026-09-26", "10:00"));
    await store.addEvento(c.seriales[0], "sellar", "Sello", { negocio: "delicanteria", actor: "caja" });
    await store.addEvento(c.excluidos[0], "sellar", "Sello", { negocio: "delicanteria", actor: "caja" });
    vi.setSystemTime(valencia("2026-10-02", "12:10"));
    const d = await motor.datosAvisos("delicanteria");
    expect(d.comparacion.porcentaje).toBe(30);
    expect(d.comparacion.filas).toHaveLength(1);
    expect(d.comparacion.filas[0]).toMatchObject({ automatico: true, veces: 1, etiqueta: "Te echamos de menos" });
    expect(d.comparacion.filas[0].ventanas[0]).toMatchObject({
      dias: 7, envios: 1, reciben: { n: 7, vinieron: 1 }, apartados: { n: 3, vinieron: 1 }, pocos: true,
    });
    expect(d.comparacion.filas[0].ventanas[1]).toMatchObject({ envios: 0 });
  });

  it("a mano también", async () => {
    await clientes(10);
    await store.saveNegocio("delicanteria", { comparacion: { activo: true, porcentaje: 50 } });
    vi.setSystemTime(valencia("2026-09-24", "10:00"));
    const r = await mandarAhora(await store.getNegocio("delicanteria"), "momento", "Hoy, bizcocho");
    expect(r).toMatchObject({ ok: true, destinatarios: 5, apartados: 5 });
    const [c] = await store.listCampanas("delicanteria");
    expect(c.excluidos).toHaveLength(5);
  });
});
