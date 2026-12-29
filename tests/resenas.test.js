import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { RESENA, enlaceDeResena, pideMal, resenaLegible } from "@/lib/resenas";
import { METAS, leFalta, metasDe, reglasDeMetas, validarCambioDeMetas, normalizarMetas } from "@/lib/metasAvisos";
import { variablesDesconocidas, MAX_TEXTO } from "@/lib/automatizaciones";
import { contactoEditable, enlacesDeContacto, normalizarContacto } from "@/lib/contacto";
import { camposDelPase } from "@/lib/apple/pase";
import { construirClase } from "@/lib/google/pase";

// ============================================================================
// PEDIR UNA RESEÑA EN GOOGLE (lib/resenas.js): una meta más de Avisos, una sola
// vez en la vida de cada cliente, y nunca a quien no quiere promos.
// ============================================================================

const store = await import("@/lib/store");
const motor = await import("@/lib/motorAvisos");
const automatizaciones = await import("@/app/api/automatizaciones/route.js");
const negocioRuta = await import("@/app/api/negocio/route.js");
const { firmarSesion } = await import("@/lib/auth");

const ENLACE = "https://g.page/r/CabcDEF123xyzEAI/review";

describe("el enlace: solo la ficha de un local en Google", () => {
  it.each([
    ["g.page/r/CabcDEF123xyzEAI/review", ENLACE],
    ["https://g.page/r/CabcDEF123xyzEAI", ENLACE], // sin /review abriría la ficha, no la reseña
    ["  https://g.page/r/CabcDEF123xyzEAI/review?utm=x#y ", ENLACE],
    ["https://g.page/mi-cafe/review", "https://g.page/mi-cafe/review"],
    ["https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4&x=1", "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4"],
    ["https://maps.app.goo.gl/abC123?g_st=ic", "https://maps.app.goo.gl/abC123"],
    ["https://maps.google.com/?cid=1234567890", "https://www.google.com/maps?cid=1234567890"],
    ["https://www.google.es/maps/place/Mi+Caf%C3%A9/@39.4,-0.3,17z/data=!3m1?entry=ttu", "https://www.google.es/maps/place/Mi+Caf%C3%A9/@39.4,-0.3,17z/data=!3m1"],
  ])("%s", (escrito, limpio) => expect(enlaceDeResena(escrito)).toBe(limpio));

  it.each([
    "", "hola", "https://latienda.es", "http://g.page/r/CabcDEF123xyzEAI/review", "javascript:alert(1)", "data:text/html,x",
    "https://www.google.com/url?q=https://malo.com", "https://www.google.com/search?q=mi+cafe&btnI=1", "https://www.google.com/maps/../url?q=https://malo.com",
    "https://share.google/abc123", "https://g.co/kgs/abc123", "https://goo.gl/abc123",
    "https://g.page.malo.com/r/CabcDEF123/review", "https://google.com.malo.es/maps/place/x/y", "https://malogoogle.com/maps/place/x/y",
    "https://yo@g.page/r/CabcDEF123/review", "https://g.page:8443/r/CabcDEF123/review", "https://g.page/r/a/b/review",
    "https://search.google.com/local/writereview", "https://search.google.com/local/writereview?placeid=<b>", `https://g.page/r/${"a".repeat(600)}`,
  ])("no: %s", (escrito) => expect(enlaceDeResena(escrito)).toBeNull());

  it("en el contacto se guarda limpio, y lo raro no se guarda", () => {
    expect(normalizarContacto({ resena: "g.page/r/CabcDEF123xyzEAI" })).toEqual({ contacto: { resena: ENLACE } });
    expect(normalizarContacto({ resena: "https://malo.com" }).error).toMatch(/Perfil de Empresa/);
    // Editar la tarjeta manda el contacto entero: el enlace no se pierde.
    expect(normalizarContacto(contactoEditable({ web: "https://latienda.es", resena: ENLACE })).contacto).toMatchObject({ resena: ENLACE });
  });

  it("sale tocable en la información de la tarjeta de Apple y en la de Google, para todos", async () => {
    const n = { slug: "nube", nombre: "Nube", tipo: "sellos", meta: 8, premio: "café", tema: { atras: "x", estilo: "coffee" }, contacto: { resena: ENLACE } };
    const fila = camposDelPase({ serial: "s", codigo: "ABC", sellos: 1, visitas: 0, promos_no: "2026-01-01" }, n).backFields.find((f) => f.key === "resena");
    expect(fila).toMatchObject({ value: "Déjanos una reseña", attributedValue: `<a href="${ENLACE}">Déjanos una reseña</a>` });
    expect(construirClase(n, { issuerId: "1", appUrl: "https://x" }).linksModuleData.uris).toContainEqual({ id: "resena", uri: ENLACE, description: "Déjanos una reseña en Google" });
    expect(enlacesDeContacto({ telefono: "600000000" }).map((e) => e.id)).toEqual(["telefono"]);
    expect(resenaLegible(ENLACE)).toBe("g.page/r/CabcDEF123xyzEAI/review");
  });
});

