import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from "vitest";
import { inflateRawSync } from "node:zlib";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { TIPOS, aplicarPrograma, accionesDePrograma, camposDePrograma } from "@/lib/tipos/motor";
import { componerNegocio, SEMILLAS } from "@/lib/negocios";
import { construirPassJson, camposDelPase, camposDelPoster, accionesDestacadas, llevaPin, hexARgb } from "@/lib/apple/pase";
import { construirClase, construirObjeto, claseDe, idClase, rutaImagenGrande } from "@/lib/google/pase";
import * as api from "@/lib/google/api";
import { generarPkpass } from "@/lib/apple/firmar";
import { imagenesDelPase, posterDelPase } from "@/lib/apple/imagenes";
import { pinDeTarjeta } from "@/lib/pinTarjeta";
import { cadenaDePrueba, aBase64 } from "../scripts/lib/certs.mjs";

// Los pases de los tipos nuevos (lib/tipos). Se recorren TODOS los que haya: un tipo nuevo
// pasa por aquí sin escribir un test. Lo que se firma y se dibuja de verdad, con uno.

const APP = "https://tarjetas.example.com";
const OPC = { passTypeId: "pass.dev.prueba", teamId: "ABCDE12345", appUrl: APP };
const NOMBRE = "Marta Ruiz"; // no puede salir en ningún pase
const CLAVES = Object.keys(TIPOS);

const tienda = (tipo, config = {}) => componerNegocio("prueba", {
  nombre: "Panadería Prueba", tipo,
  config: { contacto: { telefono: "+34 600 000 000", web: "https://prueba.example", instagram: "prueba" }, ...config },
});
const hace = (min) => new Date(Date.now() - min * 60_000).toISOString();
const tarjeta = (tipo, estado, extra = {}) => ({
  serial: "3f1c2b1a-1111-4222-8333-444455556666", negocio: "prueba", codigo: "K7M", nombre: NOMBRE, auth_token: "b".repeat(48),
  creado: hace(60 * 24 * 30), actualizado: hace(60 * 24), ultima_visita: hace(60 * 24), mensaje: null, promos_no: null,
  sellos: 0, premios: 0, programa: estado ? { [tipo]: estado } : null, programa_v: 3, ...extra,
});
/** [nombre, negocio, cliente] de cada ejemplo de cada tipo, y una recién sacada. */
const casosEn = (ahora) => CLAVES.flatMap((tipo) => {
  const negocio = tienda(tipo), ctx = { ahora, zona: "Europe/Madrid" };
  return [["sin estado", null], ...TIPOS[tipo].ejemplos(negocio.programa, ctx).map((e) => [e.nombre, e.estado])]
    .map(([n, estado]) => [`${tipo}: ${n}`, negocio, tarjeta(tipo, estado)]);
});
const CASOS = casosEn(Date.now());
const pasePara = (cliente, negocio, extra = {}) => construirPassJson(cliente, negocio, { ...OPC, ...extra });
const cara = (estilo) => Object.entries(estilo).filter(([k]) => k !== "backFields").flatMap(([, v]) => v);

/** Lo que haría sonar el iPhone: campos que ya estaban, han cambiado y ahora llevan changeMessage. */
function suenan(antes, despues, estilo) {
  const previos = new Map(cara(antes[estilo]).map((f) => [f.key, f.value]));
  return cara(despues[estilo]).filter((f) => f.changeMessage && previos.has(f.key) && previos.get(f.key) !== f.value).map((f) => f.key);
}
const ESTILOS = ["storeCard", "posterGeneric"];

