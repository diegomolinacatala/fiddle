import { describe, it, expect } from "vitest";
import { svgStripDoble, barrasDe } from "@/lib/apple/dibujo";
import { piezasDeDibujo } from "@/lib/validacion";

// Las cartillas en barra, una debajo de otra (svgStripBarras): el estilo de partida y
// los otros dos, que se eligen en el editor.
const tema = { modo: "barra", doble: "filas", accent: "#561c24", cardBg: "#561c24", detalle: "#e5d4c1", banda: "degradado" };
const filas = [
  { marca: "tarta", meta: 8, sellos: 5, modo: "barra" },
  { marca: "taza", meta: 10, sellos: 5, modo: "barra" },
  { marca: "arbol", meta: 6, sellos: 0, modo: "barra" },
];

describe("barras en filas", () => {
  it("sin elegir, la barra continua; lo que no es un estilo, también", () => {
    expect(barrasDe({})).toBe("continua");
    expect(barrasDe({ barras: "otra" })).toBe("continua");
    expect(barrasDe({ barras: "puntos" })).toBe("puntos");
  });

  it("cada estilo dibuja algo distinto, y con su color plano", () => {
    const dibujos = ["continua", "puntos", "fichas"].map((barras) => svgStripDoble({ ...tema, barras }, filas));
    expect(new Set(dibujos).size).toBe(3);
    for (const d of dibujos) {
      expect(d).toContain('fill="#e5d4c1"');
      expect(d).not.toContain("<text");
    }
  });

  it("solo se guarda un estilo que existe", () => {
    expect(piezasDeDibujo({ barras: "fichas" }).barras).toBe("fichas");
    expect(piezasDeDibujo({ barras: "<script>" }).barras).toBeUndefined();
  });
});