describe("lo que se puede decir al pedirla", () => {
  const meta = METAS.find((m) => m.clave === "resena");
  it("nuestro texto pasa por la misma regla que el suyo", () => {
    expect(pideMal(meta.texto)).toBeNull();
    expect(variablesDesconocidas(meta.texto)).toEqual([]);
    expect(meta.texto.length).toBeLessThanOrEqual(MAX_TEXTO);
  });
  it.each(["Te damos un café gratis por tu reseña", "Una reseña, 1 punto", "10 % por tu opinión", "Tu {premio} te espera si nos dejas una reseña", "{si_cerca} ¿Y una reseña?", "¿Nos pones 5 estrellas?", "Si te ha gustado, déjanos una reseña"])(
    "no: %s", (texto) => {
      expect(pideMal(texto)).toBeTruthy();
      expect(validarCambioDeMetas({ resena: { texto } }, {}).error).toMatch(/Google no deja/);
      expect(normalizarMetas({ resena: { activa: true, texto } }).resena.texto).toBeNull(); // guardado por otra puerta, sale el nuestro
    });
  it("sí a pedirla con sus palabras", () => {
    for (const texto of ["{nombre}, ¿nos cuentas en Google qué tal?", "Te invitamos a dejar una reseña en Google"]) expect(validarCambioDeMetas({ resena: { texto } }, {}).metas.resena.texto).toBe(texto);
  });
  it("sin el enlace no sale aunque esté encendida, y con otros tipos de tarjeta también se ofrece", () => {
    const encendida = { resena: { activa: true } };
    expect(reglasDeMetas(encendida, { contacto: null }).find((r) => r.meta === "resena").activa).toBe(false);
    expect(reglasDeMetas(encendida, { contacto: { resena: ENLACE } }).find((r) => r.meta === "resena").activa).toBe(true);
    expect(leFalta(meta, {})).toBe(true);
    expect(metasDe({ tipo: "cashback", slug: "x", nombre: "x" }).map((m) => m.clave)).toContain("resena");
  });
});