describe("pass.json de un tipo nuevo", () => {
  it.each(CASOS)("%s: los dos estilos, sin claves repetidas y con lo que cabe", (_n, negocio, cliente) => {
    const p = pasePara(cliente, negocio);
    for (const estilo of ESTILOS) {
      const claves = Object.values(p[estilo]).flat().map((f) => f.key);
      expect(new Set(claves).size, `${estilo}: ${claves}`).toBe(claves.length);
      for (const f of Object.values(p[estilo]).flat()) {
        expect(f.label, f.key).toBeTruthy();
        expect(String(f.value).length, f.key).toBeGreaterThan(0);
      }
      expect(p[estilo].headerFields).toHaveLength(1);
      expect(p[estilo].backFields.map((f) => f.key)).toEqual(expect.arrayContaining(["como", "contacto-telefono", "contacto-web", "codigo", "datos", "privacidad"]));
    }
    // El póster: 1 o 2 principales y UN pie (el segundo no se ve). La fila de respaldo, dos huecos.
    expect(p.posterGeneric.primaryFields.length).toBeGreaterThan(0);
    expect(p.posterGeneric.primaryFields.length).toBeLessThanOrEqual(2);
    expect(p.posterGeneric.footerFields).toHaveLength(1);
    expect(p.storeCard.secondaryFields.length + p.storeCard.auxiliaryFields.length).toBe(2);
    expect(p).not.toHaveProperty("voided");
    // Va dibujado en el arte: como texto, Wallet lo escribía otra vez encima.
    expect(p).not.toHaveProperty("logoText");
    expect(p.organizationName).toBe(negocio.nombre);
    expect(p.description).toBe(`${TIPOS[negocio.tipo].nombre} de Panadería Prueba`);
    // Ni el nombre del cliente ni la palabra que no se dice en pantalla.
    expect(JSON.stringify(p)).not.toContain("Marta");
    expect(JSON.stringify([p.storeCard, p.posterGeneric])).not.toMatch(/\bsellos?\b/i);
  });

  it.each(CASOS)("%s: suena un solo campo, el mismo en los dos estilos", (_n, negocio, cliente) => {
    const p = pasePara(cliente, negocio);
    const sonoros = ESTILOS.map((e) => cara(p[e]).filter((f) => f.changeMessage).map(({ key, value, changeMessage }) => ({ key, value, changeMessage })));
    expect(sonoros[0]).toHaveLength(1);
    expect(sonoros[0]).toEqual(sonoros[1]);
    expect(sonoros[0][0].changeMessage).toContain("%@");
    // Lo que no cabe en la fila de respaldo no se pierde: va al reverso.
    const enTotal = Object.values(p.storeCard).flat().map((f) => f.key);
    for (const f of p.posterGeneric.primaryFields) expect(enTotal).toContain(f.key);
  });

  it("los colores son los del diseño; si no llegan o no valen, los de la tienda", () => {
    const [, negocio, cliente] = CASOS[1];
    const p = pasePara(cliente, negocio, { colores: { fondo: "#07231b", tinta: "#fdf8e8", suave: "no" } });
    expect(p).toMatchObject({ backgroundColor: hexARgb("#07231b"), foregroundColor: hexARgb("#fdf8e8") });
    expect(p.labelColor).toBe(pasePara(cliente, negocio).labelColor);
    expect(pasePara(cliente, negocio).backgroundColor).toBe(hexARgb(negocio.tema.cardBg));
  });

  it("los botones: llamar y la web, como mucho, y solo si están bien", () => {
    const con = (contacto) => accionesDestacadas({ contacto });
    expect(accionesDestacadas(tienda(CLAVES[0]))).toEqual([
      { identifier: "llamar", type: "call", url: "tel:+34600000000" },
      { identifier: "web", type: "shop", url: "https://prueba.example/" },
    ]);
    expect(con(null)).toEqual([]);
    expect(con({ instagram: "prueba" })).toEqual([]);
    expect(con({ web: "https://panadería.es" })[0].url).toBe("https://xn--panadera-i2a.es/");
    expect(pasePara(tarjeta(CLAVES[0], null), tienda(CLAVES[0], { contacto: null }))).not.toHaveProperty("featuredActions");
  });

  it("el PIN solo va en el reverso y solo si se le pasa; lo llevan las de dinero pagado", () => {
    const [, negocio, cliente] = CASOS[1];
    for (const estilo of ESTILOS) {
      expect(pasePara(cliente, negocio)[estilo].backFields.some((f) => f.key === "pin")).toBe(false);
      const p = pasePara(cliente, negocio, { pin: "0421" });
      expect(p[estilo].backFields.find((f) => f.key === "pin")).toEqual({ key: "pin", label: "PIN de tu tarjeta", value: "0421" });
      expect(JSON.stringify(cara(p[estilo]))).not.toContain("0421");
    }
    for (const [clave, t] of Object.entries(TIPOS)) expect(llevaPin({ tipo: clave })).toBe(t.dinero && t.prepago);
    expect(llevaPin(SEMILLAS.nube)).toBe(false);
  });

  it("una tarjeta que se regala se puede pasar; las demás no", () => {
    for (const [clave, t] of Object.entries(TIPOS)) {
      expect(pasePara(tarjeta(clave, null), tienda(clave)).sharingProhibited).toBe(t.suelta ? undefined : true);
    }
  });

  it.each(CLAVES)("%s: borrada o pasada a otra, anulada, sin cifras y diciéndolo en el campo que suena", (tipo) => {
    const negocio = tienda(tipo, { promo: "2x1" });
    const viva = pasePara(tarjeta(tipo, null), negocio);
    for (const extra of [{ borrado_en: hace(1), programa: null }, { fusionado_en: "otra", programa: null }]) {
      const p = pasePara(tarjeta(tipo, null, extra), negocio, { pin: "0421" });
      expect(p.voided).toBe(true);
      expect(p).not.toHaveProperty("featuredActions");
      for (const estilo of ESTILOS) {
        expect(cara(p[estilo]).map((f) => f.key)).toEqual(["aviso"]);
        expect(suenan(viva, p, estilo)).toEqual(["aviso"]);
      }
      expect(JSON.stringify(p)).not.toMatch(/0421|€/);
      expect(p.storeCard.backFields.some((f) => f.key === "datos")).toBe(!extra.borrado_en);
    }
  });
});

