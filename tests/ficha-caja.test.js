import { describe, it, expect } from "vitest";
import { cajaSinTarjeta, manifestDeFicha } from "@/lib/fichaCaja";

describe("la ficha guardada en la pantalla de inicio", () => {
  it("lleva el manifest de la caja de su tienda, no el de la tarjeta", () => {
    expect(manifestDeFicha({ serial: "x", negocio: "nube" })).toBe("/api/manifest?b=nube");
    expect(manifestDeFicha(null)).toBeUndefined();
  });

  it("el manifest de la tienda abre el escáner", async () => {
    const { GET } = await import("@/app/api/manifest/route");
    const m = await (await GET(new Request(`http://localhost${manifestDeFicha({ negocio: "nube" })}`))).json();
    expect(m.start_url).toBe("/nube/caja");
  });
});

describe("una tarjeta que ya no existe", () => {
  it("devuelve a la caja de quien ha entrado", () => {
    expect(cajaSinTarjeta({ negocio: "nube", rol: "caja" })).toBe("/nube/caja?sintarjeta=1");
    expect(cajaSinTarjeta({ negocio: "nube", rol: "manager" })).toBe("/nube/caja?sintarjeta=1");
  });

  it("al admin, y sin sesión, se le deja el mensaje", () => {
    expect(cajaSinTarjeta({ negocio: "plataforma", rol: "admin" })).toBeNull();
    expect(cajaSinTarjeta(null)).toBeNull();
  });
});
