import { describe, it, expect } from "vitest";
import { CLAVES_TIPOS, conPrograma, esTipo } from "@/lib/tipos/cual";
import { TIPOS, tipoDe } from "@/lib/tipos/motor";

// `conPrograma` se pregunta en todo lo que dibuja o suma una tarjeta; el código de los nueve
// tipos pesa 32 KB comprimidos y una tienda de puntos no lo usa (lib/tipos/cual.js).

describe("qué tipo de tarjeta lleva la tienda", () => {
  it("las claves escritas a mano son las de los tipos de verdad, y en su orden", () => {
    expect(CLAVES_TIPOS).toEqual(Object.keys(TIPOS));
  });

  it("dice lo mismo que el motor, también con lo que no es un tipo", () => {
    for (const tipo of [...Object.keys(TIPOS), "sellos", "descuento", "toString", "", null, undefined]) {
      expect(conPrograma({ tipo })).toBe(Boolean(tipoDe({ tipo })));
    }
    expect(conPrograma(null)).toBe(false);
    expect(esTipo("sellos") && esTipo("descuento") && esTipo("saldo")).toBe(true);
    expect(esTipo("toString")).toBe(false);
  });
});
