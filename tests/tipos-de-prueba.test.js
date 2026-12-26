import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { generar } from "@/lib/datosDePrueba";
import { generarMuestras, enlacesDeMuestras, disenoDeMuestra, serialDeMuestra, serialDeDiseno, slugDeMuestra, EJEMPLOS, MAX_DISENOS } from "@/lib/tiposDePrueba";
import { TIPOS, CLAVES_TIPOS, contexto, debeDePrograma, estadoDePrograma, EVENTOS_DE_TIPOS } from "@/lib/tipos/motor";
import { CONCEPTOS } from "@/lib/tipos/contrato";
import { componerNegocio, esSlug } from "@/lib/negocios";
import { catalogoDeDisenos } from "@/lib/poster/catalogo";
import { slugDeTiendaLibre } from "@/lib/auth";
import { tramosDe, relojLocal } from "@/lib/horario";

const ahora = Date.parse("2026-12-21T17:00:00Z");
const m = generarMuestras(ahora);

describe("las tiendas de muestra", () => {
  it("igual en cada arranque, nada en el futuro y sin pisar a las tiendas de prueba de siempre", () => {
    expect(generarMuestras(ahora)).toEqual(m);
    for (const x of [...m.eventos, ...m.movimientos]) expect(Date.parse(x.ts)).toBeLessThanOrEqual(ahora);
    const antes = generar(ahora);
    for (const s of Object.keys(m.clientes)) expect(antes.clientes[s]).toBeUndefined();
    for (const s of Object.keys(m.negocios)) expect(antes.negocios[s]).toBeUndefined();
    expect(new Set(Object.values(m.negocios).map((n) => n.nombre)).size).toBe(CLAVES_TIPOS.length);
  });

  it("los datos son inventados y se nota", () => {
    for (const { config } of Object.values(m.negocios)) expect(config.contacto).toEqual({ telefono: "600 000 000", web: "https://example.com" });
  });
});

describe.each(CLAVES_TIPOS)("la muestra de %s", (tipo) => {
  const slug = slugDeMuestra(tipo), negocio = componerNegocio(slug, m.negocios[slug]), ctx = contexto(negocio, ahora);
  const clientes = Object.values(m.clientes).filter((c) => c.negocio === slug);
  const suyos = (lista, c) => lista.filter((x) => x.serial === c.serial);

  it("es una tienda completa, en Pro, con horario, y se puede entrar en ella", () => {
    expect(esSlug(slug)).toBe(true);
    expect(slugDeTiendaLibre(slug)).toBe(true);
    expect(negocio).toMatchObject({ tipo, plan: "pro" });
    expect(negocio.programa).toEqual(TIPOS[tipo].normalizar(negocio.programa));
    expect(negocio.horario.semana.filter(Boolean).length).toBeGreaterThan(4);
    expect(negocio.contacto.telefono).toBe("600 000 000");
  });

  it("un cliente por estado y uno por diseño, con serial fijo y códigos distintos", () => {
    const ejemplos = TIPOS[tipo].ejemplos(negocio.programa, ctx);
    for (let k = 1; k <= EJEMPLOS; k++) {
      const c = m.clientes[serialDeMuestra(tipo, k)], e = ejemplos[(k - 1) % ejemplos.length];
      expect(c.nombre).toContain(e.nombre);
      expect(estadoDePrograma(c, negocio, ctx)).toEqual(TIPOS[tipo].alDia(e.estado, negocio.programa, ctx));
    }
    for (let i = 0; i < MAX_DISENOS; i++) {
      expect(estadoDePrograma(m.clientes[serialDeDiseno(tipo, i)], negocio, ctx)).toEqual(TIPOS[tipo].alDia(ejemplos[0].estado, negocio.programa, ctx));
    }
    expect(new Set(clientes.map((c) => c.codigo)).size).toBe(clientes.length);
    for (const c of clientes) { expect(c.serial).toMatch(/^00000000-0000-4000-8000-\d{12}$/); expect(c.auth_token.length).toBeGreaterThanOrEqual(16); }
  });

  it("el libro suma lo que lleva cada tarjeta", () => {
    const seGastan = m.movimientos.some((x) => x.negocio === slug && x.concepto !== "caducidad" && x.unidades < 0);
    for (const c of clientes) {
      const libro = suyos(m.movimientos, c);
      for (const x of libro) expect(CONCEPTOS).toHaveProperty(x.concepto);
      const suma = (k) => libro.reduce((s, x) => s + x[k], 0), debe = debeDePrograma(c, negocio, ctx);
      expect(suma("centimos"), c.nombre).toBe(debe.centimos);
      // Un bono se gasta de uno en uno; la cuota de un socio solo dice que la pagó.
      if (seGastan) expect(suma("unidades"), c.nombre).toBe(debe.unidades);
      else if (debe.unidades) expect(suma("unidades"), c.nombre).toBeGreaterThan(0);
      expect(suma("cobrado")).toBeGreaterThanOrEqual(0);
    }
    expect(m.movimientos.every((x, i) => x.id === i + 1 && (!i || x.ts >= m.movimientos[i - 1].ts))).toBe(true);
  });

  it("Clientes y Actividad tienen con qué: visitas dentro del horario y la ficha cuadra con ellas", () => {
    const visitas = m.eventos.filter((e) => e.negocio === slug && e.tipo !== "alta");
    expect(visitas.length).toBeGreaterThan(60);
    for (const e of visitas) {
      expect(EVENTOS_DE_TIPOS).toContain(e.tipo);
      expect(e.mensaje).toBeTruthy();
      expect(e.mensaje).not.toMatch(/undefined|NaN|\bsellos?\b/i);
      const { fecha, minutos } = relojLocal(Date.parse(e.ts), negocio.horario.zona);
      expect(tramosDe(negocio.horario, fecha).some((t) => minutos >= t.abre && minutos <= t.cierra), e.ts).toBe(true);
    }
    for (const c of clientes) {
      const suyas = suyos(visitas, c);
      expect(c.visitas).toBeLessThanOrEqual(suyas.length);
      if (c.visitas) expect(suyas.some((e) => e.ts === c.ultima_visita)).toBe(true);
      expect(c.creado <= (suyas[0]?.ts ?? c.creado)).toBe(true);
    }
    // Con una costumbre que medir. Una tarjeta regalo (`suelta`) se gasta en dos o tres veces y se acabó.
    expect(clientes.filter((c) => c.visitas > 2).length).toBeGreaterThan(TIPOS[tipo].suelta ? 3 : 15);
  });
});

