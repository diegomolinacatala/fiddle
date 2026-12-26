import { describe, expect, it } from "vitest";
import { DISENOS } from "@/lib/poster/disenos";
import { disenosPara, piezas, svgArte, svgBanda, vale } from "@/lib/poster/dibujar";
import { CLAVES_PALETA, paletaDe } from "@/lib/poster/paletas";
import { contraste } from "@/lib/poster/lienzo";
import { catalogoDeDisenos, posterValido } from "@/lib/poster/catalogo";
import { TIPOS, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { temaPorDefecto } from "@/lib/negocios";
import { CLASICAS } from "@/lib/poster/clasicas";

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const tema = temaPorDefecto({ estilo: "coffee" });
const vistasDe = (clave) => {
  const t = TIPOS[clave], c = normalizarPrograma(clave, null), ctx = contexto(null, AHORA);
  return [t.inicial(c, ctx), ...t.ejemplos(c, ctx).map((e) => e.estado)].map((e) => t.vista(t.alDia(e, c, ctx), c, ctx));
};

// Lo que cumple CUALQUIER diseño: uno nuevo pasa por aquí sin escribir un test. Que sea
// bonito no lo ve un test: scripts/ver-poster.mjs.
// Los de la cartilla de siempre se dibujan en poster-clasicas.test.js, con sus vistas.
describe.each(Object.entries(DISENOS))("diseño %s", (id, d) => {
  it("está completo y sus colores se leen", () => {
    expect(d).toMatchObject({ id, nombre: expect.any(String), idea: expect.any(String), tono: expect.stringMatching(/^(oscura|clara)$/) });
    expect(Object.keys(d.paletas).length).toBeGreaterThanOrEqual(3);
    expect(d.paletas).toHaveProperty(d.paleta);
    for (const t of d.tipos) expect({ ...TIPOS, ...CLASICAS }).toHaveProperty(t);
    for (const [clave, p] of [...Object.entries(d.paletas), ["marca", paletaDe(d, "marca", tema)]]) {
      for (const k of CLAVES_PALETA) expect(p[k], `${clave}.${k}`).toMatch(/^#[0-9a-f]{6}$/i);
      if (d.colores) continue; // el material lo cambia: se mira abajo, con cada vista
      expect(contraste(p.tinta, p.fondo), `${clave}: tinta sobre fondo`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.suave, p.fondo), `${clave}: suave sobre fondo`).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(d.tipos.filter((t) => TIPOS[t]))("dibuja todos los estados de %s, también como banda", (tipo) => {
    const vistas = vistasDe(tipo).filter((v) => vale(d, v));
    expect(vistas.length).toBeGreaterThan(0);
    for (const vista of vistas) for (const paleta of [d.paleta, "marca"]) {
      const p = piezas({ diseno: d, paleta, tema, nombre: "Panadería La Espiga de Oro", vista });
      const arte = svgArte(p);
      // Nada de <text> (en serverless no hay letras fiables) ni de imágenes de fuera.
      expect(arte).not.toMatch(/NaN|undefined|\[object|<text|<image|https?:\/\/(?!www\.w3\.org)/);
      expect(arte.length).toBeLessThan(900_000);
      expect(svgArte(piezas({ diseno: d, paleta, tema, nombre: "Panadería La Espiga de Oro", vista }))).toBe(arte); // sin azar
      expect(svgBanda(p, [375, 123])).not.toMatch(/NaN|undefined/);
      // Con estos colores escribe Wallet los campos.
      expect(contraste(p.paleta.tinta, p.paleta.fondo), `${paleta}: ${vista.titular}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("qué diseños se ofrecen", () => {
  it.each(Object.keys(TIPOS))("%s: al menos tres suyos, y el de partida existe y vale", (tipo) => {
    const t = TIPOS[tipo], propios = catalogoDeDisenos(tipo, { tema }).filter((d) => d.propio);
    expect(propios.length).toBeGreaterThanOrEqual(3);
    expect(DISENOS).toHaveProperty(t.diseno);
    // El de partida vale para TODOS los estados: es al que se cae si el elegido no vale.
    for (const v of vistasDe(tipo)) expect(disenosPara(tipo, v).map((d) => d.id)).toContain(t.diseno);
  });
  it("solo se guarda lo que existe", () => {
    expect(posterValido({ diseno: "moneda", paleta: "marca" })).toBe(true);
    expect(posterValido({ diseno: "moneda", paleta: "nada" })).toBe(false);
    expect(posterValido({ diseno: "constructor" })).toBe(false);
    expect(posterValido({})).toBe(true);
  });
});

it("el diseño elegido no cambia según el estado de la tarjeta: lo que se ofrece vale para todas", () => {
  for (const tipo of Object.keys(TIPOS)) for (const d of catalogoDeDisenos(tipo, { tema })) for (const v of vistasDe(tipo)) expect(vale(DISENOS[d.id], v), `${tipo}/${d.id}: ${v.titular}`).toBe(true);
});
