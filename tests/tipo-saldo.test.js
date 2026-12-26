import { describe, expect, it } from "vitest";
import saldo from "@/lib/tipos/saldo";
import { accionesDePrograma, aplicarPrograma, contexto, debeAlgo, fusionarProgramas, normalizarPrograma, pidePin, previaDePrograma } from "@/lib/tipos/motor";

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const tienda = (programa = {}) => ({ slug: "prueba", nombre: "Prueba", tipo: "saldo", tema: {}, programa: normalizarPrograma("saldo", programa) });
const base = tienda(), ctx = contexto(base, AHORA);
const con = (estado = {}) => ({ serial: "s", programa: { saldo: { ...saldo.inicial(base.programa, ctx), ...estado } } });
const hacer = (c, accion, valor = null, n = base) => aplicarPrograma(c, n, accion, { valor }, ctx);
/** Varias acciones seguidas; comprueba en cada una que el libro cuadra con lo que se debe. */
function seguir(c, pasos, n = base) {
  let r, libro = 0, cobrado = 0;
  for (const [accion, valor] of pasos) {
    const antes = saldo.debe(c.programa.saldo).centimos;
    r = hacer(c, accion, valor, n);
    expect(r, `${accion} ${valor}`).toMatchObject({ ok: true });
    expect(saldo.debe(r.cliente.programa.saldo).centimos - antes).toBe(r.movimiento.centimos);
    libro += r.movimiento.centimos; cobrado += r.movimiento.cobrado; c = r.cliente;
  }
  return { ...r, estado: c.programa.saldo, libro, cobrado };
}
const claves = (c, n = base) => accionesDePrograma(c, n, ctx).filter((a) => !a.motivo).map((a) => a.clave);

describe("recargar", () => {
  it("desde 20 € regala el 10 %, aparte de lo pagado; por debajo, nada", () => {
    const r = hacer(con(), "recargar", 2000);
    expect(r.cliente.programa.saldo).toMatchObject({ pagado: 2000, regalado: 200 });
    expect(r.movimiento).toEqual({ concepto: "recarga", centimos: 2200, cobrado: 2000, unidades: 0 });
    expect(r.mensaje).toBe("Cobra 20 €. Se lleva 2 € de regalo. Tiene 22 €.");
    expect(previaDePrograma(con(), base, "recargar", 2000, ctx)).toBe("Cobra 20 € y se le suman 22 €");
    expect(hacer(con(), "recargar", 1999).cliente.programa.saldo).toMatchObject({ pagado: 1999, regalado: 0 });
    expect(hacer(con(), "recargar", 1000).mensaje).toBe("Cobra 10 €. Tiene 10 €.");
  });

  it("el tope mira lo pagado, no el regalo, y los botones son los que caben", () => {
    const casi = con({ pagado: 7000, regalado: 1500 });
    const a = accionesDePrograma(casi, base, ctx).find((x) => x.clave === "recargar");
    expect(a.entrada).toMatchObject({ rapidos: [1000, 2000], max: 3000, etiqueta: "Cuánto recarga (hasta 30 €)" });
    expect(hacer(casi, "recargar", 3000)).toMatchObject({ ok: true });
    expect(hacer(casi, "recargar", 3001).ok).toBe(false);
    const lleno = con({ pagado: 10_000 });
    expect(accionesDePrograma(lleno, base, ctx).find((x) => x.clave === "recargar").motivo).toBe("Ya tiene el máximo: 100 €");
    expect(hacer(lleno, "recargar", 1000).ok).toBe(false);
    expect(saldo.acciones.recargar.aplicar(lleno.programa.saldo, base.programa, 1000, ctx).ok).toBe(false);
  });

  it("menos de 1 € no es una recarga", () => expect(hacer(con(), "recargar", 99).ok).toBe(false));
});

