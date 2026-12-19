import { describe, it, expect } from "vitest";
import { leerRef, refDeParametros, origenDe, esRobot, leerEvento, leerRuta, resumenWeb, leerRefRecordado, textoRefRecordado, DIAS_REF, lugarDe } from "@/lib/analitica";
import { reglaDeRuta } from "@/lib/acceso";
import { urlWeb, esRutaWeb, WEB_PRODUCCION } from "@/lib/url";
import { PREGUNTAS } from "@/app/home/seo";
import { textoLlms, datosEstructurados } from "@/app/home/seo";
import { PLANES } from "@/app/home/datos";

describe("el ref recordado en el dispositivo", () => {
  it("vale DIAS_REF días y luego se olvida", () => {
    const ahora = Date.parse("2026-12-10T10:00:00Z");
    const texto = textoRefRecordado("ig-reel-3", ahora);
    expect(leerRefRecordado(texto, ahora + 86_400_000)).toBe("ig-reel-3");
    expect(leerRefRecordado(texto, ahora + DIAS_REF * 86_400_000 + 1)).toBe(null);
  });
  it("lo roto o vacío no es un ref", () => {
    expect(leerRefRecordado(null)).toBe(null);
    expect(leerRefRecordado("{")).toBe(null);
    expect(leerRefRecordado(JSON.stringify({ ref: "<script>", hasta: Date.now() + 1000 }))).toBe("script");
  });
});

