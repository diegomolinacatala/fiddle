import { describe, it, expect, afterEach } from "vitest";
import { generarPadel, CONFIG_PADEL, SLUG_PADEL, TARJETAS_PADEL } from "@/lib/demoPadel";
import { semillaDe } from "@/lib/datosDePrueba";
import { componerNegocio, MARCAS } from "@/lib/negocios";
import { normalizarCartillas, normalizarUbicaciones } from "@/lib/validacion";
import { relojLocal, tramoEn, diaDeFecha } from "@/lib/horario";
import { filasDeCaja } from "@/lib/caja";
import { tintaDe } from "@/lib/apple/dibujo";

const ahora = Date.parse("2026-12-28T18:00:00Z");
const demo = generarPadel(ahora);
const negocio = componerNegocio(SLUG_PADEL, demo.negocios[SLUG_PADEL]);
const clientes = Object.values(demo.clientes);

describe("la demo del club de pádel", () => {
  afterEach(() => { delete process.env.DATOS_DE_PRUEBA; delete process.env.VERCEL_ENV; });

  it("solo existe en dev: en producción no se siembra", () => {
    process.env.DATOS_DE_PRUEBA = "1";
    process.env.VERCEL_ENV = "preview";
    expect(semillaDe("negocios")[SLUG_PADEL].nombre).toBe("Play Padel");
    process.env.VERCEL_ENV = "production";
    expect(semillaDe("negocios")).toBeUndefined();
  });

  it("sale igual en cada arranque, con códigos únicos y nada en el futuro", () => {
    expect(generarPadel(ahora)).toEqual(demo);
    expect(new Set(clientes.map((c) => c.codigo)).size).toBe(clientes.length);
    expect(demo.eventos.every((e) => Date.parse(e.ts) <= ahora)).toBe(true);
  });

  it("su configuración vale tal cual para montarla de verdad", () => {
    expect(normalizarCartillas(CONFIG_PADEL.cartillas)).toHaveLength(2);
    expect(normalizarUbicaciones(CONFIG_PADEL.ubicaciones)).toEqual(CONFIG_PADEL.ubicaciones);
    expect(filasDeCaja(negocio).map((f) => f.label)).toEqual(["Añadir partido", "Añadir bebida"]);
  });

  it("la tarjeta de la visita está a un partido del premio y la nueva trae su regalo", () => {
    const meta = negocio.cartillas[0].meta;
    expect(demo.clientes[TARJETAS_PADEL.aPunto].sellos).toBe(meta - 1);
    expect(demo.clientes[TARJETAS_PADEL.nueva].sellos).toBe(negocio.regalos[0].n);
    // Cada una en su teléfono: en el mismo iPhone, la segunda no se traga la primera.
    const suyos = Object.values(TARJETAS_PADEL).map((s) => demo.registros.find((r) => r.serial === s)?.dispositivo);
    expect(new Set(suyos).size).toBe(2);
    expect(suyos).not.toContain(undefined);
  });

  it("se juega con el club abierto, sobre todo por la tarde", () => {
    const partidos = demo.eventos.filter((e) => e.tipo === "sellar").map((e) => relojLocal(Date.parse(e.ts), "Europe/Madrid"));
    expect(partidos.every(({ fecha, minutos }) => tramoEn(negocio.horario, fecha, minutos))).toBe(true);
    const laborables = partidos.filter((p) => diaDeFecha(p.fecha) < 5);
    const mananas = laborables.filter((p) => p.minutos < 14 * 60);
    expect(mananas.length).toBeGreaterThan(0);
    expect(mananas.length / laborables.length).toBeLessThan(0.25);
  });

  it("la pala y la pelota se eligen como cualquier dibujo y dicen dónde tienen la tinta", () => {
    for (const marca of ["pala", "pelota"]) {
      expect(MARCAS).toContain(marca);
      const { x0, x1, y0, y1 } = tintaDe({ marca });
      // Centradas en su lienzo de 512: el modo relleno coloca por el centro del cuadrado.
      expect(Math.abs((x0 + x1) / 2 - 256)).toBeLessThan(6);
      expect(Math.abs((y0 + y1) / 2 - 256)).toBeLessThan(6);
    }
  });
});
