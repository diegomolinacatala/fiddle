import { describe, it, expect } from "vitest";
import { PAGINAS, paginaPorSlug, nombreCorto } from "@/app/home/paginas";
import { ARTICULOS } from "@/app/home/blog/articulos";
import { reglaDeRuta } from "@/lib/acceso";
import { esRutaWeb } from "@/lib/url";
import sitemap from "@/app/sitemap";
import { textoLlms } from "@/app/home/seo";

const texto = (p) => p.bloques.flatMap((b) => [b.h2, b.p, ...(b.lista || []), ...(b.pasos || [])]).filter(Boolean).join(" ");

describe("páginas por ciudad y negocio (/home/<slug>)", () => {
  it("slugs únicos, que no pisan las carpetas de /home", () => {
    const slugs = PAGINAS.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9-]+$/);
      expect(["tarjeta", "guia", "blog"]).not.toContain(s);
    }
    expect(paginaPorSlug("no-existe")).toBe(null);
    expect(nombreCorto(paginaPorSlug("tarjeta-fidelizacion-cafeterias-valencia"))).toBe("Valencia");
    expect(nombreCorto(paginaPorSlug("tarjeta-fidelizacion-panaderias"))).toBe("Panaderías");
  });

  it("cada una con contenido propio, sin «sello» y con enlaces que existen", () => {
    const rutas = new Set(["/home", "/home/tarjeta", "/home/guia", "/home/blog", "/alta", ...ARTICULOS.map((a) => `/home/blog/${a.slug}`)]);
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
