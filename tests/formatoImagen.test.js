import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { gzipSync } from "node:zlib";
import { esImagenDePixeles } from "@/lib/formatoImagen";
import { procesarLogo } from "@/lib/logoImagen";
import { procesarFoto, procesarIcono } from "@/lib/propiosImagen";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><circle cx="450" cy="450" r="300" fill="#06c"/></svg>`;
const de = (formato) => sharp(Buffer.from(SVG)).toFormat(formato).toBuffer();

describe("lo que sube una tienda: solo imágenes de píxeles", () => {
  it("PNG, JPG, WebP, GIF y AVIF pasan, y se siguen pudiendo poner de logo", async () => {
    for (const f of ["png", "jpeg", "webp", "gif", "avif"]) {
      const b = await de(f);
      expect([f, esImagenDePixeles(b)]).toEqual([f, true]);
      expect([f, (await procesarLogo(b)).error]).toEqual([f, undefined]);
    }
  });

  it("un SVG no se abre, se llame como se llame: ni con su cabecera, ni comprimido, ni con espacios delante", async () => {
    const otros = [SVG, `<?xml version="1.0"?>${SVG}`, `\n\n  ${SVG}`, `\ufeff${SVG}`].map((t) => Buffer.from(t));
    for (const b of [...otros, gzipSync(Buffer.from(SVG)), Buffer.from("%PDF-1.7 nada que ver"), Buffer.from("hola"), Buffer.alloc(0)]) {
      expect(esImagenDePixeles(b)).toBe(false);
      for (const procesar of [procesarLogo, procesarIcono, procesarFoto]) expect((await procesar(b)).error).toMatch(/vale PNG, JPG o WebP/);
    }
  });
});
