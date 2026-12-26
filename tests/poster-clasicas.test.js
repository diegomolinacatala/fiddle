import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { inflateRawSync } from "node:zlib";
import sharp from "sharp";
import { DISENOS } from "@/lib/poster/disenos";
import { QR } from "@/lib/poster/medidas";
import { piezas, svgArte, svgBanda, svgFrente, vale } from "@/lib/poster/dibujar";
import { catalogoDeDisenos } from "@/lib/poster/catalogo";
import { contraste } from "@/lib/poster/lienzo";
import { aPantallaCompleta, clasicaDe, conPosterClasico, detalleDeTarjeta, ejemplosClasicos, versionClasica, versionDeTarjeta, vistaClasica } from "@/lib/poster/clasicas";
import { posterDe } from "@/lib/poster/render";
import { componerNegocio, SEMILLAS } from "@/lib/negocios";
import { patchNegocio } from "@/lib/validacion";
import { patchDeTipo } from "@/app/api/admin/negocios/cambioDeTipo";
import { construirPassJson } from "@/lib/apple/pase";
import { imagenesDelPase, posterDelPase } from "@/lib/apple/imagenes";
import { generarPkpass } from "@/lib/apple/firmar";
import { CLAVES_CLASICAS, disenoClasico, disenosClasicos, generarClasicas, serialClasico, slugClasico, PRIMER_DISENO } from "@/lib/clasicasDePrueba";
import { generarMuestras } from "@/lib/tiposDePrueba";
import { generar } from "@/lib/datosDePrueba";
import { construirClase, construirObjeto } from "@/lib/google/pase";
import { comoFunciona } from "@/lib/apple/pase";
import { versionDe } from "@/lib/rutasImagen";
import { conTarjetaPequena } from "@/lib/imprimibles/tarjeta";
import { MARCAS } from "@/lib/apple/dibujo";
import { cadenaDePrueba, aBase64 } from "../scripts/lib/certs.mjs";

// La cartilla de puntos de siempre, a pantalla completa (lib/poster/clasicas.js).

