import { describe, it, expect, beforeEach } from "vitest";
import { marcarTutorial, tutorialesVistos } from "@/lib/store";
import { vistoDe, conSuNovedad, APUNTABLES } from "@/lib/tutorial";
import { NOVEDADES, novedadVigente } from "@/lib/novedades";

// «Esta pantalla ha cambiado» (lib/novedades.js): una vez, y solo a quien ya la usaba.
const sesion = (negocio) => ({ negocio, rol: "caja" });
const clave = NOVEDADES.caja.clave;

describe("la novedad de la caja", () => {
  let tienda;
  beforeEach(() => { tienda = `nov${Math.random().toString(36).slice(2, 8)}`; });
  const marcar = (recorrido) => marcarTutorial({ usuario: `${tienda}-caja`, negocio: tienda, recorrido });

  it("a quien ya vio el recorrido le sale, y deja de salir al cerrarla", async () => {
    await marcar("caja");
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: false });
    await marcar(clave);
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: true });
  });

  it("a quien llega nuevo no le sale: primero el recorrido, y al cerrarlo queda vista", async () => {
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: false, novedad: true });
    for (const c of conSuNovedad("caja")) await marcar(c);
    expect(await tutorialesVistos(`${tienda}-caja`)).toEqual(expect.arrayContaining(["caja", clave]));
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: true });
  });

  it("cerrar el recorrido da por vista la novedad de SU pantalla, y las claves se pueden apuntar", () => {
    expect(conSuNovedad("manager")).toEqual(["manager", NOVEDADES.manager.clave]);
    expect(conSuNovedad("otra")).toEqual(["otra"]);
    for (const n of Object.values(NOVEDADES)) expect(APUNTABLES).toContain(n.clave);
  });

  it("en pantalla no se dice «sello», y cada cambio se explica", () => {
    for (const n of Object.values(NOVEDADES)) {
      expect(n.cambios.length).toBeGreaterThan(0);
      for (const c of n.cambios) {
        expect(`${n.titulo} ${c.titulo} ${c.texto}`).not.toMatch(/sell/i);
        expect(c.texto.length).toBeGreaterThan(20);
        if (c.ir) expect(["manager", "crm", "avisos", "plantilla", "ajustes"]).toContain(c.ir);
      }
    }
  });

  it("el destello se va cuando la novedad deja de serlo", () => {
    const fin = Date.parse(`${NOVEDADES.caja.hasta}T00:00:00Z`);
    expect(novedadVigente("caja", fin - 1)).toBe(true);
    expect(novedadVigente("caja", fin)).toBe(false);
    expect(novedadVigente("no-existe")).toBe(false);
  });
});