// Con dos campos cambiando a la vez, el iPhone enseña uno cualquiera (o «el pase ha
// cambiado»). Cada cosa que pasa mueve uno solo de los que suenan.
describe("qué suena en el iPhone", () => {
  /** La primera acción que cuenta como visita y se puede hacer, con lo que pide. */
  function visita(cliente, negocio) {
    for (const a of accionesDePrograma(cliente, negocio)) {
      if (!a.visita || a.motivo) continue;
      const e = a.entrada;
      const valor = !e ? null : e.tipo === "opcion" ? e.opciones.find((o) => o.listo !== false)?.valor : Math.max(e.min ?? 1, Math.min(e.max ?? 1000, e.tipo === "euros" ? 1000 : 1));
      const r = aplicarPrograma(cliente, negocio, a.clave, { valor });
      if (r.ok) return r.cliente;
    }
    return null;
  }
  // Lo mismo que hace /api/accion al guardar: guardarPrograma y registrarVisita.
  const alVenir = (c) => ({ ...c, mensaje: null, actualizado: new Date(Date.now() - 5).toISOString(), ultima_visita: new Date().toISOString() });

  it.each(CASOS)("%s", (_n, sinPromo, cliente) => {
    const conPromo = { ...sinPromo, promo: "Hoy, dos por uno en croissants" };
    const conMensaje = { ...cliente, mensaje: "Te echamos de menos", actualizado: hace(0) };
    const p = (c, n) => pasePara(c, n);
    for (const estilo of ESTILOS) {
      // Llegan la promo y el PARA TI, con y sin promo debajo: suena el aviso.
      expect(suenan(p(cliente, sinPromo), p({ ...cliente, actualizado: hace(0) }, conPromo), estilo)).toEqual(["aviso"]);
      expect(suenan(p(cliente, sinPromo), p(conMensaje, sinPromo), estilo)).toEqual(["aviso"]);
      expect(suenan(p(cliente, conPromo), p(conMensaje, conPromo), estilo)).toEqual(["aviso"]);
      // Quitar la promo no suena.
      expect(suenan(p(cliente, conPromo), p({ ...cliente, actualizado: hace(0) }, sinPromo), estilo)).toEqual([]);

      const despues = visita(cliente, sinPromo);
      if (!despues) continue; // un bono sin vender, un socio sin alta: no hay nada que hacer en una visita
      const delTipo = cara(p(cliente, sinPromo)[estilo]).find((f) => f.changeMessage).key;
      // Una visita: como mucho el campo del tipo, también con promo, con mensaje o con los dos.
      const a = suenan(p(cliente, sinPromo), p(alVenir(despues), sinPromo), estilo);
      expect([[], [delTipo]]).toContainEqual(a);
      expect(suenan(p(cliente, conPromo), p(alVenir(despues), conPromo), estilo)).toEqual(a);
      expect(suenan(p(conMensaje, sinPromo), p(alVenir(despues), sinPromo), estilo)).toEqual(a);
      expect(suenan(p(conMensaje, conPromo), p(alVenir(despues), conPromo), estilo)).toEqual(a);
      // Y una promo nueva después de esa visita vuelve a sonar.
      expect(suenan(p(alVenir(despues), conPromo), p({ ...alVenir(despues), ultima_visita: hace(200), actualizado: hace(0) }, { ...conPromo, promo: "Otra cosa" }), estilo)).toEqual(["aviso"]);
    }
  });

  it("cashback: el saldo suena también con una promo puesta (es el aviso de que alguien gasta)", () => {
    const negocio = { ...tienda("cashback"), promo: "2x1" };
    const antes = tarjeta("cashback", { saldo: 500, ganado: 500, ultimo: 0, visto: null });
    const despues = alVenir({ ...antes, programa: { cashback: { saldo: 200, ganado: 500, ultimo: -300, visto: null } } });
    expect(suenan(pasePara(antes, negocio), pasePara(despues, negocio), "posterGeneric")).toEqual(["saldo"]);
    expect(pasePara(despues, negocio).posterGeneric.footerFields[0]).toEqual({ key: "aviso", label: "PROMO", value: "2x1" });
  });

  // Una racha que se rompe, un saldo que caduca, un nivel que se pierde: nadie ha hecho nada.
  const T0 = Date.parse("2026-12-16T10:00:00Z"), dia = 86_400_000; // un miércoles
  it.each(casosEn(T0))("%s: lo que cambia solo con el tiempo no tapa la promo ni suena al ponerla al día", (_n, negocio, cliente) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(T0);
      const alMomento = tarjeta(negocio.tipo, cliente.programa?.[negocio.tipo] ?? null, { creado: new Date(T0 - 90 * dia).toISOString(), ultima_visita: new Date(T0).toISOString(), actualizado: new Date(T0).toISOString() });
      const antes = pasePara(alMomento, negocio);
      const delTipo = cara(antes.posterGeneric).find((f) => f.changeMessage)?.key;
      for (const dias of [9, 21, 70, 400]) {
        vi.setSystemTime(T0 + dias * dia);
        const ahora = { ...alMomento, actualizado: new Date().toISOString() };
        for (const estilo of ESTILOS) {
          expect(suenan(antes, pasePara(ahora, negocio), estilo), `${dias} días`).toEqual([]);
          expect(suenan(antes, pasePara(ahora, { ...negocio, promo: "2x1" }), estilo), `${dias} días, promo`).toEqual(["aviso"]);
        }
        // Al volver sí suena lo suyo, si cambia.
        const vuelve = visita(ahora, negocio);
        if (vuelve) expect([[], [delTipo]]).toContainEqual(suenan(pasePara(ahora, negocio), pasePara(alVenir(vuelve), negocio), "posterGeneric"));
      }
    } finally { vi.useRealTimers(); }
  });

  it("racha: al volver tras romperse, suena la nueva", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const negocio = tienda("racha");
      vi.setSystemTime(T0);
      const c = tarjeta("racha", { racha: 3, visto: "2026-12-16", seguidas: 3, mejor: 3 }, { ultima_visita: new Date(T0).toISOString(), actualizado: new Date(T0).toISOString() });
      vi.setSystemTime(T0 + 40 * dia);
      const rota = pasePara(c, negocio), campo = (p) => p.posterGeneric.primaryFields.find((f) => f.key === "racha");
      expect(campo(rota)).toMatchObject({ value: "0 de 4" });
      expect(campo(rota)).not.toHaveProperty("changeMessage");
      expect(suenan(rota, pasePara(alVenir(visita(c, negocio)), negocio), "posterGeneric")).toEqual(["racha"]);
    } finally { vi.useRealTimers(); }
  });

  it("quien dijo que no a las promos no ve ninguna, ni la suya ni la de todos", () => {
    const [, negocio, cliente] = CASOS[1];
    const p = pasePara({ ...cliente, promos_no: hace(10), mensaje: "Ven" }, { ...negocio, promo: "2x1" });
    expect(JSON.stringify(p)).not.toMatch(/2x1|"Ven"/);
    expect(p.posterGeneric.footerFields[0].label).toBe(camposDePrograma(cliente, negocio).pie.label);
  });

  it("los mensajes van enteros en el reverso; `soloCuentas` los quita de la cara", () => {
    const [, negocio, cliente] = CASOS[1];
    const c = { ...cliente, mensaje: "Ven" }, n = { ...negocio, promo: "2x1" };
    expect(camposDelPoster(c, n).backFields.slice(0, 2).map((f) => f.value)).toEqual(["Ven", "2x1"]);
    expect(camposDelPase(c, n).auxiliaryFields[0]).toMatchObject({ key: "aviso", label: "PARA TI", value: "Ven" });
    expect(camposDelPase(c, n, { soloCuentas: true }).auxiliaryFields[0].label).toBe(camposDePrograma(c, n).pie.label);
  });
});

