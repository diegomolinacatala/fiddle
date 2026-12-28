import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// Las rutas de los avisos con una sesión firmada de verdad. Poner al día los
// pases se espía: guardar el horario o una regla NO debe mover los teléfonos.
vi.mock("@/lib/wallet", async (original) => ({ ...(await original()), notificarNegocio: vi.fn(async () => ({ proveedor: "demo" })) }));

const { notificarNegocio } = await import("@/lib/wallet");
const { firmarSesion } = await import("@/lib/auth");
const store = await import("@/lib/store");
const { abrirDatos } = await import("@/lib/empaquetar");
const cron = await import("@/app/api/cron/avisos/route.js");
const autos = await import("@/app/api/automatizaciones/route.js");
const negocioRuta = await import("@/app/api/negocio/route.js");
const negociosRuta = await import("@/app/api/negocios/route.js");

let dir;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-rutas-avisos-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  vi.mocked(notificarNegocio).mockClear();
});
// Lo de antes: el admin los encendía. Hoy basta con el plan; se deja por si acaso.
const permitir = () => store.saveNegocio("delicanteria", { avisosAvanzados: true });
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

async function pedir(url, { metodo = "GET", cuerpo, como = ["delicanteria", "manager"], cabeceras = {} } = {}) {
  const headers = { ...cabeceras };
  if (como) headers.cookie = `sesion=${await firmarSesion(...como)}`;
  if (cuerpo) headers["content-type"] = "application/json";
  return new NextRequest(`http://x${url}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
}

describe("GET /api/automatizaciones", () => {
  it("con &e=1 trae lo mismo, empaquetado; sin él, como siempre", async () => {
    await store.crearCliente({ serial: "s1", negocio: "delicanteria", authToken: "t".repeat(24), nombre: "Ana" });
    const leer = async (extra) => (await autos.GET(await pedir(`/api/automatizaciones?b=delicanteria${extra}`))).json();
    const [suelto, junto] = [await leer(""), await leer("&e=1")];
    expect(suelto.contextos).toHaveLength(1);
    expect(typeof junto.contextos).toBe("string");
    const sinReloj = (d) => JSON.stringify(d, (k, v) => (typeof v === "number" ? Math.round(v) : v));
    expect(sinReloj(abrirDatos(junto))).toBe(sinReloj(suelto));
  });
});

describe("/api/cron/avisos", () => {
  it("sin CRON_SECRET está apagado; con el secreto equivocado, fuera", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await cron.GET(await pedir("/api/cron/avisos", { como: null }))).status).toBe(503);
    vi.stubEnv("CRON_SECRET", "un-secreto-largo");
    const mal = await pedir("/api/cron/avisos", { como: null, cabeceras: { authorization: "Bearer otro" } });
    expect((await cron.GET(mal)).status).toBe(401);
  });

  it("con el secreto hace una pasada por las tiendas y deja el latido", async () => {
    vi.stubEnv("CRON_SECRET", "un-secreto-largo");
    const r = await cron.GET(await pedir("/api/cron/avisos", { como: null, cabeceras: { authorization: "Bearer un-secreto-largo" } }));
    expect(r.status).toBe(200);
    expect((await r.json()).resultados.map((x) => x.negocio)).toContain("delicanteria");
    expect(await store.ultimoIntento("reloj:avisos")).toBeTruthy();
  });
});

describe("/api/automatizaciones", () => {
  it("solo el manager de esa tienda", async () => {
    expect((await autos.GET(await pedir("/api/automatizaciones?b=delicanteria", { como: null }))).status).toBe(401);
    expect((await autos.GET(await pedir("/api/automatizaciones?b=delicanteria", { como: ["nube", "manager"] }))).status).toBe(403);
    expect((await autos.GET(await pedir("/api/automatizaciones?b=delicanteria", { como: ["delicanteria", "caja"] }))).status).toBe(403);
    const ok = await autos.GET(await pedir("/api/automatizaciones?b=delicanteria"));
    expect(ok.status).toBe(200);
    expect((await ok.json()).negocio.automatizaciones).toHaveLength(6);
  });

  it("guardar valida, guarda y no toca los pases", async () => {
    await permitir();
    const { automatizaciones } = await store.getNegocio("delicanteria");
    const mal = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", {
      metodo: "PUT", cuerpo: { automatizaciones: [{ ...automatizaciones[0], texto: "Hola {premo}" }] },
    }));
    expect(mal.status).toBe(400);
    expect((await mal.json()).error).toMatch(/premo/);

    const cambiadas = automatizaciones.map((r) => (r.id === "te-echamos-de-menos" ? { ...r, valor: 14, hora: "11:30" } : r));
    const ok = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", {
      metodo: "PUT", cuerpo: { automatizaciones: cambiadas, pausaAvisos: 5 },
    }));
    expect(ok.status).toBe(200);
    const n = await store.getNegocio("delicanteria");
    expect(n.automatizaciones.find((r) => r.id === "te-echamos-de-menos")).toMatchObject({ valor: 14, hora: "11:30" });
    expect(n.pausaAvisos).toBe(5);
    expect(notificarNegocio).not.toHaveBeenCalled();
  });

  it("enviar ahora: solo reglas guardadas", async () => {
    await permitir();
    const no = await autos.POST(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "POST", cuerpo: { regla: "inventada" } }));
    expect(no.status).toBe(404);
    const si = await autos.POST(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "POST", cuerpo: { regla: "racha" } }));
    expect(si.status).toBe(200);
    expect((await si.json()).envio).toMatchObject({ regla: "racha", destinatarios: 0 });
  });
});

describe("lo que deja su plan (avisos automáticos)", () => {
  it("sin la función en su plan: ni guardar metas o reglas ni mandarlas a mano", async () => {
    await store.saveNegocio("delicanteria", { plan: "basico" });
    const put = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { metas: { premio: { activa: true } } } }));
    expect(put.status).toBe(403);
    const post = await autos.POST(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "POST", cuerpo: { regla: "racha" } }));
    expect(post.status).toBe(403);
    const datos = await (await autos.GET(await pedir("/api/automatizaciones?b=delicanteria"))).json();
    expect(datos.negocio.avisosAutomaticos).toBe(false);
    expect(datos.negocio.metasAvisos.premio.activa).toBe(false);
  });

  it("con ella, sin que el admin encienda nada: las metas empiezan apagadas y se encienden una a una", async () => {
    const antes = await (await autos.GET(await pedir("/api/automatizaciones?b=delicanteria"))).json();
    expect(antes.negocio.avisosAutomaticos).toBe(true);
    expect(Object.values(antes.negocio.metasAvisos).every((m) => !m.activa)).toBe(true);
    const put = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { metas: { premio: { activa: true } } } }));
    expect(put.status).toBe(200);
    const datos = await put.json();
    expect(datos.negocio.metasAvisos.premio).toEqual({ activa: true, texto: null });
    expect(datos.negocio.metasAvisos.recuperar.activa).toBe(false);
    // Encender una meta no enciende las reglas a medida.
    expect(datos.negocio.avisosActivos).toBe(false);
  });

  it("la primera vez que se guarda, las metas que salían de sus reglas se fijan y esas reglas se apagan", async () => {
    const { SEMILLAS } = await import("@/lib/negocios");
    const reglas = SEMILLAS.delicanteria.automatizaciones.map((r) => ({ ...r, activa: ["a-un-paso", "te-echamos-de-menos"].includes(r.id) }));
    await store.saveNegocio("delicanteria", { avisosActivos: true, automatizaciones: reglas });
    const antes = await (await autos.GET(await pedir("/api/automatizaciones?b=delicanteria"))).json();
    expect(antes.negocio.metasAvisos.recuperar.activa).toBe(true);
    // En la pantalla de reglas salen apagadas: ya no salen como reglas.
    expect(antes.negocio.automatizaciones.find((r) => r.id === "te-echamos-de-menos").activa).toBe(false);

    const put = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { metas: { premio: { activa: true } } } }));
    expect(put.status).toBe(200);
    const n = await store.getNegocio("delicanteria");
    expect(n.metasGuardadas).toBe(true);
    expect(Object.fromEntries(Object.entries(n.metasAvisos).map(([k, m]) => [k, m.activa]))).toEqual({ premio: true, a_punto: true, segunda: false, resena: false, recuperar: true });
    expect(n.automatizaciones.filter((r) => r.activa).map((r) => r.id)).toEqual([]);
    // El interruptor de las reglas a medida no se toca.
    expect(n.avisosActivos).toBe(true);
  });

  it("un texto propio con una variable que no existe no se guarda", async () => {
    const r = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { metas: { premio: { texto: "Tu {premo} te espera" } } } }));
    expect(r.status).toBe(400);
  });
});

describe("el interruptor de los avisos automáticos", () => {
  it("empieza apagado; el manager lo enciende y lo apaga sin tocar las reglas", async () => {
    await permitir();
    const antes = await (await autos.GET(await pedir("/api/automatizaciones?b=delicanteria"))).json();
    expect(antes.negocio.avisosActivos).toBe(false);

    const on = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { avisosActivos: true } }));
    expect(on.status).toBe(200);
    const datos = await on.json();
    expect(datos.negocio.avisosActivos).toBe(true);
    expect(datos.negocio.automatizaciones).toEqual(antes.negocio.automatizaciones);

    const off = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: { avisosActivos: false } }));
    expect((await off.json()).negocio.avisosActivos).toBe(false);
  });

  it("un PUT vacío no guarda nada", async () => {
    await permitir();
    const r = await autos.PUT(await pedir("/api/automatizaciones?b=delicanteria", { metodo: "PUT", cuerpo: {} }));
    expect(r.status).toBe(400);
  });
});

describe("PUT /api/negocio desde el manager", () => {
  it("pedir el nombre al escanear: apagado de partida, se enciende sin mover los teléfonos", async () => {
    expect((await store.getNegocio("delicanteria")).pedirNombre).toBe(false);
    const r = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { pedirNombre: true } }));
    const data = await r.json();
    expect(data.pedirNombre).toBe(true);
    expect(data.aviso).toBeNull();
  });

  it("el horario se guarda sin mover los teléfonos", async () => {
    const { horario } = await store.getNegocio("delicanteria");
    const semana = horario.semana.map((t, i) => (i === 5 ? null : t)); // cierra también los sábados
    const r = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { horario: { ...horario, semana } } }));
    expect(r.status).toBe(200);
    expect((await store.getNegocio("delicanteria")).horario.semana[5]).toBeNull();
    expect(notificarNegocio).not.toHaveBeenCalled();
  });

  it("con dos cartillas, el manager cambia nombre, dibujo, modo, meta y premio de cada una", async () => {
    const r = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", {
      metodo: "PUT",
      cuerpo: { cartillas: [{ meta: 10, premio: "cookie de regalo" }, { meta: 6, premio: "té gratis", nombre: "Tés", marca: "rayo", modo: "anillos" }] },
    }));
    expect(r.status).toBe(200);
    const n = await store.getNegocio("delicanteria");
    expect(n.cartillas).toEqual([
      { nombre: "Cookies", marca: "galleta", meta: 10, premio: "cookie de regalo" },
      { nombre: "Tés", marca: "rayo", meta: 6, premio: "té gratis", modo: "anillos" },
    ]);
    expect(n).toMatchObject({ meta: 10, premio: "cookie de regalo" });
    expect(notificarNegocio).toHaveBeenCalledTimes(1); // esto sí sale en el pase

    // Tres no: una lista que no son dos no se adivina.
    const tres = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { cartillas: [{}, {}, {}] } }));
    expect(tres.status).toBe(400);
  });

  it("pasar a una cartilla aparca la segunda, y volver a dos la recupera tal cual", async () => {
    const antes = (await store.getNegocio("delicanteria")).cartillas;
    const una = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { cartillas: null } }));
    expect(una.status).toBe(200);
    let n = await store.getNegocio("delicanteria");
    expect(n.cartillas).toBeNull();
    expect(n.cartillasAparcadas).toEqual(antes);

    // Basta decir "dos": la segunda vuelve con su nombre, su dibujo y su premio.
    const dos = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { cartillas: [{}, {}] } }));
    expect(dos.status).toBe(200);
    n = await store.getNegocio("delicanteria");
    expect(n.cartillas).toEqual(antes);
  });

  it("el editor de la tarjeta cambia nombre, colores y dibujo, y avisa a los teléfonos", async () => {
    const r = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", {
      metodo: "PUT",
      cuerpo: { nombre: "Delicantería", tema: { cardBg: "#101010", ink: "#fafafa", accent: "#00aa55", marca: "taza", banda: "oscura", atras: "Nuevo reverso", pageBg: "url(javascript:x)" } },
    }));
    expect(r.status).toBe(200);
    const n = await store.getNegocio("delicanteria");
    expect(n.nombre).toBe("Delicantería");
    expect(n.tema).toMatchObject({ cardBg: "#101010", ink: "#fafafa", accent: "#00aa55", marca: "taza", banda: "oscura", atras: "Nuevo reverso" });
    expect(n.tema.pageBg).not.toMatch(/javascript/);
    expect(notificarNegocio).toHaveBeenCalledTimes(1);
  });

  it("un nombre vacío o un color raro no se guardan", async () => {
    const vacio = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { nombre: "  " } }));
    expect(vacio.status).toBe(400);
    await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { tema: { accent: "red; background:url(x)" } } }));
    expect((await store.getNegocio("delicanteria")).tema.accent).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("un horario roto se rechaza con una frase que se entiende", async () => {
    const r = await negocioRuta.PUT(await pedir("/api/negocio?b=delicanteria", { metodo: "PUT", cuerpo: { horario: { semana: [] } } }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/Horario no válido/);
  });
});

describe("GET /api/negocios (público)", () => {
  it("solo dice qué tiendas hay: nada de brief, notas, horario ni avisos", async () => {
    const lista = await (await negociosRuta.GET()).json();
    expect(lista).toContainEqual({ slug: "delicanteria", nombre: "La Delicantería" });
    for (const n of lista) expect(Object.keys(n).sort()).toEqual(["nombre", "slug"]);
  });
});
