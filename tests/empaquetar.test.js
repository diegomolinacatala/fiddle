import { describe, it, expect } from "vitest";
import { empaquetar, desempaquetar, empaquetarDatos, abrirDatos } from "@/lib/empaquetar";
import { generar } from "@/lib/datosDePrueba";
import { perfilesDe } from "@/lib/crm";
import { componerNegocio } from "@/lib/negocios";

const ida = (lista) => JSON.parse(JSON.stringify(lista)); // lo que llegaría sin empaquetar

describe("las listas largas viajan empaquetadas y llegan iguales", () => {
  it("con cualquier dato: null, ceros, claves que faltan, listas y objetos dentro", () => {
    const lista = [
      { a: 1, b: null, c: "x", d: [1, { z: 2 }], e: { f: 0, g: "sí" }, h: "a,b", i: 1.4139484722222222 },
      { a: 1, b: "", c: "x", d: [], e: { f: 0, g: null }, h: "", j: false },
      { a: 1, b: 0, c: "1", d: null, e: { f: -3, g: "«ñ»" }, h: "\"", i: null, j: undefined },
      { a: 1, b: "0", c: 1, d: "texto", e: { f: 1e21, g: "" }, h: "\n", j: { k: 1 } },
    ];
    expect(desempaquetar(empaquetar(lista))).toEqual(ida(lista));
    expect(desempaquetar(empaquetar([]))).toEqual([]);
    expect(desempaquetar(empaquetar([{ solo: "una" }]))).toEqual([{ solo: "una" }]);
  });

  it("alguien que se llama «null» conserva su nombre", () => {
    const lista = [{ n: null }, { n: "null" }, { n: null }, { n: "null" }, { n: null, x: 1 }, { n: "[]", x: [] }];
    expect(desempaquetar(empaquetar(lista))).toEqual(lista);
  });

  it("las fechas, al carácter: con milésimas, con las micras de la base, sin decimales y mezcladas", () => {
    for (const ts of [
      ["2026-12-28T17:09:00.000Z", "2026-12-28T17:08:59.999Z", "2026-10-25T00:59:00.000Z"],
      ["2026-12-28T17:09:00.123456+00:00", "2026-12-28T17:09:00.12+00:00", "2026-12-28T17:09:00+00:00"],
      ["2026-12-28T17:09:00Z", "2026-12-28T17:09:00+00:00", "2026-12-28"],
      ["2026-12-28T17:09:00+02:00", null, "ayer"],
      ["2026-02-30T00:00:00Z", "2026-02-28T00:00:00Z", "2026-02-27T00:00:00Z"],
    ]) {
      const lista = ts.map((t, i) => ({ i, t }));
      expect(desempaquetar(empaquetar(lista))).toEqual(lista);
    }
  });

  it("los clientes y el historial de una tienda, y ocupan mucho menos", () => {
    const negocio = componerNegocio("delicanteria", null);
    const { clientes: porSerial, eventos } = generar(), clientes = Object.values(porSerial);
    const { perfiles } = perfilesDe(clientes, negocio);
    const datos = { huella: "x", clientes: clientes.map((c, i) => ({ ...c, perfil: perfiles[i] })), eventos };
    const lleno = empaquetarDatos(datos);
    expect(eventos.length).toBeGreaterThan(100);
    expect(abrirDatos(lleno)).toEqual(ida(datos));
    expect(lleno.eventos.length).toBeLessThan(JSON.stringify(eventos).length / 4);
    expect(datos.eventos).toBe(eventos); // no toca lo que recibe
  });

  it("lo que ya llega abierto (una API, lo guardado en la visita) se queda como está", () => {
    const datos = { clientes: [{ serial: "a" }], eventos: [] };
    expect(abrirDatos(datos)).toEqual(datos);
  });
});
