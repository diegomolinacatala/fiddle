import { describe, expect, it } from "vitest";
import { aplicarDiseno } from "../src/lib/disenoGuiado";
import { temaPorDefecto } from "../src/lib/negocios";

describe("Diseño guiado", () => {
  it("cambia la plantilla sin alterar la identidad subida ni las condiciones de la tarjeta", () => {
    const propios = {
      logoImagen: "imagen", logoAncho: "ancho", fondoFoto: "foto",
      atras: "Un punto por visita", abierto: false, doble: "filas", google: "acento",
    };
    const anterior = Object.freeze({ ...temaPorDefecto({ estilo: "coffee" }), ...propios });
    const nuevo = aplicarDiseno(anterior, "club");
    expect(nuevo).toMatchObject({ ...propios, estilo: "club" });
    expect(nuevo.cardBg).not.toBe(anterior.cardBg);
    expect(anterior.estilo).toBe("coffee");
  });
});
