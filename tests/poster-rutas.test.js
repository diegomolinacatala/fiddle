import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import sharp from "sharp";
import * as store from "@/lib/store";
import { firmarSesion } from "@/lib/auth";
import { llaveDe } from "@/lib/gestion";
import { avisoDeCambio } from "@/lib/avisos";
import { emitirPase } from "@/lib/wallet";
import { euros } from "@/lib/tipos/contrato";
import { TIPOS, CLAVES_TIPOS, accionesDePrograma, aplicarPrograma, camposDePrograma, contexto, debeAlgo, normalizarPrograma, vistaDePrograma } from "@/lib/tipos/motor";

// ============================================================================
// LO QUE VE EL CLIENTE EN LOS TIPOS NUEVOS (lib/tipos): el dibujo de su tarjeta, el tap, qué
// le suena en el teléfono y qué pierde si la borra. Va por el serial, que está en el QR: cada
// ruta da lo de ESA tarjeta y de nadie más.
// ============================================================================

const deTarjeta = await import("@/app/api/poster/[serial]/route");
const deMuestra = await import("@/app/api/poster/muestra/route");
const previa = await import("@/app/api/poster/previa/route");
const tap = await import("@/app/api/tap/route");
const tarjeta = await import("@/app/api/tarjeta/[serial]/route");
const datos = await import("@/app/api/tarjeta/[serial]/datos/route");

const WEB = "https://sellos.app";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/128 Mobile";
let dir, ip = 0;

beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-poster-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  vi.stubEnv("GOOGLE_WALLET_ISSUER_ID", "");
  vi.stubEnv("AUTH_SECRET", "secreto-de-prueba-largo-largo-largo");
  vi.stubEnv("CIFRADO_CLAVE", Buffer.alloc(32, 7).toString("base64"));
  ip++; // los límites van por IP: que un test no gaste los del siguiente
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