// ------------------------------------------------------------------ firmado de verdad
function leerZip(buffer) {
  const ficheros = {};
  let i = 0;
  while (buffer.readUInt32LE(i) === 0x04034b50) {
    const metodo = buffer.readUInt16LE(i + 8), tam = buffer.readUInt32LE(i + 18);
    const largoNombre = buffer.readUInt16LE(i + 26), largoExtra = buffer.readUInt16LE(i + 28);
    const nombre = buffer.toString("utf8", i + 30, i + 30 + largoNombre);
    const inicio = i + 30 + largoNombre + largoExtra;
    const datos = buffer.subarray(inicio, inicio + tam);
    ficheros[nombre] = metodo === 8 ? inflateRawSync(datos) : Buffer.from(datos);
    i = inicio + tam;
  }
  return ficheros;
}

describe("el .pkpass", () => {
  let cadena;
  beforeAll(() => { cadena = cadenaDePrueba(); });
  beforeEach(() => {
    vi.stubEnv("APPLE_PASS_TYPE_ID", cadena.passTypeId);
    vi.stubEnv("APPLE_TEAM_ID", cadena.teamId);
    vi.stubEnv("APPLE_PASS_CERT", aBase64(cadena.certPem));
    vi.stubEnv("APPLE_PASS_KEY", aBase64(cadena.keyPem));
    vi.stubEnv("APPLE_WWDR_CERT", aBase64(cadena.wwdrPem));
    vi.stubEnv("APP_URL", APP);
    vi.stubEnv("SUPABASE_URL", "");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  // passkit-generator tira en silencio lo que no le gusta: aquí se abre el zip y se compara.
  it.each(CLAVES)("%s: nada se pierde al firmar, y lleva el arte a tres escalas", async (tipo) => {
    const avisos = vi.spyOn(console, "warn"), errores = vi.spyOn(console, "error");
    const [, negocio, cliente] = CASOS.filter(([n]) => n.startsWith(`${tipo}:`))[1];
    const conTodo = { ...negocio, promo: "2x1 en croissants", ubicaciones: [{ lat: 39.47, lng: -0.37 }] };
    const z = leerZip(await generarPkpass(cliente, conTodo));
    const p = JSON.parse(z["pass.json"].toString("utf8"));
    const poster = await posterDelPase(cliente, conTodo);
    const pedido = construirPassJson(cliente, conTodo, {
      ...OPC, passTypeId: cadena.passTypeId, teamId: cadena.teamId, web: p.storeCard.backFields.at(-1).value.split("/privacidad")[0],
      enlaceDatos: /href="([^"]+)"/.exec(p.storeCard.backFields.find((f) => f.key === "datos").attributedValue)[1],
      colores: poster.paleta, pin: llevaPin(negocio) ? pinDeTarjeta(cliente) : null,
    });
    // transitType y demás no los ponemos; todo lo que pedimos, está.
    expect(p).toMatchObject(pedido);
    for (const estilo of ESTILOS) for (const [zona, campos] of Object.entries(pedido[estilo])) expect(p[estilo][zona] ?? [], `${estilo}.${zona}`).toHaveLength(campos.length);
    expect(p.backgroundColor).toBe(hexARgb(poster.paleta.fondo));
    expect(p.posterGeneric.backFields.some((f) => f.key === "pin")).toBe(llevaPin(negocio));
    expect(errores).not.toHaveBeenCalled();
    expect(avisos.mock.calls.flat().filter((m) => /key|invalid|validat/i.test(String(m)))).toEqual([]);

    const medidas = { artwork: [358, 448], strip: [375, 123], primaryLogo: [30, 30], icon: [29, 29] };
    for (const [nombre, [w, h]] of Object.entries(medidas)) {
      for (const [sufijo, k] of [["", 1], ["@2x", 2], ["@3x", 3]]) {
        const m = await sharp(z[`${nombre}${sufijo}.png`]).metadata();
        expect([m.width, m.height, m.format], `${nombre}${sufijo}`).toEqual([w * k, h * k, "png"]);
      }
    }
  }, 60_000);

  it("dos clientes con otro saldo no comparten ni banda ni arte; el mismo saldo, sí", async () => {
    const negocio = tienda("cashback");
    const con = (saldo) => tarjeta("cashback", { saldo, ganado: 5000, ultimo: 0, visto: null });
    const [a, b, a2] = [await imagenesDelPase(negocio, con(1285)), await imagenesDelPase(negocio, con(4710)), await imagenesDelPase(negocio, { ...con(1285), serial: "otro" })];
    for (const f of ["strip@3x.png", "artwork@3x.png", "artwork.png"]) {
      expect(a[f].equals(b[f]), f).toBe(false);
      expect(a[f], f).toBe(a2[f]); // de la memoria
    }
    // Otra config de la tienda es otra imagen, aunque el saldo no cambie.
    const otra = await imagenesDelPase(tienda("cashback", { programas: { cashback: { porcentaje: 9 } } }), con(1285));
    expect(otra["strip@3x.png"].equals(a["strip@3x.png"])).toBe(false);
  }, 60_000);

  it("borrada: el arte va sin cifra (el estado de partida enseñaría un saldo que no existe)", async () => {
    const negocio = tienda("cashback");
    const borrada = tarjeta("cashback", null, { borrado_en: hace(1) });
    const p = await posterDelPase(borrada, negocio);
    expect(p.frente()).toBe("");
    const [vacia, nueva] = [await imagenesDelPase(negocio, borrada), await imagenesDelPase(negocio, tarjeta("cashback", null))];
    expect(vacia["artwork@3x.png"].equals(nueva["artwork@3x.png"])).toBe(false);
    expect(await posterDelPase(borrada, SEMILLAS.nube)).toBeNull();
  }, 60_000);

  it("el logo de la tarjeta de respaldo va con la tinta del diseño, no con el color de la tienda", async () => {
    const negocio = tienda("cashback", { tema: { accent: "#07231b" } }); // del mismo color que el fondo del diseño
    const c = tarjeta("cashback", null);
    const { tinta } = (await posterDelPase(c, negocio)).paleta;
    const { data, info } = await sharp((await imagenesDelPase(negocio, c))["logo@3x.png"]).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const solido = [...Array(info.width * info.height).keys()].find((i) => data[i * 4 + 3] === 255);
    expect(`#${data.subarray(solido * 4, solido * 4 + 3).toString("hex")}`).toBe(tinta);
  }, 60_000);

  it("una cartilla de puntos sigue llevando lo de siempre: ni póster ni arte", async () => {
    const c = { ...tarjeta("sellos", null), negocio: "nube", sellos: 3 };
    const z = leerZip(await generarPkpass(c, { ...SEMILLAS.nube, promo: null, ubicaciones: [] }));
    const p = JSON.parse(z["pass.json"].toString("utf8"));
    expect(p).not.toHaveProperty("posterGeneric");
    expect(p).not.toHaveProperty("featuredActions");
    expect(Object.keys(z).filter((f) => /artwork|primaryLogo/.test(f))).toEqual([]);
    expect(p.sharingProhibited).toBe(true);
  });

  it("con botones, la cartilla firmada lleva sus dos botones y no pierde nada más", async () => {
    const c = { ...tarjeta("sellos", null), negocio: "nube", sellos: 3 };
    const contacto = { telefono: "+34 600 00 00 00", web: "https://club.example", botones: [{ tipo: "bookAppointment", destino: "https://club.example/Booking/Grid.aspx?a=1&b=%7B2%7D" }, { tipo: "call", destino: "+34 600 00 00 00" }] };
    const firmado = async (extra) => JSON.parse(leerZip(await generarPkpass(c, { ...SEMILLAS.nube, promo: null, ubicaciones: [], ...extra }))["pass.json"].toString("utf8"));
    const [p, antes] = [await firmado({ contacto }), await firmado({ contacto: null })];
    expect(p.featuredActions).toEqual([
      { identifier: "reservar", type: "bookAppointment", url: contacto.botones[0].destino },
      { identifier: "llamar", type: "call", url: "tel:+34600000000" },
    ]);
    expect(Object.keys(p).filter((k) => k !== "featuredActions").sort()).toEqual(Object.keys(antes).sort());
    expect(p.storeCard.backFields).toHaveLength(antes.storeCard.backFields.length + 3);
  });
});

