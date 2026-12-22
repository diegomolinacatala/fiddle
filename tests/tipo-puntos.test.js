import { describe, expect, it } from "vitest";
import puntos from "@/lib/tipos/puntos";
import { conIds, corto, queQuepa } from "@/lib/tipos/contrato";

const en = (dia, hora = "11:00") => ({ ahora: Date.parse(`${dia}T${hora}:00Z`), zona: "Europe/Madrid" });
const HOY = en("2026-12-21");
const C = puntos.partida;
const con = (n, mas = {}) => ({ puntos: n, ganados: n, canjes: 0, regalo: 0, ultimo: 0, visto: "2026-12-21", ...mas });
const { sumar, canjear, devolver, corregir } = puntos.acciones;

describe("puntos por euro: sumar", () => {
  it("diez por euro, sin decimales, y dice cuánto falta", () => {
    const r = sumar.aplicar(con(100), C, 170, HOY);
    expect(r.estado).toMatchObject({ puntos: 117, ganados: 117, ultimo: 17 });
    expect(r.mensaje).toBe("+17 puntos. Tiene 117. Le faltan 133 para Café.");
    expect(r.movimiento).toBeUndefined(); // no es dinero: no va al libro
  });

  it("al llegar a un premio se lo dice a la caja, y solo esa vez", () => {
    expect(sumar.previa(con(240), C, 170)).toBe("Suma 17 puntos y llega a Café");
    expect(sumar.aplicar(con(240), C, 170, HOY).mensaje).toBe("+17 puntos. Tiene 257. Ya puede pedir: Café. Pregúntale si lo quiere.");
    expect(sumar.aplicar(con(257), C, 170, HOY).mensaje).toBe("+17 puntos. Tiene 274. Le faltan 226 para Café y bollo.");
    expect(sumar.aplicar(con(1200), C, 170, HOY).mensaje).toMatch(/Ya puede pedir: Desayuno para 2/);
  });

  it("justo en el límite ya lo tiene, y uno menos no", () => {
    expect(canjear.cuando(con(250), C)).toBe(true);
    expect(canjear.cuando(con(249), C)).toBe("Le falta 1 para Café");
  });

  it("no pasa del tope por mucho que se sume", () => {
    expect(sumar.aplicar(con(999_990), { ...C, porEuro: 100 }, 100_000, HOY).estado.puntos).toBe(999_999);
  });
});

describe("puntos por euro: dar un premio", () => {
  it("se elige cuál y solo se apagan los que no alcanza", () => {
    expect(canjear.entrada(con(600), C).opciones.map((o) => [o.valor, o.listo])).toEqual([["cafe", true], ["cafe-y-bollo", true], ["desayuno-para-2", false]]);
    const r = canjear.aplicar(con(600), C, "cafe-y-bollo", HOY);
    expect(r.estado).toMatchObject({ puntos: 100, canjes: 1, ultimo: -500, ganados: 600 });
    expect(r.mensaje).toBe("Dale su premio: Café y bollo. Le quedan 100 puntos.");
  });

  it("no se gasta más de lo que hay, ni un premio que ya no existe", () => {
    expect(canjear.aplicar(con(600), C, "desayuno-para-2", HOY)).toEqual({ ok: false, mensaje: "Le faltan 400 para Desayuno para 2" });
    expect(canjear.aplicar(con(600), C, "nada", HOY).ok).toBe(false);
  });

  it("cambiar el catálogo no toca los puntos, y el orden en que se escribe da igual", () => {
    const c = puntos.normalizar({ ...C, premios: [{ nombre: "Tarta entera", puntos: 2000 }, { nombre: "Café", puntos: 300 }] });
    expect(puntos.alDia(con(340), c, HOY).puntos).toBe(340);
    expect(puntos.campos(con(340), c).principales[0].value).toBe("Tarta entera");
    expect(puntos.vista(con(340), c).marcas.map((m) => [m.nombre, m.parte, m.hecho])).toEqual([["Café", 0.15, true], ["Tarta entera", 1, false]]);
  });
});

describe("puntos por euro: arreglar un error", () => {
  it("una devolución quita lo que sumó esa compra, nunca más de lo que hay", () => {
    expect(devolver.aplicar(con(300), C, 1200, HOY).estado).toMatchObject({ puntos: 180, ganados: 180, ultimo: -120 });
    expect(devolver.aplicar(con(50), C, 1200, HOY).estado.puntos).toBe(0);
    expect(devolver.cuando(con(0), C)).toBe(false);
  });

  it("corregir pone los puntos que tiene que haber, hacia arriba o hacia abajo", () => {
    expect(corregir.entrada(con(340))).toMatchObject({ min: 0, inicial: 340 });
    expect(corregir.aplicar(con(340), C, 320, HOY)).toMatchObject({ estado: { puntos: 320, ultimo: -20 }, evento: "Corrección: de 340 a 320 puntos" });
    expect(corregir.aplicar(con(340), C, 590, HOY).estado.puntos).toBe(590);
    expect(corregir.aplicar(con(340), C, 340, HOY).ok).toBe(false);
  });

  it("lo que se le devuelve a quien llevaba dos años sin venir no caduca al momento", () => {
    const viejo = puntos.alDia(con(400, { visto: "2024-11-01" }), C, HOY);
    expect(viejo.puntos).toBe(0);
    const { estado } = corregir.aplicar(viejo, C, 400, HOY);
    expect(puntos.alDia(estado, C, HOY).puntos).toBe(400);
  });
});

