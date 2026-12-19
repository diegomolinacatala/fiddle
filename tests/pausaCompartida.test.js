import { it, expect } from "vitest";
import { pausaCompartida, sinAvisoReciente, enviosDe, elegibles, reglaNueva } from "@/lib/automatizaciones";

const ahora = Date.parse("2026-12-10T12:00:00Z");
const dia = 86400000;
const historial = [
  { grupo: "todos", seriales: ["a"], creado: new Date(ahora - 6 * dia).toISOString() },
  { grupo: "auto:otra", seriales: ["b"], creado: new Date(ahora - 7 * dia).toISOString() },
];

it("comparte siete días entre canales y deja ampliar la pausa", () => {
  expect(pausaCompartida({ pausaAvisos: 0 })).toBe(7);
  expect(sinAvisoReciente(["a", "b", "c"], historial, {}, ahora)).toEqual(["b", "c"]);
  expect(sinAvisoReciente(["a", "b"], historial, { pausaAvisos: 9 }, ahora)).toEqual([]);
});

it("los avisos antiguos con excepción tampoco saltan la pausa compartida", () => {
  const regla = { ...reglaNueva("sin_venir", []), valor: 7, cada: "vez", ignorarPausa: true };
  const personas = ["a", "b", "c"].map(serial => ({ serial, perfil: { avisable: serial !== "c", visitas: 2, diasSinVenir: 9 } }));
  expect(elegibles(regla, personas, enviosDe(historial), { ahora, compartida: true })).toEqual([personas[1]]);
});
