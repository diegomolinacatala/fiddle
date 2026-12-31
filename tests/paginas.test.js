import { describe, it, expect } from "vitest";
import { PAGINAS, paginaPorSlug, nombreCorto } from "@/app/home/paginas";
import { ARTICULOS } from "@/app/home/blog/articulos";
import { reglaDeRuta } from "@/lib/acceso";
import { esRutaWeb } from "@/lib/url";
import sitemap from "@/app/sitemap";
import { textoLlms } from "@/app/home/seo";

const texto = (p) => p.bloques.flatMap((b) => [b.h2, b.p, ...(b.lista || []), ...(b.pasos || []), ...(b.tarjetas || []).map((t) => t.alt)]).filter(Boolean).join(" ");

describe("páginas por ciudad y negocio (/home/<slug>)", () => {
  it("slugs únicos, que no pisan las carpetas de /home", () => {
    const slugs = PAGINAS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9-]+$/);
      expect(["tarjeta", "guia", "blog", "ayuda"]).not.toContain(s);
    }
    expect(paginaPorSlug("no-existe")).toBe(null);
    expect(nombreCorto(paginaPorSlug("tarjeta-fidelizacion-cafeterias-valencia"))).toBe("Valencia");
    expect(nombreCorto(paginaPorSlug("tarjeta-fidelizacion-panaderias"))).toBe("Panaderías");
    expect(nombreCorto(paginaPorSlug("app-tarjetas-fidelizacion"))).toBe("App de tarjetas");
  });

  it("cada una con contenido propio, sin «sello» y con enlaces que existen", () => {
    const rutas = new Set(["/home", "/home/tarjeta", "/home/guia", "/home/blog", "/home/precios", "/alta", ...PAGINAS.map((p) => `/home/${p.slug}`), ...ARTICULOS.map((a) => `/home/blog/${a.slug}`)]);
    const textos = PAGINAS.map(texto);
    expect(new Set(textos).size).toBe(textos.length);
    PAGINAS.forEach((p, i) => {
      expect(`${p.titulo} ${p.descripcion} ${textos[i]}`, p.slug).not.toMatch(/sell(o|os|ar)\b/i);
      expect(p.descripcion.length).toBeLessThanOrEqual(200);
      for (const [, r] of textos[i].matchAll(/\]\((\/[^)\s#]*)/g)) expect(rutas.has(r), `${p.slug} → ${r}`).toBe(true);
    });
  });

  it("son públicas, en www, en el sitemap y en llms.txt", () => {
    for (const p of PAGINAS) {
      expect(reglaDeRuta(`/home/${p.slug}`, new URLSearchParams()).tipo).toBe("publica");
      expect(esRutaWeb(`/home/${p.slug}`)).toBe(true);
      expect(sitemap().some((x) => x.url.endsWith(`/home/${p.slug}`))).toBe(true);
      expect(textoLlms()).toContain(p.titulo);
    }
  });
});

// El 31-12-2026 «Probar la demo» salía verde sobre verde en la guía, el blog y todas estas páginas.
it("el botón de las guías se lee: su texto es el claro de los demás botones, no otro verde", async () => {
  const { cssGuia } = await import("@/app/home/estiloArticulo");
  expect(cssGuia.match(/\.guia-boton\{[^}]*?[;{]color:([^ ;]+)/)[1]).toBe("var(--claro)");
});

describe("precios y «alternativa a…» (/home/<slug>, alternativas.js)", async () => {
  const { ALTERNATIVAS, PRECIOS } = await import("@/app/home/alternativas");
  const todas = [PRECIOS, ...ALTERNATIVAS];

  it("slugs únicos y que no chocan con las de ciudad y negocio", () => {
    const slugs = [...PAGINAS, ...todas].map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(["tarjeta", "guia", "blog", "ayuda"]).not.toContain(s);
  });

  it("cada comparativa dice de dónde salen los datos y cuándo, y Fiddle va primero", () => {
    for (const p of ALTERNATIVAS) {
      const fuente = p.bloques.find((b) => b.fuente);
      expect(p.comprobado, p.slug).toMatch(/ de 20\d\d$/);
      expect(fuente?.fuente, p.slug).toContain(p.comprobado);
      const tabla = p.bloques.find((b) => b.tabla).tabla;
      if (p.slug !== "alternativas") expect(tabla.cabecera[1]).toBe("Fiddle");
      else expect(tabla.filas[0][0]).toBe("Fiddle");
      for (const fila of tabla.filas) expect(fila.every((c) => typeof c === "string" && c.length > 0), p.slug).toBe(true);
    }
  });

  it("sin «sello», con enlaces que existen, públicas, en el sitemap y en llms.txt", () => {
    const rutas = new Set(["/home", "/home/tarjeta", "/home/guia", "/home/blog", "/alta", ...PAGINAS.map((p) => `/home/${p.slug}`), ...ARTICULOS.map((a) => `/home/blog/${a.slug}`), ...todas.map((p) => `/home/${p.slug}`)]);
    const textos = todas.map(texto);
    expect(new Set(textos).size).toBe(textos.length);
    todas.forEach((p, i) => {
      const tablas = p.bloques.filter((b) => b.tabla).flatMap((b) => [...b.tabla.cabecera, ...b.tabla.filas.flat()]).join(" ");
      expect(`${p.titulo} ${p.descripcion} ${textos[i]} ${tablas}`, p.slug).not.toMatch(/sell(o|os|ar)\b/i);
      expect(p.descripcion.length).toBeLessThanOrEqual(200);
      for (const [, r] of textos[i].matchAll(/\]\((\/[^)\s#]*)/g)) expect(rutas.has(r), `${p.slug} → ${r}`).toBe(true);
      expect(reglaDeRuta(`/home/${p.slug}`, new URLSearchParams()).tipo).toBe("publica");
      expect(sitemap().some((x) => x.url.endsWith(`/home/${p.slug}`))).toBe(true);
      expect(textoLlms()).toContain(p.titulo);
    });
  });
});

// El 30-12-2026 el modo IA de Google decía que Fiddle no tiene página de precios: solo la
// enlazaba el pie de /home, y /precios daba 404.
describe("los precios se encuentran", async () => {
  const { ALTERNATIVAS } = await import("@/app/home/alternativas");
  const { PLANES } = await import("@/app/home/datos");
  const { datosDePrecios, datosEstructurados, DESCRIPCION_DEMO } = await import("@/app/home/seo");

  it("los enlaza el texto de cada página de ciudad, negocio y comparativa", () => {
    for (const p of [...PAGINAS, ...ALTERNATIVAS]) expect(texto(p), p.slug).toContain("](/home/precios)");
  });

  it("/precios lleva a la página, y ninguna tienda puede llamarse así", async () => {
    const { default: config } = await import("../next.config.mjs");
    expect(await config.redirects()).toContainEqual({ source: "/precios", destination: "/home/precios", permanent: true });
    const { RESERVADOS } = await import("@/lib/negocios");
    expect(RESERVADOS.has("precios")).toBe(true);
  });

  it("los datos para Google llevan los tres planes con su precio, los mismos en /home", async () => {
    const { offers } = datosDePrecios().mainEntity;
    expect(offers.map((o) => o.price)).toEqual(PLANES.map((p) => String(p.precio)));
    expect(datosEstructurados()["@graph"].find((x) => x["@type"] === "SoftwareApplication").offers).toEqual(offers);
  });

  it("la demo dice en su descripción lo que cuesta", () => {
    expect(DESCRIPCION_DEMO).toMatch(/Gratis hasta 50 tarjetas; sin límite, desde 29 €\/mes/);
    expect(DESCRIPCION_DEMO.length).toBeLessThanOrEqual(160);
  });
});

describe("centro de ayuda (/home/ayuda, ayuda.js)", async () => {
  const { AYUDA, GRUPOS_AYUDA, HUB_AYUDA } = await import("@/app/home/ayuda");
  const { ALTERNATIVAS, PRECIOS } = await import("@/app/home/alternativas");

  it("slugs únicos, cada página en un grupo y todas en el índice", () => {
    const slugs = AYUDA.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
    expect(GRUPOS_AYUDA.flatMap((g) => g.paginas)).toHaveLength(AYUDA.length);
  });

  it("sin «sello», con enlaces que existen, públicas, en el sitemap y en llms.txt", () => {
    const rutas = new Set([
      "/home", "/home/tarjeta", "/home/guia", "/home/blog", "/home/ayuda", "/alta", "/privacidad", "/condiciones",
      ...[PRECIOS, ...ALTERNATIVAS, ...PAGINAS].map((p) => `/home/${p.slug}`),
      ...AYUDA.map((p) => `/home/ayuda/${p.slug}`),
    ]);
    const llms = textoLlms();
    expect(llms).toContain(HUB_AYUDA.titulo);
    expect(reglaDeRuta("/home/ayuda", new URLSearchParams()).tipo).toBe("publica");
    for (const p of AYUDA) {
      const tablas = p.bloques.filter((b) => b.tabla).flatMap((b) => [...b.tabla.cabecera, ...b.tabla.filas.flat()]).join(" ");
      const todo = `${p.titulo} ${p.descripcion} ${texto(p)} ${p.bloques.map((b) => [b.aviso, b.h3].join(" ")).join(" ")} ${tablas}`;
      expect(todo, p.slug).not.toMatch(/sell(o|os|ar)\b/i);
      expect(p.descripcion.length).toBeLessThanOrEqual(200);
      for (const [, r] of texto(p).matchAll(/\]\((\/[^)\s#]*)/g)) expect(rutas.has(r), `${p.slug} → ${r}`).toBe(true);
      expect(reglaDeRuta(`/home/ayuda/${p.slug}`, new URLSearchParams()).tipo).toBe("publica");
      expect(esRutaWeb(`/home/ayuda/${p.slug}`)).toBe(true);
      expect(sitemap().some((x) => x.url.endsWith(`/home/ayuda/${p.slug}`))).toBe(true);
      expect(llms).toContain(p.titulo);
    }
  });
});
