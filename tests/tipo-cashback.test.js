import { describe, expect, it } from "vitest";
import cashback from "@/lib/tipos/cashback";
import { fusionarProgramas } from "@/lib/tipos/motor";

const ctx = { ahora: Date.parse("2026-12-21T11:00:00Z"), zona: "Europe/Madrid" };
const c = cashback.partida;
const con = (veces, valor = 2000) => { let e = cashback.inicial(c, ctx); for (let i = 0; i < veces; i += 1) e = cashback.acciones.sumar.aplicar(e, c, valor, ctx).estado; return e; };

describe("cashback", () => {
  it("al juntar dos tarjetas la bienvenida cuenta una vez, se haya usado ya la nueva o no", () => {
    expect(cashback.fusionar(con(1), con(0)).saldo).toBe(200);
    expect(cashback.fusionar(con(1), con(1)).saldo).toBe(300);
  });
  it("lo usado y lo devuelto se cuentan aparte, y una corrección no es ninguno", () => {
    const lineas = cashback.acciones.usar.aplicar(con(10), c, 30000, ctx).movimiento.map((m) => ({ ...m, tipo: "cashback" }));
    const cifras = cashback.cifras([], c, ctx, [...lineas, { tipo: "cashback", concepto: "ajuste", centimos: -500 }]);
    expect(cifras.map((x) => x.valor)).toEqual(["0 €", "14,45 €", "11 €"]);
  });
  it("lo de un tipo que la tienda ya no usa se junta con SUS reglas, no con las de partida", () => {
    const viejo = { programa: { cashback: { ...con(5), visto: "2025-01-01" } } }, nuevo = { programa: { cashback: con(0) } };
    const junta = (meses) => fusionarProgramas(viejo, nuevo, { tipo: "sellos", programas: { cashback: { ...c, meses } } }, ctx).cashback.saldo;
    expect([junta(0), junta(12)]).toEqual([600, 100]);
  });
});
