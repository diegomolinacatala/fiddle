import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { PAISES, banderaUrl, filtrarPaises, paisDe, separarPrefijo, telefonoCompleto } from "../src/lib/prefijos";
import { leerAlta } from "../src/lib/alta";

describe("prefijos del teléfono", () => {
  it("España va primero y cada país sale una vez, con nombre en español", () => {
    expect(PAISES[0].iso).toBe("ES");
    expect(PAISES[0].nombre).toBe("España");
    expect(new Set(PAISES.map((p) => p.iso)).size).toBe(PAISES.length);
    expect(paisDe("MX").nombre).toBe("México");
    expect(PAISES.length).toBeGreaterThan(200);
  });

  it("cada país tiene su bandera en public/banderas", () => {
    expect(banderaUrl("ES")).toBe("/banderas/es.svg");
    const faltan = PAISES.filter((p) => !existsSync(`public${banderaUrl(p.iso)}`)).map((p) => p.iso);
    expect(faltan).toEqual([]);
  });

  it("busca por prefijo, el exacto primero", () => {
    expect(filtrarPaises("52")[0].iso).toBe("MX");
    expect(filtrarPaises("+506")[0].iso).toBe("CR");
    expect(filtrarPaises("1787")[0].iso).toBe("PR");
    expect(filtrarPaises("1").map((p) => p.iso)).toContain("US");
  });

  it("busca por nombre sin acentos y por ISO", () => {
    expect(filtrarPaises("peru")[0].iso).toBe("PE");
    expect(filtrarPaises("mex")[0].iso).toBe("MX");
    expect(filtrarPaises("zzzz")).toEqual([]);
  });

  it("separa el prefijo de un número escrito entero", () => {
    expect(separarPrefijo("+52 55 1234 5678")).toEqual({ iso: "MX", nacional: "55 1234 5678" });
    expect(separarPrefijo("0034 612 345 678")).toEqual({ iso: "ES", nacional: "612 345 678" });
    expect(separarPrefijo("+1 (787) 401-5046")).toEqual({ iso: "PR", nacional: "(787) 401-5046" });
    expect(separarPrefijo("+1 212 555 0100").iso).toBe("US");
    expect(separarPrefijo("+351 912 345 678").iso).toBe("PT");
    expect(separarPrefijo("612 345 678")).toBeNull();
  });

  it("mientras se escribe, espera a ver el número para decidir", () => {
    expect(separarPrefijo("+3", { esperar: true })).toBeNull();
    expect(separarPrefijo("+34", { esperar: true })).toBeNull();
    expect(separarPrefijo("+346", { esperar: true })).toEqual({ iso: "ES", nacional: "6" });
    expect(separarPrefijo("+178", { esperar: true })).toBeNull();
    expect(separarPrefijo("+1787", { esperar: true })).toEqual({ iso: "PR", nacional: "787" });
  });

  it("manda el número con su prefijo, y vale aunque sea de 8 cifras", () => {
    expect(telefonoCompleto("ES", "612 345 678")).toBe("+34 612 345 678");
    expect(telefonoCompleto("GB", "07700 900123")).toBe("+44 7700 900123");
    expect(telefonoCompleto("IT", "06 1234 5678")).toBe("+39 06 1234 5678");
    expect(telefonoCompleto("ES", "+52 55 1234 5678")).toBe("+52 55 1234 5678");
    expect(telefonoCompleto("ES", "")).toBe("");
    expect(telefonoCompleto("ES", "+34")).toBe("");
    const costaRica = telefonoCompleto("CR", "8888 1234");
    expect(costaRica).toBe("+506 8888 1234");
    const { errores } = leerAlta({
      tienda: "AbbA Café", nombre: "Ana", email: "a@b.es", telefono: costaRica,
      lugar: { lat: 9.93, lng: -84.08 }, acepto: true,
    });
    expect(errores).toBeNull();
  });
});
