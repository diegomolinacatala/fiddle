import { describe, expect, it } from "vitest";
import racha from "@/lib/tipos/racha";
import { accionesDePrograma, aplicarPrograma, camposDePrograma, contexto, debeAlgo, estadoDePrograma, fusionarProgramas, normalizarPrograma, previaDePrograma, vistaDePrograma } from "@/lib/tipos/motor";

const tienda = (programa = {}) => ({ slug: "prueba", nombre: "Prueba", tipo: "racha", tema: {}, programa: normalizarPrograma("racha", programa) });
const el = (dia, hora = "10:00") => contexto(null, Date.parse(`${dia}T${hora}:00Z`));
const nueva = () => ({ serial: "s", creado: "2026-11-30T08:00:00Z", programa: null, programa_v: 0 });
const estado = (c, n, dia) => estadoDePrograma(c, n, el(dia));
const hacer = (c, n, accion, dia, valor = null, hora) => { const r = aplicarPrograma(c, n, accion, { valor }, el(dia, hora)); expect(r, accion).toMatchObject({ ok: true }); return r; };
const venir = (n, dias, c = nueva()) => dias.reduce((x, d) => hacer(x, n, "visita", d).cliente, c);
const accion = (c, n, clave, dia) => accionesDePrograma(c, n, el(dia)).find((a) => a.clave === clave);

// Lunes de cuatro semanas seguidas: 30 nov, 7, 14 y 21 dic de 2026.
const n = tienda(), L = ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"];

describe("contar semanas", () => {
  it("la semana va de lunes a domingo: domingo y lunes son dos, y diez visitas en una semana, una", () => {
    const c = venir(n, ["2026-12-13", "2026-12-14"]);
    expect(estado(c, n, "2026-12-14").racha).toBe(2);
    const r = hacer(venir(n, ["2026-12-14", "2026-12-16"]), n, "visita", "2026-12-20");
    expect(r).toMatchObject({ visita: true, mensaje: "Visita apuntada. Esta semana ya contaba: la siguiente, la semana que viene.", evento: "Visita (esta semana ya contaba)" });
    expect(r.cliente.programa.racha).toMatchObject({ racha: 1, seguidas: 1 });
  });

  it("el lunes empieza a medianoche de la tienda, no de Londres", () => {
    const c = hacer(nueva(), n, "visita", "2026-12-20", null, "22:59").cliente;
    expect(hacer(c, n, "visita", "2026-12-20", null, "22:59").cliente.programa.racha.racha).toBe(1);
    expect(hacer(c, n, "visita", "2026-12-20", null, "23:01").cliente.programa.racha.racha).toBe(2);
  });

  it("el botón dice lo que hace y el mensaje, lo que falta", () => {
    let c = venir(n, [L[0]]);
    expect(accion(c, n, "visita", L[1])).toMatchObject({ titulo: "Añadir semana 2 de 4", icono: "llama" });
    expect(previaDePrograma(c, n, "visita", null, el(L[1]))).toBe("Le faltarán 2 semanas para el premio");
    const r = hacer(c, n, "visita", L[1]);
    expect(r.mensaje).toBe("Lleva 2 de 4 semanas. Le faltan 2 para el premio.");
    expect(accion(r.cliente, n, "visita", L[1])).toMatchObject({ titulo: "Añadir visita", icono: "check" });
    c = hacer(r.cliente, n, "visita", L[2]);
    expect(c.mensaje).toBe("Lleva 3 de 4 semanas. Si vuelve la semana que viene, premio.");
    expect(previaDePrograma(c.cliente, n, "visita", null, el(L[3]))).toBe("Completa la racha: gana café y bollería");
  });

  it("de fin de año a enero sigue siendo la misma racha", () => {
    expect(estado(venir(n, ["2026-12-31", "2027-01-03"]), n, "2027-01-03").racha).toBe(1);
    expect(estado(venir(n, ["2026-12-31", "2027-01-04"]), n, "2027-01-04").racha).toBe(2);
  });
});

