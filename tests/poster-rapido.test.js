import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import sharp from "sharp";
import * as store from "@/lib/store";
import { firmarSesion } from "@/lib/auth";
import { baldas, dibujoDe } from "@/lib/poster/galeria";
import { svgArte, svgSinCabecera, svgCabecera, svgBanda } from "@/lib/poster/dibujar";
import { ANCHO, ALTO, ALTO_CABECERA } from "@/lib/poster/medidas";
import { artePlano, bandaDe, rasterizar } from "@/lib/poster/render";
import { cuentasDeVersion, rutaDeVista, versionClasica } from "@/lib/poster/clasicas";
import { webpPorPartes } from "@/app/api/poster/arte";
import { apuntarArte, arteDe, pedirPrevia, pedirPrevias } from "@/app/[negocio]/manager/previas";

// ============================================================================
// DIBUJAR LAS TARJETAS DEPRISA, SIN QUE CAMBIE NADA (28-12-2026)
// ----------------------------------------------------------------------------
// Lo que ahorra trabajo es reutilizar el fondo ya dibujado, llevar el nombre aparte y no pedir dos veces lo
// mismo. Aquí se comprueba que lo que sale es LO MISMO que dibujándolo todo.
// ============================================================================

const cartas = baldas().flatMap((b) => b.cartas);
const entero = (p, escala) => rasterizar(svgArte(p), ANCHO, ALTO, escala).flatten({ background: p.paleta.fondo }).raw().toBuffer();
const de = (c, o = {}) => dibujoDe({ diseno: c.id, tipo: c.tipo, ...o });

describe("el fondo reutilizado", () => {
  it("cada diseño sale igual, píxel a píxel, que dibujado entero; también con otro nombre y otras cuentas encima", async () => {
    await Promise.all(cartas.flatMap((c) => [{}, { nombre: "Bar Ñoño & Hijos" }, { estado: 1 }].map(async (o) => {
      const p = de(c, o), [rapido, siempre] = await Promise.all([artePlano(p, 1).then((x) => x.raw().toBuffer()), entero(p, 1)]);
      expect(rapido.equals(siempre), `${c.id} ${JSON.stringify(o)}`).toBe(true);
    })));
  }, 60_000);
  it("con una escala que no da píxeles enteros se dibuja todo, y la banda también es la misma", async () => {
    const p = de(cartas.find((c) => c.id === "lacre"));
    expect((await (await artePlano(p, 1.4)).raw().toBuffer()).equals(await entero(p, 1.4))).toBe(true);
    const banda = await rasterizar(svgBanda(p, [375, 123]), 375, 123, 2).flatten({ background: p.paleta.fondo }).raw().toBuffer();
    expect((await sharp(await bandaDe(p, [375, 123], 2)).raw().toBuffer()).equals(banda)).toBe(true);
  });
});

describe("la cabecera aparte (la galería del admin)", () => {
  it("sin ella, el dibujo no depende del nombre: al teclear otro no se vuelve a pedir", () => {
    for (const c of cartas) for (const estado of c.estados.keys()) {
      const [a, b] = ["Uno", "Otra Tienda Más Larga"].map((nombre) => de(c, { nombre, estado }));
      expect(svgSinCabecera(a), `${c.id} ${estado}`).toBe(svgSinCabecera(b));
      expect(svgCabecera(a), c.id).not.toBe(svgCabecera(b));
    }
  });
  it("cabe entera en su franja, en cualquier diseño", async () => {
    await Promise.all(cartas.map(async (c) => {
      const alta = svgCabecera(de(c, { nombre: "ÑÇjgpqyÁ" })).replace(`height="${ALTO_CABECERA}" viewBox="0 0 ${ANCHO} ${ALTO_CABECERA}"`, `height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}"`);
      const { data, info } = await rasterizar(alta, ANCHO, ALTO, 1).extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
      expect(info.height, c.id).toBe(ALTO);
      expect(data.subarray(0, ALTO_CABECERA * ANCHO).some(Boolean), c.id).toBe(true);
      expect(data.subarray(ALTO_CABECERA * ANCHO).some(Boolean), c.id).toBe(false);
    }));
  });
  it("una encima de otra dan la tarjeta: el nombre, transparente; lo demás, opaco", async () => {
    const p = de(cartas[0]), [arte, cabecera] = await Promise.all([false, true].map(async (x) => sharp(await webpPorPartes(p, 1.4, x)).metadata()));
    expect([arte.width, arte.height, arte.hasAlpha]).toEqual([501, 627, false]);
    expect([cabecera.width, cabecera.height, cabecera.hasAlpha]).toEqual([501, 77, true]);
  });
});

