import { describe, it, expect } from "vitest";
import { zonaDelLugar, conZonaDelLugar, lugarDe } from "@/lib/zonaDelLugar";
import { zonaDe } from "@/lib/actividad";

// ============================================================================
// LA ZONA HORARIA DE UNA TIENDA (lib/zonaDelLugar.js): sale de dónde está el local.
// ============================================================================

describe("zonaDelLugar", () => {
  it("da la zona de cada sitio", () => {
    expect(zonaDelLugar({ lat: 39.4699, lng: -0.3763 })).toBe("Europe/Madrid");
    expect(zonaDelLugar({ lat: 28.1, lng: -15.4 })).toBe("Atlantic/Canary");
    expect(zonaDelLugar({ lat: 5.06184, lng: -75.470129 })).toBe("America/Bogota");
    expect(zonaDelLugar({ lat: -34.17, lng: -58.96 })).toBe("America/Argentina/Buenos_Aires");
  });

  it("sin sitio o con uno que no vale, null", () => {
    expect(zonaDelLugar(null)).toBeNull();
    expect(zonaDelLugar({ lat: "5", lng: 3 })).toBeNull();
    expect(zonaDelLugar({ lat: 95, lng: 0 })).toBeNull();
  });

  it("la ubicación de Tienda manda sobre el punto del alta", () => {
    expect(lugarDe({ ubicaciones: [{ lat: 1, lng: 2 }], alta: { lugar: { lat: 3, lng: 4 } } })).toEqual({ lat: 1, lng: 2 });
    expect(lugarDe({ alta: { lugar: { lat: 3, lng: 4 } } })).toEqual({ lat: 3, lng: 4 });
  });

  it("pone la zona fuera y dentro del horario, y sin sitio no toca nada", () => {
    const c = conZonaDelLugar({ ubicaciones: [{ lat: 23.128, lng: -82.335 }], horario: { zona: "Europe/Madrid", semana: [] } });
    expect([c.zona, c.horario.zona]).toEqual(["America/Havana", "America/Havana"]);
    expect(conZonaDelLugar({ horario: null }).horario).toBeNull();
    const sin = { horario: { zona: "Europe/Madrid" } };
    expect(conZonaDelLugar(sin)).toBe(sin);
  });

  it("zonaDe: sin horario, la de su sitio", () => {
    expect(zonaDe({ horario: null, zona: "America/Havana" })).toBe("America/Havana");
    expect(zonaDe({ horario: { zona: "Europe/Madrid" }, zona: "America/Havana" })).toBe("Europe/Madrid");
    expect(zonaDe({})).toBe("Europe/Madrid");
  });
});