describe("puntos por euro: caducidad", () => {
  it("duran hasta el mismo día del año siguiente, incluido, y una visita los alarga", () => {
    const e = con(400, { visto: "2026-12-21" });
    expect(puntos.alDia(e, C, en("2027-12-21")).puntos).toBe(400);
    expect(puntos.alDia(e, C, en("2027-12-22")).puntos).toBe(0);
    const { estado } = sumar.aplicar(e, C, 100, en("2027-12-20"));
    expect(puntos.alDia(estado, C, en("2028-12-20")).puntos).toBe(410);
  });

  it("los fines de mes cuentan bien y con 0 no caducan nunca", () => {
    const e = con(400, { visto: "2026-08-31" });
    expect(puntos.alDia(e, { ...C, meses: 6 }, en("2027-02-28")).puntos).toBe(400);
    expect(puntos.alDia(e, { ...C, meses: 6 }, en("2027-03-01")).puntos).toBe(0);
    expect(puntos.alDia(e, { ...C, meses: 0 }, en("2040-01-01")).puntos).toBe(400);
  });

  it("el día es el de la tienda, no el de Londres", () => {
    const e = con(400, { visto: "2025-12-21" });
    expect(puntos.alDia(e, C, en("2026-12-21", "22:30")).puntos).toBe(400);
    expect(puntos.alDia(e, C, en("2026-12-21", "23:30")).puntos).toBe(0); // allí ya es día 22
  });
});

describe("puntos por euro: dos tarjetas en una", () => {
  const nueva = (mas) => ({ ...puntos.inicial(C, HOY), ...mas });
  it("la bienvenida cuenta una vez, haya comprado ya o no con la nueva", () => {
    expect(puntos.fusionar(nueva({ puntos: 350, ganados: 300 }), nueva(), C, HOY)).toMatchObject({ puntos: 350, regalo: 50 });
    expect(puntos.fusionar(nueva({ puntos: 350, ganados: 300 }), nueva({ puntos: 84, ganados: 34, ultimo: 34 }), C, HOY)).toMatchObject({ puntos: 384, ganados: 334, ultimo: 34 });
  });
  it("si la vieja había caducado, se queda la bienvenida de la nueva", () => {
    const vieja = puntos.alDia(nueva({ puntos: 350, ganados: 300, visto: "2024-01-10" }), C, HOY);
    expect(puntos.fusionar(vieja, nueva(), C, HOY).puntos).toBe(50);
  });
  it("si la vieja es de antes de regalar puntos, no pierde los de la nueva", () => {
    expect(puntos.fusionar(con(200), nueva(), C, HOY).puntos).toBe(250);
  });
});

describe("puntos por euro: lo que ve el cliente", () => {
  it("lo que falta, y qué puede pedir ya", () => {
    expect(puntos.campos(con(340), C)).toMatchObject({
      cabecera: { value: "340" }, principales: [{ key: "siguiente", value: "Café y bollo" }, { key: "falta", value: "160 puntos" }], pie: { value: "Ya puedes pedir: Café" },
    });
    expect(puntos.campos(con(340), C).principales[1].changeMessage).toBe("Te faltan %@ para Café y bollo. Ya puedes pedir: Café");
    expect(puntos.campos(con(249), C).principales[1]).toMatchObject({ value: "1 punto", changeMessage: "Te falta %@ para Café" });
    expect(puntos.vista(con(340), C)).toMatchObject({ titular: "340", progreso: 0.68, estado: "activa", meta: { nombre: "Café y bollo", falta: "Te faltan 160" } });
    expect(puntos.vista(puntos.inicial(C, HOY), C)).toMatchObject({ estado: "nueva", detalle: "50 de regalo por empezar", progreso: 0.2 });
  });

  it("con todos a su alcance, y con uno solo en el catálogo", () => {
    expect(puntos.campos(con(1240), C).principales).toMatchObject([{ key: "falta", value: "Elige el tuyo" }]);
    expect(puntos.vista(con(1240), C)).toMatchObject({ estado: "premio", meta: null, progreso: 1 });
    const c = puntos.normalizar({ premios: [{ nombre: "Corte y barba para dos personas", puntos: 100 }] });
    expect(c.premios[0].nombre.length).toBeLessThanOrEqual(24);
    expect(puntos.campos(con(100), c)).toMatchObject({ principales: [{ label: "TU PREMIO", value: "Corte y barba para dos p" }] });
    expect(puntos.campos(con(20), c).principales[0].value).toBe("Corte y barba…");
  });

  it("al dueño: quién tiene premio y quién está cerca", () => {
    expect(puntos.crm(con(420), C)).toMatchObject({ listo: true, cerca: true });
    expect(puntos.crm(con(180), C)).toEqual({ listo: false, cerca: false, frase: "180 puntos. Le faltan 70 para Café" });
    expect(puntos.cifras([con(300), con(100, { canjes: 3 })], C).map((x) => x.valor)).toEqual(["1", "3", "400"]);
  });
});

describe("listas con nombres", () => {
  it("el id sale del nombre, no se repite y no cambia al renombrar ni al reordenar", () => {
    const uno = conIds([{ nombre: "Café" }, { nombre: "café" }, { nombre: "☕" }, { id: undefined, nombre: "Té" }]);
    expect(uno.map((x) => x.id)).toEqual(["cafe", "cafe-2", "otro", "te"]);
    expect(conIds([{ ...uno[1], nombre: "Cortado" }, uno[0]]).map((x) => x.id)).toEqual(["cafe-2", "cafe"]);
  });
  it("un texto largo se corta en su sitio", () => {
    expect([corto("Café", 15), corto("Desayuno para dos", 15)]).toEqual(["Café", "Desayuno para…"]);
    expect(queQuepa(10, "Demasiado largo", "Cabe")).toBe("Cabe");
  });
});
