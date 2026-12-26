import { describe, it, expect, beforeEach, vi } from "vitest";
import { marcarTutorial, tutorialesVistos } from "@/lib/store";
import { vistoDe, conSuNovedad, APUNTABLES, usuarioDelRecorrido } from "@/lib/tutorial";
import { NOVEDADES, novedadPara, destelloVigente, DIAS_DESTELLO } from "@/lib/novedades";

// «Esta pantalla ha cambiado» (lib/novedades.js): una vez, y solo a quien ya la usaba.
const sesion = (negocio) => ({ negocio, rol: "caja" });
const clave = NOVEDADES.caja.clave;

describe("la novedad de la caja", () => {
  let tienda;
  beforeEach(() => { tienda = `nov${Math.random().toString(36).slice(2, 8)}`; });
  const marcar = (recorrido) => marcarTutorial({ usuario: `${tienda}-caja`, negocio: tienda, recorrido });

  it("a quien ya vio el recorrido le sale, y deja de salir al cerrarla", async () => {
    // El recorrido lo vio hace tiempo: es alguien que ya usaba la caja.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await marcar("caja");
    vi.useRealTimers();
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: false, destello: true });
    await marcar(clave);
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: true, destello: true });
    // A los tres días de verla, el destello se va; la ventana ya no sale sola.
    const dia = 24 * 60 * 60 * 1000;
    expect((await vistoDe(sesion(tienda), "caja", Date.now() + (DIAS_DESTELLO - 1) * dia)).destello).toBe(true);
    expect(await vistoDe(sesion(tienda), "caja", Date.now() + (DIAS_DESTELLO + 0.1) * dia)).toEqual({ recorrido: true, novedad: true, destello: false });
  });

  it("a quien llega nuevo no le sale: primero el recorrido, y al cerrarlo queda vista", async () => {
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: false, novedad: true, destello: false });
    for (const c of conSuNovedad("caja")) await marcar(c);
    expect(await tutorialesVistos(`${tienda}-caja`)).toEqual(expect.arrayContaining(["caja", clave]));
    expect(await vistoDe(sesion(tienda), "caja")).toEqual({ recorrido: true, novedad: true, destello: false });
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

  it("con uno de los tipos de lib/tipos no sale ni sola ni con su botón; en las de puntos, igual", () => {
    const visto = { recorrido: true, novedad: false, destello: true };
    for (const pantalla of ["manager", "caja"]) {
      expect(novedadPara(visto, pantalla, true)).toEqual({ recorrido: true, novedad: true, destello: false });
      expect(novedadPara(visto, pantalla, false)).toBe(visto);
    }
    expect(novedadPara(visto, "otra", true)).toBe(visto);
  });

  it("el destello dura tres días desde su fecha; sin fecha, aún no cuenta", () => {
    const dia = 24 * 60 * 60 * 1000;
    expect(destelloVigente(null)).toBe(true);
    expect(destelloVigente(1000, 1000 + 3 * dia - 1)).toBe(true);
    expect(destelloVigente(1000, 1000 + 3 * dia)).toBe(false);
    expect(destelloVigente("2026-12-19T10:00:00Z", Date.parse("2026-12-23T10:00:00Z"))).toBe(false);
  });
});

describe("el admin mirando una tienda", () => {
  // Víctor o Diego abren el panel o la caja de una tienda (19-12-2026, lo pidió Víctor): ven
  // la novedad, pero lo que vean se apunta al admin, nunca a la tienda.
  it("verla como admin no la da por vista al dueño ni a la caja", async () => {
    const tienda = `adm${Math.random().toString(36).slice(2, 8)}`;
    const admin = { negocio: tienda, rol: "admin" };
    const dueno = { negocio: tienda, rol: "manager" };
    const caja = { negocio: tienda, rol: "caja" };
    // El dueño y la caja ya usaban sus pantallas: a los dos les toca la novedad.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await marcarTutorial({ ...usuarioDelRecorrido(dueno), recorrido: "manager" });
    await marcarTutorial({ ...usuarioDelRecorrido(caja), recorrido: "caja" });
    vi.useRealTimers();
    // El admin la ve y la cierra en las dos pantallas, como lo apunta /api/tutorial.
    for (const pantalla of ["manager", "caja"]) {
      await marcarTutorial({ ...usuarioDelRecorrido(admin), recorrido: NOVEDADES[pantalla].clave });
    }
    expect(usuarioDelRecorrido(admin).usuario).toBe("admin");
    expect(await vistoDe(dueno, "manager")).toEqual({ recorrido: true, novedad: false, destello: true });
    expect(await vistoDe(caja, "caja")).toEqual({ recorrido: true, novedad: false, destello: true });
  });
});
