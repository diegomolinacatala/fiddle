import { describe, expect, it } from "vitest";
import socio from "@/lib/tipos/socio";
import { accionesDePrograma, aplicarPrograma, camposDePrograma, contexto, debeAlgo, estadoDePrograma, fusionarProgramas, normalizarPrograma, previaDePrograma, vistaDePrograma } from "@/lib/tipos/motor";

const tienda = (programa = {}) => ({ slug: "prueba", nombre: "Prueba", tipo: "socio", tema: {}, programa: normalizarPrograma("socio", programa) });
const el = (dia, hora = "10:00") => contexto(null, Date.parse(`${dia}T${hora}:00Z`));
const nueva = (dia = "2026-12-21") => ({ serial: "s", creado: `${dia}T08:00:00Z`, programa: null, programa_v: 0 });
const estado = (c, n, dia) => estadoDePrograma(c, n, el(dia));
/** Toca una acción ese día y devuelve la tarjeta; si no se puede, falla el test. */
const hacer = (c, n, accion, dia, valor = null, hora) => { const r = aplicarPrograma(c, n, accion, { valor }, el(dia, hora)); expect(r, accion).toMatchObject({ ok: true }); return r; };
const accion = (c, n, clave, dia) => accionesDePrograma(c, n, el(dia)).find((a) => a.clave === clave);

describe("la cuota", () => {
  it("un mes pagado vale hasta el mismo día del mes siguiente, ese día incluido", () => {
    const n = tienda(), r = hacer(nueva(), n, "activar", "2026-12-21");
    expect(r.mensaje).toBe("Cobra 25 €. Es socio hasta el 21 ene: ya puede usar su café.");
    expect(r.movimiento).toEqual({ concepto: "cuota", centimos: 0, cobrado: 2500, unidades: 1 });
    expect(estado(r.cliente, n, "2027-01-21")).toMatchObject({ hasta: "2027-01-21", meses: 1, total: 1, desde: "2026-12-21" });
    expect(socio.debe(r.cliente.programa.socio, el("2027-01-21"))).toEqual({ centimos: 0, unidades: 1 });
    expect(socio.debe(r.cliente.programa.socio, el("2027-01-22")).unidades).toBe(0);
    expect(vistaDePrograma(r.cliente, n, el("2027-01-21"))).toMatchObject({ titular: "Activo", meta: { falta: "Último día" } });
    expect(vistaDePrograma(r.cliente, n, el("2027-01-22"))).toMatchObject({ titular: "Pausa", estado: "caducada", detalle: "Renueva y sigue donde estabas" });
  });

  it("quien paga el 31 no pierde días al pasar por febrero", () => {
    const n = tienda();
    let c = hacer(nueva("2027-01-31"), n, "activar", "2027-01-31").cliente;
    expect(c.programa.socio.hasta).toBe("2027-02-28");
    c = hacer(c, n, "renovar", "2027-02-28").cliente;
    expect(c.programa.socio.hasta).toBe("2027-03-31");
    expect(hacer(c, n, "renovar", "2027-03-31").cliente.programa.socio.hasta).toBe("2027-04-30");
    expect(hacer(nueva("2028-01-31"), n, "activar", "2028-01-31").cliente.programa.socio.hasta).toBe("2028-02-29");
  });

  it("renovar antes de tiempo suma el mes al final; después, empieza hoy", () => {
    const n = tienda(), c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    expect(accion(c, n, "activar", "2027-01-10")).toBeUndefined();
    expect(previaDePrograma(c, n, "renovar", null, el("2027-01-10"))).toBe("Cobra 25 €. Será socio hasta el 21 feb, sin perder los días que le quedan");
    const r = hacer(c, n, "renovar", "2027-01-10");
    expect(r.mensaje).toBe("Cobra 25 €. Es socio hasta el 21 feb.");
    expect(accion(c, n, "renovar", "2027-02-05")).toBeUndefined();
    expect(accion(c, n, "usar", "2027-02-05")).toBeUndefined();
    expect(accion(c, n, "activar", "2027-02-05")).toMatchObject({ titulo: "Renovar un mes: 25 €", papel: "principal", motivo: null });
    expect(hacer(c, n, "activar", "2027-02-05").cliente.programa.socio).toMatchObject({ hasta: "2027-03-05", meses: 1, total: 2, desde: "2026-12-21" });
  });

  it("como mucho, un año pagado", () => {
    const n = tienda();
    let c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    for (let i = 0; i < 11; i++) c = hacer(c, n, "renovar", "2026-12-21").cliente;
    expect(c.programa.socio.hasta).toBe("2027-12-21");
    expect(accion(c, n, "renovar", "2026-12-21").motivo).toBe("Ya lo tiene pagado hasta el 21 dic 2027");
    expect(aplicarPrograma(c, n, "renovar", {}, el("2026-12-21")).ok).toBe(false);
  });

  it("si el dueño lo quiere así, la cuota solo la cobra él; regalar días, siempre él", () => {
    const n = tienda({ soloDueno: true }), c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    expect(accion(nueva(), n, "activar", "2026-12-21").soloDueno).toBe(true);
    expect(["renovar", "quitar", "alargar", "usar", "devolver"].map((a) => accion(c, n, a, "2026-12-21")?.soloDueno)).toEqual([true, true, true, false, undefined]);
    expect(accion(c, tienda(), "alargar", "2026-12-21").soloDueno).toBe(true);
  });
});

