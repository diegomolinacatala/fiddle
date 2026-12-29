// Tres cartillas en el mismo pase (10-12-2026): bollería, café y una de Navidad.
import { describe, it, expect } from "vitest";
import { ACCIONES, accionPermitida, accionesDe, premiosDe } from "@/lib/acciones";
import { cartillasDe, CONTADORES } from "@/lib/cartillas";
import { normalizarCartillas, patchNegocio } from "@/lib/validacion";
import { svgStripDoble, MARCAS } from "@/lib/apple/dibujo";
import { camposDelPase } from "@/lib/apple/pase";
import { clasificar } from "@/lib/actividad";
import { contextoDe } from "@/lib/automatizaciones";
import { perfilDe } from "@/lib/crm";

const TRES = [
  { nombre: "Dulces", marca: "trozo", meta: 6, premio: "dulce gratis" },
  { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
  { nombre: "Navidad", marca: "arbol", meta: 5, premio: "turrón gratis" },
];
const negocio = {
  slug: "horno", nombre: "Horno", tipo: "sellos", meta: 6, premio: "dulce gratis", cartillas: TRES,
  acciones: ["sellar", "restar", "canjear"], tema: { accent: "#8a4b2a", cardBg: "#fbf5ec", marca: "trozo", atras: "x" },
};

describe("tres cartillas", () => {
  it("la tercera cuenta en sellos3 y tiene sus botones", () => {
    expect(CONTADORES[2]).toBe("sellos3");
    const c = ACCIONES.sellar3.aplicar({ sellos3: 4 }, negocio).cliente;
    expect(c.sellos3).toBe(5);
    expect(accionPermitida(negocio, "sellar3")).toBe(true);
    expect(accionPermitida({ ...negocio, cartillas: TRES.slice(0, 2) }, "sellar3")).toBe(false);
    expect(accionesDe(negocio).filter((a) => a.cartilla === 2).map((a) => a.key)).toEqual(["sellar3", "restar3"]);
  });

  it("con la tercera llena, la caja ofrece su premio", () => {
    const [p] = premiosDe({ sellos3: 5 }, negocio);
    expect(p).toMatchObject({ indice: 2, nombre: "Navidad", acciones: { dar: "canjear3", guardar: "guardar3", usar: "usarGuardado3" } });
    expect(cartillasDe({ sellos3: 2, guardados3: 1 }, negocio)[2]).toMatchObject({ sellos: 2, guardados: 1 });
  });

  it("la vista previa de un aviso lleva también la cuenta de la tercera", () => {
    const cliente = { serial: "a", sellos: 1, sellos2: 2, sellos3: 4, guardados3: 1, creado: "2026-12-01T10:00:00Z" };
    const { saldo } = contextoDe(cliente, perfilDe(cliente, negocio), negocio, { hoy: "2026-12-10" });
    expect(saldo).toMatchObject({ sellos: 1, sellos2: 2, sellos3: 4, guardados3: 1 });
  });

  it("se aceptan dos o tres, nunca una ni cuatro", () => {
    expect(normalizarCartillas(TRES)).toHaveLength(3);
    expect(normalizarCartillas(TRES.slice(0, 1))).toBeNull();
    expect(normalizarCartillas([...TRES, TRES[0]])).toBeNull();
  });

  it("de tres a dos, la tercera se aparca y vuelve tal cual", () => {
    const { patch } = patchNegocio({ cartillas: TRES.slice(0, 2) }, Object.keys(ACCIONES), { cartillasActuales: TRES });
    expect(patch.cartillas).toHaveLength(2);
    expect(patch.cartillasAparcadas[2].nombre).toBe("Navidad");
    const vuelta = patchNegocio({ cartillas: [{}, {}, {}] }, Object.keys(ACCIONES), { cartillasActuales: patch.cartillas, cartillasAparcadas: patch.cartillasAparcadas });
    expect(vuelta.patch.cartillas[2]).toMatchObject({ nombre: "Navidad", meta: 5 });
    // Y de dos a una no se pierde la tercera aparcada.
    const aUna = patchNegocio({ cartillas: null }, Object.keys(ACCIONES), { cartillasActuales: patch.cartillas, cartillasAparcadas: patch.cartillasAparcadas });
    expect(aUna.patch.cartillasAparcadas).toHaveLength(3);
  });

  it("un campo por cartilla bajo la banda, cada uno con su clave", () => {
    const { secondaryFields } = camposDelPase({ serial: "s", sellos: 1, sellos2: 2, sellos3: 3 }, negocio);
    expect(secondaryFields.map((f) => f.key)).toEqual(["premio", "premio2", "premio3"]);
  });

  it("la banda dibuja las tres en filas y lado a lado", () => {
    const filas = cartillasDe({ sellos: 2, sellos2: 4, sellos3: 1 }, negocio);
    for (const doble of ["filas", "lados"]) {
      for (const modo of ["casillas", "relleno"]) {
        const svg = svgStripDoble({ ...negocio.tema, doble }, filas.map((f) => ({ ...f, modo })));
        expect(svg).toMatch(/^<svg/);
        expect(svg).not.toContain("NaN");
      }
    }
  });

  it("las marcas nuevas existen y el historial sabe de qué cartilla es cada evento", () => {
    expect(MARCAS).toEqual(expect.arrayContaining(["trozo", "arbol", "roscon"]));
    expect(clasificar("sellar3")).toMatchObject({ base: "sellar", cartilla: 2 });
  });
});