describe("el premio", () => {
  const ganada = venir(n, L.slice(0, 4));

  it("a la cuarta semana se gana, se da y empieza otra; el récord sigue creciendo", () => {
    expect(estado(ganada, n, L[3])).toMatchObject({ racha: 0, premios: 1, seguidas: 4 });
    expect(vistaDePrograma(ganada, n, el(L[3]))).toMatchObject({ estado: "premio", titular: "4", detalle: "Premio: café y bollería", piezas: { llenas: 4, total: 4 } });
    expect(camposDePrograma(ganada, n, el(L[3])).principales).toEqual([{ key: "racha", label: "TU PREMIO", value: "Café y bollería", changeMessage: "Tu premio te espera: %@" }]);
    const r = hacer(ganada, n, "dar", L[3]);
    expect(r.mensaje).toBe("Dale café y bollería y no lo cobres.");
    expect(accion(r.cliente, n, "dar", L[3])).toBeUndefined();
    expect(aplicarPrograma(r.cliente, n, "dar", {}, el(L[3])).ok).toBe(false);
    expect(camposDePrograma(r.cliente, n, el(L[3]))).toMatchObject({ principales: [{ value: "0 de 4" }, { value: "Café y bollería" }], pie: { value: "Nueva racha la semana que viene" } });
    expect(estado(venir(n, [L[4]], r.cliente), n, L[4])).toMatchObject({ racha: 1, seguidas: 5, dados: 1 });
  });

  it("si vuelve otra semana a por él, esa semana cuenta con el mismo botón", () => {
    const r = hacer(ganada, n, "dar", L[4]);
    expect(r.mensaje).toBe("Dale café y bollería y no lo cobres. Esta semana ya cuenta para la siguiente racha.");
    expect(r.cliente.programa.racha).toMatchObject({ racha: 1, seguidas: 5, premios: 0, dados: 1 });
  });

  it("un premio sin recoger no se pierde aunque tarde meses, y se juntan", () => {
    expect(estado(ganada, n, "2027-06-01")).toMatchObject({ racha: 0, premios: 1, mejor: 4, seguidas: 0 });
    const dos = { ...ganada, programa: { racha: { ...ganada.programa.racha, premios: 2 } } };
    expect(camposDePrograma(dos, n, el(L[3])).principales[0]).toMatchObject({ label: "TUS PREMIOS", value: "2 por recoger" });
    expect(hacer(dos, n, "dar", L[3]).mensaje).toContain("Le queda otro premio por recoger.");
  });
});

describe("la semana perdonada", () => {
  const dos = venir(n, [L[0], L[1]]);

  it("perdona una y lo dice bien; la segunda falta empieza otra, con su récord", () => {
    expect(estado(dos, n, L[3])).toMatchObject({ racha: 2, perdonada: "2026-12-20", visto: "2026-12-20" });
    expect(vistaDePrograma(dos, n, el(L[3])).detalle).toBe("Te perdonamos la semana que faltaste");
    const r = hacer(dos, n, "visita", L[3]);
    expect(r.mensaje).toBe("Lleva 3 de 4 semanas. Si vuelve la semana que viene, premio. Faltó una semana y se la perdonamos.");
    expect(estado(r.cliente, n, L[5])).toMatchObject({ racha: 0, visto: null, mejor: 3, seguidas: 0, perdonada: null });
    const v = vistaDePrograma(r.cliente, n, el(L[5])), textos = JSON.stringify([v, camposDePrograma(r.cliente, n, el(L[5]))]);
    expect(v).toMatchObject({ titular: "0", estado: "activa", detalle: "Empieza otra, tu récord es de 3 semanas" });
    expect(textos).not.toMatch(/perdid|roto|rota/i);
  });

  it("dos semanas seguidas sin venir no se perdonan, ni ninguna si el dueño lo apaga", () => {
    expect(estado(dos, n, L[4]).racha).toBe(0);
    expect(estado(dos, tienda({ comodin: false }), L[3]).racha).toBe(0);
    expect(estado(dos, tienda({ comodin: false }), L[2]).racha).toBe(2);
  });

  it("cada racha trae la suya", () => {
    const r = venir(n, [L[3], L[4]], dos); // la perdonada va en medio: 1, 2, falta, 3 y premio
    expect(estado(r, n, L[4])).toMatchObject({ premios: 1, perdonada: null });
    const otra = venir(n, [L[5]], hacer(r, n, "dar", L[4]).cliente);
    expect(estado(otra, n, "2027-01-18")).toMatchObject({ racha: 1, perdonada: "2027-01-17" });
  });

  it("mirarla cada día o al cabo de un mes da lo mismo", () => {
    for (const fin of [10, 17, 24, 40]) {
      const cuando = (d) => contexto(null, Date.parse(`${L[1]}T10:00:00Z`) + d * 86_400_000);
      let paso = dos.programa.racha;
      for (let d = 0; d <= fin; d++) paso = racha.alDia(paso, n.programa, cuando(d));
      expect(paso).toEqual(racha.alDia(dos.programa.racha, n.programa, cuando(fin)));
    }
  });
});

