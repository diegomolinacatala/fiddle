import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { EVENTO_AMIGO, MAX_AMIGOS, conAmigos, normalizarAmigos, opcionesDePuntos, puedeInvitar, quitarPuntos, sumarPuntos, textoPuntos } from "@/lib/amigos";
import { camposDelPase, construirPassJson } from "@/lib/apple/pase";
import { construirObjeto } from "@/lib/google/pase";
import { conPlan, PLANES_DE_PARTIDA, planQueLoLleva } from "@/lib/planes";
import { cookieDeTarjeta } from "@/lib/recordar";
import { reglaDeRuta } from "@/lib/acceso";
import { esSlug } from "@/lib/negocios";
import { enlaceDeInvitar, llaveDeAmigo, serialDeLlave } from "@/lib/llaveDeAmigo";

// ============================================================================
// INVITA A UN AMIGO (lib/amigos.js, lib/amigosServidor.js): los puntos llegan a
// los dos cuando el amigo viene por primera vez, una vez, y a nadie más.
// ============================================================================

vi.mock("@/lib/wallet", async (original) => ({ ...(await original()), notificarCliente: vi.fn(async () => ({ proveedor: "demo" })) }));

const store = await import("@/lib/store");
const { notificarCliente } = await import("@/lib/wallet");
const { firmarSesion } = await import("@/lib/auth");
const { firmarInstantanea } = await import("@/lib/deshacer");
const { unificarTarjeta } = await import("@/lib/unaTarjeta");
const { datosDeCliente } = await import("@/lib/derechos");
const servidor = await import("@/lib/amigosServidor");
const tap = await import("@/app/api/tap/route.js");
const accion = await import("@/app/api/accion/route.js");
const deshacer = await import("@/app/api/accion/deshacer/route.js");
const negocioRuta = await import("@/app/api/negocio/route.js");

const { quienInvita, mismoTelefono, pasarInvitaciones } = servidor;

let dir;
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-amigos-"));
  vi.stubEnv("DATA_DIR", dir);
  for (const v of ["SUPABASE_URL", "APPLE_PASS_TYPE_ID", "GOOGLE_WALLET_ISSUER_ID"]) vi.stubEnv(v, "");
  await store.saveNegocio("nube", { amigos: { activo: true, puntos: 2 } });
  vi.mocked(notificarCliente).mockClear();
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

const nube = () => store.getNegocio("nube");
const de = (serial) => store.getCliente(serial);

/** Un cliente de siempre, que ya ha venido `visitas` veces. */
async function habitual({ sellos = 3, visitas = 1, negocio = "nube" } = {}) {
  const serial = randomUUID();
  await store.crearCliente({ serial, negocio, authToken: "t".repeat(32), sellos });
  for (let i = 0; i < visitas; i++) await store.registrarVisita(serial, new Date(Date.now() - (i + 1) * 86400000).toISOString());
  return serial;
}
/** Saca la tarjeta desde la página de la tienda, con el enlace de `llave` si lo hay. */
async function sacar(llave, { cookie = null, nuevo = false, slug = "nube" } = {}) {
  const r = await tap.POST(new NextRequest(`https://x/api/tap?b=${slug}${nuevo ? "&nuevo=1" : ""}${llave ? `&amigo=${encodeURIComponent(llave)}` : ""}`, {
    method: "POST", headers: { "content-type": "application/json", ...(cookie ? { cookie: `${cookieDeTarjeta(slug)}=${cookie}` } : {}) }, body: "{}",
  }));
  expect(r.status).toBe(200);
  return r.cookies.get(cookieDeTarjeta(slug)).value;
}
async function pedir(ruta, url, cuerpo, { metodo = "POST", como = ["nube", "caja"] } = {}) {
  const r = await ruta[metodo](new NextRequest(`http://x${url}`, {
    method: metodo, headers: { cookie: `sesion=${await firmarSesion(...como)}`, "content-type": "application/json" }, body: JSON.stringify(cuerpo),
  }));
  return { status: r.status, data: await r.json() };
}
const hacer = (serial, key = "sellar") => pedir(accion, "/api/accion", { serial, accion: key });
const espera = () => new Promise((r) => setTimeout(r, 5));