function pedir(ruta, { metodo = "GET", cuerpo, cookie, ua = ANDROID } = {}) {
  const headers = { "user-agent": ua, "x-forwarded-for": `10.0.0.${ip}`, ...(cookie ? { cookie } : {}), ...(cuerpo ? { "content-type": "application/json" } : {}) };
  return new NextRequest(`${WEB}${ruta}`, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
}
const params = (serial) => ({ params: Promise.resolve({ serial }) });
const sesion = async (slug, rol) => `sesion=${await firmarSesion(slug, rol)}`;

/** Pasa una tienda a un tipo nuevo. */
const ponerTipo = (slug, tipo, mas = {}) => store.saveNegocio(slug, { tipo, programa: normalizarPrograma(tipo, null), ...mas });
/** Una tarjeta de esa tienda con ese estado guardado de verdad. */
async function con(slug, estado, nombre = null) {
  const { cliente } = await emitirPase(slug, { nombre });
  if (!estado) return cliente;
  const { tipo } = await store.getNegocio(slug);
  expect(await store.guardarPrograma({ ...cliente, programa: { [tipo]: estado } }, { revision: cliente.programa_v || 0 })).toBe(true);
  return store.getCliente(cliente.serial);
}
const verTarjeta = (serial, q = "") => deTarjeta.GET(pedir(`/api/poster/${serial}${q}`), params(serial));

describe("el dibujo de una tarjeta", () => {
  it("un WebP con la forma de la tarjeta; solo se guarda, y en privado, si está al día", async () => {
    await ponerTipo("nube", "cashback");
    const c = await con("nube", { saldo: 1285, ganado: 1285, ultimo: 90, visto: null });
    const r = await verTarjeta(c.serial, `?v=${c.programa_v}`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("cache-control")).toBe("private, max-age=300");
    const { format, width, height } = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    expect([format, width, height]).toEqual(["webp", 895, 1120]);
    // Con una `v` vieja (o inventada) no se queda en ningún sitio: sería el saldo de otro momento.
    for (const q of ["", "?v=0", "?v=999"]) expect((await verTarjeta(c.serial, q)).headers.get("cache-control")).toBe("private, no-store");
  });

  it("dos saldos, dos dibujos; el mismo saldo, el mismo", async () => {
    await ponerTipo("nube", "cashback");
    const de = async (saldo) => Buffer.from(await (await verTarjeta((await con("nube", { saldo, ganado: saldo, ultimo: 0, visto: null })).serial)).arrayBuffer());
    const [a, b, otra] = [await de(500), await de(1200), await de(500)];
    expect(a.equals(b)).toBe(false);
    expect(a.equals(otra)).toBe(true);
  });

  it("lo que no existe, no lo da: ni tarjetas de puntos, ni borradas; las fusionadas, la vigente", async () => {
    expect((await verTarjeta("no-existe")).status).toBe(404);
    const dePuntos = (await emitirPase("fade", {})).cliente;
    expect((await verTarjeta(dePuntos.serial)).status).toBe(404);

    await ponerTipo("nube", "cashback");
    const nueva = await con("nube", { saldo: 700, ganado: 700, ultimo: 0, visto: null });
    const vieja = await con("nube", { saldo: 300, ganado: 300, ultimo: 0, visto: null });
    expect(await store.fusionarClientes(vieja, nueva, { programa: nueva.programa })).toBeTruthy();
    const [a, b] = [await verTarjeta(vieja.serial), await verTarjeta(nueva.serial)];
    expect(a.status).toBe(200);
    expect(Buffer.from(await a.arrayBuffer()).equals(Buffer.from(await b.arrayBuffer()))).toBe(true);

    const llave = llaveDe(nueva);
    expect((await datos.POST(pedir(`/api/tarjeta/${nueva.serial}/datos`, { metodo: "POST", cuerpo: { accion: "borrar", llave } }), params(nueva.serial))).status).toBe(200);
    expect((await verTarjeta(nueva.serial)).status).toBe(410);
  });
});

describe("la muestra de una tienda", () => {
  const ver = (q) => deMuestra.GET(pedir(`/api/poster/muestra${q}`));
  it("solo dibuja la dirección canónica; lo demás va a ella", async () => {
    await ponerTipo("nube", "cashback");
    const r = await ver("?b=nube&v=loquesea&x=1");
    expect(r.status).toBe(308);
    const canonica = new URL(r.headers.get("location"));
    expect(canonica.pathname).toBe("/api/poster/muestra");
    const buena = await ver(canonica.search);
    expect(buena.status).toBe(200);
    expect(buena.headers.get("cache-control")).toContain("public");
    expect((await sharp(Buffer.from(await buena.arrayBuffer())).metadata()).format).toBe("webp");
  });
  it("de una tienda de puntos o que no existe, nada", async () => {
    expect([(await ver("?b=nube")).status, (await ver("?b=nadie")).status, (await ver("?b=../x")).status, (await ver("")).status]).toEqual([404, 404, 400, 400]);
  });
});

describe("la vista previa del dueño", () => {
  const pedirla = async (cuerpo, como = ["nube", "manager"]) => previa.POST(pedir("/api/poster/previa", { metodo: "POST", cuerpo, cookie: como ? await sesion(...como) : undefined }));

  it("solo el dueño de esa tienda o el admin", async () => {
    await ponerTipo("nube", "cashback");
    expect((await pedirla({ negocio: "nube" }, null)).status).toBe(401);
    for (const como of [["fade", "manager"], ["nube", "caja"]]) expect((await pedirla({ negocio: "nube" }, como)).status).toBe(403);
    expect((await pedirla({ negocio: "nube" })).status).toBe(200);
  });

  it("prueba un tipo sin guardarlo, con sus ejemplos y sus diseños", async () => {
    const r = await pedirla({ negocio: "nube", tipo: "cashback", programa: { porcentaje: 10 }, catalogo: true });
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const d = await r.json();
    expect(d.imagen).toMatch(/^data:image\/webp;base64,/);
    expect(d.campos.principales[0]).toMatchObject({ label: "TU SALDO", value: "12,85 €" });
    expect(d.campos.cabecera.value).toBe("10 %");
    expect(d.ejemplos).toContain("Recién sacada");
    expect(d.disenos.length).toBeGreaterThan(0);
    expect(Object.values(d.paleta).every((c) => typeof c === "string")).toBe(true);
    expect((await store.getNegocio("nube")).tipo).toBe("sellos");
  });

  it("nada de lo que llega entra tal cual en el dibujo", async () => {
    await ponerTipo("nube", "cashback");
    const limpia = await (await pedirla({ negocio: "nube" })).json();
    const mala = '"/><script>alert(1)</script>';
    for (const cuerpo of [
      { tema: { accent: mala, cardBg: "red", ink: "url(http://x)" } },
      { poster: { diseno: "../../etc", paleta: mala } },
      { ejemplo: "9e9" }, { ejemplo: -3 },
      { programa: { porcentaje: mala, minimo: { a: 1 } } },
    ]) {
      const r = await pedirla({ negocio: "nube", ...cuerpo });
      expect([200, 400], JSON.stringify(cuerpo)).toContain(r.status);
      expect(await r.text()).not.toContain("script");
    }
    // Un color que no es #rrggbb no cambia nada.
    const r = await pedirla({ negocio: "nube", tema: { accent: "red" } });
    if (r.status === 200) expect((await r.json()).paleta).toEqual(limpia.paleta);
  });

  it("con el estado de una tarjeta, esa; limpio, y sin pasarse de largo", async () => {
    await ponerTipo("nube", "cashback");
    const d = await (await pedirla({ negocio: "nube", estado: { saldo: 340, ganado: "<svg>" } })).json();
    expect(d.campos.principales[0].value).toBe("3,40 €");
    expect((await (await pedirla({ negocio: "nube", estado: null })).json()).campos.principales[0].value).toBe(euros(normalizarPrograma("cashback", null).bienvenida, { siempre: true }));
    expect((await pedirla({ negocio: "nube", estado: { saldo: 1, x: "a".repeat(9000) } })).status).toBe(400);
  });

  it("una cartilla de puntos, con sus reglas sin guardar; un cupón o un tipo inventado, no", async () => {
    const d = await (await pedirla({ negocio: "nube", poster: { diseno: "horno", paleta: "mantel" }, meta: 12, premio: "tarta gratis", catalogo: true, cuentas: { sellos: 5 } })).json();
    expect(d).toMatchObject({ diseno: "horno", paletaId: "mantel", campos: { cabecera: { value: "5 de 12" }, principales: [{ value: "Faltan 7 · tarta gratis" }] } });
    expect(d.imagen).toMatch(/^data:image\/webp;base64,/);
    expect(d.ejemplos).toContain("Premio listo");
    expect(d.disenos.filter((x) => x.propio).map((x) => x.id)).toEqual(["lacre", "vidrio", "vaquero", "horno", "pop"]);
    // Con tres en un pase, solo los que saben contarlas.
    const cartillas = ["Cookies", "Cafés", "Tartas"].map((nombre) => ({ nombre, marca: "taza", meta: 8, premio: "algo gratis" }));
    expect((await (await pedirla({ negocio: "nube", cartillas, catalogo: true })).json()).disenos.map((x) => x.id)).toEqual(["lacre", "vidrio", "vaquero", "horno", "pop"]);
    expect((await pedirla({ negocio: "nube", cuentas: { sellos: "<svg>", guardados: -4, sellos2: 1e9 } })).status).toBe(200);
    expect(await store.getNegocio("nube")).toMatchObject({ meta: 8, poster: null });
    expect((await pedirla({ negocio: "nube", tipo: "constructor" })).status).toBe(400);
    expect((await pedirla({ negocio: "forno" }, ["forno", "manager"])).status).toBe(400);
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await pedirla({ negocio: "nube" })).status).toBe(400); // hasta abrirlo (TIPOS_NUEVOS)
  });
});