describe("instaladas en un iPhone", () => {
  let dir;
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "muestras-")); vi.stubEnv("DATA_DIR", dir); vi.stubEnv("DATOS_DE_PRUEBA", "1"); });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  it("el store las lee, y dos diseños en el mismo iPhone siguen siendo dos tarjetas", async () => {
    const store = await import("@/lib/store");
    const { unificarTarjeta } = await import("@/lib/unaTarjeta");
    const tipo = CLAVES_TIPOS.find((t) => TIPOS[t].dinero && !TIPOS[t].suelta), slug = slugDeMuestra(tipo), [a, b] = [0, 1].map((i) => serialDeDiseno(tipo, i));
    expect((await store.getNegocio(slug)).programa).toBeTruthy();
    expect((await store.movimientosDeNegocio(slug)).length).toBeGreaterThan(10);
    const antes = await store.getCliente(a);
    for (const serial of [a, b]) {
      await store.registrarPase({ dispositivo: "iphone-de-prueba", pushToken: "ab".repeat(16), passType: "pass.x", serial, negocio: slug });
      expect(await unificarTarjeta(store, { dispositivo: "iphone-de-prueba", negocio: slug, serial })).toEqual({ fusionada: null });
    }
    expect(await store.getCliente(a)).toMatchObject({ fusionado_en: null, programa: antes.programa });
  });

  it("nada de esto existe sin los datos de prueba, ni en producción", async () => {
    const { semillaDe } = await import("@/lib/datosDePrueba");
    expect(Object.keys(semillaDe("negocios"))).toContain(slugDeMuestra(CLAVES_TIPOS[0]));
    vi.stubEnv("VERCEL_ENV", "production");
    for (const x of ["negocios", "clientes", "movimientos"]) expect(semillaDe(x)).toBeUndefined();
  });
});