// ------------------------------------------------------------------ Google
describe("Google Wallet", () => {
  const ISSUER = "3388000000022222";
  const G = { issuerId: ISSUER, appUrl: APP };

  it.each(CASOS)("%s: puntos, imagen propia y textos que Google acepta", (_n, negocio, cliente) => {
    const o = construirObjeto(cliente, { ...negocio, promo: "2x1" }, { ...G, pin: "0421" });
    expect(o).toMatchObject({ id: `${ISSUER}.${cliente.serial}`, classId: claseDe(ISSUER, negocio), state: "ACTIVE", accountId: "K7M" });
    expect(o.loyaltyPoints.label).toBeTruthy();
    for (const h of [o.loyaltyPoints, o.secondaryLoyaltyPoints].filter(Boolean)) {
      const { string, money } = h.balance;
      expect(Boolean(string) !== Boolean(money)).toBe(true);
      if (money) { expect(money.currencyCode).toBe("EUR"); expect(money.micros).toMatch(/^\d+$/); }
    }
    expect(o.heroImage.sourceUri.uri).toBe(`${APP}${rutaImagenGrande(cliente, negocio)}`);
    expect(o.heroImage.sourceUri.uri).toMatch(new RegExp(`/api/poster/${cliente.serial}/google\\?v=3&d=[0-9a-z]+$`));
    const ids = o.textModulesData.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of o.textModulesData) {
      expect(m.id).toMatch(/^[\w-]+$/);
      expect(m.header.length).toBeLessThanOrEqual(35);
      expect(m.body.length).toBeGreaterThan(0);
      expect(m.body.length).toBeLessThanOrEqual(500);
    }
    expect(o.messages.map((m) => m.id)).toEqual(["promo"]);
    expect(JSON.stringify(o)).not.toMatch(/Marta|Premios guardados|accountName/);
  });

  it("la clase: el tipo por nombre, el color del diseño y varias personas solo si se regala", () => {
    for (const [clave, t] of Object.entries(TIPOS)) {
      const n = tienda(clave), c = construirClase(n, { ...G, color: "#07231b" });
      expect(c).toMatchObject({ issuerName: "Panadería Prueba", programName: t.nombre, hexBackgroundColor: "#07231b" });
      expect(c.id).toBe(t.suelta ? `${ISSUER}.prueba.${clave}` : idClase(ISSUER, "prueba"));
      expect(c.multipleDevicesAndHoldersAllowedStatus).toBe(t.suelta ? "MULTIPLE_HOLDERS" : "ONE_USER_ALL_DEVICES");
      expect(c.textModulesData.find((m) => m.id === "como").body).toBe(t.frase(n.programa));
      // Sin color (la vista previa del navegador), el de siempre.
      expect(construirClase(n, G).hexBackgroundColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(construirClase(SEMILLAS.nube, { ...G, color: "#07231b" }).hexBackgroundColor).not.toBe("#07231b");
  });

  it("cashback: el saldo va como dinero, en millonésimas", () => {
    const o = construirObjeto(tarjeta("cashback", { saldo: 123_485, ganado: 0, ultimo: 0, visto: null }), tienda("cashback"), G);
    expect(o.loyaltyPoints).toEqual({ label: "Tu saldo", balance: { money: { micros: "1234850000", currencyCode: "EUR" } } });
    expect(o.secondaryLoyaltyPoints).toEqual({ label: "Vuelve", balance: { string: "5 %" } });
  });

  // Al revés que en Apple, donde la cifra ya la dice el dibujo: aquí lo primero que se lee.
  it("el primer hueco es lo que la tarjeta enseña en grande; el segundo, lo que suena", () => {
    const con = (tipo, i = 0) => {
      const n = tienda(tipo), o = construirObjeto(tarjeta(tipo, TIPOS[tipo].ejemplos(n.programa, { ahora: Date.now(), zona: "Europe/Madrid" })[i].estado), n, G);
      return [o, o.loyaltyPoints, o.secondaryLoyaltyPoints];
    };
    const [o, uno, dos] = con("puntos");
    expect(uno).toEqual({ label: "Puntos", balance: { string: "340" } });
    expect(dos).toEqual({ label: "Faltan", balance: { string: "160 puntos" } });
    expect(o.textModulesData.map((m) => m.id)).toContain("siguiente"); // no se pierde
    expect(con("socio").slice(1).map((h) => h.label)).toEqual(["Socio", "Hasta el"]);
    expect(con("saldo")[1].balance.money.micros).toBe("38600000");
    expect(con("racha")[1]).toEqual({ label: "Tu racha", balance: { string: "3 de 4" } });
  });

  it("borrada: apartada, sin cifras, sin imagen y sin mensajes", () => {
    const o = construirObjeto(tarjeta("cashback", null, { borrado_en: hace(1) }), { ...tienda("cashback"), promo: "2x1" }, G);
    expect(o).toMatchObject({ state: "INACTIVE", loyaltyPoints: { label: "Tarjeta", balance: { string: "Anulada" } } });
    expect(o).not.toHaveProperty("heroImage");
    expect(o).not.toHaveProperty("messages");
  });

  describe("al mandarlo", () => {
    const CONFIG = { issuerId: ISSUER, email: "x@y.iam.gserviceaccount.com", key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }) };
    beforeEach(() => api.olvidarEstado());
    afterEach(() => vi.restoreAllMocks());

    /** Google simulado: `objeto(cuerpo)` decide el estado de cada PUT de una tarjeta. */
    function google(objeto = () => 200) {
      const llamadas = [];
      const f = async (url, init = {}) => {
        const esToken = String(url).includes("oauth2");
        const cuerpo = init.body && !esToken ? JSON.parse(init.body) : null;
        llamadas.push({ metodo: init.method, url: String(url), cuerpo });
        const status = esToken ? 200 : init.method === "PUT" && url.includes("/loyaltyObject/") ? objeto(cuerpo) : 200;
        return { ok: status < 300, status, json: async () => (esToken ? { access_token: "t", expires_in: 3600 } : {}) };
      };
      return { f, objetos: () => llamadas.filter((l) => l.metodo === "PUT" && l.url.includes("/loyaltyObject/")).map((l) => l.cuerpo), clase: () => llamadas.find((l) => l.url.includes("/loyaltyClass/")).cuerpo };
    }

    it("la clase lleva el fondo del diseño, y el enlace completo el mismo", async () => {
      const n = tienda("cashback"), c = tarjeta("cashback", null), g = google();
      await api.guardarObjeto(CONFIG, c, n, { fetch: g.f, appUrl: APP });
      const { fondo } = (await posterDelPase(c, n)).paleta;
      expect(g.clase().hexBackgroundColor).toBe(fondo);
      const jwt = api.enlaceGuardar(CONFIG, c, n, { appUrl: APP, completo: true }).split("/").pop();
      expect(JSON.parse(Buffer.from(jwt.split(".")[1], "base64url")).payload.loyaltyClasses[0].hexBackgroundColor).toBe(fondo);
    });

    it("si Google no acepta el aviso, la tarjeta se pone al día sin él", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const n = tienda("cashback"), c = tarjeta("cashback", null), g = google((o) => (o.notifyPreference ? 429 : 200));
      expect(await api.actualizarObjeto(CONFIG, c, n, { fetch: g.f, appUrl: APP, notificar: true })).toBe(true);
      expect(g.objetos().map((o) => o.notifyPreference)).toEqual(["NOTIFY_ON_UPDATE", undefined]);
      // Quien no la tiene guardada (404) no se repite.
      const g404 = google(() => 404);
      expect(await api.actualizarObjeto(CONFIG, c, n, { fetch: g404.f, appUrl: APP, notificar: true })).toBe(false);
      expect(g404.objetos()).toHaveLength(1);
    });
  });
});