describe("uno al día", () => {
  const n = tienda(), socia = hacer(nueva(), n, "activar", "2026-12-21").cliente;

  it("el segundo del día no se puede, y dice a qué hora fue el primero (la de la tienda)", () => {
    const r = hacer(socia, n, "usar", "2026-12-22", null, "08:12");
    expect(r).toMatchObject({ mensaje: "No cobres su café: entra en su cuota. Mañana puede repetir.", evento: "Café de socio (1 de 1 hoy)", movimiento: null, visita: true });
    expect(accion(r.cliente, n, "usar", "2026-12-22").motivo).toBe("Ya ha usado lo de hoy, a las 9:12");
    expect(aplicarPrograma(r.cliente, n, "usar", {}, el("2026-12-22"))).toMatchObject({ ok: false });
    expect(camposDePrograma(r.cliente, n, el("2026-12-22")).principales[0]).toMatchObject({ label: "HOY", value: "Ya usado" });
    expect(accion(r.cliente, n, "usar", "2026-12-23").motivo).toBe(null);
  });

  it("el día cambia a medianoche de la tienda, no de Londres", () => {
    const c = hacer(socia, n, "usar", "2026-12-22", null, "22:30").cliente;
    expect(aplicarPrograma(c, n, "usar", {}, el("2026-12-22", "22:59")).ok).toBe(false);
    expect(aplicarPrograma(c, n, "usar", {}, el("2026-12-22", "23:01")).ok).toBe(true);
  });

  it("con dos al día, dice cuántos le quedan", () => {
    const dos = tienda({ porDia: 2, ventaja: "10 % en lo demás" }), r = hacer(socia, dos, "usar", "2026-12-22");
    expect(r.mensaje).toBe("No cobres su café: entra en su cuota. Hoy le queda 1 más. Recuerda: 10 % en lo demás.");
    expect(vistaDePrograma(r.cliente, dos, el("2026-12-22")).detalle).toBe("Tu café de hoy te espera");
    expect(aplicarPrograma(hacer(r.cliente, dos, "usar", "2026-12-22").cliente, dos, "usar", {}, el("2026-12-22")).ok).toBe(false);
  });

  it("cerca del final, la caja y la tarjeta recuerdan renovar sin alarmar", () => {
    expect(hacer(socia, n, "usar", "2027-01-19").mensaje).toContain("Le quedan 2 días: ofrécele renovar.");
    expect(hacer(socia, n, "usar", "2027-01-21").mensaje).toBe("No cobres su café: entra en su cuota. Hoy es su último día: ofrécele renovar.");
    expect(camposDePrograma(socia, n, el("2027-01-18")).pie.value).toBe("Quedan 3 días. Renueva en la caja");
    expect(camposDePrograma(socia, n, el("2027-01-17")).pie.value).toBe("Quedan 4 días");
    expect(socio.crm(estado(socia, n, "2027-01-18"), n.programa, el("2027-01-18"))).toMatchObject({ cerca: true, listo: false });
  });
});

