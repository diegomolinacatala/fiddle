import { describe, expect, it } from "vitest";
import { DISENOS } from "@/lib/poster/disenos";
import { ESPECIALES } from "@/lib/poster/especiales";
import { catalogoDeDisenos } from "@/lib/poster/catalogo";
import { ejemplosClasicos, vistaClasica } from "@/lib/poster/clasicas";
import { piezas, svgArte, svgBanda, vale } from "@/lib/poster/dibujar";
import { contraste } from "@/lib/poster/lienzo";
import { componerNegocio } from "@/lib/negocios";

// Los diseños de pádel (lib/poster/padel.js): para un club, y para nadie más.

const PADEL = Object.values(DISENOS).filter((d) => d.sector === "padel");
const C = [{ nombre: "Partidos", marca: "pala", meta: 10, premio: "pelotas gratis" }, { nombre: "Bebidas", marca: "jarra", meta: 8, premio: "caña gratis" }, { nombre: "Clases", marca: "pelota", meta: 5, premio: "clase gratis" }];
const club = (config, poster = null) => componerNegocio("prueba", { nombre: "Club de Pádel Castellón Norte", tipo: "sellos", config: { tema: { estilo: "moderno", marca: "jarra", accent: "#1c4fc0" }, ...config, poster } });
const CLUBES = {
  "8 partidos": { meta: 8, premio: "caña gratis" }, "1 partido": { meta: 1, premio: "caña gratis" }, "2 partidos": { meta: 2, premio: "caña gratis" },
  "50 partidos y un premio largo": { meta: 50, premio: "menú completo para los cuatro de la pista" },
  "dos cartillas": { cartillas: C.slice(0, 2) }, "tres cartillas": { cartillas: C },
};

it("son seis", () => expect(PADEL.map((d) => d.id)).toEqual(["pista", "pala", "cana", "marcador", "globo", "dobles"]));

describe.each(PADEL.map((d) => [d.id, d]))("%s", (_id, d) => {
  it.each(Object.entries(CLUBES))("%s: todos los estados y colores, también como banda", (_n, config) => {
    const n = club(config), casos = ejemplosClasicos(n).map((e) => vistaClasica(e.cliente, n)).filter((v) => vale(d, v));
    if (!config.cartillas) expect(casos.length).toBe(5);
    for (const vista of casos) for (const paleta of [...Object.keys(d.paletas), "marca"]) {
      const o = { diseno: d, paleta, tema: n.tema, nombre: n.nombre, vista }, p = piezas(o), arte = svgArte(p);
      expect(arte).not.toMatch(/NaN|undefined|\[object|Infinity|<text|<image|https?:\/\/(?!www\.w3\.org)/);
      expect(arte.length).toBeLessThan(900_000);
      expect(svgArte(piezas(o))).toBe(arte); // sin azar
      expect(svgBanda(p, [375, 123])).not.toMatch(/NaN|undefined/);
      expect(contraste(p.paleta.tinta, p.paleta.fondo), paleta).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("cada punto se nota", () => {
    const n = club({ meta: 8, premio: "caña gratis" });
    const artes = Array.from({ length: 9 }, (_, sellos) => svgArte(piezas({ diseno: d, paleta: d.paleta, tema: n.tema, nombre: n.nombre, vista: vistaClasica({ sellos }, n) })));
    expect(new Set(artes).size).toBe(9);
  });
});

describe("a quién se le ofrecen", () => {
  const ids = (n) => catalogoDeDisenos("sellos", { tema: n.tema, negocio: n }).map((d) => d.id);
  const suyos = PADEL.map((d) => d.id);
  it("a una tienda cualquiera, ninguno", () => {
    expect(ids(club({ meta: 8 })).filter((id) => suyos.includes(id))).toEqual([]);
    expect(ESPECIALES.map((e) => e.id).filter((id) => suyos.includes(id))).toEqual([]);
  });
  it("a la que ya lleva uno, ese", () => expect(ids(club({ meta: 8 }, { diseno: "pala", paleta: null })).filter((id) => suyos.includes(id))).toEqual(["pala"]));
  it("con dos cartillas, solo los que saben contarlas", () => {
    const n = club({ cartillas: C.slice(0, 2) }), v = vistaClasica(ejemplosClasicos(n)[0].cliente, n);
    expect(PADEL.filter((d) => vale(d, v)).map((d) => d.id)).toEqual(["pista", "marcador"]);
  });
});