describe("con el motor de verdad", () => {
  // Valencia en septiembre = UTC+2. Sus visitas, a las 9:00: el aviso, sobre las 8:00.
  const valencia = (fecha, hora) => new Date(`${fecha}T${hora}:00+02:00`);
  const SLUG = "delicanteria";
  let dir, n = 0;
  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), "sellos-resenas-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("APPLE_PASS_TYPE_ID", "");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(valencia("2026-08-01", "08:00"));
    await store.saveNegocio(SLUG, { contacto: { resena: ENLACE }, metasAvisos: normalizarMetas({ resena: { activa: true } }) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  async function cliente(visitas, { movil = true, promosNo = false } = {}) {
    const serial = `r-${++n}`;
    vi.setSystemTime(valencia(visitas[0] || "2026-09-01", "08:55"));
    await store.crearCliente({ serial, negocio: SLUG, authToken: "t".repeat(32) });
    if (movil) await store.registrarPase({ dispositivo: `web-${n}`, pushToken: "{}", passType: "web", serial, negocio: SLUG });
    for (const dia of visitas) {
      vi.setSystemTime(valencia(dia, "09:00"));
      await store.addEvento(serial, "sellar", "Punto", { negocio: SLUG, actor: "caja" });
      await store.registrarVisita(serial);
    }
    if (promosNo) await store.guardarPromos(serial, false);
    return serial;
  }
  const pasada = async (fecha, hora) => {
    vi.setSystemTime(valencia(fecha, hora));
    await motor.repasarNegocio(await store.getNegocio(SLUG), { ahora: Date.now() });
  };
  const pedidas = async () => (await store.listCampanas(SLUG, { limite: 1000 })).filter((c) => c.grupo === "auto:meta-resena").flatMap((c) => c.seriales);
  const TRES = ["2026-09-01", "2026-09-02", "2026-09-03"];

  it("tras la tercera visita, al día siguiente, con el enlace a mano; y a quien no quiere promos o vino dos veces, no", async () => {
    const [si, dos, noQuiere, sinMovil] = [await cliente(TRES), await cliente(TRES.slice(1)), await cliente(TRES, { promosNo: true }), await cliente(TRES, { movil: false })];
    await pasada("2026-09-04", "08:10");
    expect(await pedidas()).toEqual([si]);
    expect((await store.getCliente(si)).mensaje).toMatch(/reseña en Google/);
    for (const s of [dos, noQuiere, sinMovil]) expect((await store.getCliente(s)).mensaje).toBeNull();
  });

  it("nunca con el cliente aún en la tienda: espera sus horas", async () => {
    await cliente(TRES);
    await pasada("2026-09-03", "09:30"); // media hora después, y dentro de su hora
    expect(await pedidas()).toEqual([]);
    expect(RESENA.trasHoras).toBeGreaterThanOrEqual(1);
  });

  it("una sola vez en la vida: ni al volver a venir, ni pasado más de un año", async () => {
    const s = await cliente(TRES);
    await pasada("2026-09-04", "08:10");
    vi.setSystemTime(valencia("2026-09-15", "09:00"));
    await store.registrarVisita(s);
    await pasada("2026-09-16", "08:10");
    expect(await pedidas()).toEqual([s]);
    // El motor solo mira un año atrás; para esto, todo.
    vi.setSystemTime(valencia("2027-10-05", "09:00"));
    await store.addEvento(s, "sellar", "Punto", { negocio: SLUG, actor: "caja" });
    await store.registrarVisita(s);
    await pasada("2027-10-06", "08:10");
    expect(await pedidas()).toEqual([s]);
    const datos = await motor.datosAvisos(SLUG);
    expect(datos.conteos["meta-resena"].llegaria).toBe(0);
  });

  it("si la tarjeta se junta con otra en su iPhone, sigue siendo la misma persona", async () => {
    const vieja = await cliente(TRES);
    await pasada("2026-09-04", "08:10");
    const nueva = await cliente([]);
    const [v, u, t] = [await store.getCliente(vieja), await store.getCliente(nueva), await store.getNegocio(SLUG)];
    const { fusionar } = await import("@/lib/unaTarjeta");
    expect(await store.fusionarClientes(v, u, fusionar(v, u, t))).toBe(true);
    vi.setSystemTime(valencia("2026-09-15", "09:00"));
    await store.registrarVisita(nueva);
    await pasada("2026-09-16", "08:10");
    expect(await pedidas()).toEqual([vieja]);
  });

  it("quien dijo que no a las promos lo sigue diciendo al juntar su tarjeta con otra", async () => {
    const vieja = await cliente(TRES, { promosNo: true }), nueva = await cliente([]);
    const [v, u, t] = [await store.getCliente(vieja), await store.getCliente(nueva), await store.getNegocio(SLUG)];
    const { fusionar } = await import("@/lib/unaTarjeta");
    await store.fusionarClientes(v, u, fusionar(v, u, t));
    expect((await store.getCliente(nueva)).promos_no).toBe(v.promos_no);
    await pasada("2026-09-04", "08:10");
    expect(await pedidas()).toEqual([]);
  });

  it("a unos pocos al día, y sin apartar a nadie para comparar ni contar como «¿volvieron?»", async () => {
    await store.saveNegocio(SLUG, { comparacion: { activo: true, porcentaje: 50 } });
    for (let i = 0; i < RESENA.alDia + 3; i++) await cliente(TRES);
    await pasada("2026-09-04", "08:00");
    await pasada("2026-09-04", "08:15");
    expect(await pedidas()).toHaveLength(RESENA.alDia);
    expect((await store.listCampanas(SLUG, { limite: 1000 })).every((c) => c.excluidos == null)).toBe(true);
    await pasada("2026-09-05", "08:30"); // el sábado abre a las 8:30: los que faltaban
    expect(new Set(await pedidas()).size).toBe(RESENA.alDia + 3);
    expect(await pedidas()).toHaveLength(RESENA.alDia + 3);
    vi.setSystemTime(valencia("2026-09-20", "10:00"));
    const datos = await motor.datosAvisos(SLUG);
    expect(datos.comparacion.filas).toEqual([]);
    // En Enviados, todas en una línea: salen unas pocas cada día y taparían lo demás.
    expect(datos.historial).toHaveLength(1);
    expect(datos.historial[0]).toMatchObject({ etiqueta: "Que te dejen una reseña en Google", destinatarios: RESENA.alDia + 3, sinVuelta: true });
    expect(datos.historial[0]).not.toHaveProperty("volvieron");
  });

  it("respeta la pausa: con otro aviso esta semana, espera", async () => {
    const s = await cliente(TRES);
    vi.setSystemTime(valencia("2026-09-03", "12:00"));
    await store.crearCampana({ negocio: SLUG, grupo: "todos", texto: "2x1", seriales: [s] });
    await pasada("2026-09-04", "08:10");
    expect(await pedidas()).toEqual([]);
    await pasada("2026-09-11", "08:10");
    expect(await pedidas()).toEqual([s]);
  });

  it("apagada de partida, y sin el enlace guardado no sale", async () => {
    await cliente(TRES);
    await store.saveNegocio(SLUG, { contacto: null });
    await pasada("2026-09-04", "08:10");
    expect(await pedidas()).toEqual([]);
    expect(normalizarMetas(null).resena.activa).toBe(false);
  });

  describe("la pantalla", () => {
    const pedir = async (ruta, url, cuerpo) => {
      const r = await ruta.PUT(new NextRequest(`http://x${url}`, {
        method: "PUT", headers: { cookie: `sesion=${await firmarSesion(SLUG, "manager")}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo),
      }));
      return { status: r.status, data: await r.json() };
    };
    it("no se enciende sin el enlace; el enlace se guarda solo, sin tocar lo demás del contacto", async () => {
      await store.saveNegocio(SLUG, { contacto: { telefono: "600 000 000" }, metasAvisos: normalizarMetas(null) });
      expect(await pedir(automatizaciones, `/api/automatizaciones?b=${SLUG}`, { metas: { resena: { activa: true } } })).toMatchObject({ status: 400 });
      expect((await pedir(negocioRuta, `/api/negocio?b=${SLUG}`, { resena: "https://malo.com" })).status).toBe(400);
      expect((await pedir(negocioRuta, `/api/negocio?b=${SLUG}`, { resena: "g.page/r/CabcDEF123xyzEAI" })).data.contacto).toEqual({ telefono: "600 000 000", resena: ENLACE });
      const r = await pedir(automatizaciones, `/api/automatizaciones?b=${SLUG}`, { metas: { resena: { activa: true } } });
      expect(r.data.negocio.metasAvisos.resena.activa).toBe(true);
      expect((await pedir(negocioRuta, `/api/negocio?b=${SLUG}`, { resena: null })).data.contacto).toEqual({ telefono: "600 000 000" });
    });
  });
});