describe("los puntos llegan a los dos con su primera visita", () => {
  it("sacar la tarjeta no da nada; el primer punto, sí, y una sola vez", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    expect(await de(luis)).toMatchObject({ sellos: 0, visitas: 0, origen: "amigo" });
    expect(await de(ana)).toMatchObject({ sellos: 3 });

    const { data } = await hacer(luis);
    expect(data.cliente.sellos).toBe(3); // su punto y dos de regalo
    expect(await de(luis)).toMatchObject({ sellos: 3, visitas: 1 });
    expect(await de(ana)).toMatchObject({ sellos: 5, visitas: 1, mensaje: "Ha venido un amigo con tu invitación: tienes 2 puntos más." });
    expect(await store.getAmigo(luis)).toMatchObject({ de: ana, puntos: 2, puntos_de: 2 });

    await hacer(luis);
    await hacer(luis);
    expect(await de(luis)).toMatchObject({ sellos: 5 });
    expect(await de(ana)).toMatchObject({ sellos: 5 });
    // A cada uno su aviso, con cómo estaba antes: en Android suena como un punto.
    const [aAna, aLuis] = vi.mocked(notificarCliente).mock.calls;
    expect([aAna[0].serial, aAna[0].sellos, aAna[2].antes.sellos]).toEqual([ana, 5, 3]);
    expect([aLuis[0].serial, aLuis[0].sellos, aLuis[0].visitas, aLuis[2].antes.sellos]).toEqual([luis, 3, 1, 0]);
  });

  it("en el historial queda por qué, sin decirle a ninguno quién es el otro, y no cuenta como punto ni como visita", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    await store.guardarNombre(ana, "Ana");
    await hacer(luis);
    const suyos = [...await store.listEventos(luis, 9), ...await store.listEventos(ana, 9)].filter((e) => e.tipo === EVENTO_AMIGO);
    expect(suyos.map((e) => e.mensaje)).toEqual(["Vino con la invitación de un amigo: 2 puntos más", "Un amigo vino con su invitación: 2 puntos más"]);
    const { soloVisitas } = await import("@/lib/crm");
    expect(soloVisitas(await store.listEventosDeNegocio("nube"))).toHaveLength(1);
    const datos = await datosDeCliente(await de(luis), await nube());
    expect(datos.invitaciones).toMatchObject({ vinoInvitadoPorOtroCliente: true, amigosQueHanVenidoConLaSuya: 0 });
    expect(JSON.stringify(datos)).not.toContain(ana);
    expect((await datosDeCliente(await de(ana), await nube())).invitaciones).toMatchObject({ vinoInvitadoPorOtroCliente: false, amigosQueHanVenidoConLaSuya: 1 });
  });

  it("quien no quiere mensajes de la tienda se lleva los puntos y ningún mensaje; y no se pisa el que ya tuviera", async () => {
    const [ana, eva] = [await habitual(), await habitual()];
    await store.guardarPromos(ana, false);
    await store.guardarMensajes([eva], "Hoy, 2x1");
    await hacer(await sacar(llaveDeAmigo(ana)));
    await hacer(await sacar(llaveDeAmigo(eva)));
    expect(await de(ana)).toMatchObject({ sellos: 5, mensaje: null });
    expect(await de(eva)).toMatchObject({ sellos: 5, mensaje: "Hoy, 2x1" });
  });

  it("si a quien invitó se le llena la cartilla, el premio se le guarda y no pierde ningún punto", async () => {
    const ana = await habitual({ sellos: 7 });
    await hacer(await sacar(llaveDeAmigo(ana)));
    expect(await de(ana)).toMatchObject({ sellos: 1, guardados: 1 }); // 7 + 2 con meta 8
  });

  it("vale lo que se prometió al sacar la tarjeta, aunque la tienda lo cambie o lo apague después", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    await store.saveNegocio("nube", { amigos: { activo: false, puntos: 1 } });
    await hacer(luis);
    expect(await de(luis)).toMatchObject({ sellos: 3 });
    expect(await de(ana)).toMatchObject({ sellos: 5 });
    // Pero ya no se invita a nadie más.
    expect(await quienInvita(llaveDeAmigo(ana), await nube())).toBeNull();
  });

  it("dos cajas a la vez no lo premian dos veces", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    const c = await de(luis), n = await nube();
    const r = await Promise.all([1, 2, 3].map(() => servidor.contarPrimeraVisita(c, n)));
    expect(r.filter(Boolean)).toHaveLength(1);
    expect(await de(ana)).toMatchObject({ sellos: 5 });
    expect(await de(luis)).toMatchObject({ sellos: 2 });
  });
});

