import { describe, expect, it } from "vitest";
import { resumenHoy } from "../src/lib/hoy";

const ahora = Date.parse("2026-04-04T10:00:00Z");
const clientes = [{ serial: "A", creado: "2026-04-03T22:15:00Z" }];
const evento = (ts, tipo = "sellar", serial = "A") => ({ serial, ts, tipo });
const calcular = (eventos) => resumenHoy(clientes, eventos, "Europe/Madrid", ahora);

describe("Hoy en Tienda", () => {
  it("agrupa las visitas incluso al cruzar medianoche y cuenta solo premios entregados", () => {
    expect(calcular([
      evento("2026-04-03T21:59Z"), evento("2026-04-03T22:10Z"),
      evento("2026-04-04T09:00Z", "guardar"), evento("2026-04-04T09:05Z", "usarGuardado2"),
      evento("2026-04-04T09:10Z", "canjear"), evento("2026-04-04T09:20Z", "canjear", "borrado"),
    ])).toEqual({ visitas: 1, premios: 2, altas: 1, media: null });
  });

  it("compara la misma hora local incluso al pasar al horario de verano", () => {
    const dias = [7, 14, 21, 28].flatMap((dia) =>
      ["07:00", "10:55", "14:00"].map((hora) => evento(`2026-03-${String(dia).padStart(2, "0")}T${hora}Z`)));
    expect(calcular(dias).media).toBe(2);
    expect(calcular(dias.slice(3)).media).toBeNull();
  });
});