describe("unos cuantos al mes", () => {
  const n = tienda({ cosa: "corte", cada: "mes", porMes: 2 });

  it("cuentan por mes pagado, como mucho uno al día, y con el mes siguiente vuelven", () => {
    let c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    c = hacer(c, n, "renovar", "2026-12-21").cliente;
    const r = hacer(c, n, "usar", "2026-12-23");
    expect(r.mensaje).toBe("No cobres su corte: entra en su cuota. Este mes le queda 1 más.");
    expect(accion(r.cliente, n, "usar", "2026-12-23").motivo).toBe("Hoy ya ha usado uno, a las 11:00. Como mucho, uno al día");
    c = hacer(r.cliente, n, "usar", "2027-01-15").cliente;
    expect(accion(c, n, "usar", "2027-01-20").motivo).toBe("Este mes ya ha usado 2 de 2. Tiene más desde el 22 ene");
    expect(vistaDePrograma(c, n, el("2027-01-20"))).toMatchObject({ detalle: "Lo de este mes ya está. Más el 22 ene", piezas: { llenas: 0, total: 2 } });
    expect(vistaDePrograma(c, n, el("2027-01-22"))).toMatchObject({ detalle: "Corte: te quedan 2 este mes", piezas: { llenas: 2, total: 2 } });
    expect(estado(c, n, "2027-01-22")).toMatchObject({ ciclo: "2027-02-21", usadosMes: 0 });
  });

  it("mirarla cada día o al cabo de dos meses da lo mismo", () => {
    let c = hacer(nueva("2027-01-31"), n, "activar", "2027-01-31").cliente;
    for (let i = 0; i < 3; i++) c = hacer(c, n, "renovar", "2027-01-31").cliente;
    const config = n.programa;
    let paso = c.programa.socio;
    for (let d = 0; d < 80; d++) paso = socio.alDia(paso, config, contexto(null, Date.parse("2027-01-31T10:00:00Z") + d * 86_400_000));
    const fin = contexto(null, Date.parse("2027-01-31T10:00:00Z") + 79 * 86_400_000);
    expect(paso).toEqual(socio.alDia(c.programa.socio, config, fin));
    expect(paso.ciclo).toBe("2027-04-30");
  });

  it("regalar días corre el mes entero y no regala otro cupo", () => {
    let c = hacer(nueva("2027-01-28"), n, "activar", "2027-01-28").cliente;
    c = hacer(c, n, "renovar", "2027-01-28").cliente;
    c = hacer(c, n, "usar", "2027-02-01").cliente;
    const r = hacer(c, n, "alargar", "2027-02-01", 5);
    expect(r.mensaje).toBe("Regalados 5 días: es socio hasta el 2 abr.");
    expect(r.cliente.programa.socio).toMatchObject({ hasta: "2027-04-02", ciclo: "2027-03-02", usadosMes: 1 });
    expect(estado(r.cliente, n, "2027-03-02").usadosMes).toBe(1);
    expect(estado(r.cliente, n, "2027-03-03")).toMatchObject({ usadosMes: 0, ciclo: "2027-04-02" });
  });
});

describe("arreglar errores", () => {
  const n = tienda();

  it("quitar el último uso devuelve lo de hoy", () => {
    const c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    expect(accion(c, n, "devolver", "2026-12-21")).toBeUndefined();
    const r = hacer(hacer(c, n, "usar", "2026-12-21").cliente, n, "devolver", "2026-12-21");
    expect(r).toMatchObject({ mensaje: "Quitado. Hoy vuelve a tener 1 café.", movimiento: null });
    expect(r.cliente.programa.socio).toEqual(c.programa.socio);
  });

  it("quitar un mes lo apunta en el libro con lo que se cobró, aunque la cuota haya cambiado", () => {
    const c = hacer(nueva(), n, "activar", "2026-12-21").cliente, cara = tienda({ cuota: 3000 });
    const r = hacer(c, cara, "quitar", "2026-12-21");
    expect(r.mensaje).toBe("Quitado un mes: devuelve 25 € si se los cobraste. Ahora no es socio.");
    expect(r.movimiento).toEqual({ concepto: "ajuste", centimos: 0, cobrado: -2500, unidades: -1 });
    expect(r.cliente.programa.socio).toMatchObject({ hasta: null, meses: 0, total: 0, desde: null });
    expect(vistaDePrograma(r.cliente, cara, el("2026-12-21"))).toMatchObject({ estado: "nueva", titular: "30", unidad: "€ al mes" });
  });

  it("quitar una renovación lo deja como estaba", () => {
    const c = hacer(nueva("2027-01-31"), n, "activar", "2027-01-31").cliente;
    const r = hacer(hacer(c, n, "renovar", "2027-02-10").cliente, n, "quitar", "2027-02-10");
    expect(r.cliente.programa.socio).toEqual(c.programa.socio);
    expect(r.mensaje).toContain("Es socio hasta el 28 feb.");
    // Ya dentro del mes que se quita, no se promete una fecha que ha pasado.
    const dos = hacer(c, n, "renovar", "2027-02-10").cliente, previa = (dia) => previaDePrograma(dos, n, "quitar", null, el(dia));
    expect([previa("2027-02-10"), previa("2027-03-05")]).toEqual(["Se queda hasta el 28 feb", "Deja de ser socio"]);
    expect(hacer(dos, n, "quitar", "2027-03-05").mensaje).toContain("Ahora no es socio.");
  });

  it("quitar el mes y volver a cobrarlo no da otro café el mismo día", () => {
    let c = hacer(nueva(), n, "activar", "2026-12-21").cliente;
    for (const a of ["usar", "quitar", "activar"]) c = hacer(c, n, a, "2026-12-21").cliente;
    expect(aplicarPrograma(c, n, "usar", {}, el("2026-12-21")).ok).toBe(false);
  });
});