describe("por meses, y si el dueño cambia la racha", () => {
  const m = tienda({ ritmo: "mes", dura: 3, premio: "Un extra gratis" });

  it("cuenta meses de calendario, también de 31 a 1 y de diciembre a enero", () => {
    const c = venir(m, ["2026-12-31", "2027-01-01"]);
    expect(estado(c, m, "2027-01-31").racha).toBe(2);
    expect(camposDePrograma(c, m, el("2027-01-31"))).toMatchObject({ cabecera: { value: "2 meses" }, principales: [{ value: "2 de 3" }, { value: "Un extra gratis" }], pie: { label: "ESTE MES", value: "Este mes ya cuenta" } });
    expect(vistaDePrograma(c, m, el("2027-01-31"))).toMatchObject({ unidad: "meses", detalle: "Uno más y premio", meta: { falta: "Te falta 1 mes" } });
    expect(hacer(c, m, "visita", "2027-03-31").mensaje).toBe("Racha completa: ha ganado un extra gratis. Dáselo ahora o cuando quiera.");
    expect(estado(c, m, "2027-04-01").racha).toBe(0);
  });

  it("acortarla no quita nada: el premio llega en la visita siguiente", () => {
    const c = venir(tienda({ dura: 8 }), L);
    expect(estado(c, n, L[5]).racha).toBe(3);
    expect(estado(venir(n, ["2027-01-11"], c), n, "2027-01-11")).toMatchObject({ premios: 1, seguidas: 7 });
  });

  it("pasar de meses a semanas no la rompe a quien ha venido hace poco", () => {
    const c = venir(m, ["2026-11-10", "2026-12-15"]);
    expect(estado(c, n, "2026-12-22")).toMatchObject({ racha: 2, visto: "2026-12-15" });
  });
});

describe("arreglar errores", () => {
  it("quitar esta semana la deja como la anterior, y se puede volver a contar", () => {
    const c = venir(n, [L[0], L[1]]), r = hacer(c, n, "quitar", L[1]);
    expect(r).toMatchObject({ mensaje: "Quitada. Lleva 1 de 4 semanas.", movimiento: null });
    expect(accion(r.cliente, n, "quitar", L[1])).toBeUndefined();
    expect(venir(n, [L[1]], r.cliente).programa.racha).toEqual(c.programa.racha);
    expect(hacer(venir(n, [L[0]]), n, "quitar", L[0]).cliente.programa.racha).toEqual(racha.inicial());
  });

  it("quitar la semana del premio quita también el premio; si ya se dio, primero hay que devolverlo", () => {
    const c = venir(n, L.slice(0, 4));
    expect(hacer(c, n, "quitar", L[3])).toMatchObject({ mensaje: "Quitada. Lleva 3 de 4 semanas y el premio ya no está.", cliente: { programa: { racha: { racha: 3, premios: 0, seguidas: 3 } } } });
    const dado = hacer(c, n, "dar", L[3]).cliente;
    expect(accion(dado, n, "quitar", L[3])).toBeUndefined();
    const vuelve = hacer(dado, n, "noDado", L[3]);
    expect(vuelve.mensaje).toBe("Apuntado: vuelve a tener café y bollería por recoger.");
    expect(vuelve.cliente.programa.racha).toEqual(c.programa.racha);
  });

  it("devolver semanas arregla una racha rota sin culpa, sin dar el premio sola", () => {
    const c = venir(n, [L[0], L[1]]), dia = "2027-01-18";
    expect(estado(c, n, dia).racha).toBe(0);
    expect(accion(c, n, "devolver", dia)).toMatchObject({ titulo: "Devolver semanas", entrada: { min: 1, max: 3 } });
    expect(aplicarPrograma(c, n, "devolver", { valor: 4 }, el(dia)).ok).toBe(false);
    const r = hacer(c, n, "devolver", dia, 3);
    expect(r.mensaje).toBe("Lleva 3 de 4 semanas. Añade ahora la de esta semana.");
    expect(estado(venir(n, [dia], r.cliente), n, dia)).toMatchObject({ premios: 1, seguidas: 4 });
    expect(accion(r.cliente, n, "devolver", dia)).toBeUndefined();
  });
});