describe("la cuenta de la web (lib/analitica.js)", () => {
  it("un ref se limpia: minúsculas y sin nada raro", () => {
    expect(leerRef(" Instagram ")).toBe("instagram");
    expect(leerRef("Cartel Ruzafa")).toBe("cartel-ruzafa");
    expect(leerRef("<script>")).toBe("script");
    expect(leerRef("")).toBe(null);
    expect(leerRef(null)).toBe(null);
    expect(leerRef("x".repeat(80))).toHaveLength(40);
  });

  it("ref manda sobre utm_source", () => {
    expect(refDeParametros(new URLSearchParams("utm_source=google&ref=correo"))).toBe("correo");
    expect(refDeParametros(new URLSearchParams("utm_source=Google"))).toBe("google");
    expect(refDeParametros(new URLSearchParams(""))).toBe(null);
  });

  it("del referrer, solo el dominio, y nada si somos nosotros", () => {
    expect(origenDe("https://www.instagram.com/fiddle?x=1", "fiddle.es")).toBe("instagram.com");
    expect(origenDe("https://fiddle.es/home", "fiddle.es")).toBe(null);
    expect(origenDe("javascript:alert(1)", "fiddle.es")).toBe(null);
    expect(origenDe("", "fiddle.es")).toBe(null);
  });

  it("los robots y las vistas previas no cuentan", () => {
    expect(esRobot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(esRobot("WhatsApp/2.23")).toBe(true);
    expect(esRobot("")).toBe(true);
    expect(esRobot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe(false);
  });

  it("la ruta pierde la query y el hash (ahí van tokens)", () => {
    expect(leerRuta("/invitacion#token")).toBe("/invitacion");
    expect(leerRuta("/home?ref=x")).toBe("/home");
    expect(leerRuta("https://otra.com")).toBe(null);
  });

  it("solo entra lo que tiene forma", () => {
    expect(leerEvento({ tipo: "vista", ruta: "/home", que: "x", origen: "https://google.com/" }, "fiddle.es"))
      .toEqual({ tipo: "vista", ruta: "/home", que: null, ref: null, origen: "google.com" });
    expect(leerEvento({ tipo: "clic", ruta: "/home", que: "  Prueba   la demo " })).toMatchObject({ que: "Prueba la demo", origen: null });
    expect(leerEvento({ tipo: "clic", ruta: "/home" })).toBe(null);
    expect(leerEvento({ tipo: "meta", ruta: "/alta", que: "comprar" })).toBe(null);
    expect(leerEvento({ tipo: "meta", ruta: "/alta", que: "alta", ref: "IG" })).toMatchObject({ que: "alta", ref: "ig" });
    expect(leerEvento({ tipo: "borrar", ruta: "/" })).toBe(null);
    expect(leerEvento(null)).toBe(null);
  });

  it("el resumen: personas por día, y cada ref con sus visitas y sus altas", () => {
    const ahora = Date.parse("2026-12-01T12:00:00Z");
    const f = (creado, visitante, tipo, extra = {}) => ({ creado, visitante, tipo, ruta: "/home", movil: false, ...extra });
    const filas = [
      f("2026-12-01T09:00:00Z", "a", "vista", { ref: "ig" }),
      f("2026-12-01T09:01:00Z", "a", "vista", { ref: "ig" }),
      f("2026-12-01T09:02:00Z", "a", "clic", { que: "Prueba la demo", ref: "ig" }),
      f("2026-12-01T09:05:00Z", "a", "meta", { que: "alta", ruta: "/alta", ref: "ig" }),
      f("2026-12-01T10:00:00Z", "b", "vista", { movil: true, origen: "google.com" }),
      f("2026-11-30T10:00:00Z", "a2", "vista", { ref: "ig" }),
      f("2026-10-01T10:00:00Z", "viejo", "vista"),
    ];
    const r = resumenWeb(filas, { dias: 7, ahora });
    expect(r.visitas).toBe(3); // a y b hoy, a2 ayer
    expect(r.vistas).toBe(4);
    expect(r.altas).toBe(1);
    expect(r.porDia.at(-1)).toEqual({ dia: "2026-12-01", vistas: 3, visitantes: 2 });
    expect(r.refs).toEqual([{ ref: "ig", visitas: 2, altas: 1, interesados: 0 }]);
    expect(r.clics).toEqual([{ nombre: "Prueba la demo", n: 1 }]);
    expect(r.origenes).toEqual([{ nombre: "google.com", n: 1 }]);
    expect(r.pasos).toEqual([]);
  });

  it("la demo, paso a paso: una persona por día y en el orden de los pasos", () => {
    const ahora = Date.parse("2026-12-01T12:00:00Z");
    const p = (visitante, que) => ({ creado: "2026-12-01T10:00:00Z", visitante, tipo: "paso", ruta: "/home/tarjeta", que });
    const r = resumenWeb([
      p("a", "1. Tu cafetería"), p("a", "1. Tu cafetería"), p("b", "1. Tu cafetería"), p("c", "1. Tu cafetería"),
      p("a", "10. Precios"), p("a", "2. Premios"), p("b", "2. Premios"),
    ], { dias: 7, ahora });
    expect(r.pasos).toEqual([{ nombre: "1. Tu cafetería", n: 3 }, { nombre: "2. Premios", n: 2 }, { nombre: "10. Precios", n: 1 }]);
    expect(leerEvento({ tipo: "paso", ruta: "/home/tarjeta" })).toBe(null);
  });
});

describe("la dirección de la web", () => {
  it("en producción, www.fiddle.es; fuera, la del entorno", () => {
    const antes = { ...process.env };
    try {
      process.env.VERCEL_ENV = "production";
      delete process.env.WEB_URL;
      expect(urlWeb()).toBe(WEB_PRODUCCION);
      process.env.VERCEL_ENV = "preview";
      process.env.APP_URL = "https://dev.example.com/";
      expect(urlWeb()).toBe("https://dev.example.com");
    } finally {
      process.env = antes;
    }
  });

  it("solo la web pública salta a www: la caja, los pases y las tiendas, no", () => {
    for (const r of ["/home", "/home/tarjeta", "/home/guia", "/alta", "/privacidad", "/condiciones", "/llms.txt", "/sitemap.xml", "/robots.txt"]) expect(esRutaWeb(r), r).toBe(true);
    for (const r of ["/", "/login", "/admin", "/p/abc", "/w/abc", "/api/tap", "/api/pase/abc", "/delicanteria", "/delicanteria/caja"]) expect(esRutaWeb(r), r).toBe(false);
  });

  it("cada pregunta sale en la FAQ de Google y en llms.txt", () => {
    const faq = datosEstructurados()["@graph"].find((n) => n["@type"] === "FAQPage");
    expect(faq.mainEntity).toHaveLength(PREGUNTAS.length);
    for (const { pregunta } of PREGUNTAS) expect(textoLlms()).toContain(`### ${pregunta}`);
    // En pantalla no se dice «sello» (CLAUDE.md).
    expect(JSON.stringify(PREGUNTAS)).not.toMatch(/sello/i);
  });
});

describe("lo público de la web", () => {
  it("la cuenta, el píxel, robots, sitemap y llms.txt pasan sin sesión", () => {
    for (const ruta of ["/api/web", "/api/abierto/abc.gif", "/api/ir/abc", "/home/guia", "/robots.txt", "/sitemap.xml", "/llms.txt"]) {
      expect(reglaDeRuta(ruta, new URLSearchParams()).tipo, ruta).toBe("publica");
    }
    expect(reglaDeRuta("/api/admin/web", new URLSearchParams()).tipo).toBe("admin");
    expect(reglaDeRuta("/api/admin/correos", new URLSearchParams()).tipo).toBe("admin");
  });

  it("llms.txt y los datos estructurados dicen los precios de datos.js", () => {
    const pro = PLANES.find((p) => p.id === "pro");
    expect(textoLlms()).toContain(`${pro.precio} € al mes`);
    const ofertas = datosEstructurados()["@graph"][1].offers;
    expect(ofertas).toHaveLength(PLANES.length);
    expect(ofertas.find((o) => o.name === `Plan ${pro.nombre}`).price).toBe(String(pro.precio));
    for (const p of PLANES) expect(textoLlms()).toContain(`- ${p.nombre}:`);
  });
});

describe("lugarDe (país por las cabeceras de Vercel)", () => {
  const cab = (o) => new Headers(o);
  it("lee país y región, y nada más", () => {
    expect(lugarDe(cab({ "x-vercel-ip-country": "es", "x-vercel-ip-country-region": "vc" }))).toEqual({ pais: "ES", region: "VC" });
    expect(lugarDe(cab({}))).toEqual({ pais: null, region: null });
    expect(lugarDe(cab({ "x-vercel-ip-country": "<x>", "x-vercel-ip-country-region": "VC" }))).toEqual({ pais: null, region: null });
  });
  it("el resumen cuenta personas por país, España por región", () => {
    const ahora = Date.parse("2026-12-11T10:00:00Z");
    const f = (visitante, pais, region) => ({ tipo: "vista", ruta: "/home", visitante, pais, region, creado: "2026-12-11T09:00:00Z" });
    const r = resumenWeb([f("a", "ES", "VC"), f("a", "ES", "VC"), f("b", "MX", "CMX"), f("c", null, null)], { ahora });
    expect(r.paises.map((p) => p.n)).toEqual([1, 1]);
    expect(r.paises.some((p) => p.nombre.includes("VC"))).toBe(true);
  });
});
