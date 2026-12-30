import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ARTICULOS, articuloPorSlug, textoDe, minutosDe, fechaLarga } from "@/app/home/blog/articulos";
import { reglaDeRuta } from "@/lib/acceso";
import { esRutaWeb } from "@/lib/url";
import { textoLlms } from "@/app/home/seo";
import sitemap from "@/app/sitemap";
import { PLANES } from "@/app/home/datos";

describe("el blog (/home/blog)", () => {
  it("cada artículo tiene slug único, título, descripción, fecha y bloques", () => {
    const slugs = ARTICULOS.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const a of ARTICULOS) {
      expect(a.slug).toMatch(/^[a-z0-9-]+$/);
      expect(a.titulo.length).toBeGreaterThan(10);
      expect(a.descripcion.length).toBeLessThanOrEqual(200);
      expect(a.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(a.bloques.length).toBeGreaterThan(3);
      expect(minutosDe(a)).toBeGreaterThanOrEqual(1);
    }
    expect(articuloPorSlug("no-existe")).toBe(null);
    expect(fechaLarga("2026-12-03")).toBe("3 de diciembre de 2026");
  });

  it("en pantalla no se dice «sello» (CLAUDE.md)", () => {
    for (const a of ARTICULOS) expect(`${a.titulo} ${a.descripcion} ${textoDe(a)}`, a.slug).not.toMatch(/sell(o|os|ar)\b/i);
  });

  it("los enlaces internos de los artículos van a páginas que existen", () => {
    const rutas = new Set(["/home", "/home/tarjeta", "/home/guia", "/home/blog", "/home/precios", "/alta", ...ARTICULOS.map((a) => `/home/blog/${a.slug}`)]);
    for (const a of ARTICULOS) {
      for (const [, ruta] of textoDe(a).matchAll(/\]\((\/[^)\s#]*)/g)) expect(rutas.has(ruta), `${a.slug} → ${ruta}`).toBe(true);
    }
  });

  it("la comparativa lleva los precios de Fiddle de datos.js y dice que es nuestra", () => {
    const c = articuloPorSlug("mejores-apps-tarjeta-fidelizacion-cafeterias");
    const texto = textoDe(c);
    for (const p of PLANES.filter((x) => x.precio)) expect(texto).toContain(`${p.precio} €/mes`);
    expect(c.bloques[0].aviso).toMatch(/publicado por Fiddle/);
  });

  it("es pública, está en www y sale en el sitemap y en llms.txt", () => {
    for (const r of ["/home/blog", `/home/blog/${ARTICULOS[0].slug}`]) {
      expect(reglaDeRuta(r, new URLSearchParams()).tipo, r).toBe("publica");
      expect(esRutaWeb(r), r).toBe(true);
    }
    const urls = sitemap().map((x) => x.url);
    for (const a of ARTICULOS) {
      expect(urls.some((u) => u.endsWith(`/home/blog/${a.slug}`))).toBe(true);
      expect(textoLlms()).toContain(a.titulo);
    }
  });

  it("las imágenes (portada y bloques) existen en public/marcas/blog y llevan texto alternativo", () => {
    for (const a of ARTICULOS) {
      const imagenes = [a.portada, ...a.bloques.map((b) => b.imagen)].filter(Boolean);
      for (const img of imagenes) {
        for (const src of [img.src, img.og].filter(Boolean)) {
          expect(src, a.slug).toMatch(/^\/marcas\/blog\//);
          expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
        }
        expect(img.alt.length, img.src).toBeGreaterThan(10);
        expect(img.ancho > 0 && img.alto > 0, img.src).toBe(true);
      }
    }
  });
});
