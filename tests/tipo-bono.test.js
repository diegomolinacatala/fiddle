import { describe, expect, it } from "vitest";
import bono from "@/lib/tipos/bono";
import { accionesDePrograma, aplicarPrograma, contexto, debeAlgo, fusionarProgramas, normalizarPrograma, previaDePrograma } from "@/lib/tipos/motor";

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const tienda = (programa = {}) => ({ slug: "prueba", nombre: "Prueba", tipo: "bono", tema: {}, programa: normalizarPrograma("bono", programa) });
const base = tienda(), ctx = contexto(base, AHORA);
const con = (estado = {}) => ({ serial: "s", programa: { bono: { ...bono.inicial(), ...estado } } });
const hacer = (c, accion, valor = null, n = base) => aplicarPrograma(c, n, accion, { valor }, ctx);
/** Varias acciones seguidas; en cada una, lo que apunta el libro es lo que cambia lo que se debe. */
function seguir(c, pasos, n = base) {
  let r, unidades = 0, cobrado = 0;
  for (const [accion, valor] of pasos) {
    const antes = bono.debe(c.programa.bono).unidades;
    r = hacer(c, accion, valor ?? null, n);
    expect(r, `${accion} ${valor}`).toMatchObject({ ok: true });
    expect(bono.debe(r.cliente.programa.bono).unidades - antes).toBe(r.movimiento.unidades);
    expect(r.movimiento.centimos).toBe(0);
    unidades += r.movimiento.unidades; cobrado += r.movimiento.cobrado; c = r.cliente;
  }
  return { ...r, estado: c.programa.bono, unidades, cobrado };
}
const claves = (c, n = base) => accionesDePrograma(c, n, ctx).filter((a) => !a.motivo).map((a) => a.clave);

describe("vender y usar", () => {
  it("se vende con un toque y se usa con otro", () => {
    expect(claves(con())).toEqual(["vender"]);
    const r = seguir(con(), [["vender"]]);
    expect(r).toMatchObject({ mensaje: "Cobra 15,30 €. Tiene 10 cafés por gastar.", movimiento: { concepto: "bono", cobrado: 1530, unidades: 10 }, estado: { quedan: 10, total: 10 } });
    const uso = hacer(r.cliente, "usar");
    expect(uso).toMatchObject({ mensaje: "1 café de su bono: no cobres nada. Le quedan 9.", visita: true, movimiento: { concepto: "uso", unidades: -1, cobrado: 0 } });
  });

  it("al acabarse, la caja le ofrece otro; con uno, en singular", () => {
    const m = (quedan) => hacer(con({ quedan, total: 10 }), "usar").mensaje;
    expect(m(4)).toBe("1 café de su bono: no cobres nada. Le quedan 3.");
    expect(m(3)).toBe("1 café de su bono: no cobres nada. Le quedan 2: puedes ofrecerle otro bono.");
    expect(m(2)).toBe("1 café de su bono: no cobres nada. Le queda 1: puedes ofrecerle otro bono.");
    expect(m(1)).toBe("1 café de su bono: no cobres nada. Se le ha acabado: ofrécele otro bono.");
    expect([3, 2, 1].map((quedan) => previaDePrograma(con({ quedan, total: 10 }), base, "usar", null, ctx))).toEqual(["Y le quedan 2", "Y le queda 1", "Y se le acaba el bono"]);
  });

  it("varios a la vez, nunca más de los que quedan", () => {
    const c = con({ quedan: 3, total: 10 });
    expect(hacer(c, "usarVarios", 3)).toMatchObject({ ok: true, movimiento: { unidades: -3 } });
    expect(hacer(c, "usarVarios", 4).ok).toBe(false);
    expect(bono.acciones.usarVarios.aplicar(c.programa.bono, base.programa, 4)).toEqual({ ok: false, mensaje: "Solo le quedan 3 cafés" });
    expect(claves(con({ quedan: 1, total: 10 }))).not.toContain("usarVarios");
    expect(hacer(con({ quedan: 0, total: 10 }), "usar").ok).toBe(false);
  });

  it("uno nuevo se suma a lo que queda, y no se amontonan sin fin", () => {
    const r = seguir(con({ quedan: 2, total: 10, bono: 10, precio: 1530 }), [["vender"]]);
    expect(r.estado).toEqual({ quedan: 12, total: 12, bono: 10, precio: 1530 });
    const lleno = con({ quedan: 90, total: 90 });
    expect(accionesDePrograma(lleno, base, ctx).find((a) => a.clave === "vender").motivo).toBe("Ya tiene 90 cafés por gastar");
    expect(hacer(con({ quedan: 89, total: 89 }), "vender").ok).toBe(true);
  });

  it("que suba el precio o cambie el tamaño no toca los vendidos", () => {
    const { cliente } = seguir(con(), [["vender"], ["usar"]]);
    const caro = tienda({ precio: 2000, usos: 5 });
    expect(bono.campos(bono.alDia(cliente.programa.bono), caro.programa).cabecera.value).toBe("9 de 10");
    expect(hacer(cliente, "anular", null, caro).movimiento).toMatchObject({ cobrado: -1377, unidades: -9 });
  });
});

