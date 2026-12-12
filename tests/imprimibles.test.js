import { describe, it, expect } from "vitest";
import { hojas, piezaSola, normalizarOpciones, coloresDe, FORMATOS, DISENOS, TAMANOS, nombreDeFichero } from "@/lib/imprimibles/hojas";
import { pdfDe } from "@/lib/imprimibles/pdf";
import { ancho, partir } from "@/lib/imprimibles/texto";
import { SEMILLAS } from "@/lib/negocios";

const negocio = { ...SEMILLAS.delicanteria, slug: "delicanteria" };
const datos = { negocio, url: "https://www.fiddle.es/api/tap?b=delicanteria" };

describe("imprimibles del mostrador", () => {
  it("cada forma, diseño y tamaño se dibuja, sin <text> (en el servidor no hay fuentes)", () => {
    for (const formato of Object.keys(FORMATOS)) {
      for (const diseno of Object.keys(DISENOS)) {
        for (const tamano of Object.keys(TAMANOS)) {
          for (const nfc of [false, true]) {
            const [p] = hojas({ formato, diseno, tamano, nfc }, datos);
            expect(p.w).toBeGreaterThan(100);
            expect(p.svg).not.toMatch(/<text/);
            expect(p.svg).not.toMatch(/NaN|undefined/);
          }
        }
      }
    }
  });

  it("el A6 va dos por A4 con marcas; a su tamaño, una página justa", () => {
    expect(hojas({ formato: "horizontal", tamano: "a6" }, datos)[0]).toMatchObject({ w: 210, h: 297 });
    const [justa] = hojas({ formato: "vertical", tamano: "a5", hoja: "a4" }, datos);
    expect([Math.round(justa.w), Math.round(justa.h)]).toEqual([148, 210]);
    expect(hojas({ formato: "triangulo", tamano: "a6" }, datos)[0]).toMatchObject({ w: 210, h: 297 });
  });

  it("limpia lo que llega: el triángulo sin NFC y siempre en A4, textos recortados", () => {
    expect(normalizarOpciones({ formato: "triangulo", nfc: "1", tamano: "a6" })).toMatchObject({ nfc: false, tamano: "a4", hoja: "exacta" });
    expect(normalizarOpciones({ formato: "x", diseno: "y" })).toMatchObject({ formato: "horizontal", diseno: "color", tamano: "a6", hoja: "a4" });
    expect(normalizarOpciones({ titulo: "a".repeat(200) }).titulo).toHaveLength(40);
    expect(nombreDeFichero("pan", normalizarOpciones({ formato: "vertical", tamano: "a5" }))).toBe("fiddle-pan-vertical-color-a5.pdf");
  });

  it("el QR va oscuro sobre una placa clara aunque la tarjeta sea clara", () => {
    for (const tema of [{ cardBg: "#ffffff", accent: "#ffd400" }, { cardBg: "#4C4D25", accent: "#612606", detalle: "#FCF5EB" }, {}]) {
      const c = coloresDe(tema);
      expect(c.qr).toMatch(/^#[0-9a-f]{6}$/);
      expect(parseInt(c.qr.slice(1, 3), 16)).toBeLessThan(90);
      expect(parseInt(c.placa.slice(1, 3), 16)).toBeGreaterThan(200);
    }
  });

  it("los ids de cada trozo no chocan entre piezas de la misma pantalla", () => {
    const a = piezaSola({ diseno: "color" }, { ...datos, prefijo: "a" }).svg.match(/id="([^"]+)"/g);
    const b = new Set(piezaSola({ diseno: "marco" }, { ...datos, prefijo: "b" }).svg.match(/id="([^"]+)"/g));
    expect(a.some((x) => b.has(x))).toBe(false);
  });

  it("partir respeta el ancho", () => {
    const lineas = partir("Escanea el código, guárdala en el móvil y cada visita suma.", 3.5, 40);
    expect(lineas.length).toBeGreaterThan(1);
    for (const l of lineas) expect(ancho(l, 3.5)).toBeLessThanOrEqual(40);
  });

  it("sale un PDF con una página por hoja y a tamaño real", async () => {
    const pdf = await pdfDe(hojas({ formato: "horizontal", tamano: "a6", hoja: "exacta" }, datos), { ppp: 60 });
    const texto = pdf.toString("latin1");
    expect(texto.startsWith("%PDF-1.4")).toBe(true);
    expect(texto).toMatch(/\/Count 1/);
    expect(texto).toMatch(/\/MediaBox \[0 0 419\.528 297\.638\]/);
    expect(texto.trimEnd().endsWith("%%EOF")).toBe(true);
  }, 20000);
});

describe("las letras del imprimible", () => {
  it("tienen todo lo que escriben las hojas (las medidas llevan ×)", async () => {
    const { LETRAS } = await import("@/lib/imprimibles/letras");
    const textos = Object.values(TAMANOS).map((t) => t.texto).join("") + "Imprimir al 100 % (tamaño real) y cortar por las marcas";
    for (const c of new Set(textos)) expect(LETRAS.medio.glifos[c], c).toBeTruthy();
  });
});