describe("lo que no cuela", () => {
  it("invitarse a uno mismo: su móvil ya tiene tarjeta y le sale la suya; pidiendo otra, sale sin promesa", async () => {
    const ana = await habitual();
    expect(await sacar(llaveDeAmigo(ana), { cookie: ana })).toBe(ana);
    const otra = await sacar(llaveDeAmigo(ana), { cookie: ana, nuevo: true });
    expect(await store.getAmigo(otra)).toBeNull();
    await hacer(otra);
    expect(await de(otra)).toMatchObject({ sellos: 1 });
    expect(await de(ana)).toMatchObject({ sellos: 3 });
  });

  const deps = () => ({ ...store, notificarCliente, mismoTelefono, pasarInvitaciones });
  const enIphone = (serial, dispositivo = "iphone-ana") => unificarTarjeta(deps(), { dispositivo, negocio: "nube", serial });

  it("en el iPhone, aunque pierda la cookie: al añadirla se junta con la suya y la invitación se quita", async () => {
    const ana = await habitual();
    await enIphone(ana);
    const falsa = await sacar(llaveDeAmigo(ana)); // Safari en privado
    expect(await store.getAmigo(falsa)).toMatchObject({ de: ana });
    expect((await enIphone(falsa)).fusionada).toBe(ana);
    expect(await store.getAmigo(falsa)).toBeNull();
    await hacer(falsa);
    expect(await de(falsa)).toMatchObject({ sellos: 4 }); // sus tres de siempre y el de hoy
  });

  it("quien ya era cliente en ese iPhone no es un amigo nuevo, tampoco si su tarjeta se borró o sigue en otro móvil", async () => {
    for (const antes of [async () => {}, (s) => store.marcarBorrado(s), (s) => store.registrarPase({ dispositivo: "ipad", pushToken: "a".repeat(20), passType: "p", serial: s, negocio: "nube" })]) {
      const [ana, luis] = [await habitual(), await habitual()];
      const movil = `iphone-${luis}`;
      await enIphone(luis, movil);
      await antes(luis);
      const otra = await sacar(llaveDeAmigo(ana));
      await enIphone(otra, movil);
      expect(await store.getAmigo(otra)).toBeNull();
      await hacer(otra);
      expect(await de(ana)).toMatchObject({ sellos: 3 });
    }
  });

  it("una tarjeta que solo cambió de serie antes de estrenarse conserva la invitación", async () => {
    const ana = await habitual(), primera = await sacar(llaveDeAmigo(ana));
    await enIphone(primera, "iphone-luis");
    const segunda = await sacar(null); // volvió a escanear en el mostrador, sin cookie
    expect((await enIphone(segunda, "iphone-luis")).fusionada).toBe(primera);
    expect(await store.getAmigo(segunda)).toMatchObject({ de: ana, puntos: 2, contado: null });
    await hacer(segunda);
    expect(await de(ana)).toMatchObject({ sellos: 5 });
  });

  it("si quien invitó cambia de tarjeta, los puntos van a la nueva; y el enlace de la vieja sigue valiendo", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    await enIphone(ana);
    const nueva = await sacar(null);
    await enIphone(nueva);
    expect((await quienInvita(llaveDeAmigo(ana), await nube())).serial).toBe(nueva);
    await hacer(luis);
    expect(await de(nueva)).toMatchObject({ sellos: 5 });
    expect(await store.amigosPremiados(nueva)).toBe(1);
  });

  it("si quien invitó borró su tarjeta, el amigo se lleva lo suyo igual, y su enlace ya no promete nada", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana)), eva = await sacar(llaveDeAmigo(ana));
    await store.marcarBorrado(ana);
    expect(await quienInvita(llaveDeAmigo(ana), await nube())).toBeNull();
    await hacer(luis);
    expect(await de(luis)).toMatchObject({ sellos: 3 });
    expect(await de(ana)).toMatchObject({ sellos: 0 });
    // Y cuando cae la fila (la pasada diaria), a la que espera nadie la invitó, pero vale.
    await store.purgarCliente(ana);
    expect(await store.getAmigo(eva)).toMatchObject({ de: null });
    await hacer(eva);
    expect(await de(eva)).toMatchObject({ sellos: 3 });
  });

  it("borrar la tarjeta del amigo y sacar otra no le devuelve a quien invita un hueco de su tope", async () => {
    const ana = await habitual({ sellos: 0 });
    for (let i = 0; i < MAX_AMIGOS; i++) {
      const falsa = await sacar(llaveDeAmigo(ana));
      await hacer(falsa);
      await store.marcarBorrado(falsa);
      await store.purgarCliente(falsa);
      expect(await store.getAmigo(falsa)).toBeNull();
    }
    expect(await store.amigosPremiados(ana)).toBe(MAX_AMIGOS);
    expect(await quienInvita(llaveDeAmigo(ana), await nube())).toBeNull();
    // Una que se borra sin haber venido no deja rastro.
    const eva = await habitual(), nunca = await sacar(llaveDeAmigo(eva));
    await store.purgarCliente(nunca);
    expect(await store.amigosPremiados(eva)).toBe(0);
  });

  it("quien aún no ha venido no puede invitar: nada de cadenas de tarjetas recién sacadas", async () => {
    const ana = await habitual({ visitas: 0 }), n = await nube();
    expect(await quienInvita(llaveDeAmigo(ana), n)).toBeNull();
    expect(enlaceDeInvitar("https://w", await de(ana), n)).toBeNull();
    expect(await store.getAmigo(await sacar(llaveDeAmigo(ana)))).toBeNull();
  });

  it(`como mucho ${MAX_AMIGOS} por cliente; al amigo que ya tenía su tarjeta se le cumple lo suyo`, async () => {
    const ana = await habitual({ sellos: 0 });
    const amigos = [];
    for (let i = 0; i <= MAX_AMIGOS; i++) amigos.push(await sacar(llaveDeAmigo(ana)));
    for (const a of amigos) await hacer(a);
    expect(await store.amigosPremiados(ana)).toBe(MAX_AMIGOS);
    const a = await de(ana);
    expect(a.sellos + a.guardados * 8).toBe(MAX_AMIGOS * 2);
    expect(await de(amigos.at(-1))).toMatchObject({ sellos: 3 });
    expect(await quienInvita(llaveDeAmigo(ana), await nube())).toBeNull();
    expect(await store.amigosDeTienda("nube")).toBe(MAX_AMIGOS + 1);
  });

  it("la llave de otra tienda, una inventada o el propio serial dan una tarjeta normal", async () => {
    await store.saveNegocio("fade", { amigos: { activo: true, puntos: 1 } });
    const [ana, otro] = [await habitual(), await habitual({ negocio: "fade" })];
    for (const mala of [llaveDeAmigo(otro), "x".repeat(22), ana, "../../etc", ""]) expect(await store.getAmigo(await sacar(mala))).toBeNull();
  });

  it("con la visita ya hecha no hay nada que ganar, tampoco dando un premio o quitando un punto", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    await hacer(luis, "restar");
    expect((await store.getAmigo(luis)).contado).toBeNull();
    expect(await de(ana)).toMatchObject({ sellos: 3 });
  });
});