describe("«Tu tarjeta», de la CDN", () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "sellos-rapido-"));
    for (const [k, v] of [["DATA_DIR", dir], ["SUPABASE_URL", ""], ["AUTH_SECRET", "secreto-de-prueba-largo-largo-largo"]]) vi.stubEnv(k, v);
  });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });
  const ver = async (ruta) => (await import("@/app/api/poster/muestra/route")).GET(new NextRequest(`https://sellos.app${ruta}`, { headers: { "x-forwarded-for": "10.9.0.1" } }));

  it("es el mismo dibujo que la vista previa del dueño, se puede guardar y no lleva el serial de nadie", async () => {
    await store.saveNegocio("nube", { poster: { diseno: "pop", paleta: null } });
    const n = await store.getNegocio("nube"), cliente = { serial: "secreto-del-qr", nombre: "Ana", sellos: 3, guardados: 1 }, ruta = rutaDeVista(cliente, n);
    expect(ruta).not.toMatch(/secreto|Ana/);
    const r = await ver(ruta);
    expect([r.status, r.headers.get("cache-control")]).toEqual([200, "public, max-age=86400, s-maxage=86400"]);
    const { imagen, paleta } = await r.json();
    const { POST } = await import("@/app/api/poster/previa/route");
    const pedir = async (mas) => (await POST(new NextRequest("https://sellos.app/api/poster/previa", { method: "POST", headers: { "content-type": "application/json", cookie: `sesion=${await firmarSesion("nube", "manager")}` }, body: JSON.stringify({ negocio: "nube", cuentas: { sellos: 3, guardados: 1 }, ...mas }) }))).json();
    expect(await pedir()).toMatchObject({ imagen, paleta });
    // Solo el catálogo: sin dibujar nada.
    const sin = await pedir({ catalogo: true, dibujo: false });
    expect([sin.imagen, sin.disenos.length > 3]).toEqual([null, true]);
  });
  it("otras cuentas van a la dirección buena, y en una tienda sin tarjeta especial no hay nada", async () => {
    await store.saveNegocio("nube", { poster: { diseno: "pop", paleta: null } });
    const n = await store.getNegocio("nube"), r = await ver(`/api/poster/muestra?b=nube&v=x&s=9999-5-x--3-1e9`);
    expect(r.status).toBe(308);
    expect(new URL(r.headers.get("location")).searchParams.get("s")).toBe(`${n.meta}-0-0-0-0-0`);
    expect((await ver("/api/poster/muestra?b=fade&v=x&s=1-0-0-0-0-0")).status).toBe(404);
  });
  it("con otra de las especiales, para la galería del editor: solo las que se ofrecen, y aunque lleve la clásica", async () => {
    await store.saveNegocio("nube", { poster: null });
    const n = await store.getNegocio("nube"), r = await ver(rutaDeVista({ sellos: 2 }, n, { diseno: "lacre", paleta: "marca" }));
    expect([r.status, (await r.json()).imagen.slice(0, 22)]).toEqual([200, "data:image/webp;base64"]);
    // Un diseño de otro tipo, unos colores que no tiene o sin la llave en producción: no.
    for (const malo of [{ diseno: "metal", paleta: "marca" }, { diseno: "lacre", paleta: "nada" }]) expect((await ver(rutaDeVista({ sellos: 2 }, n, malo))).status).toBe(404);
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await ver(rutaDeVista({ sellos: 2 }, n, { diseno: "lacre", paleta: "marca" }))).status).toBe(404);
    vi.stubEnv("ESPECIALES", "1");
    expect((await ver(rutaDeVista({ sellos: 2 }, n, { diseno: "lacre", paleta: "marca" }))).status).toBe(200);
  });
  it("las cuentas van y vuelven, dentro de lo que cabe en cada cartilla", () => {
    const n = { meta: 8, cartillas: [{ meta: 8 }, { meta: 5 }] };
    expect(cuentasDeVersion("7-9-4-1-120-3", n)).toEqual({ sellos: 7, sellos2: 5, sellos3: 0, guardados: 1, guardados2: 99, guardados3: 0 });
    const c = { sellos: 2, sellos2: 1, sellos3: 0, guardados: 0, guardados2: 4, guardados3: 0 };
    expect(cuentasDeVersion(versionClasica(c), n)).toEqual(c);
  });
});

