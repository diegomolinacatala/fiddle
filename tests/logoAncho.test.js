import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { procesarLogo, componerLogoAncho } from "@/lib/logoImagen";
import { logoAnchoDe, validarLogoAncho, tamCabecera, rutaLogoAncho } from "@/lib/logo";
import { normalizarPropios } from "@/lib/propios";
import { patchNegocio } from "@/lib/validacion";
import { construirClase } from "@/lib/google/pase";
import { construirPassJson } from "@/lib/apple/pase";
import { componerNegocio } from "@/lib/negocios";

const png = (w, h, svg) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${svg}</svg>`)).png().toBuffer();
const ID = "b".repeat(24);
const ancho = { id: ID, b: "nube", ancho: 2.8 };

describe("logo ancho", () => {
  it("encuadrado a lo ancho se guarda ancho, sin quitarle el margen que se eligió", async () => {
    const r = await procesarLogo(await png(900, 300, `<rect width="900" height="300" fill="#fff"/><rect x="300" y="100" width="300" height="100" fill="#123"/>`), { encuadrada: true });
    expect(r.error).toBeUndefined();
    expect(r.ancho).toBe(3);
    const m = await sharp(r.png).metadata();
    expect([m.width, m.height]).toEqual([1024, 341]);
    // El blanco de los lados sigue ahí: lo pidió el marco.
    const { data } = await sharp(r.png).raw().toBuffer({ resolveWithObject: true });
    expect(data[0]).toBeGreaterThan(240);
  });

  it("encuadrado cuadrado es el logo de siempre, y sin encuadre también", async () => {
    const r = await procesarLogo(await png(500, 500, `<rect width="500" height="500" fill="#c00"/>`), { encuadrada: true });
    expect(r.ancho).toBe(1);
    expect(r.opaco).toBe(true);
    const viejo = await procesarLogo(await png(900, 300, `<rect width="900" height="300" fill="#c00"/>`));
    expect(viejo.ancho).toBe(1);
    expect((await sharp(viejo.png).metadata()).width).toBe(1024);
  });

  it("el más ancho es el de Apple (160×50) y lo de más se encaja con aire", async () => {
    const r = await procesarLogo(await png(1200, 200, `<rect width="1200" height="200" fill="#0a0"/>`), { encuadrada: true });
    expect(r.ancho).toBe(3.2);
    const lienzo = await componerLogoAncho(r.png, 480, 150);
    expect(await sharp(lienzo).metadata()).toMatchObject({ width: 480, height: 150 });
  });

  it("el tema solo acepta uno bien formado, y null lo quita", () => {
    expect(logoAnchoDe({ logoAncho: ancho })).toEqual(ancho);
    expect(logoAnchoDe({ logoAncho: { ...ancho, ancho: 1 } })).toBeNull();
    expect(logoAnchoDe({ logoAncho: { ...ancho, ancho: 9 } })).toBeNull();
    expect(logoAnchoDe({ logoAncho: { ...ancho, b: "../x" } })).toBeNull();
    expect(validarLogoAncho(null)).toBeNull();
    expect(validarLogoAncho({ id: "z" })).toBeUndefined();
    expect(patchNegocio({ tema: { logoAncho: ancho } }, []).patch.tema).toEqual({ logoAncho: ancho });
    expect(patchNegocio({ tema: { logoAncho: null } }, []).patch.tema).toEqual({ logoAncho: null });
    expect(tamCabecera({ logoAncho: ancho }, 50)).toEqual({ ancho: 140, alto: 50 });
    expect(tamCabecera({}, 50)).toEqual({ ancho: 50, alto: 50 });
    expect(rutaLogoAncho({ logoAncho: ancho }, 420)).toBe(`/api/logo?b=nube&v=${ID}&t=512`);
  });

  it("en «Tuyos» se recuerda que es ancho", () => {
    const p = normalizarPropios({ logos: [{ id: ID, ancho: 2.5, opaco: true }, { id: "c".repeat(24), opaco: true }] });
    expect(p.logos).toEqual([{ id: ID, opaco: false, ancho: 2.5 }, { id: "c".repeat(24), opaco: true }]);
  });

  it("Apple lo pone sin el nombre al lado y Google, en vez del círculo", () => {
    const nube = componerNegocio("nube", null);
    const con = { ...nube, tema: { ...nube.tema, logoAncho: ancho } };
    const cliente = { serial: "s1", auth_token: "t".repeat(32), sellos: 2, premios: 0 };
    const op = { passTypeId: "pass.x", teamId: "T", appUrl: "https://x.test" };
    expect(construirPassJson(cliente, nube, op).logoText).toBe(nube.nombre);
    expect(construirPassJson(cliente, con, op)).not.toHaveProperty("logoText");
    const g = { issuerId: "1", appUrl: "https://x.test" };
    expect(construirClase(nube, g)).not.toHaveProperty("wideProgramLogo");
    expect(construirClase(con, g).wideProgramLogo.sourceUri.uri).toMatch(/^https:\/\/x\.test\/api\/imagen\/ancho\?b=nube&v=/);
    expect(construirClase(con, g).programLogo).toBeTruthy();
  });
});
