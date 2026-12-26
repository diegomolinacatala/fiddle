import { describe, expect, it } from "vitest";
import regalo from "@/lib/tipos/regalo";
import { accionesDePrograma, aplicarPrograma, contexto, debeAlgo, fusionarProgramas, normalizarPrograma, pidePin, previaDePrograma } from "@/lib/tipos/motor";

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const tienda = (programa = {}) => ({ slug: "prueba", nombre: "Prueba", tipo: "regalo", tema: {}, programa: normalizarPrograma("regalo", programa) });
const base = tienda(), ctx = contexto(base, AHORA);
const con = (estado = {}) => ({ serial: "s", programa: { regalo: { ...regalo.inicial(), ...estado } } });
const hacer = (c, accion, valor = null, n = base) => aplicarPrograma(c, n, accion, { valor }, ctx);
function seguir(c, pasos, n = base) {
  let r, libro = 0, cobrado = 0;
  for (const [accion, valor] of pasos) {
    const antes = regalo.debe(c.programa.regalo).centimos;
    r = hacer(c, accion, valor, n);
    expect(r, `${accion} ${valor}`).toMatchObject({ ok: true });
    expect(regalo.debe(r.cliente.programa.regalo).centimos - antes).toBe(r.movimiento?.centimos ?? 0);
    libro += r.movimiento?.centimos ?? 0; cobrado += r.movimiento?.cobrado ?? 0; c = r.cliente;
  }
  return { ...r, estado: c.programa.regalo, libro, cobrado };
}
const acciones = (c, n = base) => accionesDePrograma(c, n, ctx);
const claves = (c, n = base) => acciones(c, n).filter((a) => !a.motivo).map((a) => a.clave);

describe("cargarla", () => {
  it("una casilla de importe y un botón por motivo; al cargarla ya no se puede cargar otra vez", () => {
    const a = acciones(con());
    expect(a.map((x) => x.clave)).toEqual(["cargar", "cargarCumple", "cargarNavidad", "cargarGracias"]);
    expect(new Set(a.map((x) => x.entrada.grupo))).toEqual(new Set(["carga"]));
    expect(a.filter((x) => x.papel === "principal")).toHaveLength(1);
    const r = hacer(con(), "cargarCumple", 3000);
    expect(r).toMatchObject({ mensaje: "Cobra 30 €. La tarjeta ya está lista para regalar.", movimiento: { concepto: "carga", centimos: 3000, cobrado: 3000 }, visita: false });
    expect(regalo.vista(r.cliente.programa.regalo)).toMatchObject({ titular: "30", ocasion: "cumple", detalle: "Feliz cumpleaños", estado: "activa" });
    for (const k of a.map((x) => x.clave)) expect(hacer(r.cliente, k, 1000).ok).toBe(false);
    expect(regalo.acciones.cargar.aplicar(r.cliente.programa.regalo, base.programa, 1000).ok).toBe(false);
  });

  it("entre 1 € y el tope de la tienda", () => {
    expect([99, 100, 20_000, 20_001].map((v) => hacer(con(), "cargar", v).ok)).toEqual([false, true, true, false]);
  });

  it("gastada del todo tampoco se recarga: para otro regalo, otra tarjeta", () => {
    expect(claves(seguir(con(), [["cargar", 1000], ["cobrar", 1000]]).cliente)).toEqual(["devolver"]);
  });

  it("cambiar el motivo no toca el dinero", () => {
    const { cliente } = seguir(con(), [["cargar", 2000]]);
    const r = hacer(cliente, "motivo", "navidad");
    expect(r).toMatchObject({ ok: true, movimiento: null, mensaje: "Ahora la tarjeta dice «Feliz Navidad»." });
    expect(r.cliente.programa.regalo).toMatchObject({ saldo: 2000, motivo: 3 });
    expect(hacer(r.cliente, "motivo", "navidad").ok).toBe(false);
    expect(hacer(r.cliente, "motivo", "boda").ok).toBe(false);
    expect(regalo.acciones.motivo.aplicar(r.cliente.programa.regalo, base.programa, null).ok).toBe(false);
  });
});

describe("gastarla", () => {
  it("en varias veces, y la última dice lo que falta por cobrar", () => {
    const una = seguir(con(), [["cargar", 2000], ["cobrar", 1250]]);
    expect(una.mensaje).toBe("Pagado con su tarjeta regalo: no cobres nada. Le quedan 7,50 €.");
    expect(previaDePrograma(una.cliente, base, "cobrar", 1000, ctx)).toBe("Usa 7,50 € y cobra 2,50 € aparte");
    const dos = seguir(una.cliente, [["cobrar", 1000]]);
    expect(dos.mensaje).toBe("Cobra 2,50 € aparte. Ha usado 7,50 € del regalo. La tarjeta queda gastada.");
    expect(regalo.vista(dos.estado)).toMatchObject({ titular: "0", progreso: 0, estado: "gastada" });
    expect(regalo.campos(una.estado).principales.map((p) => p.value)).toEqual(["7,50 €", "20 €"]);
  });

  it("pide el PIN solo si salen más de 10 €", () => {
    const c = con({ carga: 5000, saldo: 5000 });
    expect([1000, 1001].map((v) => pidePin(c, base, "cobrar", v, ctx))).toEqual([false, true]);
    expect(pidePin(con({ carga: 5000, saldo: 900 }), base, "cobrar", 5000, ctx)).toBe(false);
    expect(pidePin(c, tienda({ pin: 0 }), "cobrar", 5000, ctx)).toBe(false);
  });
});

