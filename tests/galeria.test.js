import { describe, it, expect } from "vitest";
import { baldas, dibujoDe, sorpresas } from "@/lib/poster/galeria";
import { DISENOS } from "@/lib/poster/disenos";
import { TIPOS } from "@/lib/tipos/motor";
import { svgArte } from "@/lib/poster/dibujar";
import { webpDe } from "@/app/api/poster/arte";
import sharp from "sharp";

// La galería de /admin → Tarjetas (lib/poster/galeria.js).

const lista = baldas(), cartas = lista.flatMap((b) => b.cartas);

describe("las baldas", () => {
  it("cada diseño, en una y solo una: uno nuevo sale sin apuntarlo en ningún sitio", () => {
    expect(cartas.map((c) => c.id).sort()).toEqual(Object.keys(DISENOS).sort());
  });
  it("una por tipo de tarjeta, además de la cartilla, el pádel y los comodines, todas con algo", () => {
    expect(lista.map((b) => b.id)).toEqual(["sellos", "padel", ...Object.keys(TIPOS), "comodines"]);
    for (const b of lista) { expect(b.titulo, b.id).toBeTruthy(); expect(b.frase, b.id).toBeTruthy(); expect(b.cartas.length, b.id).toBeGreaterThan(0); }
  });
  it("cada carta trae sus paletas y lo que pone Wallet en cada estado; nunca «sello»", () => {
    for (const c of cartas) {
      expect(c.paletas.map((p) => p.id), c.id).toContain(c.paleta);
      expect(c.paletas.at(-1).id).toBe("marca");
      expect(c.estados.length, c.id).toBeGreaterThan(1);
      for (const e of c.estados) expect(e.campos.principales.length, `${c.id}: ${e.nombre}`).toBeGreaterThan(0);
    }
    expect(JSON.stringify(lista.map((b) => [b.titulo, b.frase, b.cartas.map((c) => c.estados)]))).not.toMatch(/\bsellos?\b/i);
  });
});

it("Pista es una sola carta con dos versiones, y las dos tienen los mismos estados", () => {
  const padel = lista.find((b) => b.id === "padel").cartas, de = (id) => padel.find((c) => c.id === id).estados;
  const con = (v) => de("pista").filter((e) => e.version === v).map((e) => e.nombre);
  expect([...new Set(de("pista").map((e) => e.version))]).toEqual(["Partidos", "Partidos y cervezas"]);
  expect(con("Partidos y cervezas")).toEqual(con("Partidos"));
  for (const c of padel) if (c.id !== "pista") expect(c.estados.some((e) => e.version), c.id).toBe(false);
  const [una, dos] = ["Partidos", "Partidos y cervezas"].map((v) => svgArte(dibujoDe({ diseno: "pista", tipo: "sellos", estado: de("pista").findIndex((e) => e.version === v) })));
  expect(una).not.toBe(dos);
});

describe("el dibujo de una carta", () => {
  it("todas, en todos sus estados y con los colores de una tienda", () => {
    for (const c of cartas) for (const estado of c.estados.keys()) {
      const svg = svgArte(dibujoDe({ diseno: c.id, tipo: c.tipo, estado, paleta: estado ? "marca" : null, nombre: "Bar Ñoño & Hijos", marca: "huella", accent: "#2f7a68" }));
      expect(svg, `${c.id} ${estado}`).not.toMatch(/NaN|undefined|\[object|<text/);
    }
  });
  it("con otro nombre, otro icono u otro color es otra imagen, y no se confunden en la memoria", () => {
    const de = (o) => dibujoDe({ diseno: "lacre", tipo: "sellos", ...o });
    const todas = [{}, { nombre: "Otra" }, { marca: "pizza" }, { paleta: "marca" }, { paleta: "marca", accent: "#2f7a68" }].map(de);
    expect(new Set(todas.map((p) => svgArte(p))).size).toBe(todas.length);
    expect(new Set(todas.map((p) => p.clave)).size).toBe(todas.length);
  });
  it("lo que llega de la dirección no entra tal cual", () => {
    const mala = '"/><script>alert(1)</script>';
    const svg = svgArte(dibujoDe({ diseno: "lacre", tipo: "sellos", estado: "9e9", paleta: mala, nombre: mala.repeat(9), marca: mala, accent: mala }));
    expect(svg).not.toContain("script");
    expect(dibujoDe({ diseno: "constructor", tipo: "sellos" })).toBeNull();
    expect(dibujoDe({ diseno: "../lacre", tipo: "sellos" })).toBeNull();
    expect(dibujoDe({ diseno: "lacre", tipo: "saldo" })).toBeNull();
    expect(dibujoDe({ diseno: "lacre", tipo: "sellos", marca: "propia:3f1c2b1a11114222" })).toBeTruthy();
  });
  it("sale en WebP, más pequeña en la balda que en grande", async () => {
    const p = dibujoDe({ diseno: "pop", tipo: "sellos" }), [balda, grande] = await Promise.all([1.4, 2].map((e) => webpDe(p, e)));
    expect((await sharp(balda).metadata()).format).toBe("webp");
    expect((await sharp(balda).metadata()).width).toBeLessThan((await sharp(grande).metadata()).width);
  });
  it("para el «Sorpréndeme» hay de sobra", () => expect(sorpresas().length).toBeGreaterThan(8));
});