describe("cobrar", () => {
  it("gasta primero lo pagado y luego el regalo", () => {
    const r = seguir(con(), [["recargar", 2000], ["cobrar", 1500], ["cobrar", 600]]);
    expect(r.estado).toMatchObject({ pagado: 0, regalado: 100, pago: 600, pagoRegalo: 100 });
    expect(r.mensaje).toBe("Pagado con su saldo: no cobres nada. Le quedan 1 €. Ofrécele recargar.");
  });

  it("si no llega, usa lo que hay y dice cuánto cobrar aparte", () => {
    const c = con({ pagado: 120 });
    expect(previaDePrograma(c, base, "cobrar", 340, ctx)).toBe("Usa 1,20 € y cobra 2,20 € aparte");
    const r = hacer(c, "cobrar", 340);
    expect(r.mensaje).toBe("Cobra 2,20 € aparte. Ha usado 1,20 € de su saldo. Se queda sin saldo. Ofrécele recargar.");
    expect(r.movimiento).toEqual({ concepto: "pago", centimos: -120, cobrado: 0, unidades: 0 });
    expect(r.cliente.programa.saldo).toMatchObject({ pagado: 0, regalado: 0 });
  });

  it("el importe exacto lo deja a cero sin cobrar nada; sin saldo no se ofrece", () => {
    const r = hacer(con({ pagado: 340 }), "cobrar", 340);
    expect(r.mensaje).toMatch(/^Pagado con su saldo: no cobres nada\. Se queda sin saldo\./);
    expect(claves(r.cliente)).not.toContain("cobrar");
    expect(hacer(con(), "cobrar", 340).ok).toBe(false);
  });

  it("pide el PIN solo si salen más de 10 € de la tarjeta", () => {
    const rico = con({ pagado: 5000 });
    expect([1000, 1001].map((v) => pidePin(rico, base, "cobrar", v, ctx))).toEqual([false, true]);
    expect(pidePin(con({ pagado: 800 }), base, "cobrar", 9000, ctx)).toBe(false);
    expect(pidePin(rico, tienda({ pin: 0 }), "cobrar", 5000, ctx)).toBe(false);
    expect(pidePin(rico, base, "recargar", 5000, ctx)).toBe(false);
  });
});

describe("corregir errores", () => {
  it("devolver un pago deja cada euro donde estaba, y nunca más de lo que pagó", () => {
    const antes = con({ pagado: 500, regalado: 300 });
    const r = seguir(antes, [["cobrar", 700], ["devolver", 700]]);
    expect(r.estado).toMatchObject({ pagado: 500, regalado: 300, pago: 0 });
    expect(r.libro).toBe(0);
    // Le cobraron 7 € y eran 6: como si hubiera pagado 6.
    expect(seguir(antes, [["cobrar", 700], ["devolver", 100]]).estado).toMatchObject({ pagado: 0, regalado: 200, pago: 600, pagoRegalo: 100 });
    expect(hacer(seguir(antes, [["cobrar", 700]]).cliente, "devolver", 701).ok).toBe(false);
    expect(claves(r.cliente)).not.toContain("devolver");
  });

  it("una recarga de 50 que era de 20 queda igual que si hubiera sido de 20", () => {
    const r = seguir(con(), [["recargar", 5000], ["corregir", 3000]]);
    const bien = seguir(con(), [["recargar", 2000]]);
    expect(r.estado).toEqual(bien.estado);
    expect([r.libro, r.cobrado]).toEqual([bien.libro, bien.cobrado]);
    expect(r.mensaje).toBe("La recarga queda en 20 €. Si cobraste de más, devuélvele 30 €. Le quedan 22 €.");
  });

  it("quitar una recarga entera se lleva solo SU regalo, no el que ya tenía", () => {
    const r = seguir(con({ regalado: 500 }), [["recargar", 2000], ["corregir", 2000]]);
    expect(r.estado).toMatchObject({ pagado: 0, regalado: 500 });
    expect([r.libro, r.cobrado]).toEqual([0, 0]);
    expect(seguir(con({ regalado: 500 }), [["recargar", 1000], ["corregir", 1000]]).estado.regalado).toBe(500);
    // Por debajo de 20 € ya no hay regalo.
    expect(seguir(con(), [["recargar", 2500], ["corregir", 501]]).estado).toMatchObject({ pagado: 1999, regalado: 0 });
  });

  it("de una recarga ya gastada en parte solo se quita lo que queda", () => {
    const { cliente } = seguir(con(), [["recargar", 2000], ["cobrar", 1900]]);
    expect(accionesDePrograma(cliente, base, ctx).find((a) => a.clave === "corregir").entrada).toMatchObject({ rapidos: [100], max: 100 });
    expect(hacer(cliente, "corregir", 101).ok).toBe(false);
  });

  it("devolver su dinero: solo lo pagado, lo hace el dueño y no se puede dos veces", () => {
    const { cliente } = seguir(con(), [["recargar", 5000], ["cobrar", 2000]]);
    expect(accionesDePrograma(cliente, base, ctx).find((a) => a.clave === "reembolsar")).toMatchObject({ titulo: "Devolverle 30 €", soloDueno: true });
    const r = hacer(cliente, "reembolsar");
    expect(r.movimiento).toEqual({ concepto: "ajuste", centimos: -3500, cobrado: -3000, unidades: 0 });
    expect(r.mensaje).toBe("Dale 30 €. Su saldo queda a cero.");
    expect(claves(r.cliente)).toEqual(["recargar"]);
    // Con solo regalo no hay dinero suyo que devolver.
    expect(claves(con({ regalado: 300 }))).not.toContain("reembolsar");
  });

  it("recargar solo el dueño, si la tienda lo quiere", () => {
    const de = (n) => Object.fromEntries(accionesDePrograma(con({ pagado: 500, recarga: 500, pago: 100 }), n, ctx).map((a) => [a.clave, a.soloDueno]));
    expect(de(base)).toEqual({ cobrar: false, recargar: false, devolver: false, corregir: false, reembolsar: true });
    expect(de(tienda({ soloDueno: true }))).toEqual({ cobrar: false, recargar: true, devolver: false, corregir: true, reembolsar: true });
  });
});