describe("no pedir dos veces lo mismo", () => {
  let pedidas;
  beforeEach(() => {
    pedidas = [];
    vi.stubGlobal("fetch", (url, { body, signal } = {}) => new Promise((ok, mal) => {
      const p = { url, body, cortada: false, contestar: (dato, status = 200) => ok(new Response(JSON.stringify(dato), { status })) };
      signal.addEventListener("abort", () => { p.cortada = true; mal(new DOMException("cortada", "AbortError")); });
      pedidas.push(p);
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("la de Apple y la de Google esperan a la misma, y volver a lo de antes no pide nada", async () => {
    const a = pedirPrevia({ n: 1 }, new AbortController().signal), b = pedirPrevia({ n: 1 }, new AbortController().signal);
    expect(pedidas.length).toBe(1);
    pedidas[0].contestar({ imagen: "x" });
    expect(await a).toEqual(await b);
    expect(await pedirPrevia({ n: 1 })).toEqual({ imagen: "x" });
    expect(pedidas.length).toBe(1);
  });
  it("si una se va, la otra la sigue esperando; si se van las dos, se corta y se puede pedir otra vez", async () => {
    const [uno, dos] = [new AbortController(), new AbortController()], a = pedirPrevia({ n: 2 }, uno.signal), b = pedirPrevia({ n: 2 }, dos.signal);
    uno.abort();
    await expect(a).rejects.toThrow();
    expect(pedidas[0].cortada).toBe(false);
    dos.abort();
    await expect(b).rejects.toThrow();
    expect(pedidas[0].cortada).toBe(true);
    pedirPrevia({ n: 2 }).catch(() => {});
    expect(pedidas.length).toBe(2);
  });
  it("una que falla no se recuerda", async () => {
    const a = pedirPrevia({ n: 3 });
    pedidas[0].contestar({ error: "Espera" }, 429);
    await expect(a).rejects.toMatchObject({ estado: 429, message: "Espera" });
    pedirPrevia({ n: 3 }).catch(() => {});
    expect(pedidas.length).toBe(2);
  });
  it("un dibujo suelto vale para pintar la tarjeta, no para quien quiere también sus campos", () => {
    const clave = JSON.stringify({ n: 4 });
    apuntarArte(clave, { imagen: "y" });
    expect(arteDe(clave)).toEqual({ imagen: "y" });
    pedirPrevia({ n: 4 }).catch(() => {});
    expect(pedidas.length).toBe(1);
  });
  it("las miniaturas van de cuatro en cuatro y llegan todas", async () => {
    const llegan = [], fin = pedirPrevias([5, 6, 7, 8, 9, 10].map((n) => ({ id: n, cuerpo: { n } })), (id, d) => llegan.push([id, d.n]), new AbortController().signal);
    expect(pedidas.length).toBe(4);
    for (let i = 0; i < 6; i++) { await vi.waitFor(() => expect(pedidas.length).toBeGreaterThan(i)); pedidas[i].contestar({ n: JSON.parse(pedidas[i].body).n }); }
    await fin;
    expect(llegan.map(([id, n]) => id === n)).toEqual(Array(6).fill(true));
  });
});
