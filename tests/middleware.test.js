import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import path from "node:path";
import { config } from "@/middleware";
import { reglaDeRuta } from "@/lib/acceso";
import { esRutaWeb } from "@/lib/url";

// El middleware se salta lo que no lo necesita (config.matcher). Aquí, que lo que se salta sea
// público de verdad: una ruta protegida fuera del matcher quedaría abierta sin que nada fallara.
const pasaPorElMiddleware = (ruta) => config.matcher.some((m) => new RegExp(`^${m}$`).test(ruta));
const METODOS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

/** Todas las rutas de app/api, con un valor cualquiera en cada [parámetro]. */
function rutasDeApi(dir = path.join(process.cwd(), "src/app/api"), base = "/api") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    if (d.isDirectory()) return rutasDeApi(path.join(dir, d.name), `${base}/${d.name.replace(/^\[.*\]$/, "x1")}`);
    return d.name === "route.js" ? [base] : [];
  });
}

describe("lo que se salta el middleware", () => {
  const rutas = rutasDeApi();

  it("ninguna API protegida, con ningún método", () => {
    expect(rutas.length).toBeGreaterThan(60);
    const fuera = rutas.filter((r) => !pasaPorElMiddleware(r));
    expect(fuera.length).toBeGreaterThan(8);
    for (const ruta of fuera) {
      for (const metodo of METODOS) {
        expect([ruta, metodo, reglaDeRuta(ruta, new URLSearchParams(), metodo).tipo]).toEqual([ruta, metodo, "publica"]);
      }
      // La otra cosa que hace: llevar la web pública a su dirección.
      expect([ruta, esRutaWeb(ruta)]).toEqual([ruta, false]);
    }
  });

  it("las pantallas del personal y las API con sesión pasan por él", () => {
    for (const ruta of [
      "/", "/home", "/login", "/admin", "/admin/nube", "/nube", "/nube/caja", "/nube/manager", "/w/abc", "/p/abc",
      "/api/poster/previa", "/api/logo", "/api/fondo", "/api/accion", "/api/crm", "/api/admin/negocios", "/api/admin/disenos/imagen",
      "/api/negocio", "/api/push", "/api/tapx", "/api/webs", "/api/tarjetas", "/api/google/otra", "/api/stripe/otra", "/api/clientes",
    ]) expect([ruta, pasaPorElMiddleware(ruta)]).toEqual([ruta, true]);
  });

  it("lo que baja un teléfono no lo espera", () => {
    for (const ruta of [
      "/api/tap", "/api/pase/abc", "/api/wallet/v1/passes/pass.x/abc", "/api/imagen/banda", "/api/poster/escaparate",
      "/api/poster/abc/google", "/api/tarjeta/abc", "/api/manifest", "/api/cron/avisos", "/_next/static/x.js",
    ]) expect([ruta, pasaPorElMiddleware(ruta)]).toEqual([ruta, false]);
  });
});
