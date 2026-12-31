import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import sharp from "sharp";
import { ESPECIALES, coloresDeEspecial, especialDe } from "@/lib/poster/especiales";
import { DISENOS } from "@/lib/poster/disenos";
import { contraste, luz } from "@/lib/poster/color";
import { paletaDeMarca } from "@/lib/poster/paletas";
import { conEspeciales, conTiposNuevos, especialesActivos, tiposNuevosActivos } from "@/lib/tipos/disponibles";
import { PALETAS, INICIAL, limpiar, tarjetaDe, temaDe, rutaDeEspecial } from "@/app/home/tarjeta/opciones";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import { posterDe } from "@/lib/poster/render";
import { A_MEDIDA, PLANES, enlaceAMedida, incluyeDe } from "@/app/home/datos";
import * as demo from "@/app/api/poster/demo/route";
import * as escaparate from "@/app/api/poster/escaparate/route";

// Clásica, especial o a medida (lib/poster/especiales.js).

beforeEach(() => vi.stubEnv("VERCEL_ENV", "preview"));
afterEach(() => vi.unstubAllEnvs());
const pedir = (ruta, url) => ruta.GET(new Request(`http://x${url}`, { headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}` } }));

describe("la lista que va al navegador", () => {
  it("son los diseños de la cartilla, con su nombre y su tono, sin los de un sector", () => {
    const suyos = Object.values(DISENOS).filter((d) => d.tipos.length === 1 && d.tipos[0] === "sellos" && !d.sector);
    expect(ESPECIALES).toEqual(suyos.map(({ id, nombre, tono }) => ({ id, nombre, tono })));
  });
  it("sus colores en el navegador son los del dibujo", () => {
    for (const { id } of ESPECIALES) {
      const { negocio, cliente } = tarjetaDe({ ...INICIAL, diseno: id, paleta: "fucsia" }), { paleta } = posterDe(cliente, negocio);
      expect(coloresDeEspecial(negocio.tema, id), id).toMatchObject({ fondo: paleta.fondo, tinta: paleta.tinta, suave: paleta.suave });
    }
  });
});

describe("del color que se elige", () => {
  it.each(PALETAS.map((p) => [p.id, p]))("%s: se lee en todas, y una de color entero se queda de ese color", (_id, p) => {
    const tema = temaDe({ ...INICIAL, paleta: p.id });
    for (const tono of ["clara", "oscura"]) {
      const c = paletaDeMarca(tema, tono);
      expect(contraste(c.tinta, c.fondo), tono).toBeGreaterThanOrEqual(4.5);
      if (tono === "oscura") expect(contraste(c.tinta, c.fondo2), "sobre lo claro del fondo").toBeGreaterThanOrEqual(3);
      expect(contraste(c.suave, c.fondo), `${tono} suave`).toBeGreaterThanOrEqual(3);
    }
    if (luz(p.cardBg) >= 0.08 && contraste("#ffffff", p.cardBg) >= 4.6) expect(paletaDeMarca(tema, "oscura").fondo2).toBe(p.cardBg);
  });
});

describe("la demo", () => {
  it("solo una que exista; con ella la tarjeta va a pantalla completa y con sus colores", () => {
    expect(limpiar({ diseno: "neon" }).diseno).toBeNull();
    expect(limpiar({ diseno: "constructor" }).diseno).toBeNull();
    expect(limpiar({}).diseno).toBeNull();
    const { negocio } = tarjetaDe({ ...INICIAL, diseno: "pop" });
    expect([aPantallaCompleta(negocio), negocio.poster]).toEqual([true, { diseno: "pop", paleta: "marca" }]);
    expect(aPantallaCompleta(tarjetaDe(INICIAL).negocio)).toBe(false);
  });
  it("su dibujo: público, para la CDN, y otro con cada cosa que se elige", async () => {
    const base = { ...INICIAL, diseno: "horno" }, cuerpos = new Set();
    const casos = [[base], [{ ...base, icono: "galleta" }], [{ ...base, paleta: "rojo" }], [{ ...base, nombre: "Bar Ñ" }], [{ ...base, cartillas: 2 }], [base, { puntos: 8 }], [base, { puntos: 0 }]];
    for (const [e, o] of casos) {
      const r = await pedir(demo, rutaDeEspecial(e, o));
      expect([r.status, r.headers.get("content-type")], JSON.stringify([e, o])).toEqual([200, "image/webp"]);
      expect(r.headers.get("cache-control")).toContain("s-maxage");
      cuerpos.add(Buffer.from(await r.arrayBuffer()).toString("base64"));
    }
    expect(cuerpos.size).toBe(casos.length);
  });
  it("lo que no está en las listas no llega al dibujo", async () => {
    expect((await pedir(demo, "/api/poster/demo?d=neon")).status).toBe(404);
    expect((await pedir(demo, "/api/poster/demo")).status).toBe(404);
    const r = await pedir(demo, `/api/poster/demo?d=pop&p=x&i=__proto__&s=9e9&n=${encodeURIComponent('"/><script>x</script>'.repeat(9))}`);
    expect(r.status).toBe(200);
  });
});

describe("el escaparate de la web", () => {
  it("cualquier diseño, entero y sin nombre de cliente; lo demás, 404", async () => {
    const r = await pedir(escaparate, "/api/poster/escaparate?d=neon");
    expect(r.status).toBe(200);
    expect(await sharp(Buffer.from(await r.arrayBuffer())).metadata()).toMatchObject({ format: "webp", width: 636, height: 896 });
    expect((await pedir(escaparate, "/api/poster/escaparate?d=toString")).status).toBe(404);
  });
  it("«a medida» abre WhatsApp con la frase empezada", () => {
    expect(decodeURIComponent(enlaceAMedida("Bar Ñ"))).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hola, soy de Bar Ñ\. Quiero una tarjeta hecha a medida/);
    expect(decodeURIComponent(enlaceAMedida())).toContain("Hola. Quiero");
  });
});

describe("a medida va incluida en Pro", () => {
  const lineas = (o) => Object.fromEntries(PLANES.map((p) => [p.id, incluyeDe(p, o)]));
  it("solo en Pro, y solo donde se ofrece", () => {
    const con = lineas({ aMedida: true }), sin = lineas({ aMedida: false });
    expect(con.pro).toContain(A_MEDIDA);
    expect(con.pro.filter((l) => l !== A_MEDIDA)).toEqual(sin.pro);
    expect([con.gratis, con.basico]).toEqual([sin.gratis, sin.basico]);
    expect(JSON.stringify(sin)).not.toMatch(/medida/);
  });
  it("quien la pide dice de qué plan viene", () => {
    expect(decodeURIComponent(enlaceAMedida("Bar Ñ", "pro"))).toContain("soy de Bar Ñ (plan Pro).");
    expect(decodeURIComponent(enlaceAMedida("Bar Ñ", "plus"))).toContain("soy de Bar Ñ. Quiero");
  });
  // Lo que se promete tiene que salir en todas partes a la vez, o en ninguna: las condiciones remiten a la web.
  it.each([["production", "", false], ["production", "1", true], ["preview", "", true]])("%s con ESPECIALES=«%s»: preguntas, precios y ayuda lo cuentan: %s", async (entorno, llave, sale) => {
    vi.stubEnv("VERCEL_ENV", entorno);
    vi.stubEnv("ESPECIALES", llave);
    vi.resetModules();
    const [{ PREGUNTAS }, { PRECIOS }, ayuda] = await Promise.all([import("@/app/home/seo"), import("@/app/home/alternativas"), import("@/app/home/ayuda")]);
    expect(PREGUNTAS.some((p) => /plan Pro va incluida/.test(p.respuesta))).toBe(sale);
    expect(JSON.stringify(PRECIOS).includes(A_MEDIDA)).toBe(sale);
    const texto = JSON.stringify(ayuda);
    expect(texto.includes("Premios, Estilo, Color")).toBe(sale);
    expect(texto.includes("Premios, Puntos, Color")).toBe(!sale);
  });
  // «Te la diseñamos y te la montamos» (31-12-2026): la página, sus enlaces y lo que leen los asistentes van juntos.
  it.each([["production", "", false], ["production", "1", true]])("%s con ESPECIALES=«%s»: la página del diseño, sus enlaces y llms.txt: %s", async (entorno, llave, sale) => {
    vi.stubEnv("VERCEL_ENV", entorno);
    vi.stubEnv("ESPECIALES", llave);
    vi.resetModules();
    const [paginas, { PRECIOS }, { AYUDA }, { textoLlms, PREGUNTAS }] = await Promise.all([
      import("@/app/home/paginas"), import("@/app/home/alternativas"), import("@/app/home/ayuda"), import("@/app/home/seo"),
    ]);
    const ruta = "/home/tarjeta-fidelizacion-a-medida", llms = textoLlms();
    expect(paginas.PAGINAS.some((p) => `/home/${p.slug}` === ruta)).toBe(sale);
    for (const donde of [PRECIOS, AYUDA, paginas.PAGINAS.filter((p) => `/home/${p.slug}` !== ruta)]) expect(JSON.stringify(donde).includes(ruta)).toBe(sale);
    expect(llms.includes(ruta)).toBe(sale);
    for (const e of ESPECIALES) expect(llms.includes(e.nombre), e.nombre).toBe(sale);
    // Ir a la tienda no depende de las especiales, y siempre se dice dónde: un plan de pago se contrata desde cualquier ciudad.
    expect(llms).toMatch(/en Valencia, vamos a la tienda/);
    expect(PREGUNTAS.find((p) => /Venís a la tienda/.test(p.pregunta)).respuesta).toMatch(/Valencia.*otra ciudad/);
  });
  it("la página enseña las cinco especiales, con su nombre", async () => {
    const { paginaPorSlug } = await import("@/app/home/paginas");
    const { bloques } = paginaPorSlug("tarjeta-fidelizacion-a-medida");
    expect(bloques.find((b) => b.tarjetas).tarjetas.map((t) => t.d)).toEqual(ESPECIALES.map((e) => e.id));
    expect(bloques.filter((b) => b.lista)[0].lista.map((l) => l.split(":")[0])).toEqual(ESPECIALES.map((e) => e.nombre));
  });
});

describe("cada cosa con su llave", () => {
  const cartilla = { tipo: "sellos", tema: {} }, saldo = { tipo: "saldo", tema: {} };
  it("en producción nada; con ESPECIALES, solo cómo se ve; con TIPOS_NUEVOS, todo", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const estado = () => [especialesActivos(), tiposNuevosActivos(), conEspeciales(cartilla), conTiposNuevos(cartilla)];
    expect(estado()).toEqual([false, false, false, false]);
    expect([(await pedir(demo, "/api/poster/demo?d=pop")).status, (await pedir(escaparate, "/api/poster/escaparate?d=neon")).status]).toEqual([404, 404]);
    vi.stubEnv("ESPECIALES", "1");
    expect(estado()).toEqual([true, false, true, false]);
    vi.stubEnv("ESPECIALES", "");
    vi.stubEnv("TIPOS_NUEVOS", "1");
    expect(estado()).toEqual([true, true, true, true]);
  });
  it("lo que una tienda ya lleva se puede seguir cambiando en todas partes", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect([conEspeciales({ ...cartilla, poster: { diseno: "pop", paleta: null } }), conEspeciales(saldo), conTiposNuevos(saldo)]).toEqual([true, true, true]);
  });
});