describe("corregir errores", () => {
  it("devolver un uso, nunca por encima de lo que tenía", () => {
    const r = seguir(con(), [["vender"], ["usarVarios", 2], ["devolver"], ["devolver"]]);
    expect(r.estado).toMatchObject({ quedan: 10, total: 10 });
    expect(r.unidades).toBe(10);
    expect(claves(r.cliente)).not.toContain("devolver");
    expect(bono.acciones.devolver.aplicar(r.estado, base.programa).ok).toBe(false);
  });

  it("anular uno sin estrenar deja la tarjeta como recién sacada", () => {
    const r = seguir(con(), [["vender"], ["anular"]]);
    expect(r.estado).toEqual(bono.inicial());
    expect([r.unidades, r.cobrado]).toEqual([0, 0]);
    expect(r.mensaje).toBe("Bono anulado. Si lo cobraste, devuélvele 15,30 €. Se queda sin bono.");
  });

  it("anular uno vendido sin querer no toca los que ya tenía", () => {
    const r = seguir(con({ quedan: 2, total: 10, bono: 10, precio: 1300 }), [["vender"], ["anular"]]);
    expect(r.estado).toMatchObject({ quedan: 2, bono: 0 });
    expect(r.cobrado).toBe(0);
    expect(r.mensaje).toMatch(/Le quedan 2 cafés de antes\.$/);
    expect(claves(r.cliente)).not.toContain("anular");
  });

  it("empezado, devuelve la parte que queda; lo devuelto en dinero no puede volver al bono", () => {
    const r = seguir(con(), [["vender"], ["usarVarios", 3], ["anular"]]);
    expect(r.movimiento).toMatchObject({ concepto: "ajuste", unidades: -7, cobrado: -1071 });
    expect(r.estado).toEqual({ quedan: 0, total: 3, bono: 0, precio: 0 });
    const todo = seguir(r.cliente, [["devolver"], ["devolver"], ["devolver"]]);
    expect(claves(todo.cliente)).not.toContain("devolver");
  });

  it("vender y anular solo el dueño, si la tienda lo quiere; gastar, siempre la caja", () => {
    const de = (n) => accionesDePrograma(con({ quedan: 5, total: 10, bono: 10, precio: 1530 }), n, ctx).filter((a) => a.soloDueno).map((a) => a.clave);
    expect(de(base)).toEqual([]);
    expect(de(tienda({ soloDueno: true }))).toEqual(["vender", "anular"]);
  });
});

describe("lo demás", () => {
  it("no caduca, y con algo por gastar no se borra por vieja", () => {
    const e = { quedan: 7, total: 10, bono: 10, precio: 1530 };
    expect(bono.alDia(e, base.programa, { ...ctx, ahora: AHORA + 10 * 365 * 86_400_000 })).toEqual(e);
    expect([debeAlgo({ bono: e }), debeAlgo({ bono: { ...e, quedan: 0 } })]).toEqual([true, false]);
  });

  it("fusionar suma lo que queda, y el «de cuántos» solo de las que tienen algo", () => {
    const junta = (a, b) => fusionarProgramas(con(a), con(b), base, ctx).bono;
    const medio = { quedan: 7, total: 10, bono: 10, precio: 1530 };
    expect(junta(medio, {})).toEqual(medio);
    expect(junta(medio, { quedan: 0, total: 10, bono: 10, precio: 1400 })).toEqual(medio);
    expect(junta(medio, { quedan: 5, total: 5, bono: 5, precio: 800 })).toEqual({ quedan: 12, total: 15, bono: 5, precio: 800 });
  });

  it("los nombres: en minúscula dentro de la frase, las siglas no, y en singular con uno", () => {
    expect(bono.normalizar({ uno: "Corte", varios: "Cortes" })).toMatchObject({ uno: "corte", varios: "cortes" });
    expect(bono.normalizar({ uno: "IPA", varios: "IPAs" })).toMatchObject({ uno: "IPA", varios: "IPAs" });
    expect(bono.vista({ quedan: 1, total: 10, bono: 10, precio: 1530 }, base.programa)).toMatchObject({ etiqueta: "TE QUEDA", titular: "1", unidad: "café", detalle: "Renueva cuando quieras" });
    expect(bono.campos({ quedan: 1, total: 10, bono: 10, precio: 1530 }, base.programa).principales[0].value).toBe("1 café");
  });

  it("las piezas del dibujo: caben siempre, y si queda uno se ve uno", () => {
    const p = (quedan, total) => { const { llenas, total: t } = bono.vista({ quedan, total, bono: 10, precio: 1 }, base.programa).piezas; return [llenas, t]; };
    expect([p(7, 10), p(0, 0), p(48, 48), p(1, 60), p(0, 60)]).toEqual([[7, 10], [0, 10], [24, 24], [1, 24], [0, 24]]);
  });

  it("con el nombre y el precio más largos, los textos caben", () => {
    const largo = tienda({ uno: "sesión de masaje", varios: "sesiones largas de masaje", usos: 24, precio: 99_950 }).programa;
    for (const e of bono.ejemplos(largo).map((x) => x.estado)) {
      expect(bono.campos(e, largo).pie.value.length).toBeLessThanOrEqual(36);
      expect(bono.campos(e, largo).principales[0].value.length).toBeLessThanOrEqual(26);
      expect(bono.vista(e, largo).detalle.length).toBeLessThanOrEqual(40);
    }
  });

  it("las cifras: lo que se debe, lo cobrado y a quién ofrecerle otro", () => {
    const m = (tipo, cobrado) => ({ tipo, cobrado, centimos: 0, unidades: 0 });
    const estados = [7, 2, 1, 0].map((quedan) => ({ ...bono.inicial(), quedan, total: 10 }));
    expect(bono.cifras(estados, base.programa, ctx, [m("bono", 3060), m("bono", -1530), m("saldo", 5)])).toMatchObject([{ valor: "10 cafés" }, { valor: "15,30 €" }, { valor: "2" }]);
  });
});