describe("las rutas", () => {
  let dir, store;
  beforeEach(async () => {
    vi.resetModules();
    await import("./tiendasDePrueba.js");
    dir = mkdtempSync(path.join(tmpdir(), "fiddle-pases-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("APP_URL", APP);
    store = await import("@/lib/store");
    await store.crearNegocio({ slug: "panes", nombre: "Panes", tipo: "cashback", config: {} });
    await store.crearCliente({ serial: "11111111-1111-4111-8111-111111111111", negocio: "panes", authToken: "c".repeat(48), nombre: NOMBRE, programa: { cashback: { saldo: 1285, ganado: 2000, ultimo: 0, visto: null } } });
  });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });
  const serial = "11111111-1111-4111-8111-111111111111";

  it("la imagen grande de Google: 1032×812 con los bordes transparentes, y solo se guarda la de ahora", async () => {
    const { GET } = await import("@/app/api/poster/[serial]/google/route");
    const { rutaImagenGrande: rutaDe } = await import("@/lib/google/pase");
    const pedir = (s, ruta) => GET(new Request(`${APP}${ruta}`), { params: Promise.resolve({ serial: s }) });
    const ruta = rutaDe(await store.getCliente(serial), await store.getNegocio("panes"));
    const r = await pedir(serial, ruta);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/png");
    expect(r.headers.get("cache-control")).toBe("public, max-age=86400");
    const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([1032, 812]);
    const alfa = (x, y) => data[(y * info.width + x) * 4 + 3];
    expect(alfa(516, 0)).toBeLessThan(20);
    expect(alfa(516, 811)).toBeLessThan(20);
    expect(alfa(516, 300)).toBe(255);
    // El nombre de la tienda, que Google ya pone encima, va tapado con el fondo de la tarjeta.
    const fondo = (await posterDelPase(await store.getCliente(serial), await store.getNegocio("panes"))).paleta.fondo.slice(1).match(/../g).map((x) => parseInt(x, 16));
    for (const [x, y] of [[80, 45], [150, 45], [300, 45], [150, 80]]) {
      const i = (y * info.width + x) * 4;
      fondo.forEach((v, k) => expect(Math.abs(data[i + k] - v), `${x},${y}`).toBeLessThan(10));
    }
    // Una dirección de antes enseña lo de ahora, pero no se guarda.
    expect((await pedir(serial, `/api/poster/${serial}/google?v=0`)).headers.get("cache-control")).toBe("no-store");

    expect((await pedir("no-existe", "/api/poster/no-existe/google?v=0")).status).toBe(404);
    await store.marcarBorrado(serial);
    expect((await pedir(serial, ruta)).status).toBe(410);
  }, 60_000);

  it("la descarga del pase: con ?diseno= otro dibujo, pero solo en la web de dev", async () => {
    const cadena = cadenaDePrueba();
    vi.stubEnv("APPLE_PASS_TYPE_ID", cadena.passTypeId);
    vi.stubEnv("APPLE_TEAM_ID", cadena.teamId);
    vi.stubEnv("APPLE_PASS_CERT", aBase64(cadena.certPem));
    vi.stubEnv("APPLE_PASS_KEY", aBase64(cadena.keyPem));
    vi.stubEnv("APPLE_WWDR_CERT", aBase64(cadena.wwdrPem));
    const { GET } = await import("@/app/api/pase/[serial]/route");
    const { catalogoDeDisenos } = await import("@/lib/poster/catalogo");
    const negocio = await store.getNegocio("panes"), cliente = await store.getCliente(serial);
    const suyo = (await posterDelPase(cliente, negocio)).diseno.id;
    const { id } = catalogoDeDisenos("cashback").find((d) => d.id !== suyo);
    const arte = async (q) => {
      const r = await GET(new Request(`${APP}/api/pase/${serial}${q}`), { params: Promise.resolve({ serial }) });
      expect(r.status).toBe(200);
      expect(r.headers.get("cache-control")).toBe("no-store");
      const z = leerZip(Buffer.from(await r.arrayBuffer()));
      expect(JSON.parse(z["pass.json"].toString("utf8"))).toHaveProperty("posterGeneric");
      return z["artwork@2x.png"];
    };
    const normal = await arte("");
    expect((await arte(`?diseno=${id}`)).equals(normal)).toBe(true);
    vi.stubEnv("DATOS_DE_PRUEBA", "1");
    expect((await arte(`?diseno=${id}`)).equals(normal)).toBe(false);
    expect((await arte("?diseno=no-existe")).equals(normal)).toBe(true);
  }, 60_000);

  it("la banda pública de la tienda sale de su diseño, sin nada de nadie", async () => {
    const { GET } = await import("@/app/api/imagen/[tipo]/route");
    const { rutaBanda } = await import("@/lib/rutasImagen");
    const negocio = await store.getNegocio("panes");
    const pedir = (ruta) => GET(new Request(`${APP}${ruta}`), { params: Promise.resolve({ tipo: "banda" }) });
    const r = await pedir(rutaBanda(negocio, null));
    expect(r.status).toBe(200);
    expect(await sharp(Buffer.from(await r.arrayBuffer())).metadata()).toMatchObject({ width: 1032, height: 336 });
    // No hay cartilla: pedir «5 puntos» lleva a la única que hay.
    expect((await pedir(rutaBanda(negocio, { sellos: 5 }))).status).toBe(308);
  }, 60_000);
});