describe("la llave del enlace", () => {
  it("no es el serial ni lo enseña, y solo la lee el servidor", () => {
    const serial = randomUUID(), llave = llaveDeAmigo(serial);
    expect(llave).toMatch(/^[\w-]{22}$/);
    expect(serialDeLlave(llave)).toBe(serial);
    expect(Buffer.from(llave, "base64url").toString("hex")).not.toBe(serial.replaceAll("-", ""));
    vi.stubEnv("AUTH_SECRET", "otro secreto");
    expect(serialDeLlave(llave)).not.toBe(serial);
    for (const mala of [null, undefined, "", "corta", "x".repeat(23), "a b".padEnd(22, "c"), {}]) expect(serialDeLlave(mala)).toBeNull();
    expect(llaveDeAmigo("no-es-un-uuid")).toBeNull();
  });
  it("su página es pública y ninguna tienda puede taparla", () => {
    expect(reglaDeRuta(`/invita/${"a".repeat(22)}`, new URLSearchParams())).toEqual({ tipo: "publica" });
    expect(esSlug("invita")).toBe(false);
  });
});

describe("«Deshacer cambios» en la caja: la visita no pasó, y el regalo tampoco", () => {
  const abrir = async (serial) => { await espera(); const f = await firmarInstantanea(await de(serial)); await espera(); return f; };
  const soltar = (serial, instantanea) => pedir(deshacer, "/api/accion/deshacer", { serial, instantanea });

  it("los dos vuelven a como estaban, se va el mensaje, y la siguiente visita vuelve a ser la primera", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana)), foto = await abrir(luis);
    await hacer(luis);
    vi.mocked(notificarCliente).mockClear();
    const { data } = await soltar(luis, foto);
    expect(data).toMatchObject({ ok: true, quitados: 1, cliente: { sellos: 0, visitas: 0 } });
    expect(await de(luis)).toMatchObject({ sellos: 0, visitas: 0 });
    expect(await de(ana)).toMatchObject({ sellos: 3, guardados: 0, mensaje: null });
    expect(await store.getAmigo(luis)).toMatchObject({ contado: null, puntos_de: 0 });
    expect(await store.amigosPremiados(ana)).toBe(0);
    expect((await store.listEventos(luis, 9)).map((e) => e.tipo)).not.toContain(EVENTO_AMIGO);
    // Nadie oye nada: sin `antes`, Android no suena.
    expect(vi.mocked(notificarCliente).mock.calls.every(([, , o]) => !o?.antes)).toBe(true);
    // Pulsarlo otra vez no quita nada más.
    await soltar(luis, foto);
    expect(await de(ana)).toMatchObject({ sellos: 3 });

    await hacer(luis);
    expect(await de(ana)).toMatchObject({ sellos: 5 });
    expect(await de(luis)).toMatchObject({ sellos: 3 });
  });

  it("si con esos puntos se le guardó un premio, se deshace también; lo que ya gastó, gastado está", async () => {
    const [ana, eva] = [await habitual({ sellos: 7 }), await habitual({ sellos: 7 })];
    const luis = await sacar(llaveDeAmigo(ana)), foto = await abrir(luis);
    await hacer(luis);
    await soltar(luis, foto);
    expect(await de(ana)).toMatchObject({ sellos: 7, guardados: 0 });

    const leo = await sacar(llaveDeAmigo(eva)), otra = await abrir(leo);
    await hacer(leo);
    await store.saveCliente({ ...(await de(eva)), guardados: 0, premios: 1 });
    await soltar(leo, otra);
    expect(await de(eva)).toMatchObject({ sellos: 0, guardados: 0, premios: 1 });
  });

  it("si con la ficha de quien invitó abierta otra caja atiende a su amigo, deshacer no se lleva esos puntos", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana)), foto = await abrir(ana);
    await hacer(ana);
    await hacer(luis);
    expect(await de(ana)).toMatchObject({ sellos: 6 });
    const { data } = await soltar(ana, foto);
    expect(data.cliente).toMatchObject({ sellos: 5, visitas: 1 }); // sin el suyo de hoy, con los dos de Luis
    expect(await de(ana)).toMatchObject({ sellos: 5 });
    // Los de antes de abrirla ya van en la foto: no se le suman otra vez.
    const otra = await abrir(ana);
    await hacer(ana);
    await soltar(ana, otra);
    expect(await de(ana)).toMatchObject({ sellos: 5 });
  });

  it("deshacer una visita que no fue la primera no toca a nadie más", async () => {
    const ana = await habitual(), luis = await sacar(llaveDeAmigo(ana));
    await hacer(luis);
    const foto = await abrir(luis);
    await hacer(luis);
    await soltar(luis, foto);
    expect(await de(luis)).toMatchObject({ sellos: 3 });
    expect(await de(ana)).toMatchObject({ sellos: 5 });
  });
});

