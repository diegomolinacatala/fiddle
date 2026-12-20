import { describe, it, expect } from "vitest";
import { resumenDeTienda, importancia, ordenarTiendas, diasSinVisitas } from "@/lib/importanciaTiendas";

const AHORA = Date.parse("2026-12-20T12:00:00Z");
const hace = (dias) => new Date(AHORA - dias * 86400000).toISOString();

describe("resumenDeTienda", () => {
  it("cuenta activos, nuevas, en el móvil y la última visita", () => {
    const r = resumenDeTienda([
      { creado: hace(100), ultima_visita: hace(2), instalado: hace(90) },
      { creado: hace(5), ultima_visita: hace(40), instalado: hace(5), desinstalado: hace(1) },
      { creado: hace(3), ultima_visita: null },
    ], AHORA);
    expect(r).toEqual({ tarjetas: 3, activos30: 1, nuevos30: 2, enMovil: 1, ultimaVisita: hace(2) });
  });

  it("sin clientes, todo a cero y sin última visita", () => {
    expect(resumenDeTienda([], AHORA)).toEqual({ tarjetas: 0, activos30: 0, nuevos30: 0, enMovil: 0, ultimaVisita: null });
    expect(diasSinVisitas({ ultimaVisita: null }, AHORA)).toBe(null);
  });
});

describe("importancia", () => {
  it("pesa más quien tiene gente viniendo que quien solo tiene tarjetas", () => {
    const viva = { activos30: 20, nuevos30: 2, enMovil: 10, ultimaVisita: hace(1) };
    const llena = { activos30: 2, nuevos30: 0, enMovil: 80, ultimaVisita: hace(1) };
    expect(importancia(viva, AHORA)).toBeGreaterThan(importancia(llena, AHORA));
  });

  it("una tienda parada pierde la mitad y una de pago suma", () => {
    const base = { activos30: 10, nuevos30: 0, enMovil: 0 };
    expect(importancia({ ...base, ultimaVisita: hace(20) }, AHORA)).toBe(importancia({ ...base, ultimaVisita: hace(1) }, AHORA) / 2);
    expect(importancia({ ...base, ultimaVisita: hace(1), planBase: "pro" }, AHORA))
      .toBeGreaterThan(importancia({ ...base, ultimaVisita: hace(1), planBase: "gratis" }, AHORA));
  });
});

describe("ordenarTiendas", () => {
  const tiendas = [
    { slug: "cafe-sol", nombre: "Café Sol", activos30: 1, tarjetas: 90, ultimaVisita: hace(20), planBase: "gratis", creado: hace(200) },
    { slug: "delicanteria", nombre: "La Delicantería", activos30: 40, tarjetas: 60, ultimaVisita: hace(0), planBase: "pro", creado: hace(80) },
    { slug: "nuevo", nombre: "Nuevo", activos30: 0, tarjetas: 0, ultimaVisita: null, planBase: "gratis", creado: hace(1) },
  ];
  const slugs = (l) => l.map((n) => n.slug);

  it("ordena por importancia de partida y por lo que se pida", () => {
    expect(slugs(ordenarTiendas(tiendas, {}, AHORA))).toEqual(["delicanteria", "cafe-sol", "nuevo"]);
    expect(slugs(ordenarTiendas(tiendas, { orden: "tarjetas" }, AHORA))).toEqual(["cafe-sol", "delicanteria", "nuevo"]);
    expect(slugs(ordenarTiendas(tiendas, { orden: "nuevas" }, AHORA))).toEqual(["nuevo", "delicanteria", "cafe-sol"]);
    expect(slugs(ordenarTiendas(tiendas, { orden: "reciente" }, AHORA))).toEqual(["delicanteria", "cafe-sol", "nuevo"]);
  });

  it("filtra y busca sin acentos, sin tocar la lista de entrada", () => {
    expect(slugs(ordenarTiendas(tiendas, { filtro: "paradas" }, AHORA))).toEqual(["cafe-sol", "nuevo"]);
    expect(slugs(ordenarTiendas(tiendas, { filtro: "pago" }, AHORA))).toEqual(["delicanteria"]);
    expect(slugs(ordenarTiendas(tiendas, { filtro: "activas" }, AHORA))).toEqual(["delicanteria"]);
    expect(slugs(ordenarTiendas(tiendas, { buscar: "delicanteria" }, AHORA))).toEqual(["delicanteria"]);
    expect(slugs(ordenarTiendas(tiendas, { buscar: "CAFÉ" }, AHORA))).toEqual(["cafe-sol"]);
    expect(slugs(tiendas)).toEqual(["cafe-sol", "delicanteria", "nuevo"]);
  });
});
