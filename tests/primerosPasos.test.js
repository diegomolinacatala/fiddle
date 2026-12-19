import { describe, it, expect } from "vitest";
import {
  IDS, FINAL, INICIO, normalizarPrimerosPasos, primerosPasosNuevos, avanceDe, mostrarAviso, sePuedeOcultar,
  marcarHecho, conOculto, pasoDeHash, siguienteDe, anteriorDe, leerCambio,
} from "@/lib/primerosPasos";

const tienda = (extra = {}) => ({ slug: "cafe", horario: null, promo: null, primerosPasos: primerosPasosNuevos(new Date("2026-11-24T10:00:00Z")), ...extra });
const con = (...ids) => tienda({ primerosPasos: ids.reduce(marcarHecho, tienda().primerosPasos) });

describe("primeros pasos", () => {
  it("una tienda sin la clave no tiene primeros pasos ni aviso", () => {
    expect(avanceDe({ slug: "delicanteria" })).toBeNull();
    expect(mostrarAviso({ slug: "delicanteria" })).toBe(false);
    expect(normalizarPrimerosPasos(null)).toBeNull();
    expect(normalizarPrimerosPasos([])).toBeNull();
  });

  it("son cuatro: tarjeta, QR, prueba y horario", () => {
    expect(IDS).toEqual(["tarjeta", "qr", "prueba", "horario"]);
  });

  it("una tienda nueva empieza por la tarjeta y enseña el aviso", () => {
    expect(avanceDe(tienda())).toEqual({ hechos: [], total: 4, siguiente: "tarjeta", terminado: false, oculto: false, qr: false });
    expect(mostrarAviso(tienda())).toBe(true);
  });

  it("el horario puesto a mano cuenta como hecho", () => {
    expect(avanceDe(tienda({ horario: { zona: "Europe/Madrid" } })).hechos).toEqual(["horario"]);
  });

  it("con la tarjeta y el QR está terminada: probarla y el horario son opcionales", () => {
    expect(avanceDe(con("tarjeta")).terminado).toBe(false);
    const a = avanceDe(con("tarjeta", "qr"));
    expect(a).toMatchObject({ terminado: true, siguiente: "prueba" });
    expect(mostrarAviso(con("tarjeta", "qr"))).toBe(false);
  });

  it("sin el QR el aviso no se puede ocultar; con él, sí", () => {
    expect(sePuedeOcultar(con("tarjeta"))).toBe(false);
    expect(sePuedeOcultar(con("qr"))).toBe(true);
    const pp = conOculto(marcarHecho(tienda().primerosPasos, "qr"), true);
    expect(mostrarAviso(tienda({ primerosPasos: pp }))).toBe(false);
    expect(mostrarAviso(tienda({ primerosPasos: conOculto(pp, false) }))).toBe(true);
  });

  it("lo de antes se ignora: pasos que ya no existen y el modo de prueba", () => {
    const viejo = { desde: "2026-11-24T10:00:00Z", hechos: ["clientes", "qr", "promos", "lanzar"], enPruebas: true, lanzadoEn: "2026-12-01T10:00:00Z" };
    expect(normalizarPrimerosPasos(viejo)).toEqual({ desde: viejo.desde, hechos: ["qr"], oculto: false });
  });

  it("marcar no repite, guarda en orden e ignora lo que no es un paso", () => {
    let pp = marcarHecho(tienda().primerosPasos, "horario");
    pp = marcarHecho(pp, "tarjeta");
    pp = marcarHecho(pp, "tarjeta");
    pp = marcarHecho(pp, "otro");
    expect(pp.hechos).toEqual(["tarjeta", "horario"]);
  });

  it("no cambia el objeto que recibe", () => {
    const pp = Object.freeze({ ...tienda().primerosPasos, hechos: Object.freeze([]) });
    expect(() => marcarHecho(pp, "qr")).not.toThrow();
    expect(pp.hechos).toEqual([]);
  });

  it("el hash dice el paso; uno desconocido no", () => {
    expect(pasoDeHash("#prueba")).toBe("prueba");
    expect(pasoDeHash("#listo")).toBe(FINAL);
    expect(pasoDeHash("#hola")).toBe(INICIO);
    expect(pasoDeHash("#promos")).toBeNull();
    expect(pasoDeHash("")).toBeNull();
  });

  it("siguiente y anterior recorren los cuatro y acaban en el final", () => {
    expect(siguienteDe(INICIO)).toBe("tarjeta");
    expect(siguienteDe("qr")).toBe("prueba");
    expect(siguienteDe("horario")).toBe(FINAL);
    expect(anteriorDe("tarjeta")).toBeNull();
    expect(anteriorDe(FINAL)).toBe("horario");
  });

  it("la API solo acepta un paso conocido o el oculto", () => {
    expect(leerCambio({ hecho: "qr" })).toEqual({ hecho: "qr" });
    expect(leerCambio({ hecho: "admin" })).toHaveProperty("error");
    expect(leerCambio({ lanzar: true })).toHaveProperty("error");
    expect(leerCambio({ oculto: true })).toEqual({ oculto: true });
    expect(leerCambio({ oculto: "si" })).toHaveProperty("error");
    expect(leerCambio(null)).toHaveProperty("error");
  });
});