const C = [
  { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" },
  { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
  { nombre: "Bollería", marca: "croissant", meta: 10, premio: "croissant gratis" },
];
const tienda = (tipo, config = {}, poster = null) => componerNegocio("prueba", { nombre: "Panadería La Espiga de Oro", tipo, config: { ...config, poster } });
const TIENDAS = {
  "una cartilla": ["sellos", { meta: 8, premio: "café gratis" }],
  "una de 1": ["sellos", { meta: 1, premio: "café gratis" }],
  "una de 50, con un premio largo": ["sellos", { meta: 50, premio: "desayuno completo para dos personas" }],
  "dos cartillas": ["sellos", { cartillas: C.slice(0, 2) }],
  "tres cartillas": ["sellos", { cartillas: C }],
};
const cliente = (saldo) => ({ serial: "3f1c2b1a-1111-4222-8333-444455556666", codigo: "K7M", nombre: "Marta Ruiz", auth_token: "b".repeat(48), sellos: 0, sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0, ...saldo });
const OPC = { passTypeId: "pass.dev.prueba", teamId: "ABCDE12345", appUrl: "https://tarjetas.example.com" };
const pase = (c, n) => construirPassJson(c, n, OPC);
const cara = (estilo) => Object.entries(estilo).filter(([k]) => k !== "backFields").flatMap(([, v]) => v);

describe("lo que dibuja", () => {
  it("una cartilla: cuenta, falta y premio", () => {
    const n = tienda("sellos", { meta: 8, premio: "café gratis" });
    expect(vistaClasica(cliente({ sellos: 5 }), n)).toMatchObject({ titular: "5", unidad: "de 8", detalle: "Te faltan 3 para café gratis", progreso: 5 / 8, estado: "activa", piezas: { llenas: 5, total: 8 } });
    expect(vistaClasica(cliente({ sellos: 7 }), n).detalle).toBe("Te falta 1 para café gratis");
    expect(vistaClasica(cliente({ sellos: 8 }), n)).toMatchObject({ detalle: "¡Café gratis!", estado: "premio", etiqueta: "PREMIO LISTO", meta: null });
    expect(vistaClasica(cliente({ guardados: 2 }), n)).toMatchObject({ estado: "premio", guardados: 2 });
    expect(vistaClasica(cliente({}), n).estado).toBe("nueva");
  });
  it("con más puntos de los que caben, la proporción: nunca llena sin estarlo ni vacía con alguno", () => {
    const n = tienda("sellos", { meta: 50, premio: "x" }), llenas = (s) => vistaClasica(cliente({ sellos: s }), n).piezas.llenas;
    expect([0, 1, 49, 50].map(llenas)).toEqual([0, 1, 23, 24]);
  });
  it("con varias, ni titular ni piezas: a un diseño que cuenta una sola cosa no se le ofrece", () => {
    const v = vistaClasica(cliente({ sellos: 5, sellos2: 3 }), tienda("sellos", { cartillas: C.slice(0, 2) }));
    expect(v).toMatchObject({ titular: null, piezas: null });
    expect(v.cartillas.map((c) => [c.nombre, c.llenas, c.total])).toEqual([["Cookies", 5, 8], ["Cafés", 3, 8]]);
    expect(vale(DISENOS.moneda, v)).toBe(false);
    expect(vale(DISENOS.lacre, v)).toBe(true);
  });
});

describe.each(Object.entries(TIENDAS))("%s", (_n, [tipo, config]) => {
  const n = tienda(tipo, config), estados = ejemplosClasicos(n), disenos = catalogoDeDisenos(tipo, { tema: n.tema, negocio: n });

  it("al menos tres diseños suyos, y el de partida vale siempre", () => {
    expect(disenos.filter((d) => d.propio).length).toBeGreaterThanOrEqual(3);
    for (const e of estados) expect(vale(DISENOS[clasicaDe(n).diseno], vistaClasica(cliente(e.cliente), n)), e.nombre).toBe(true);
  });
  it.each(disenos.filter((d) => d.propio).map((d) => d.id))("%s dibuja todos los estados, también como banda", (id) => {
    const d = DISENOS[id];
    for (const e of estados) for (const paleta of [d.paleta, "marca"]) {
      const o = { diseno: d, paleta, tema: n.tema, nombre: n.nombre, vista: vistaClasica(cliente(e.cliente), n) }, p = piezas(o), arte = svgArte(p);
      expect(arte, e.nombre).not.toMatch(/NaN|undefined|\[object|Infinity|<text|<image|https?:\/\/(?!www\.w3\.org)/);
      expect(arte.length).toBeLessThan(900_000);
      expect(svgArte(piezas(o))).toBe(arte); // sin azar
      expect(svgBanda(p, [375, 123])).not.toMatch(/NaN|undefined/);
      expect(contraste(p.paleta.tinta, p.paleta.fondo)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("solo si la tienda lo elige", () => {
  it.each(Object.entries(TIENDAS))("%s: sin diseño, el pase de siempre", async (_n, [tipo, config]) => {
    const n = tienda(tipo, config), c = cliente(ejemplosClasicos(n)[0].cliente), p = pase(c, n);
    expect(conPosterClasico(n)).toBe(false);
    expect(p).not.toHaveProperty("posterGeneric");
    expect(p).not.toHaveProperty("featuredActions");
    expect(await posterDelPase(c, n)).toBeNull();
    expect(posterDe(c, n)).toBeNull();
  });
  it("La Delicantería sigue como estaba", () => expect(conPosterClasico(componerNegocio("delicanteria", null))).toBe(false));
  it("un cupón, tampoco: ni con un diseño puesto a mano, ni se deja guardar", () => {
    const n = tienda("descuento", { premio: "20 % en la Diavola" }, { diseno: "lacre", paleta: null });
    expect(conPosterClasico(n)).toBe(false);
    expect(pase(cliente({}), n)).not.toHaveProperty("posterGeneric");
    expect(catalogoDeDisenos("descuento", { tema: n.tema, negocio: n })).toEqual([]);
    expect(patchNegocio({ poster: { diseno: "lacre" } }, [], { tipo: "descuento", posterValido: () => true }).error).toBeTruthy();
  });
  it("se guarda uno que exista; y al pasar de otro tipo a una de siempre, el de antes no se hereda", () => {
    const guardar = (poster) => patchNegocio({ poster }, [], { tipo: "sellos", posterValido: ({ diseno }) => Object.hasOwn(DISENOS, diseno) });
    expect(guardar({ diseno: "lacre" }).patch.poster).toEqual({ diseno: "lacre", paleta: null });
    expect(guardar({ diseno: "nada" }).error).toBeTruthy();
    const saldo = componerNegocio("prueba", { nombre: "x", tipo: "saldo", config: { poster: { diseno: "metal" } } });
    expect(patchDeTipo(saldo, "sellos").poster).toBeNull();
  });
});

describe("los campos", () => {
  const conPoster = (tipo, config, diseno = null) => tienda(tipo, config, { diseno: diseno || clasicaDe(tienda(tipo, config)).diseno, paleta: null });
  const casos = Object.entries(TIENDAS).flatMap(([nombre, [tipo, config]]) => { const n = conPoster(tipo, config); return ejemplosClasicos(n).flatMap((e) => [["", {}, {}], [" con promo", {}, { promo: "2x1 en croissants" }], [" con mensaje", { mensaje: "Te echamos de menos" }, {}]].map(([q, c, t]) => [`${nombre}: ${e.nombre}${q}`, { ...n, ...t }, cliente({ ...e.cliente, ...c })])); });

  it.each(casos)("%s: caben, no se repiten y suena lo mismo que en la tarjeta de siempre", (_n, n, c) => {
    const p = pase(c, n), siempre = p.storeCard;
    for (const e of [p.posterGeneric, siempre]) { const claves = Object.values(e).flat().map((f) => f.key); expect(new Set(claves).size, String(claves)).toBe(claves.length); }
    expect(p.posterGeneric.headerFields).toHaveLength(1);
    expect(p.posterGeneric.primaryFields.length).toBeGreaterThan(0);
    expect(p.posterGeneric.primaryFields.length).toBeLessThanOrEqual(2);
    expect(p.posterGeneric.footerFields).toHaveLength(1);
    const suena = (e) => cara(e).filter((f) => f.changeMessage).map((f) => f.key).sort();
    expect(suena(p.posterGeneric)).toEqual(suena(siempre));
    expect(JSON.stringify(p)).not.toContain("Marta");
    expect(JSON.stringify([p.posterGeneric, siempre])).not.toMatch(/\bsellos?\b/i);
  });
  it("una tarjeta borrada lo dice, y el dibujo va sin cuentas", async () => {
    const n = conPoster("sellos", { meta: 8, premio: "café gratis" }), c = cliente({ sellos: 5, borrado_en: new Date().toISOString() });
    expect(pase(c, n).posterGeneric.primaryFields[0].value).toBe("Tus datos se han borrado");
    expect((await posterDelPase(c, n)).frente()).toBe("");
  });
  it("la imagen cambia de versión con cualquier cuenta", () => {
    const v = [{}, { sellos: 1 }, { sellos2: 1 }, { sellos3: 1 }, { guardados: 1 }, { guardados2: 1 }, { guardados3: 1 }].map((s) => versionClasica(cliente(s)));
    expect(new Set(v).size).toBe(v.length);
  });

  describe("firmado de verdad", () => {
    let cadena;
    beforeAll(() => { cadena = cadenaDePrueba(); });
    beforeEach(() => {
      for (const [k, v] of Object.entries({ APPLE_PASS_TYPE_ID: cadena.passTypeId, APPLE_TEAM_ID: cadena.teamId, APPLE_PASS_CERT: aBase64(cadena.certPem), APPLE_PASS_KEY: aBase64(cadena.keyPem), APPLE_WWDR_CERT: aBase64(cadena.wwdrPem), APP_URL: OPC.appUrl, SUPABASE_URL: "" })) vi.stubEnv(k, v);
    });
    afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
    const leerZip = (b) => { const f = {}; let i = 0; while (b.readUInt32LE(i) === 0x04034b50) { const m = b.readUInt16LE(i + 8), t = b.readUInt32LE(i + 18), ln = b.readUInt16LE(i + 26), a = i + 30 + ln + b.readUInt16LE(i + 28), d = b.subarray(a, a + t); f[b.toString("utf8", i + 30, i + 30 + ln)] = m === 8 ? inflateRawSync(d) : Buffer.from(d); i = a + t; } return f; };

    // passkit-generator tira en silencio lo que no le gusta: se abre el zip y se mira.
    it.each(["una cartilla", "tres cartillas"])("%s: los dos estilos enteros y el arte a tres escalas", async (cual) => {
      const errores = vi.spyOn(console, "error"), [tipo, config] = TIENDAS[cual], n = conPoster(tipo, config), c = cliente(ejemplosClasicos(n)[0].cliente);
      const z = leerZip(await generarPkpass(c, n)), p = JSON.parse(z["pass.json"].toString("utf8"));
      expect(errores).not.toHaveBeenCalled();
      expect(p.posterGeneric.primaryFields.map((f) => f.key)).toEqual(pase(c, n).posterGeneric.primaryFields.map((f) => f.key));
      expect(p.storeCard.secondaryFields.length).toBeGreaterThan(0);
      for (const [f, w, h] of [["artwork.png", 358, 448], ["artwork@2x.png", 716, 896], ["artwork@3x.png", 1074, 1344], ["strip.png", 375, 123]]) expect(await sharp(z[f]).metadata()).toMatchObject({ width: w, height: h });
    });
    it("sin diseño, ni arte ni banda distinta", async () => {
      const z = leerZip(await generarPkpass(cliente({ sellos: 3 }), SEMILLAS.nube));
      expect(Object.keys(z).filter((f) => /artwork|primaryLogo/.test(f))).toEqual([]);
    });
  });
});

describe("cualquier icono, en los cinco", () => {
  const GATO = "3f1c2b1a11114222", SUBIDO = `propia:${GATO}`, PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const dibujo = (id, marcas) => {
    const base = tienda("sellos", marcas.length > 1 ? { cartillas: marcas.map((marca, i) => ({ ...C[i], marca })) } : { meta: 8, premio: "café gratis" });
    const n = { ...base, tema: { ...base.tema, marca: marcas[0], iconos: { [GATO]: PNG } } };
    return svgArte(piezas({ diseno: DISENOS[id], paleta: DISENOS[id].paleta, tema: n.tema, nombre: n.nombre, vista: vistaClasica(cliente({ sellos: 5, sellos2: 2, sellos3: 1 }), n) }));
  };
  const SUYOS = ["lacre", "vidrio", "vaquero", "horno", "pop"];

  it.each(SUYOS)("%s: cada uno se nota en el dibujo, y ninguno lo rompe", (id) => {
    const todos = MARCAS.filter((m) => m !== "texto"), artes = todos.map((m) => dibujo(id, [m]));
    for (const [i, a] of artes.entries()) expect(a, todos[i]).not.toMatch(/NaN|undefined|\[object|Infinity/);
    expect(new Set(artes).size).toBe(todos.length);
  });
  it.each(SUYOS)("%s: el que sube la tienda, en una cartilla y en la segunda de tres", (id) => {
    for (const marcas of [[SUBIDO], ["taza", SUBIDO, "galleta"]]) expect(dibujo(id, marcas), String(marcas)).toContain(PNG);
  });
});

describe("lo que pone Wallet encima", () => {
  // Con el código dentro, la caja del QR empieza 10 puntos más arriba de lo que se creía (un iPhone, 26-12-2026).
  it.each(["lacre", "vaquero", "horno", "pop"])("%s: nada toca la caja del QR, con una, dos o tres cartillas", async (id) => {
    for (const [nombre, [tipo, config]] of Object.entries(TIENDAS)) {
      const n = tienda(tipo, config), d = DISENOS[id];
      for (const e of ejemplosClasicos(n)) {
        const svg = svgFrente(piezas({ diseno: d, paleta: d.paleta, tema: n.tema, nombre: n.nombre, vista: vistaClasica(cliente(e.cliente), n) }));
        const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().extract({ left: QR.x0, top: QR.y0, width: QR.x1 - QR.x0, height: 10 }).raw().toBuffer({ resolveWithObject: true });
        const pintados = Array.from({ length: info.width * info.height }, (_, i) => data[i * 4 + 3]).filter((a) => a > 128).length;
        expect(pintados / (info.width * info.height), `${nombre}: ${e.nombre}`).toBeLessThan(0.03);
      }
    }
  });
  it("el nombre, una sola vez: dibujado; en la tarjeta de respaldo lo lleva el logo", async () => {
    const con = tienda("sellos", { meta: 8, premio: "café gratis" }, { diseno: "lacre", paleta: null }), sin = tienda("sellos", { meta: 8, premio: "café gratis" }), c = cliente({ sellos: 3 });
    expect(pase(c, con)).not.toHaveProperty("logoText");
    expect(pase(c, sin).logoText).toBe(sin.nombre);
    const medidas = async (n) => { const i = await imagenesDelPase(n, c), { width, height } = await sharp(i["logo@3x.png"]).metadata(); return [width, height]; };
    expect(await medidas(con)).toEqual([480, 150]);
    expect(await medidas(sin)).toEqual([150, 150]);
    const otra = { ...con, nombre: "Otra" };
    expect((await imagenesDelPase(otra, c))["logo.png"].equals((await imagenesDelPase(con, c))["logo.png"])).toBe(false);
  });
});

describe("la misma tarjeta en todas partes", () => {
  const G = { issuerId: "3388", appUrl: OPC.appUrl }, LACRE = { diseno: "lacre", paleta: null };
  const una = (poster) => tienda("sellos", { meta: 8, premio: "café gratis" }, poster), dos = tienda("sellos", { cartillas: C.slice(0, 2) }, LACRE);

  it("Google: con diseño, su imagen y su color; sin él, la banda y el de siempre", () => {
    const c = cliente({ sellos: 3 }), imagen = (n, x = c) => construirObjeto(x, n, G).heroImage.sourceUri.uri;
    expect(imagen(una(null))).not.toContain("/api/poster/");
    expect(imagen(una(LACRE))).toContain(`/api/poster/${c.serial}/google?v=${versionClasica(c)}`);
    expect(imagen(una(LACRE), cliente({ sellos: 4 }))).not.toBe(imagen(una(LACRE)));
    expect(imagen(una(LACRE), { ...c, borrado_en: new Date().toISOString() })).not.toContain("/api/poster/");
    const color = (n) => construirClase(n, { ...G, color: "#07231b" }).hexBackgroundColor;
    expect(color(una(LACRE))).toBe("#07231b");
    expect(color(una(null))).toBe(construirClase(una(null), G).hexBackgroundColor);
  });
  it("la tarjeta web: una fila por cartilla, los premios guardados y el «Cómo funciona» de la tienda", () => {
    const [puntos, guardados] = detalleDeTarjeta(cliente({ sellos: 5, sellos2: 8, guardados: 2 }), dos);
    expect(puntos.filas.map((f) => [f.titulo, f.valor, f.detalle])).toEqual([["Cookies", "5 de 8", "Te faltan 3 para cookie gratis"], ["Cafés", "8 de 8", "¡Café gratis! Pídelo en la caja"]]);
    expect(guardados.filas).toMatchObject([{ titulo: "Cookie gratis", valor: "2" }]);
    expect(detalleDeTarjeta(cliente({ sellos: 1 }), una(LACRE))).toHaveLength(1);
    expect(comoFunciona({ ...dos, tema: { ...dos.tema, atras: "Un punto por visita" } })).toBe("Un punto por visita");
    expect(JSON.stringify(detalleDeTarjeta(cliente({ sellos: 5 }), dos))).not.toMatch(/\bsellos?\b/i);
  });
  it("las imágenes cambian de dirección al elegir diseño, y las de quien no lo tiene no", () => {
    expect(versionDe(una(LACRE))).not.toBe(versionDe(una(null)));
    expect(versionDe(una(LACRE))).not.toBe(versionDe(una({ diseno: "pop", paleta: null })));
    const { poster, ...sinClave } = una(null);
    expect(poster ?? null).toBeNull();
    expect(versionDe(sinClave)).toBe(versionDe(una(null)));
    expect(versionDeTarjeta(cliente({ sellos: 2 }), dos)).toBe(versionClasica(cliente({ sellos: 2 })));
  });
  it("los imprimibles esperan a tener su dibujo", () => {
    expect([aPantallaCompleta(una(LACRE)), aPantallaCompleta(una(null))]).toEqual([true, false]);
    expect(conTarjetaPequena(una(null))).toBeTruthy();
    expect(conTarjetaPequena(una(LACRE))).toBeFalsy();
  });
});

describe("las muestras", () => {
  const ahora = Date.parse("2026-12-23T17:00:00Z"), m = generarClasicas(ahora);
  it("iguales en cada arranque, nada en el futuro y sin pisar a las demás", () => {
    expect(generarClasicas(ahora)).toEqual(m);
    for (const e of m.eventos) expect(Date.parse(e.ts)).toBeLessThanOrEqual(ahora);
    const otras = { ...generar(ahora).clientes, ...generarMuestras(ahora).clientes };
    for (const s of Object.keys(m.clientes)) expect(otras[s]).toBeUndefined();
  });
  it.each(CLAVES_CLASICAS)("%s: un cliente por diseño, y el iPhone recuerda con cuál lo bajó", (clave) => {
    const fila = m.negocios[slugClasico(clave)], disenos = disenosClasicos(clave, catalogoDeDisenos);
    expect(conPosterClasico(componerNegocio(fila.slug, fila))).toBe(true);
    disenos.forEach((d, i) => {
      const s = serialClasico(clave, PRIMER_DISENO + i);
      expect(m.clientes[s]).toBeTruthy();
      expect(disenoClasico(s, catalogoDeDisenos)).toEqual({ diseno: d.id, paleta: d.paleta });
    });
    expect(disenoClasico(serialClasico(clave, 1), catalogoDeDisenos)).toBeNull();
  });
});