describe("dos tarjetas en una", () => {
  const junta = (a, b, dia) => fusionarProgramas(a, b, n, el(dia)).racha;
  const vacia = { ...nueva(), programa: { racha: racha.inicial() } };

  it("con la nueva sin usar, sigue donde estaba", () => {
    const c = venir(n, [L[0], L[1]]);
    expect(junta(c, vacia, L[1])).toEqual(c.programa.racha);
    expect(junta(vacia, c, L[1])).toEqual(c.programa.racha);
  });

  it("empezó en una y siguió en la otra: se suman, y la semana repetida cuenta una vez", () => {
    expect(junta(venir(n, L.slice(0, 2)), venir(n, [L[2]]), L[2])).toMatchObject({ racha: 3, seguidas: 3 });
    expect(junta(venir(n, L.slice(0, 2)), venir(n, [L[1]]), L[1])).toMatchObject({ racha: 2, seguidas: 2 });
    expect(junta(venir(n, L.slice(0, 3)), venir(n, L.slice(1, 3)), L[2])).toMatchObject({ racha: 3, seguidas: 3 });
    expect(junta(venir(n, L.slice(0, 3)), venir(n, [L[3]]), L[3])).toMatchObject({ racha: 0, premios: 1, seguidas: 4 });
  });

  it("los premios de las dos se suman", () => {
    const c = venir(n, L.slice(0, 4));
    expect(junta(c, { ...vacia, programa: { racha: { ...racha.inicial(), premios: 1, dados: 2, mejor: 9 } } }, L[3])).toMatchObject({ premios: 2, dados: 2, mejor: 9 });
  });
});

describe("textos, avisos y config", () => {
  it("los más largos caben, por semanas y por meses", () => {
    for (const ritmo of ["semana", "mes"]) for (const dura of [2, 12]) {
      const t = tienda({ ritmo, dura, premio: "Desayuno para dos en sala" });
      expect(t.programa.premio.length).toBeLessThanOrEqual(24);
      for (const { estado: e } of [...racha.ejemplos(t.programa, el(L[3])), { estado: { ...racha.inicial(), mejor: 52 } }]) {
        const c = { ...nueva(), programa: { racha: e } }, v = vistaDePrograma(c, t, el(L[3])), f = camposDePrograma(c, t, el(L[3]));
        expect(v.detalle.length, v.detalle).toBeLessThanOrEqual(42);
        expect(f.pie.value.length, f.pie.value).toBeLessThanOrEqual(34);
        expect(f.cabecera.value.length).toBeLessThanOrEqual(9);
        expect(f.principales.every((p) => p.value.length <= (f.principales.length === 1 ? 26 : 15))).toBe(true);
      }
    }
  });

  it("el CRM sabe quién tiene premio y quién está a una visita", () => {
    const crm = (c, dia) => racha.crm(estado(c, n, dia), n.programa, el(dia));
    expect(crm(venir(n, L.slice(0, 3)), L[3])).toEqual({ listo: false, cerca: true, frase: "Lleva 3 de 4 semanas, esta semana aún no ha venido" });
    expect(crm(venir(n, L.slice(0, 4)), L[3])).toEqual({ listo: true, cerca: false, frase: "Premio por dar: café y bollería" });
    expect(debeAlgo(venir(n, L.slice(0, 4)).programa, el(L[3]))).toBe(false); // un regalo no guarda la tarjeta para siempre
  });

  it("la frase para el cliente", () => {
    expect(racha.frase(n.programa)).toBe("Ven una vez por semana y, al llegar a 4 semanas seguidas, te llevas café y bollería. Te perdonamos una semana por racha.");
    expect(racha.frase(tienda({ ritmo: "mes", dura: 3, comodin: false }).programa)).toBe("Ven una vez al mes y, al llegar a 3 meses seguidos, te llevas café y bollería.");
  });
});