describe("lo demás", () => {
  it("no caduca, y lo que hay dentro protege a la tarjeta", () => {
    const e = { ...saldo.inicial(), pagado: 100 };
    expect(saldo.alDia(e, base.programa, { ...ctx, ahora: AHORA + 10 * 365 * 86_400_000 })).toEqual(e);
    expect([{ pagado: 1 }, { regalado: 1 }, { pagado: 0 }, null].map((s) => debeAlgo({ saldo: s }))).toEqual([true, true, false, false]);
  });

  it("fusionar suma las dos cuentas por separado y recuerda lo último de la nueva", () => {
    const vieja = con({ pagado: 1000, regalado: 200, recarga: 2000, extra: 200, pago: 300 }), nueva = con();
    expect(fusionarProgramas(vieja, nueva, base, ctx).saldo).toEqual(vieja.programa.saldo);
    const usada = con({ pagado: 500, recarga: 1000, pago: 500 });
    expect(fusionarProgramas(vieja, usada, base, ctx).saldo).toMatchObject({ pagado: 1500, regalado: 200, recarga: 1000, extra: 0, pago: 500 });
  });

  it("la config se arregla sola: importes ordenados, sin repetir y dentro del tope", () => {
    const n = saldo.normalizar({ recargas: [{ importe: 5000 }, { importe: 1000 }, { importe: 5000 }, null, { importe: 90_000 }, { importe: 20 }], maximo: 4000, desde: 9000 });
    expect(n.recargas).toEqual([{ importe: 1000 }, { importe: 4000 }]);
    expect(n.desde).toBe(4000);
    expect(saldo.normalizar({ recargas: [] }).recargas).toEqual(saldo.partida.recargas);
  });

  it("la oferta: con regalo, sin regalo y con un tope que no llega", () => {
    const pie = (p) => saldo.campos(saldo.inicial(), saldo.normalizar({ ...saldo.partida, ...p }), ctx).pie.value;
    expect(pie({})).toBe("Recarga 20 € y llévate 22 €");
    expect(pie({ extra: 0 })).toBe("Recarga cuando quieras en la caja");
    expect(pie({ recargas: [{ importe: 1000 }] })).toBe("Recarga 20 € y llévate 22 €");
    expect(saldo.frase(saldo.normalizar({ extra: 0 }))).not.toMatch(/más/);
  });

  it("lo que ve el cliente: el saldo suena, y cuando queda poco se le ofrece recargar", () => {
    const c = base.programa, e = seguir(con(), [["recargar", 5000], ["cobrar", 340]]).estado;
    expect(saldo.campos(e, c).principales).toMatchObject([{ key: "saldo", value: "51,60 €", changeMessage: "Tu saldo ahora es %@" }, { label: "ÚLTIMO PAGO", value: "3,40 €" }]);
    expect(saldo.vista(e, c)).toMatchObject({ titular: "51,60", detalle: "Con 5 € de regalo de la casa", estado: "activa" });
    expect(saldo.vista({ ...e, pagado: 100, regalado: 0 }, c)).toMatchObject({ detalle: "Recarga 20 € y llévate 22 €" });
    expect(saldo.vista({ ...e, pagado: 0, regalado: 0 }, c)).toMatchObject({ titular: "0,00", progreso: 0, estado: "gastada" });
    expect(saldo.crm({ ...e, pagado: 100, regalado: 0 }, c)).toMatchObject({ listo: true, cerca: true });
  });

  it("las cifras separan lo pagado del regalo, y lo cobrado descuenta lo devuelto", () => {
    const m = (tipo, cobrado) => ({ tipo, cobrado, centimos: 0, unidades: 0 });
    const cifras = saldo.cifras([{ ...saldo.inicial(), pagado: 3000, regalado: 350 }, saldo.inicial()], base.programa, ctx, [m("saldo", 5000), m("saldo", -2000), m("bono", 900)]);
    expect(cifras).toMatchObject([
      { valor: "33,50 €", detalle: "30 € los han pagado tus clientes y 3,50 € son regalo tuyo" },
      { valor: "30 €" }, { valor: "1", detalle: "de 2" },
    ]);
  });
});