describe("dos tarjetas en una, y lo que protege", () => {
  const n = tienda(), pagada = hacer(nueva(), n, "activar", "2026-12-21").cliente;
  const junta = (a, b, dia) => fusionarProgramas(a, b, n, el(dia)).socio;

  it("la nueva se queda con lo pagado y con lo usado hoy", () => {
    const usada = hacer(pagada, n, "usar", "2026-12-23").cliente;
    expect(junta(usada, { ...nueva(), programa: { socio: socio.inicial() } }, "2026-12-23")).toEqual(usada.programa.socio);
    expect(junta({ ...nueva(), programa: { socio: socio.inicial() } }, usada, "2026-12-23")).toEqual(usada.programa.socio);
  });

  it("si pagó en las dos, se suman los días", () => {
    const otra = hacer(nueva(), n, "activar", "2026-12-28").cliente;
    expect(junta(pagada, otra, "2026-12-28")).toMatchObject({ hasta: "2027-02-21", meses: 2, total: 2, desde: "2026-12-21" });
  });

  it("una tarjeta con el mes pagado no se borra por vieja; una en pausa, sí", () => {
    expect(debeAlgo(pagada.programa, el("2027-01-21"))).toBe(true);
    expect(debeAlgo(pagada.programa, el("2027-01-22"))).toBe(false);
    expect(debeAlgo({ socio: socio.inicial() }, el("2026-12-21"))).toBe(false);
  });

  it("que se acabe el mes no suena: la fecha es la misma antes y después", () => {
    const hasta = (dia) => camposDePrograma(pagada, n, el(dia)).principales.find((f) => f.key === "hasta");
    expect(hasta("2027-01-21").value).toBe(hasta("2027-01-22").value);
    expect(hasta("2027-01-21").changeMessage).toBe("Eres socio hasta el %@");
  });
});

describe("la config", () => {
  it("nunca es ilimitado, y los textos más largos caben", () => {
    expect(normalizarPrograma("socio", { porDia: 99, porMes: 99, cuota: 0 })).toMatchObject({ porDia: 3, porMes: 20, cuota: 100 });
    for (const cada of ["dia", "mes"]) for (const veces of [1, 2, 3]) {
      const n = tienda({ cosa: "desayuno con zumo xx", cada, porDia: veces, porMes: veces === 3 ? 20 : veces, cuota: 49_999, ventaja: "x".repeat(30) });
      for (const { estado: e } of socio.ejemplos(n.programa, el("2026-12-21"))) {
        const c = { ...nueva(), programa: { socio: e } }, v = vistaDePrograma(c, n, el("2026-12-21")), f = camposDePrograma(c, n, el("2026-12-21"));
        expect(v.detalle.length, v.detalle).toBeLessThanOrEqual(40);
        expect(v.titular.length).toBeLessThanOrEqual(7);
        expect(f.pie.value.length, f.pie.value).toBeLessThanOrEqual(36);
        for (const p of f.principales) expect(p.value.length, p.value).toBeLessThanOrEqual(15);
      }
    }
  });

  it("las cifras del dueño cuentan lo cobrado con sus correcciones", () => {
    const n = tienda(), ctx = el("2026-12-21"), libro = [{ tipo: "socio", cobrado: 2500 }, { tipo: "socio", cobrado: 2500 }, { tipo: "socio", cobrado: -2500 }, { tipo: "bono", cobrado: 900 }];
    const cifras = socio.cifras(socio.ejemplos(n.programa, ctx).map((e) => socio.alDia(e.estado, n.programa, ctx)), n.programa, ctx, libro);
    expect(cifras.map((c) => c.valor)).toEqual(["3", "25 €", "9,7 veces", "1"]);
  });
});

describe("cada mes, lo que costó", () => {
  it("si la cuota sube entre dos meses, al quitar uno se devuelve lo que se pagó por ese", () => {
    const antes = socio.normalizar({ ...socio.partida, cuota: 2500 }), ahora = { ...antes, cuota: 3000 }, momento = { ahora: Date.parse("2026-12-21T11:00:00Z"), zona: "Europe/Madrid" };
    const uno = socio.acciones.activar.aplicar(socio.inicial(antes, momento), antes, null, momento);
    const dos = socio.acciones.renovar.aplicar(uno.estado, ahora, null, momento);
    const sin2 = socio.acciones.quitar.aplicar(dos.estado, ahora, null, momento), sin1 = socio.acciones.quitar.aplicar(sin2.estado, ahora, null, momento);
    expect([uno, dos, sin2, sin1].map((r) => r.movimiento.cobrado)).toEqual([2500, 3000, -3000, -2500]);
  });
});
