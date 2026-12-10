import { describe, it, expect } from "vitest";
import { construirPassJson, hexARgb, nivelDe, ubicacionesApple } from "@/lib/apple/pase";
import { SEMILLAS } from "@/lib/negocios";

const opciones = { passTypeId: "pass.dev.sellos", teamId: "ABCDE12345", appUrl: "https://sellos.app" };
const negocio = (slug, extra = {}) => ({ ...SEMILLAS[slug], promo: null, ubicaciones: [], ...extra });
const cliente = (extra = {}) => ({
  serial: "3f1c2b1a-1111-4222-8333-444455556666", sellos: 3, premios: 0, nombre: null,
  auth_token: "a".repeat(48), ...extra,
});

describe("construirPassJson", () => {
  it("tarjeta de sellos: storeCard con identidad, colores y web service", () => {
    const p = construirPassJson(cliente(), negocio("nube"), opciones);
    expect(p).toMatchObject({
      formatVersion: 1,
      passTypeIdentifier: "pass.dev.sellos",
      teamIdentifier: "ABCDE12345",
      serialNumber: cliente().serial,
      organizationName: "Nube Café",
      webServiceURL: "https://sellos.app/api/wallet",
      authenticationToken: "a".repeat(48),
      sharingProhibited: true,
      backgroundColor: "rgb(255, 247, 242)",
    });
    expect(p.barcodes[0]).toMatchObject({ format: "PKBarcodeFormatQR", message: `https://sellos.app/w/${cliente().serial}` });
    // Sin campo "SELLOS": los círculos de la banda ya lo cuentan. El aviso de
    // cada sello lo dispara PREMIO, que cambia con cada uno.
    expect(p.storeCard.secondaryFields).toHaveLength(1);
    expect(p.storeCard.secondaryFields[0]).toMatchObject({ key: "premio", value: "Faltan 5 · café gratis", changeMessage: "%@" });
    expect(p.coupon).toBeUndefined();
    expect(p.voided).toBeUndefined();
  });

  it("cartilla llena anuncia el premio", () => {
    const p = construirPassJson(cliente({ sellos: 9 }), negocio("nube"), opciones);
    expect(p.storeCard.secondaryFields[0]).toMatchObject({ key: "premio", label: "TU PREMIO", value: "¡café gratis!" });
  });

  it("el premio cambia con cada sello (es lo que avisa en la pantalla de bloqueo)", () => {
    const valor = (sellos) => construirPassJson(cliente({ sellos }), negocio("nube"), opciones).storeCard.secondaryFields[0].value;
    expect(valor(3)).not.toBe(valor(4));
    expect(valor(4)).not.toBe(valor(5));
  });

  it("barbería muestra nivel en la cabecera", () => {
    const p = construirPassJson(cliente({ premios: 3 }), negocio("fade"), opciones);
    expect(p.storeCard.headerFields[0]).toMatchObject({ key: "nivel", value: "Oro" });
  });

  it("como mucho dos campos bajo la banda (iOS los junta en una fila)", () => {
    const con = (extra, slug = "nube") => {
      const p = construirPassJson(cliente(extra), negocio(slug, { promo: "2x1 hoy" }), opciones);
      const c = p.storeCard || p.coupon;
      return c.secondaryFields.length + c.auxiliaryFields.length;
    };
    expect(con({ nombre: "Marta" })).toBeLessThanOrEqual(2);
    expect(con({ nombre: "Marta", premios: 2 }, "fade")).toBeLessThanOrEqual(2);
    expect(con({ nombre: "Marta", premios: 1 }, "forno")).toBeLessThanOrEqual(2);
  });

  it("cupón: coupon y se anula al usarse", () => {
    const nuevo = construirPassJson(cliente({ premios: 0 }), negocio("forno"), opciones);
    expect(nuevo.coupon.primaryFields[0]).toMatchObject({ key: "descuento", value: "20% en la Diavola" });
    expect(nuevo.voided).toBeUndefined();
    const usado = construirPassJson(cliente({ premios: 1 }), negocio("forno"), opciones);
    expect(usado.voided).toBe(true);
    expect(usado.coupon.secondaryFields[0].value).toBe("Usado");
  });

  it("nombre, promo y ubicaciones", () => {
    const p = construirPassJson(
      cliente({ nombre: "Marta" }),
      negocio("nube", { promo: "2x1 hoy", ubicaciones: [{ lat: 40.4, lng: -3.7 }] }),
      opciones,
    );
    // La promo va en la cara, en la fila entera bajo la banda: un campo que cambia
    // es lo único que hace que iOS avise en la pantalla de bloqueo.
    expect(p.storeCard.secondaryFields).toEqual([
      { key: "premio", label: "PROMO", value: "2x1 hoy", changeMessage: "%@" },
    ]);
    expect(p.storeCard.auxiliaryFields).toEqual([]);
    // El nombre no aparece en la cara del pase, en ningún sitio.
    const cara = [...p.storeCard.headerFields, ...p.storeCard.primaryFields, ...p.storeCard.secondaryFields, ...p.storeCard.auxiliaryFields];
    expect(cara.some((f) => String(f.value).includes("Marta"))).toBe(false);
    expect(p.storeCard.backFields.map((f) => f.key)).toEqual(["promo", "como", "codigo", "datos", "privacidad"]);
    expect(p.storeCard.backFields.at(-1).value).toMatch(/\/privacidad\?b=nube$/);
    expect(p.locations).toEqual([{ latitude: 40.4, longitude: -3.7, relevantText: expect.stringContaining("Nube Café") }]);
  });

  it("la fila bajo la banda: los «Faltan», o el mensaje entero, o el premio, o premio y mensaje", () => {
    const deli = negocio("delicanteria", { promo: "2x1 hoy" });
    const fila = (extra, n = deli) => construirPassJson(cliente(extra), n, opciones).storeCard;
    const sinPromo = negocio("delicanteria");

    // Sin nada encima, un campo por cartilla.
    expect(fila({}, sinPromo).secondaryFields.map((f) => f.label)).toEqual(["COOKIES", "CAFÉS"]);

    // La promo ocupa la fila entera, en la clave del primer «Faltan»: suena al ponerla.
    const promo = fila({});
    expect(promo.secondaryFields).toEqual([{ key: "premio", label: "PROMO", value: "2x1 hoy", changeMessage: "%@" }]);
    expect(promo.auxiliaryFields).toEqual([]);

    // PARA TI, igual, y gana a la promo (es suyo y se va en la siguiente visita).
    const con = fila({ mensaje: "Te echamos de menos" });
    expect(con.secondaryFields).toEqual([{ key: "premio", label: "PARA TI", value: "Te echamos de menos", changeMessage: "%@" }]);
    // Los dos, enteros en el reverso.
    expect(con.backFields.slice(0, 2)).toEqual([
      { key: "parati", label: "Para ti", value: "Te echamos de menos" },
      { key: "promo", label: "Promo", value: "2x1 hoy" },
    ]);

    // Un premio solo, en «premio»: suena al llenar la cartilla.
    const sinMensaje = fila({ sellos2: 8 }, sinPromo);
    expect(sinMensaje.secondaryFields).toEqual([{ key: "premio", label: "TU PREMIO", value: "¡café gratis!", changeMessage: "%@" }]);
    // Varios, en UN campo corto: deja sitio al mensaje.
    expect(fila({ sellos: 8, guardados2: 2 }, sinPromo).secondaryFields).toEqual([
      { key: "premio", label: "TUS PREMIOS", value: "3 gratis", changeMessage: "Tienes %@" },
    ]);
    // Premio y mensaje, los dos: el premio a la izquierda, en otra clave; el mensaje
    // sigue en «premio», la que está siempre, para que suene al llegar.
    expect(fila({ mensaje: "Hola", sellos2: 8 }).secondaryFields).toEqual([
      { key: "listo", label: "TU PREMIO", value: "¡café gratis!", changeMessage: "%@" },
      { key: "premio", label: "PARA TI", value: "Hola", changeMessage: "%@" },
    ]);
    expect(fila({ sellos2: 8 }).secondaryFields.map((f) => f.label)).toEqual(["TU PREMIO", "PROMO"]);

    // Con una cartilla, igual; y quien no quiere promos no ve ninguno de los dos.
    expect(fila({ mensaje: "Hola" }, negocio("nube")).secondaryFields.map((f) => f.label)).toEqual(["PARA TI"]);
    const no = fila({ mensaje: "Hola", promos_no: "2026-10-01T00:00:00Z" });
    expect(no.secondaryFields.map((f) => f.label)).toEqual(["COOKIES", "CAFÉS"]);
    expect(no.auxiliaryFields).toEqual([]);
    expect(no.backFields.some((f) => f.key === "promo" || f.key === "parati")).toBe(false);
  });

  it("claves de campo únicas en todo el pase", () => {
    const p = construirPassJson(cliente({ nombre: "M" }), negocio("fade", { promo: "x" }), opciones);
    const s = p.storeCard;
    const claves = [...s.headerFields, ...s.primaryFields, ...s.secondaryFields, ...s.auxiliaryFields, ...s.backFields].map((f) => f.key);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("exige authenticationToken de al menos 16 caracteres", () => {
    expect(() => construirPassJson(cliente({ auth_token: "corto" }), negocio("nube"), opciones)).toThrow(/authenticationToken/);
    expect(() => construirPassJson(cliente({ auth_token: null }), negocio("nube"), opciones)).toThrow();
  });
});

describe("utilidades", () => {
  it("hexARgb", () => {
    expect(hexARgb("#c9a24b")).toBe("rgb(201, 162, 75)");
    expect(() => hexARgb("rojo")).toThrow();
  });

  it("nivelDe", () => {
    expect([0, 1, 2, 3, 9].map(nivelDe)).toEqual(["Bronce", "Plata", "Plata", "Oro", "Oro"]);
  });

  it("ubicacionesApple descarta inválidas y limita a 10", () => {
    const muchas = Array.from({ length: 12 }, (_, i) => ({ lat: i, lng: i, texto: "hola" }));
    const n = { nombre: "X", ubicaciones: [{ lat: "a", lng: 1 }, ...muchas] };
    const r = ubicacionesApple(n);
    expect(r).toHaveLength(10);
    expect(r[0]).toEqual({ latitude: 0, longitude: 0, relevantText: "hola" });
  });
});

describe("abierto / cerrado va en la banda, no en los campos", () => {
  it("la cabecera del pase sigue siendo solo el contador", async () => {
    const p = construirPassJson(cliente(), negocio("nube"), opciones);
    expect(p.storeCard.headerFields.map((f) => f.key)).toEqual(["guardados"]);
  });

  it("el punto de abierto/cerrado lleva un aro blanco debajo", async () => {
    const { stripDelPase } = await import("@/lib/apple/dibujo");
    const svg = stripDelPase(negocio("nube"), cliente(), { estado: { abierta: true, texto: "Abierto hasta las 14:00" } }).svg;
    const aro = svg.indexOf('fill="#ffffff"/><circle');
    expect(aro).toBeGreaterThan(-1);
    expect(svg.indexOf("#34c759")).toBeGreaterThan(aro);
  });

  it("con estado, la banda lleva arriba el color de la tarjeta, el punto y la frase dibujada (sin <text>)", async () => {
    const { stripDelPase, ALTO_ESTADO } = await import("@/lib/apple/dibujo");
    const n = negocio("nube");
    const sin = stripDelPase(n, cliente()).svg;
    const abierta = stripDelPase(n, cliente(), { estado: { abierta: true, texto: "Abierto hasta las 14:00" } }).svg;
    const cerrada = stripDelPase(n, cliente(), { estado: { abierta: false, texto: "Cerrado hasta las 17:00" } }).svg;
    expect(abierta).not.toBe(sin);
    expect(abierta).toContain(`height="${ALTO_ESTADO * 3}" fill="${n.tema.cardBg}"`);
    expect(abierta).toContain("#34c759");
    expect(cerrada).toContain("#ff453a");
    expect(abierta).not.toContain("<text");
    // Mismo tamaño de imagen: los sellos bajan, la banda no crece.
    expect(abierta.match(/viewBox="([^"]+)"/)[1]).toBe(sin.match(/viewBox="([^"]+)"/)[1]);
  });

  it("también con dos cartillas; los cupones no la llevan", async () => {
    const { stripDelPase } = await import("@/lib/apple/dibujo");
    const estado = { abierta: true, texto: "Abierto hasta las 14:00" };
    expect(stripDelPase(negocio("delicanteria"), cliente(), { estado }).svg).toContain("#34c759");
    expect(stripDelPase(negocio("forno"), cliente(), { estado }).svg).not.toContain("#34c759");
  });
});

