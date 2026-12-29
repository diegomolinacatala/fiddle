import { describe, it, expect, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { hojas, piezaSola, normalizarOpciones, textosDe, coloresDe, FORMATOS, DISENOS, TAMANOS, TEXTOS, nombreDeFichero } from "@/lib/imprimibles/hojas";
import { ARTE } from "@/lib/imprimibles/tarjeta";
import { ANCHO, ALTO, VISIBLE, ESCENA, PANEL } from "@/lib/poster/medidas";
import { TIPOS, normalizarPrograma } from "@/lib/tipos/motor";
import * as store from "@/lib/store";
import { GET as imprimir } from "@/app/api/imprimir/route";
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

  it("una opción que no es de la lista es la de partida, aunque se llame como algo de JavaScript", () => {
    expect(normalizarOpciones({ formato: "constructor", diseno: "toString", tamano: "constructor" })).toMatchObject({ formato: "horizontal", diseno: "color", tamano: "a6" });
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

describe("una tienda con uno de los tipos nuevos (lib/tipos)", () => {
  const conTipo = (tipo) => ({ ...negocio, tipo, programa: normalizarPrograma(tipo, null), cartillas: null });
  const arte = { href: "data:image/png;base64,AAAA" };
  const urls = (svg) => svg.match(/<image href="[^"]+"/g) || [];

  it.each(Object.keys(TIPOS))("%s: la tarjeta pequeña es su arte, y los textos valen para cualquiera", (tipo) => {
    const n = conTipo(tipo), d = { ...datos, negocio: n, recursos: { arte } };
    for (const formato of Object.keys(FORMATOS)) {
      for (const diseno of ["color", "marco"]) {
        const { svg } = piezaSola({ formato, diseno }, d);
        expect(urls(svg)).toEqual([`<image href="${arte.href}"`]);
        expect(svg).not.toMatch(/NaN|undefined|<text/);
      }
      expect(urls(piezaSola({ formato, diseno: "grande" }, d).svg)).toEqual([]);
    }
    const o = normalizarOpciones({}, n), nfc = normalizarOpciones({ nfc: true }, n);
    expect(o).toMatchObject({ titulo: "Tu tarjeta", texto: "Escanea el código, guárdala en el móvil y enséñala en la caja." });
    expect(`${o.titulo} ${o.texto} ${nfc.texto}`).not.toMatch(/punto|suma|sello/i);
    expect(nfc.texto).toMatch(/acerca el móvil/);
    expect(normalizarOpciones({ titulo: "Mi club" }, n).titulo).toBe("Mi club");
  });

  it("sin su arte sale el diseño sin tarjeta, nunca una cartilla que no es la suya", () => {
    const d = { ...datos, negocio: conTipo("saldo") };
    expect(piezaSola({ diseno: "color" }, d).svg).toBe(piezaSola({ diseno: "grande" }, d).svg);
    expect(hojas({ diseno: "marco", formato: "triangulo" }, d)[0].svg).toBe(hojas({ diseno: "grande", formato: "triangulo" }, d)[0].svg);
  });

  it("a las de siempre no les cambia nada, aunque llegue un arte", () => {
    for (const tipo of ["sellos", "descuento"]) {
      const n = { ...negocio, tipo };
      expect(textosDe(n)).toBe(TEXTOS);
      expect(piezaSola({}, { ...datos, negocio: n, recursos: { arte } }).svg).toBe(piezaSola({}, { ...datos, negocio: n }).svg);
    }
    expect(normalizarOpciones({}).titulo).toBe("Tu tarjeta de puntos");
  });

  it("el recorte casa con las medidas del pase: la escena entera, sin llegar al panel", () => {
    expect(ARTE).toMatchObject({ ancho: ANCHO, alto: ALTO, x0: VISIBLE.x0, x1: VISIBLE.x1 });
    expect(ARTE.corte).toBeGreaterThan(ESCENA.y1);
    expect(ARTE.corte).toBeLessThan(PANEL.y0);
  });

  describe("por la API", () => {
    let dir;
    afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

    it("el arte va dibujado de verdad en la hoja: no se queda en un hueco", async () => {
      dir = mkdtempSync(path.join(tmpdir(), "fiddle-imprimir-"));
      vi.stubEnv("DATA_DIR", dir);
      vi.stubEnv("SUPABASE_URL", "");
      vi.stubEnv("CLAVE_API_IMPRIMIR", "c".repeat(30));
      // La tarjeta de Moneda es verde y dorada; la hoja, del color de la tienda.
      await store.saveNegocio("nube", { tipo: "cashback", poster: { diseno: "moneda", paleta: null } });
      const pedir = async (q) => {
        const r = await imprimir(new Request(`http://localhost/api/imprimir?b=nube&hoja=exacta&salida=png&${q}`, { headers: { authorization: `Bearer ${"c".repeat(30)}` } }));
        expect(r.status).toBe(200);
        return Buffer.from(await r.arrayBuffer());
      };
      const variedad = async (png) => {
        const { width, height } = await sharp(png).metadata();
        // El cuarto de arriba a la derecha, donde va la tarjeta pequeña.
        const { entropy } = await sharp(await sharp(png).extract({ left: Math.round(width * 0.6), top: Math.round(height * 0.1), width: Math.round(width * 0.3), height: Math.round(height * 0.3) }).png().toBuffer()).stats();
        return entropy;
      };
      expect(await variedad(await pedir("diseno=color"))).toBeGreaterThan(4);
      expect(await variedad(await pedir("diseno=grande"))).toBeLessThan(3);
    });
  });
});

describe("las letras del imprimible", () => {
  it("tienen todo lo que escriben las hojas (las medidas llevan ×)", async () => {
    const { LETRAS } = await import("@/lib/imprimibles/letras");
    const textos = Object.values(TAMANOS).map((t) => t.texto).join("") + "Imprimir al 100 % (tamaño real) y cortar por las marcas";
    for (const c of new Set(textos)) expect(LETRAS.medio.glifos[c], c).toBeTruthy();
  });
});
