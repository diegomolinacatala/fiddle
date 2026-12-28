import { describe, it, expect } from "vitest";
import { arrastra, importadosSinNombres } from "./arrastra";

// ============================================================================
// LO QUE SE BAJA CADA PANTALLA
// ----------------------------------------------------------------------------
// Un import de más no se nota en el ordenador y sí en un móvil con mala cobertura. Lo que
// dibuja los pases (lib/apple/dibujo.js con sus letras) son 32 KB comprimidos, y el código de
// los nueve tipos de tarjeta, otros 28. Aquí se fija quién NO los lleva. Si falla: pasar lo
// dibujado desde la página (en el servidor) o pedirlo cuando haga falta (app/aparte.js).
// ============================================================================

const DIBUJO = "lib/apple/dibujo.js";
const delTipo = (f) => /^lib\/tipos\/(?!cual\.js|contrato\.js)/.test(f);

describe("lo que abre el cliente y la caja, sin el código de los pases ni el de los tipos", () => {
  it.each([
    "app/p/[serial]/Tarjeta.js", // la tarjeta web: llega pintada del servidor
    "app/p/[serial]/datos/TusDatos.js",
    "app/[negocio]/caja/Caja.js",
    "app/[negocio]/MarcoGestion.js", // va en todas las rutas de la tienda, también la del cliente
    "app/[negocio]/CabeceraGestion.js",
    "app/login/Login.js",
    "app/alta/Formulario.js",
  ])("%s", (f) => {
    const suyos = arrastra(f);
    expect(suyos.filter((x) => x === DIBUJO || delTipo(x))).toEqual([]);
  });

  it("la ficha de la caja dibuja, pero una tienda de puntos no lleva los tipos", () => {
    const suyos = arrastra("app/w/[serial]/TarjetaCaja.js");
    expect(suyos).toContain(DIBUJO);
    expect(suyos.filter(delTipo)).toEqual([]);
  });

  it("el recorrido de los import funciona: la caja de un tipo nuevo sí los lleva", () => {
    expect(arrastra("app/w/[serial]/CajaPrograma.js")).toContain("lib/tipos/saldo.js");
    expect(arrastra("app/p/[serial]/cambio.js")).toContain(DIBUJO);
  });
});

// next.config.mjs le dice a webpack que lo de src/lib no hace nada al cargarse: en el navegador,
// un `import "@/lib/x"` sin nombres se quedaría fuera sin avisar. El de aquí es solo del servidor.
it("nadie importa un módulo nuestro solo por lo que hace al cargarse", () => {
  expect(importadosSinNombres()).toEqual(["lib/dueno/firmar.js -> ../apple/firmar"]);
});