describe("cuándo se ofrece y dónde sale", () => {
  it("apagado de partida, solo en tarjetas de puntos y con su plan", async () => {
    expect((await store.getNegocio("fade")).amigos).toBeNull();
    const base = { slug: "x", amigos: { activo: true, puntos: 1 } };
    expect(conAmigos({ ...base, tipo: "sellos" })).toBe(true);
    for (const tipo of ["descuento", "cashback", "saldo", "bono", "socio", "niveles", "puntos", "racha", "coleccion", "regalo"]) expect(conAmigos({ ...base, tipo })).toBe(false);
    expect(conAmigos(conPlan({ ...base, tipo: "sellos", plan: "basico" }, null))).toBe(false);
    expect(PLANES_DE_PARTIDA.gratis.funciones.amigos).toBe(true);
    expect(planQueLoLleva(null, "amigos")).toBe("Pro");
    expect(normalizarAmigos({ activo: "si", puntos: 50 })).toEqual({ activo: false, puntos: 1 });
  });

  it("no se ofrecen puntos que llenarían la cartilla del amigo en su primera visita", () => {
    expect(opcionesDePuntos({ meta: 8 })).toEqual([1, 2, 3]);
    expect(opcionesDePuntos({ meta: 4 })).toEqual([1, 2]);
    expect(opcionesDePuntos({ meta: 6, regalos: [{ n: 2, desde: "2026-01-01T00:00:00Z" }] })).toEqual([1, 2]);
    expect(opcionesDePuntos({ meta: 2 })).toEqual([1]);
  });

  it("sumar y quitar son lo contrario, y ninguno cambia la tarjeta que recibe", () => {
    const n = { meta: 5 };
    for (let sellos = 0; sellos < 5; sellos++) for (const p of [1, 2, 3]) {
      const c = Object.freeze({ sellos, guardados: 2 });
      expect(quitarPuntos(sumarPuntos(c, n, p), n, p)).toEqual(c);
    }
    expect(sumarPuntos({ sellos: 4 }, n, 1)).toEqual({ sellos: 5, guardados: 0 }); // llena: que la dé la caja
    expect(textoPuntos(1, { cartillas: [{ nombre: "Cookies" }] }, "más")).toBe("1 punto más en Cookies");
  });

  it("en el pase de Apple y en el de Google, con su enlace, solo a quien ya ha venido", async () => {
    const n = await nube(), ana = await de(await habitual()), nuevo = { ...ana, visitas: 0 };
    const enlaceAmigos = enlaceDeInvitar("https://www.fiddle.es", ana, n);
    expect(enlaceAmigos).toBe(`https://www.fiddle.es/invita/${llaveDeAmigo(ana.serial)}`);
    const pase = construirPassJson(ana, n, { passTypeId: "p", teamId: "t", appUrl: "https://a", enlaceAmigos });
    const fila = pase.storeCard.backFields.find((f) => f.key === "amigos");
    expect(fila.attributedValue).toContain(`href="${enlaceAmigos}"`);
    expect(fila.attributedValue).not.toContain(ana.serial);
    expect(construirObjeto(ana, n, { issuerId: "1", appUrl: "https://a", enlaceAmigos }).linksModuleData.uris[0]).toEqual({ id: "amigos", uri: enlaceAmigos, description: "Invita a un amigo" });
    expect(puedeInvitar(nuevo, n)).toBe(false);
    expect(camposDelPase(nuevo, n).backFields.some((f) => f.key === "amigos")).toBe(false);
    expect(camposDelPase(ana, { ...n, amigos: null }).backFields.some((f) => f.key === "amigos")).toBe(false);
  });

  it("el .pkpass firmado lleva los dos enlaces: passkit no se come ninguno", async () => {
    const { cadenaDePrueba, aBase64 } = await import("../scripts/lib/certs.mjs");
    const { generarPkpass } = await import("@/lib/apple/firmar");
    const { inflateRawSync } = await import("node:zlib");
    const c = cadenaDePrueba();
    for (const [k, v] of Object.entries({ PASS_TYPE_ID: c.passTypeId, TEAM_ID: c.teamId, PASS_CERT: aBase64(c.certPem), PASS_KEY: c.keyPem, WWDR_CERT: aBase64(c.wwdrPem) })) vi.stubEnv(`APPLE_${k}`, v);
    await store.saveNegocio("nube", { contacto: { resena: "https://www.google.com/maps/place/Mi+Caf%C3%A9/@39.4,-0.3,17z/data=!3m1!4b1!16s%2Fg%2F11?x" } });
    const ana = await de(await habitual()), zip = await generarPkpass(ana, await nube());
    let pase = null;
    for (let i = 0; zip.readUInt32LE(i) === 0x04034b50 && !pase;) {
      const largo = zip.readUInt16LE(i + 26), ini = i + 30 + largo + zip.readUInt16LE(i + 28), tam = zip.readUInt32LE(i + 18), datos = zip.subarray(ini, ini + tam);
      if (zip.toString("utf8", i + 30, i + 30 + largo) === "pass.json") pase = JSON.parse(zip.readUInt16LE(i + 8) === 8 ? inflateRawSync(datos) : datos);
      i = ini + tam;
    }
    const campo = (k) => pase.storeCard.backFields.find((f) => f.key === k);
    expect(campo("amigos").attributedValue).toContain(`/invita/${llaveDeAmigo(ana.serial)}"`);
    expect(campo("resena").attributedValue).toContain('href="https://www.google.com/maps/place/Mi+Caf%C3%A9/');
  });

  it("la tienda lo enciende en Ajustes; ni en Básico ni con un cupón", async () => {
    const poner = (slug, amigos) => pedir(negocioRuta, `/api/negocio?b=${slug}`, { amigos }, { metodo: "PUT", como: [slug, "manager"] });
    expect((await poner("nube", { activo: true, puntos: 3 })).data.amigos).toEqual({ activo: true, puntos: 3 });
    expect((await poner("forno", { activo: true, puntos: 1 })).status).toBe(400); // forno es de cupones
    await store.saveNegocio("fade", { plan: "basico" });
    expect((await poner("fade", { activo: true, puntos: 1 })).status).toBe(403);
    expect((await poner("fade", { activo: false, puntos: 1 })).status).toBe(200);
  });

  it("borrar la tienda se lleva sus invitaciones y deja las de las demás", async () => {
    await store.saveNegocio("fade", { amigos: { activo: true, puntos: 1 } });
    const luis = await sacar(llaveDeAmigo(await habitual())), otro = await sacar(llaveDeAmigo(await habitual({ negocio: "fade" })), { slug: "fade" });
    await store.borrarNegocio("nube");
    expect(await store.getAmigo(luis)).toBeNull();
    expect(await store.getAmigo(otro)).not.toBeNull();
  });
});
