import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

// Como lo lee Google: de todas las reglas que casan con la ruta gana la más larga y, a igual
// largo, la que deja pasar. «*» es cualquier cosa y sin «$» vale con que empiece así.
const casa = (regla, ruta) => new RegExp(`^${regla.split("*").map((t) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}`).test(ruta);
function seRastrea(ruta) {
  const { allow, disallow } = robots().rules[0];
  const largo = (reglas) => Math.max(-1, ...[reglas].flat().filter((r) => casa(r, ruta)).map((r) => r.length));
  return largo(allow || []) >= largo(disallow || []);
}

describe("robots.txt", () => {
  beforeEach(() => vi.stubEnv("VERCEL_ENV", "production"));
  afterEach(() => vi.unstubAllEnvs());

  it("nada del sitemap queda tapado (/home/ayuda/avisos lo estuvo por «/*/avisos»)", () => {
    const rutas = sitemap().map((x) => new URL(x.url).pathname);
    expect(rutas).toContain("/home/ayuda/avisos");
    expect(rutas.filter((r) => !seRastrea(r))).toEqual([]);
  });

  it("las imágenes que enseña la web se pueden ver", () => {
    for (const r of ["/api/poster/escaparate?d=lacre&v=1", "/api/imagen/logo", "/marcas/fiddle-og.png"]) expect(seRastrea(r), r).toBe(true);
  });

  it("lo del personal y lo de cada cliente sigue tapado", () => {
    for (const r of ["/admin", "/login", "/p/abc", "/w/abc", "/invitacion", "/api/crm", "/api/poster/otra", "/delicanteria/caja", "/delicanteria/manager", "/delicanteria/crm", "/delicanteria/avisos", "/delicanteria/plantilla", "/delicanteria/ajustes"]) {
      expect(seRastrea(r), r).toBe(false);
    }
  });

  it("fuera de producción no se rastrea nada", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(seRastrea("/home")).toBe(false);
  });
});

// Se mira el código y no el metadata: vitest no lee el JSX de las páginas.
describe("al compartir un enlace de la web sale una imagen", () => {
  it("toda página de /home o /alta que pone su openGraph lleva la suya (Next no mezcla la del layout)", () => {
    const ficheros = ["src/app/home", "src/app/alta"].flatMap((d) => readdirSync(d, { recursive: true }).map((f) => join(d, String(f))))
      .filter((f) => /(page|layout)\.js$/.test(f) && readFileSync(f, "utf8").includes("openGraph:"));
    expect(ficheros.length).toBeGreaterThanOrEqual(8);
    expect(ficheros.filter((f) => !/images: \[.*IMAGEN_COMPARTIR/.test(readFileSync(f, "utf8")))).toEqual([]);
  });
});