describe("los avisos al teléfono", () => {
  const prepago = CLAVES.find((k) => TIPOS[k].prepago && TIPOS[k].dinero);
  afterEach(() => { vi.doUnmock("@/lib/googlewallet"); vi.resetModules(); });

  // En Google hay tres avisos al día para todo: solo los gasta un pago con dinero del cliente.
  it.skipIf(!prepago)("en Google solo suena cuando baja un saldo que el cliente ha pagado", async () => {
    vi.resetModules();
    const actualizarEnGoogle = vi.fn(async () => 1);
    vi.doMock("@/lib/googlewallet", () => ({ hayGoogle: () => true, rutaGuardarGoogle: () => null, actualizarEnGoogle, mensajeEnGoogle: vi.fn(), tiendaEnGoogle: vi.fn() }));
    const { notificarCliente } = await import("@/lib/wallet");
    const negocio = tienda(prepago), ctx = { ahora: Date.now(), zona: "Europe/Madrid" };
    const conDinero = TIPOS[prepago].ejemplos(negocio.programa, ctx).map((e) => e.estado).find((e) => TIPOS[prepago].debe(e, ctx).centimos > 0);
    const lleno = tarjeta(prepago, conDinero), vacio = tarjeta(prepago, null);
    const opciones = async (...args) => { actualizarEnGoogle.mockClear(); await notificarCliente(...args); return actualizarEnGoogle.mock.calls[0][2]; };
    expect(await opciones(vacio, negocio, { antes: lleno })).toEqual({ notificar: true });
    expect(await opciones(lleno, negocio, { antes: vacio })).toBeUndefined(); // una recarga: está en la caja
    expect(await opciones(vacio, negocio)).toBeUndefined(); // un cambio de nombre
    const cash = tienda("cashback");
    expect(await opciones(tarjeta("cashback", { saldo: 0 }), cash, { antes: tarjeta("cashback", { saldo: 900 }) })).toBeUndefined();
  });
});