describe("corregir errores", () => {
  it("el importe se corrige hacia arriba y hacia abajo", () => {
    const { cliente } = seguir(con(), [["cargar", 2000]]);
    expect(previaDePrograma(cliente, base, "corregir", 5000, ctx)).toBe("Cobra 30 € más");
    expect(hacer(cliente, "corregir", 5000)).toMatchObject({ mensaje: "Cobra 30 € más. La tarjeta es de 50 €. Le quedan 50 €.", movimiento: { concepto: "ajuste", centimos: 3000, cobrado: 3000 } });
    expect(hacer(cliente, "corregir", 1000)).toMatchObject({ mensaje: "Si cobraste de más, devuelve 10 €. La tarjeta es de 10 €. Le quedan 10 €.", movimiento: { centimos: -1000, cobrado: -1000 } });
    expect(hacer(cliente, "corregir", 2000).ok).toBe(false);
  });

  it("no baja de lo que ya se ha gastado", () => {
    const { cliente } = seguir(con(), [["cargar", 5000], ["cobrar", 2500]]);
    expect(acciones(cliente).find((a) => a.clave === "corregir").entrada).toMatchObject({ rapidos: [3000], min: 2500 });
    expect(hacer(cliente, "corregir", 2499).ok).toBe(false);
    expect(hacer(cliente, "corregir", 2500).cliente.programa.regalo).toMatchObject({ carga: 2500, saldo: 0 });
    expect(regalo.acciones.corregir.aplicar(cliente.programa.regalo, base.programa, 2000).ok).toBe(false);
  });

  it("devolver un pago, como mucho lo del último", () => {
    const r = seguir(con(), [["cargar", 3000], ["cobrar", 500], ["cobrar", 1000]]);
    expect(hacer(r.cliente, "devolver", 1001).ok).toBe(false);
    expect(seguir(r.cliente, [["devolver", 1000]]).estado).toMatchObject({ carga: 3000, saldo: 2500, pago: 0 });
  });

  it("anularla la hace el dueño: sin estrenar vuelve a estar por cargar; empezada, queda gastada", () => {
    const nueva = seguir(con(), [["cargar", 3000], ["reembolsar", null]]);
    expect(nueva.estado).toEqual(regalo.inicial());
    expect([nueva.libro, nueva.cobrado]).toEqual([0, 0]);
    const { cliente } = seguir(con(), [["cargar", 3000], ["cobrar", 1000]]);
    expect(acciones(cliente).find((a) => a.clave === "reembolsar")).toMatchObject({ titulo: "Anular y devolver 20 €", soloDueno: true });
    const usada = seguir(cliente, [["reembolsar", null]]);
    expect(usada.estado).toMatchObject({ carga: 1000, saldo: 0, pago: 0 });
    expect(claves(usada.cliente)).toEqual([]);
  });

  it("venderlas solo el dueño, si la tienda lo quiere", () => {
    const n = tienda({ soloDueno: true });
    expect(acciones(con(), n).every((a) => a.soloDueno)).toBe(true);
    expect(acciones(con({ carga: 1000, saldo: 1000 }), n).find((a) => a.clave === "cobrar").soloDueno).toBe(false);
  });
});

describe("lo demás", () => {
  it("no caduca nunca, y con saldo no se borra por vieja", () => {
    const e = { carga: 3000, saldo: 3000, motivo: 2, pago: 0 };
    expect(regalo.alDia(e, base.programa, { ...ctx, ahora: AHORA + 10 * 365 * 86_400_000 })).toEqual(e);
    expect(debeAlgo({ regalo: e })).toBe(true);
    expect(debeAlgo({ regalo: { ...e, saldo: 0 } })).toBe(false);
    expect(regalo.suelta).toBe(true);
  });

  it("si la tienda cambió de tipo y las tarjetas se juntan, el saldo se suma", () => {
    const junto = fusionarProgramas(con({ carga: 3000, saldo: 1200, motivo: 2, pago: 300 }), con({ carga: 2000, saldo: 2000 }), { slug: "prueba", tipo: "sellos" }, ctx);
    expect(junto.regalo).toEqual({ carga: 5000, saldo: 3200, motivo: 2, pago: 300 });
  });

  it("un estado raro no inventa dinero ni rompe el dibujo", () => {
    const e = regalo.alDia({ carga: 10, saldo: 500, motivo: 99, pago: "x" });
    expect(e).toEqual({ carga: 500, saldo: 500, motivo: 4, pago: 0 });
    expect(regalo.vista(e).progreso).toBe(1);
  });

  it("las cifras: lo que se debe, lo vendido y las que nadie ha estrenado", () => {
    const m = (tipo, cobrado) => ({ tipo, cobrado, centimos: 0, unidades: 0 });
    const e = (carga, saldo) => ({ ...regalo.inicial(), carga, saldo });
    expect(regalo.cifras([e(3000, 3000), e(2000, 500), e(1000, 0), e(0, 0)], base.programa, ctx, [m("regalo", 6000), m("regalo", -1000), m("saldo", 100)])).toMatchObject([{ valor: "35 €" }, { valor: "50 €" }, { valor: "1", detalle: "de 2 con saldo" }]);
  });
});
