import { describe, it, expect } from "vitest";
import { normalizarContacto, enlacesDeContacto, contactoEditable } from "@/lib/contacto";
import { accionesDestacadas, camposDelPase, construirPassJson } from "@/lib/apple/pase";
import { construirClase } from "@/lib/google/pase";
import { patchNegocio } from "@/lib/validacion";
import { temaPorDefecto } from "@/lib/negocios";
import { negocioDeTarjeta } from "@/lib/tarjeta";

// El enlace para reservar (una pista, una mesa, una cita): lo escribe la tienda en su contacto.
const RESERVAS = "https://club.example/Booking/Grid.aspx";
const tienda = (contacto, extra = {}) => ({
  slug: "club", nombre: "Club", tipo: "sellos", meta: 10, premio: "pelotas gratis", cartillas: null,
  tema: temaPorDefecto({ estilo: "gym" }), contacto, ...extra,
});
const cliente = { serial: "s".repeat(36), codigo: "K7M", sellos: 2, premios: 0, auth_token: "t".repeat(32) };
const pase = (negocio, c = cliente) => construirPassJson(c, negocio, { passTypeId: "pass.x", teamId: "T", appUrl: "https://f.test", web: "https://f.test", enlaceDatos: "https://f.test/d" });

describe("el enlace para reservar", () => {
  it("se guarda limpio, y uno que no es una web se rechaza diciendo cuál es", () => {
    expect(normalizarContacto({ reservas: " club.example/Booking/Grid.aspx " })).toEqual({ contacto: { reservas: RESERVAS } });
    expect(normalizarContacto({ reservas: "" })).toEqual({ contacto: null });
    for (const malo of ["javascript:alert(1)", "llámanos", "https://a:b@club.example", `club.example/${"x".repeat(400)}`]) {
      expect(normalizarContacto({ reservas: malo }).error, malo).toMatch(/reservar/);
    }
    expect(patchNegocio({ contacto: { reservas: "club.example/r?a=1&b=2" } }, []).patch.contacto).toEqual({ reservas: "https://club.example/r?a=1&b=2" });
  });

  it("no puede romper el enlace del reverso: las comillas y los ángulos van codificados", () => {
    const { contacto } = normalizarContacto({ reservas: 'club.example/a"><b>?c="<d>#"<e>' });
    expect(contacto.reservas).not.toMatch(/["<>]/);
  });

  it("va el primero en la información de Apple y en los botones de Google", () => {
    const n = tienda({ telefono: "+34 600 00 00 00", reservas: RESERVAS });
    expect(enlacesDeContacto(n.contacto).map((e) => e.id)).toEqual(["reservas", "telefono"]);
    expect(camposDelPase(cliente, n).backFields.find((f) => f.key === "reservas"))
      .toMatchObject({ label: "Reservas", value: "Reservar online", attributedValue: `<a href="${RESERVAS}">Reservar online</a>` });
    expect(construirClase(n, { issuerId: "1", appUrl: "https://f.test" }).linksModuleData.uris[0]).toEqual({ id: "reservas", uri: RESERVAS, description: "Reservar online" });
  });

  it("llega a la tarjeta web y el editor no lo pierde al guardar otra cosa", () => {
    const n = tienda({ telefono: "+34 600 00 00 00", reservas: RESERVAS });
    expect(negocioDeTarjeta(n).contacto.reservas).toBe(RESERVAS);
    expect(normalizarContacto(contactoEditable(n.contacto)).contacto).toEqual(n.contacto);
  });
});

describe("el botón de reservar bajo la tarjeta (iOS 27)", () => {
  const reservar = { identifier: "reservar", type: "bookAppointment", url: RESERVAS };
  const llamar = { identifier: "llamar", type: "call", url: "tel:+34600000000" };

  it("es el primero, y con el de llamar ya van los dos que caben", () => {
    expect(accionesDestacadas(tienda({ telefono: "+34 600 00 00 00", web: "https://club.example", reservas: RESERVAS }))).toEqual([reservar, llamar]);
    expect(accionesDestacadas(tienda({ web: "https://club.example", reservas: RESERVAS })).map((a) => a.identifier)).toEqual(["reservar", "web"]);
  });

  it("una tarjeta clásica lo lleva si la tienda ha puesto el enlace; sin él, sigue como estaba", () => {
    expect(pase(tienda({ telefono: "+34 600 00 00 00", reservas: RESERVAS })).featuredActions).toEqual([reservar, llamar]);
    expect(pase(tienda({ telefono: "+34 600 00 00 00", web: "https://club.example" }))).not.toHaveProperty("featuredActions");
    expect(pase(tienda(null))).not.toHaveProperty("featuredActions");
  });

  it("una tarjeta anulada no invita a reservar", () => {
    const n = tienda({ reservas: RESERVAS });
    for (const extra of [{ borrado_en: "2026-12-27T10:00:00Z" }, { fusionado_en: "otra" }]) {
      expect(pase(n, { ...cliente, ...extra })).not.toHaveProperty("featuredActions");
    }
  });
});
