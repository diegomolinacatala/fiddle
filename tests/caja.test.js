import { describe, it, expect } from "vitest";
import { filasDeCaja, normalizarCaja, OPCIONES_CAJA } from "@/lib/caja";
import { premiosDe } from "@/lib/acciones";
import { patchNegocio } from "@/lib/validacion";

const una = { tipo: "sellos", meta: 8, premio: "café gratis", cartillas: null, acciones: ["sellar", "restar", "canjear"] };
const dos = {
  ...una,
  cartillas: [
    { nombre: "Cookies", marca: "galleta", meta: 8, premio: "cookie gratis" },
    { nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" },
  ],
};

describe("la vista de la caja", () => {
  it("de partida, lo de siempre", () => {
    expect(normalizarCaja(undefined)).toEqual(Object.fromEntries(Object.entries(OPCIONES_CAJA).map(([k, o]) => [k, o.def])));
    expect(normalizarCaja({ raro: 1, grande: "si", nombre: false })).toEqual({ ...normalizarCaja({}), grande: false, nombre: false });
  });

  it("una fila por cartilla, que suma, con el − dentro si se puede quitar", () => {
    expect(filasDeCaja(una)).toEqual([
      { tipo: "cartilla", key: "sellar", restar: "restar", label: "Añadir punto", icon: "mas", cartilla: 0 },
    ]);
    const filas = filasDeCaja(dos);
    expect(filas.map((f) => [f.key, f.restar, f.label])).toEqual([
      ["sellar", "restar", "Añadir cookie"],
      ["sellar2", "restar2", "Añadir café"],
    ]);
    expect(filasDeCaja({ ...una, acciones: ["sellar"] })[0].restar).toBeNull();
  });

  it("un cupón no suma: aplica el descuento; «Confirmar visita» ya no sale", () => {
    const cupon = { tipo: "descuento", meta: 1, premio: "20%", acciones: ["canjear", "confirmar"] };
    expect(filasDeCaja(cupon).map((f) => f.key)).toEqual(["canjear"]);
    expect(filasDeCaja({ ...una, acciones: ["sellar", "confirmar"] }).map((f) => f.key)).toEqual(["sellar"]);
  });

  it("si la tienda no guarda premios, el recuadro solo ofrece darlo", () => {
    const cliente = { sellos: 8, sellos2: 0, guardados: 0, guardados2: 0 };
    expect(premiosDe(cliente, una)[0].acciones.guardar).toBe("guardar");
    expect(premiosDe(cliente, { ...una, caja: { guardarPremios: false } })[0].acciones.guardar).toBeNull();
  });

  it("el manager la guarda limpia: lo que ya no es una opción se cae", () => {
    expect(patchNegocio({ caja: { sumarDos: true, volverAlEscaner: true, volverSinTocar: false, x: 2 } }, []).patch.caja).toEqual(normalizarCaja({}));
    expect(Object.keys(OPCIONES_CAJA)).toEqual(["guardarPremios", "historial", "nombre", "grande"]);
  });

  it("la actividad de la ficha, apagada de partida", () => {
    expect(normalizarCaja({}).historial).toBe(false);
    expect(normalizarCaja({ historial: true }).historial).toBe(true);
  });
});
