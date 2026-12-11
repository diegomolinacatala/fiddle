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
  it("sin elegir, los tramos; lo que no es un estilo, también", () => {
    expect(barrasDe({})).toBe("tramos");
    expect(barrasDe({ barras: "otra" })).toBe("tramos");
    expect(barrasDe({ barras: "continua" })).toBe("continua");
  });

  it("cada estilo dibuja algo distinto, y con su color plano", () => {
    const dibujos = ["tramos", "continua", "fichas"].map((barras) => svgStripDoble({ ...tema, barras }, filas));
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

describe("las tiendas de prueba de las barras (dev)", () => {
  it("una por estilo, con su cliente de serial fijo", async () => {
    process.env.DATOS_DE_PRUEBA = "1";
    try {
      const { semillaDe, PRUEBAS_DE_BARRAS } = await import("@/lib/datosDePrueba");
      const negocios = semillaDe("negocios");
      const clientes = semillaDe("clientes");
      for (const { barras } of PRUEBAS_DE_BARRAS) {
        const tienda = negocios[`pruebas-barras-${barras}`];
        expect(barrasDe(tienda.config.tema)).toBe(barras);
        expect(Object.values(clientes).filter((c) => c.negocio === tienda.slug)).toHaveLength(1);
      }
    } finally {
      delete process.env.DATOS_DE_PRUEBA;
    }
  });
});
