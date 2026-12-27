import { describe, it, expect } from "vitest";
import { normalizarContacto, enlacesDeContacto, contactoEditable } from "@/lib/contacto";
import { TIPOS_DE_BOTON, botonesDe, estadoDeRecuadro, recuadros } from "@/lib/botones";
import { readFileSync } from "node:fs";
import { accionesDestacadas, camposDelPase, construirPassJson } from "@/lib/apple/pase";
import { construirClase } from "@/lib/google/pase";
import { patchNegocio } from "@/lib/validacion";
import { temaPorDefecto } from "@/lib/negocios";
import { negocioDeTarjeta } from "@/lib/tarjeta";

// Los dos botones de debajo de la tarjeta: los elige la tienda en su editor.
const RESERVAS = "https://club.example/Booking/Grid.aspx";
const TEL = "+34 600 00 00 00";
const reservar = { tipo: "bookAppointment", destino: RESERVAS };
const llamar = { tipo: "call", destino: TEL };
const tienda = (contacto, extra = {}) => ({
  slug: "club", nombre: "Club", tipo: "sellos", meta: 10, premio: "pelotas gratis", cartillas: null,
  tema: temaPorDefecto({ estilo: "gym" }), contacto, ...extra,
});
const cliente = { serial: "s".repeat(36), codigo: "K7M", sellos: 2, premios: 0, auth_token: "t".repeat(32) };
const pase = (negocio, c = cliente) => construirPassJson(c, negocio, { passTypeId: "pass.x", teamId: "T", appUrl: "https://f.test", web: "https://f.test", enlaceDatos: "https://f.test/d" });
const con = (...botones) => normalizarContacto({ botones });

describe("los botones que escribe la tienda", () => {
  it("se guardan limpios, y un recuadro vacío no cuenta", () => {
    expect(con({ tipo: "bookAppointment", destino: " club.example/Booking/Grid.aspx " }, { tipo: "shop", destino: "" })).toEqual({ contacto: { botones: [reservar] } });
    expect(con({ tipo: "call", destino: " +34  600 00 00 00" })).toEqual({ contacto: { botones: [llamar] } });
    expect(patchNegocio({ contacto: { botones: [{ tipo: "order", destino: "club.example/r?a=1&b=2" }] } }, []).patch.contacto)
      .toEqual({ botones: [{ tipo: "order", destino: "https://club.example/r?a=1&b=2" }] });
  });

  it("lo que no vale se rechaza diciendo qué", () => {
    for (const malo of ["javascript:alert(1)", "llámanos", "https://a:b@club.example", `club.example/${"x".repeat(400)}`]) {
      expect(con({ tipo: "shop", destino: malo }).error, malo).toMatch(/enlace del botón/);
    }
    expect(con({ tipo: "call", destino: "club.example" }).error).toMatch(/teléfono del botón/);
    for (const tipo of ["place", "constructor", null]) expect(con({ tipo, destino: "club.example" }).error).toMatch(/Botón/);
    expect(con(reservar, llamar, reservar).error).toMatch(/Botones/);
    expect(normalizarContacto({ botones: "x" }).error).toMatch(/Botones/);
  });

  it("no pueden romper el enlace del reverso ni el pase: lo raro va codificado", () => {
    const { destino } = con({ tipo: "shop", destino: 'club.example/a"><b>?c="<d>{e}|f^g`h[1]&i=100%#"<e>' }).contacto.botones[0];
    expect(destino).not.toMatch(/["<>{}|^`[\]\\]|%(?![0-9A-Fa-f]{2})/);
    expect(con({ tipo: "shop", destino }).contacto.botones[0].destino).toBe(destino);
  });

  it("el «enlace para reservar» de antes pasa a ser el botón de reservar, con el de llamar", () => {
    expect(normalizarContacto({ telefono: TEL, reservas: RESERVAS }).contacto).toEqual({ telefono: TEL, botones: [reservar, llamar] });
    expect(normalizarContacto({ reservas: RESERVAS }).contacto).toEqual({ botones: [reservar] });
  });

  it("el editor no los pierde al guardar otra cosa, y sabe cómo está cada recuadro", () => {
    for (const c of [{ telefono: TEL, botones: [reservar, llamar] }, { telefono: TEL }, { telefono: TEL, botones: [] }]) {
      expect(normalizarContacto(contactoEditable(c)).contacto).toEqual(c);
    }
    expect(recuadros({ botones: [reservar] }, false).map(estadoDeRecuadro)).toEqual(["listo", "vacio"]);
    expect(estadoDeRecuadro({ tipo: "shop", destino: "club" })).toBe("mal");
  });

  it("cada tipo tiene su título y un icono que existe", () => {
    const iconos = readFileSync("src/app/Icono.js", "utf8"); // lleva JSX: no se puede importar aquí
    for (const t of Object.values(TIPOS_DE_BOTON)) {
      expect(t.titulo).toBeTruthy();
      expect(iconos).toMatch(new RegExp(`^  ${t.icono}: `, "m"));
    }
  });
});

describe("dónde salen", () => {
  it("los primeros en la información de Apple y en Google, sin repetir el teléfono", () => {
    const n = tienda({ telefono: TEL, botones: [reservar, llamar] });
    expect(enlacesDeContacto(n.contacto).map((e) => e.id)).toEqual(["boton1", "telefono"]);
    expect(camposDelPase(cliente, n).backFields.find((f) => f.key === "boton1"))
      .toMatchObject({ label: "Reservar", value: "club.example", attributedValue: `<a href="${RESERVAS}">club.example</a>` });
    expect(construirClase(n, { issuerId: "1", appUrl: "https://f.test" }).linksModuleData.uris[0]).toEqual({ id: "boton1", uri: RESERVAS, description: "Reservar" });
    expect(negocioDeTarjeta(n).contacto.botones).toEqual([reservar, llamar]);
  });

  it("bajo la tarjeta de iOS 27, en su orden", () => {
    const acciones = [{ identifier: "reservar", type: "bookAppointment", url: RESERVAS }, { identifier: "llamar", type: "call", url: "tel:+34600000000" }];
    expect(pase(tienda({ botones: [reservar, llamar] })).featuredActions).toEqual(acciones);
    expect(pase(tienda({ botones: [llamar, reservar] })).featuredActions).toEqual([...acciones].reverse());
    expect(accionesDestacadas(tienda({ botones: [reservar, reservar] })).map((a) => a.identifier)).toEqual(["reservar", "reservar2"]);
  });

  it("sin tocar los recuadros, la clásica no lleva y la de pantalla completa trae los de su contacto", () => {
    const contacto = { telefono: TEL, web: "https://club.example" };
    expect(pase(tienda(contacto))).not.toHaveProperty("featuredActions");
    expect(pase(tienda(null))).not.toHaveProperty("featuredActions");
    expect(botonesDe(contacto, true).map((b) => b.tipo)).toEqual(["call", "shop"]);
    expect(botonesDe({ ...contacto, botones: [] }, true)).toEqual([]);
  });

  it("una tarjeta anulada no lleva botones", () => {
    for (const extra of [{ borrado_en: "2026-12-27T10:00:00Z" }, { fusionado_en: "otra" }]) {
      expect(pase(tienda({ botones: [reservar] }), { ...cliente, ...extra })).not.toHaveProperty("featuredActions");
    }
  });
});