describe("lo que leen las páginas de /muestras y cómo se entra en sus tiendas", () => {
  let dir;
  beforeEach(() => { dir = mkdtempSync(path.join(tmpdir(), "muestras-")); vi.stubEnv("DATA_DIR", dir); vi.stubEnv("DATOS_DE_PRUEBA", "1"); });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  it("en producción, o sin datos de prueba, no existen", async () => {
    const { soloEnPruebas } = await import("@/app/muestras/datos");
    expect(() => soloEnPruebas()).not.toThrow();
    vi.stubEnv("VERCEL_ENV", "production");
    expect(() => soloEnPruebas()).toThrow(/404/);
    vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("DATOS_DE_PRUEBA", "");
    expect(() => soloEnPruebas()).toThrow(/404/);
  });

  it("de cada tarjeta sale lo que pinta Wallet y nunca el nombre del cliente", async () => {
    const { caraDe, tiendaDeMuestra } = await import("@/app/muestras/datos");
    const { getCliente } = await import("@/lib/store");
    for (const tipo of CLAVES_TIPOS) {
      const negocio = await tiendaDeMuestra(tipo);
      const cara = await caraDe(negocio, tipo, 11);
      expect(Object.keys(cara).sort()).toEqual(["campos", "codigo", "colores", "qr", "serial", "version"]);
      expect(cara.campos.principales[0].value).toBeTruthy();
      expect(cara.colores.fondo).toMatch(/^#/);
      expect(JSON.stringify(cara)).not.toContain(`"${(await getCliente(cara.serial)).nombre}"`);
    }
    await expect(tiendaDeMuestra("no-existe")).rejects.toThrow(/404/);
    await expect(tiendaDeMuestra("constructor")).rejects.toThrow(/404/);
  });

  it("se entra como en las demás: su usuario en local; con AUTH_SECRET, solo con su contraseña", async () => {
    const { comprobarAcceso } = await import("@/lib/accesos");
    const slug = slugDeMuestra(CLAVES_TIPOS[0]);
    vi.stubEnv("AUTH_SECRET", "");
    expect(await comprobarAcceso(slug, slug)).toMatchObject({ negocio: slug, rol: "manager" });
    expect(await comprobarAcceso(`${slug}-caja`, `${slug}-caja`)).toMatchObject({ negocio: slug, rol: "caja" });
    vi.stubEnv("AUTH_SECRET", "un-secreto-de-prueba-bien-largo-para-el-test");
    expect(await comprobarAcceso(slug, slug)).toBeNull();
    expect(await comprobarAcceso(`${slug}-caja`, `${slug}-caja`)).toBeNull();
  });
});

describe("los enlaces", () => {
  const catalogo = () => [{ id: "uno", nombre: "Uno", paleta: "noche" }, { id: "dos", nombre: "Dos", paleta: "dia" }];
  it("la galería de cada tipo y un pase con serial propio por diseño", () => {
    const enlaces = enlacesDeMuestras(catalogo);
    expect(enlaces.map((e) => e.galeria)).toEqual(CLAVES_TIPOS.map((t) => `/muestras/${t}`));
    const [e] = enlaces;
    expect(e.disenos[1]).toMatchObject({ id: "dos", serial: serialDeDiseno(e.tipo, 1), pase: `/api/pase/${serialDeDiseno(e.tipo, 1)}?diseno=dos&paleta=dia` });
    const seriales = enlaces.flatMap((x) => x.disenos.map((d) => d.serial));
    expect(new Set(seriales).size).toBe(seriales.length);
  });
  it("con el catálogo de verdad, los mismos diseños y en el mismo orden que la galería", () => {
    for (const e of enlacesDeMuestras(catalogoDeDisenos)) {
      const negocio = componerNegocio(e.slug, m.negocios[e.slug]);
      const galeria = catalogoDeDisenos(e.tipo, { programa: negocio.programa, tema: negocio.tema, negocio });
      expect(e.disenos.map((d) => d.id)).toEqual(galeria.slice(0, MAX_DISENOS).map((d) => d.id));
      e.disenos.forEach((d, i) => expect(disenoDeMuestra(d.serial, catalogoDeDisenos)).toEqual({ diseno: d.id, paleta: galeria[i].paleta }));
    }
  });
  it("de una tarjeta instalada se sabe con qué diseño", () => {
    const tipo = CLAVES_TIPOS.at(-1);
    expect(disenoDeMuestra(serialDeDiseno(tipo, 1), catalogo)).toEqual({ diseno: "dos", paleta: "dia" });
    for (const s of [serialDeDiseno(tipo, 5), serialDeMuestra(tipo, 1), "00000000-0000-4000-8000-000000000101", "hola", null]) expect(disenoDeMuestra(s, catalogo)).toBeNull();
  });
});