describe("una cartilla a pantalla completa", () => {
  it("su dibujo por el serial, y el de la tienda en su página, solo si la tienda lo eligió", async () => {
    const { cliente } = await emitirPase("nube", {});
    expect((await verTarjeta(cliente.serial)).status).toBe(404);
    await store.saveNegocio("nube", { poster: { diseno: "vaquero", paleta: null } });
    const antes = await verTarjeta(cliente.serial, "?v=0-0-0-0-0-0");
    expect([antes.status, antes.headers.get("cache-control")]).toEqual([200, "private, max-age=300"]);
    await store.saveCliente({ ...(await store.getCliente(cliente.serial)), sellos: 3 });
    const despues = await verTarjeta(cliente.serial, "?v=0-0-0-0-0-0");
    expect(despues.headers.get("cache-control")).toBe("private, no-store"); // ya no es la de ahora
    expect(Buffer.from(await despues.arrayBuffer()).equals(Buffer.from(await antes.arrayBuffer()))).toBe(false);
    const { paleta } = await (await tarjeta.GET(pedir(`/api/tarjeta/${cliente.serial}`), params(cliente.serial))).json();
    expect(paleta.fondo).toMatch(/^#/);
    expect((await deMuestra.GET(pedir("/api/poster/muestra?b=nube"))).status).toBe(308);
  });
});

describe("la tarjeta web se pone al día sola", () => {
  const leer = async (serial) => (await tarjeta.GET(pedir(`/api/tarjeta/${serial}`), params(serial))).json();
  it("con los colores del diseño, y sin decir de quién es", async () => {
    await ponerTipo("nube", "cashback");
    const c = await con("nube", { saldo: 500, ganado: 500, ultimo: 0, visto: null }, "Marta Ruiz");
    const d = await leer(c.serial);
    expect(d.cliente.programa.cashback.saldo).toBe(500);
    expect(d.paleta.fondo).toMatch(/^#/);
    expect(JSON.stringify(d)).not.toMatch(/Marta|auth_token/);
  });
  it("la de una tienda de puntos, como siempre: sin colores de nada", async () => {
    const c = (await emitirPase("nube", {})).cliente;
    expect((await leer(c.serial)).paleta ?? null).toBeNull();
  });
});

describe("el tap de una tarjeta que va suelta (la de regalo)", () => {
  const cookieDe = (r) => r.cookies.get("tarjeta_nube")?.value;
  const cuantas = async () => (await store.listClientes("nube")).length;
  const suelta = CLAVES_TIPOS.find((k) => TIPOS[k].suelta);
  const cargada = () => TIPOS[suelta].ejemplos(normalizarPrograma(suelta, null), contexto({}))[0].estado;

  it("sin cargar, la misma; cargada, otra", async () => {
    await ponerTipo("nube", suelta);
    const serial = cookieDe(await tap.GET(pedir("/api/tap?b=nube")));
    expect(serial).toBeTruthy();
    // Dos toques seguidos no dejan dos.
    await tap.GET(pedir("/api/tap?b=nube", { cookie: `tarjeta_nube=${serial}` }));
    expect(await cuantas()).toBe(1);

    const c = await store.getCliente(serial);
    await store.guardarPrograma({ ...c, programa: { ...(c.programa || {}), [suelta]: cargada() } }, { revision: c.programa_v || 0 });
    const otra = cookieDe(await tap.GET(pedir("/api/tap?b=nube", { cookie: `tarjeta_nube=${serial}` })));
    expect(otra).toBeTruthy();
    expect(otra).not.toBe(serial);
    expect(await cuantas()).toBe(2);
  });

  it("si la tienda pide el nombre, la página no le enseña la de antes", async () => {
    await ponerTipo("nube", suelta, { pedirNombre: true });
    const c = await con("nube", cargada());
    const r = await tap.GET(pedir("/api/tap?b=nube", { cookie: `tarjeta_nube=${c.serial}` }));
    const destino = new URL(r.headers.get("location"));
    expect([destino.pathname, destino.searchParams.get("nuevo")]).toEqual(["/nube", "1"]);
    const alta = await tap.POST(pedir("/api/tap?b=nube", { metodo: "POST", cuerpo: { nombre: "Ana" }, cookie: `tarjeta_nube=${c.serial}` }));
    expect(cookieDe(alta)).not.toBe(c.serial);
    expect(await cuantas()).toBe(2);
  });

  it("en los demás tipos, siempre la suya aunque lleve saldo", async () => {
    await ponerTipo("nube", "cashback");
    const c = await con("nube", { saldo: 500, ganado: 500, ultimo: 0, visto: null });
    await tap.GET(pedir("/api/tap?b=nube", { cookie: `tarjeta_nube=${c.serial}` }));
    expect(await cuantas()).toBe(1);
  });
});

describe("qué le suena al cliente", () => {
  const AHORA = Date.now();
  /** Todas las tarjetas de ejemplo de un tipo y lo que la caja puede hacer con cada una. */
  function* jugadas(clave) {
    const negocio = { slug: "x", nombre: "Nube Café", tipo: clave, programa: normalizarPrograma(clave, null), tema: {} };
    const ctx = contexto(negocio, AHORA);
    for (const e of TIPOS[clave].ejemplos(negocio.programa, ctx)) {
      const antes = { serial: "s", creado: null, programa: { [clave]: e.estado }, programa_v: 1 };
      for (const a of accionesDePrograma(antes, negocio, ctx)) {
        if (a.motivo) continue;
        const valores = !a.entrada ? [null] : a.entrada.tipo === "opcion" ? a.entrada.opciones.map((o) => o.valor) : [a.entrada.min ?? 1, 300, 700].filter((v) => v <= (a.entrada.max ?? 1e6));
        for (const valor of valores) {
          const r = aplicarPrograma(antes, negocio, a.clave, { valor }, ctx);
          if (r.ok) yield { a, valor, antes, despues: r.cliente, negocio, ctx, quien: `${clave} · ${e.nombre} · ${a.clave} ${valor ?? ""}` };
        }
      }
    }
  }
  const sonoro = (c, n, ctx) => camposDePrograma(c, n, ctx).principales.find((f) => f.changeMessage);

  it.each(CLAVES_TIPOS)("%s: lo de cada visita suena si cambia lo que dice, con su frase", (clave) => {
    for (const { a, antes, despues, negocio, ctx, quien } of jugadas(clave)) {
      if (a.papel === "correccion") continue;
      const [x, y] = [sonoro(antes, negocio, ctx), sonoro(despues, negocio, ctx)];
      const aviso = avisoDeCambio(antes, despues, negocio);
      const cambia = Boolean(y) && camposDePrograma(antes, negocio, ctx).principales.some((f) => f.key === y.key && String(f.value) !== String(y.value));
      if (cambia) expect(aviso, quien).toEqual({ titulo: "Nube Café", cuerpo: y.changeMessage.replace("%@", () => String(y.value)), tipo: "programa" });
      else if (x?.key === y?.key) expect(aviso, quien).toBeNull();
    }
  });

  it("sin cambio, o sin `antes` (la caja corrigiendo un error), nada", () => {
    const negocio = { slug: "x", nombre: "N", tipo: "cashback", programa: normalizarPrograma("cashback", null), tema: {} };
    const c = { serial: "s", programa: { cashback: { saldo: 1000 } } };
    expect([avisoDeCambio(c, c, negocio), avisoDeCambio(null, c, negocio)]).toEqual([null, null]);
  });
});

describe("borrar mi tarjeta dice lo que se pierde", () => {
  const ver = async (c, mas = {}) => (await datos.POST(pedir(`/api/tarjeta/${c.serial}/datos`, { metodo: "POST", cuerpo: { accion: "ver", llave: llaveDe(c), ...mas } }), params(c.serial))).json();

  it("lo pagado y sin gastar, con su cifra y su PIN", async () => {
    await ponerTipo("nube", "saldo");
    const c = await con("nube", { pagado: 3000, regalado: 860, recarga: 0, extra: 0, pago: 0, pagoRegalo: 0 });
    const d = await ver(c);
    expect(d.pierde).toEqual({ lineas: ["Tu saldo ahora es 38,60 €"], pagado: true });
    expect(d.pin).toMatch(/^\d{4}$/);
    // Sin la llave no se dice nada, tampoco el PIN: el serial va en el QR.
    const r = await datos.POST(pedir(`/api/tarjeta/${c.serial}/datos`, { metodo: "POST", cuerpo: { accion: "ver" } }), params(c.serial));
    expect(r.status).toBe(403);
    expect(await r.text()).not.toContain(d.pin);
  });

  it("los usos de un bono; y lo que no se ha pagado, sin decir que sí", async () => {
    await ponerTipo("nube", "bono");
    expect((await ver(await con("nube", { quedan: 7, total: 10, bono: 10, precio: 1530 }))).pierde).toEqual({ lineas: ["Tu bono ahora: 7 cafés"], pagado: true });
    await ponerTipo("fade", "cashback");
    const c = await ver(await con("fade", { saldo: 500, ganado: 500, ultimo: 0, visto: null }));
    expect(c).toMatchObject({ pierde: { lineas: ["Tu saldo ahora es 5,00 €"], pagado: false } });
    expect(c.pin).toBeUndefined();
  });

  it("en todos los tipos, algo si lleva algo y nada si no lleva nada", async () => {
    let n = 0;
    for (const tipo of CLAVES_TIPOS) {
      ip++; // 30 por minuto
      await ponerTipo("nube", tipo);
      const negocio = await store.getNegocio("nube");
      for (const e of TIPOS[tipo].ejemplos(negocio.programa, contexto(negocio))) {
        const c = await con("nube", e.estado), d = await ver(c), quien = `${tipo} · ${e.nombre}`;
        const { estado } = vistaDePrograma(c, negocio);
        expect(d.pierde.lineas.length > 0, quien).toBe(!["nueva", "gastada", "caducada"].includes(estado));
        expect(d.pierde.pagado, quien).toBe(debeAlgo(c.programa));
        expect(d.pierde.lineas.join(), quien).not.toMatch(/%@|undefined|null/);
        n++;
      }
    }
    expect(n).toBeGreaterThan(CLAVES_TIPOS.length);
    await ponerTipo("nube", "puntos");
    const [{ estado }] = TIPOS.puntos.ejemplos(normalizarPrograma("puntos", null), contexto({}));
    expect((await ver(await con("nube", estado))).pierde.lineas[0]).toBe(`${estado.puntos} puntos`);
  });

  it("lo que queda de otro tipo, aunque la tienda ya no lo lleve", async () => {
    await ponerTipo("nube", "bono");
    const c = await con("nube", { quedan: 4, total: 10, bono: 10, precio: 1530 });
    await store.saveNegocio("nube", { tipo: "sellos" });
    expect((await ver(c)).pierde).toEqual({ lineas: ["Bono: 4 sin usar"], pagado: true });
  });

  it("la de puntos, como siempre", async () => {
    const { cliente } = await emitirPase("fade", {});
    expect(await ver(cliente)).toEqual({ codigo: cliente.codigo, promos: true });
  });
});
