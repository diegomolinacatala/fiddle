import { describe, expect, it } from "vitest";
import niveles from "@/lib/tipos/niveles";

const en = (dia, hora = "11:00") => ({ ahora: Date.parse(`${dia}T${hora}:00Z`), zona: "Europe/Madrid" });
const HOY = en("2026-12-21");
const C = niveles.partida;
const { visita, regalo, cambiar, quitar } = niveles.acciones;
const nueva = niveles.inicial(C, HOY);
/** Una visita como la haría el motor: al día y luego la acción. */
const viene = (e, ctx, c = C) => { const s = niveles.alDia(e, c, ctx); expect(visita.cuando(s, c, ctx)).toBe(true); return visita.aplicar(s, c, null, ctx).estado; };
const total = (e) => e.visitas.reduce((s, n) => s + n, 0);
/** Una visita al mes, el día `dia`, desde `ano`-`mes`. */
const alMes = (cuantas, { ano = 2026, mes = 1, dia = "10", e = null, c = C } = {}) => {
  let s = e ?? niveles.inicial(c, en(`${ano}-${String(mes).padStart(2, "0")}-01`));
  for (let i = 0; i < cuantas; i++) { const m = mes - 1 + i; s = viene(s, en(`${ano + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-${dia}`), c); }
  return s;
};

describe("niveles: subir", () => {
  it("una visita al mes durante un año es Plata", () => {
    const once = alMes(11);
    expect(once.nivel).toBe(null);
    expect(visita.previa(niveles.alDia(once, C, en("2026-12-10")), C)).toBe("Con esta sube a Plata");
    const r = visita.aplicar(niveles.alDia(once, C, en("2026-12-10")), C, null, en("2026-12-10"));
    expect(r.estado).toMatchObject({ nivel: "plata", desde: "2026-12-10", baja: 0 });
    expect(r.mensaje).toBe("Sube a Plata. Cuéntale sus ventajas: Un extra gratis.");
  });

  it("la misma visita no cuenta dos veces: tres horas, como en el CRM", () => {
    const e = viene(nueva, HOY);
    expect(visita.cuando(e, C, en("2026-12-21", "13:59"))).toBe("Esta visita ya está apuntada");
    expect(visita.aplicar(e, C, null, en("2026-12-21", "13:59")).ok).toBe(false);
    expect(total(viene(e, en("2026-12-21", "14:00")))).toBe(2);
  });

  it("dice lo que falta y recuerda la ventaja y el regalo", () => {
    expect(visita.aplicar(nueva, C, null, HOY).mensaje).toBe("Visita apuntada. Le faltan 11 visitas para Plata.");
    const [oro, plata] = niveles.ejemplos(C, HOY).map((x) => x.estado);
    expect(visita.aplicar(plata, C, null, HOY).mensaje).toBe("Visita apuntada. Es Plata, dale su ventaja: Un extra gratis. Le faltan 17 visitas para Oro.");
    expect(visita.aplicar(oro, C, null, HOY).mensaje).toBe("Visita apuntada. Es Oro, dale su ventaja: Un extra gratis. Este mes tiene de regalo: Un café.");
  });

  it("si la tienda pide menos, sube sin esperar a la siguiente visita; si pide más, no baja", () => {
    const e = { ...nueva, visitas: [32, ...Array(12).fill(0)], nivel: "plata", desde: "2026-06-01" };
    expect(niveles.alDia(e, { ...C, niveles: [C.niveles[0], { ...C.niveles[1], visitas: 30 }] }, HOY).nivel).toBe("oro");
    expect(niveles.alDia(e, { ...C, niveles: [{ ...C.niveles[0], visitas: 40 }, C.niveles[1]] }, HOY).nivel).toBe("plata");
  });
});

describe("niveles: el año", () => {
  it("las visitas de hace más de un año dejan de contar, y las de hace justo un año no", () => {
    const e = alMes(1, { ano: 2025, mes: 12, dia: "31" });
    expect(total(niveles.alDia(e, C, en("2026-12-31")))).toBe(1);
    expect(total(niveles.alDia(e, C, en("2027-01-01")))).toBe(0);
  });

  it("el nivel dura un año entero aunque no venga, y luego baja en silencio", () => {
    const plata = alMes(12); // Plata el 10 de diciembre de 2026
    expect(niveles.alDia(plata, C, en("2027-12-10"))).toMatchObject({ nivel: "plata", baja: 0 });
    const despues = niveles.alDia(plata, C, en("2027-12-11"));
    expect(despues).toMatchObject({ nivel: null, desde: null, baja: 1 });
    expect(niveles.campos(despues, C).principales[0]).not.toHaveProperty("changeMessage");
    // Al volver a subir, suena otra vez.
    const otra = alMes(12, { ano: 2028, e: despues });
    expect(otra).toMatchObject({ nivel: "plata", baja: 0 });
    expect(niveles.campos(otra, C).principales[0].changeMessage).toMatch(/^Ya eres %@/);
  });

  it("quien sigue viniendo lo renueva solo, y el que viene menos baja al que le toca", () => {
    const fiel = alMes(24);
    expect(niveles.alDia(fiel, C, en("2027-12-20"))).toMatchObject({ nivel: "plata", desde: "2027-12-10", baja: 0 });
    const oro = { ...nueva, visitas: [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], nivel: "oro", desde: "2026-01-15", mes: "2027-01-01" };
    expect(niveles.alDia(oro, C, en("2027-01-16"))).toMatchObject({ nivel: "plata", desde: "2027-01-15", baja: 1 });
  });

  it("da igual cuándo se mire: quien vuelve a los tres años queda como si se hubiera mirado cada día", () => {
    const plata = alMes(12);
    let aDiario = plata;
    for (const dia of ["2027-03-01", "2027-12-11", "2028-05-20", "2029-02-28"]) aDiario = niveles.alDia(aDiario, C, en(dia));
    const deGolpe = niveles.alDia(plata, C, en("2029-02-28"));
    expect(deGolpe).toEqual(aDiario);
    expect(niveles.alDia(deGolpe, C, en("2029-02-28"))).toEqual(deGolpe);
  });

  it("un nivel conseguido un 29 de febrero también cumple su año", () => {
    const e = { ...nueva, mes: "2028-02-01", nivel: "oro", desde: "2028-02-29" };
    expect(niveles.alDia(e, C, en("2029-02-28")).nivel).toBe("oro");
    expect(niveles.alDia(e, C, en("2029-03-01")).nivel).toBe(null);
  });
});

describe("niveles: el regalo del mes", () => {
  const oro = niveles.ejemplos(C, HOY)[0].estado;
  it("uno por mes natural, y dice cuándo vuelve", () => {
    expect(regalo.cuando(oro, C)).toBe(true);
    const r = regalo.aplicar(oro, C);
    expect(r.mensaje).toBe("Dale su regalo del mes: Un café. No se lo cobres.");
    expect(regalo.cuando(r.estado, C)).toBe("El de este mes ya lo tiene. El siguiente, el 1 ene");
    expect(regalo.aplicar(r.estado, C).ok).toBe(false);
    const finDeMes = niveles.alDia(r.estado, C, en("2026-12-31", "22:59")), enero = niveles.alDia(r.estado, C, en("2026-12-31", "23:01"));
    expect([regalo.cuando(finDeMes, C), regalo.cuando(enero, C)]).toEqual([expect.any(String), true]);
  });
  it("solo sale en los niveles que lo tienen", () => {
    expect(regalo.cuando(niveles.ejemplos(C, HOY)[1].estado, C)).toBe(false);
    expect(regalo.cuando(nueva, C)).toBe(false);
    expect(niveles.crm(oro, C)).toMatchObject({ listo: true, frase: "Oro. Tiene su regalo del mes: Un café" });
  });
});

describe("niveles: arreglar un error", () => {
  it("quitar la visita que lo subió hoy lo devuelve a su nivel; un nivel de antes no se toca", () => {
    const once = { ...nueva, visitas: [11, ...Array(12).fill(0)] };
    const sube = visita.aplicar(once, C, null, HOY).estado;
    const r = quitar.aplicar(sube, C, null, HOY);
    expect(r.estado).toMatchObject({ nivel: null, desde: null, baja: 1, ultima: 0 });
    expect(r.mensaje).toBe("Visita quitada. Le quedan 11 y vuelve a ser Cliente.");
    const deAntes = quitar.aplicar({ ...sube, desde: "2026-12-01" }, C, null, HOY).estado;
    expect(deAntes.nivel).toBe("plata");
    expect(niveles.alDia(deAntes, C, HOY)).toEqual(deAntes);
  });

  it("quita del último mes con visitas, y sin visitas no sale", () => {
    const e = { ...nueva, visitas: [0, 0, 3, ...Array(10).fill(0)] };
    expect(quitar.aplicar(e, C, null, HOY).estado.visitas.slice(0, 3)).toEqual([0, 0, 2]);
    expect(quitar.cuando(nueva)).toBe(false);
  });

  it("solo el dueño cambia de nivel a mano, y dura un año", () => {
    expect(cambiar.soloDueno(C)).toBe(true);
    const r = cambiar.aplicar(nueva, C, "oro", HOY);
    expect(r.estado).toMatchObject({ nivel: "oro", desde: "2026-12-21", baja: 0 });
    expect(r.mensaje).toBe("Ahora es Oro hasta el 21 dic 2027. Sus ventajas: Un extra gratis · Un café al mes.");
    expect(quitar.aplicar(viene(r.estado, HOY), C, null, HOY).estado.nivel).toBe("oro"); // lo puso el dueño, no esa visita
    const vuelve = cambiar.aplicar(r.estado, C, "_primero", HOY);
    expect(vuelve.estado).toMatchObject({ nivel: null, desde: null, baja: 1 });
  });

  it("no se baja a nadie de lo que ya tiene ganado por visitas", () => {
    const plata = { ...nueva, visitas: [12, ...Array(12).fill(0)], nivel: "plata", desde: "2026-12-01" };
    expect(cambiar.entrada(plata, C).opciones.map((o) => o.valor)).toEqual(["oro"]);
    expect(cambiar.aplicar(plata, C, "_primero", HOY).ok).toBe(false);
    expect(cambiar.cuando(niveles.ejemplos(C, HOY)[0].estado, C)).toBe(false);
  });
});

describe("niveles: dos tarjetas en una", () => {
  it("suma las visitas mes a mes y sube si le toca", () => {
    const a = { ...nueva, visitas: [3, 4, ...Array(11).fill(0)] }, b = { ...nueva, visitas: [5, ...Array(12).fill(0)] };
    expect(niveles.fusionar(a, b, C, HOY)).toMatchObject({ visitas: [8, 4, ...Array(11).fill(0)], nivel: "plata", desde: "2026-12-21" });
  });
  it("se queda el nivel más alto y el regalo del mes no se repite", () => {
    const a = { ...nueva, nivel: "oro", desde: "2026-05-05", regalo: "2026-12-01" }, b = { ...nueva, nivel: "plata", desde: "2026-12-01" };
    expect(niveles.fusionar(a, b, C, HOY)).toMatchObject({ nivel: "oro", desde: "2026-05-05", regalo: "2026-12-01" });
    expect(niveles.fusionar(b, a, C, HOY)).toMatchObject({ nivel: "oro", desde: "2026-05-05", regalo: "2026-12-01" });
  });
});

describe("niveles: lo que ve el cliente y el dueño", () => {
  it("lo que falta para el siguiente, hasta cuándo dura y las ventajas", () => {
    const [oro, plata, base] = niveles.ejemplos(C, HOY).map((x) => x.estado);
    expect(niveles.campos(oro, C)).toMatchObject({ cabecera: { value: "61" }, principales: [{ value: "Oro" }, { label: "TU VENTAJA", value: "Un café al mes" }], pie: { value: "Oro hasta el 14 dic 2027" } });
    expect(niveles.campos(plata, C).pie.value).toBe("Te faltan 18 visitas para Oro");
    expect(niveles.campos(base, C).principales[1]).toMatchObject({ label: "EN PLATA", value: "Un extra gratis" });
    expect(niveles.vista(plata, C)).toMatchObject({ titular: "Plata", nivel: { indice: 1, total: 3, nombres: ["Cliente", "Plata", "Oro"] }, marcas: [{ parte: 0.24, hecho: true }, { parte: 1, hecho: false }] });
    expect(niveles.vista(plata, C).progreso).toBeCloseTo(20 / 38);
  });

  it("quien conserva el nivel con pocas visitas no tiene un progreso negativo", () => {
    const e = { ...nueva, nivel: "plata", desde: "2026-06-01" };
    expect(niveles.vista(e, C)).toMatchObject({ progreso: 0, meta: { falta: "Te faltan 50 visitas" } });
  });

  it("una visita: en singular", () => {
    const e = { ...nueva, visitas: [11, ...Array(12).fill(0)] };
    expect(niveles.campos(e, C).pie.value).toBe("Te falta 1 visita para Plata");
    expect(niveles.crm(e, C)).toMatchObject({ cerca: true, listo: false });
  });

  it("quitar un nivel de la lista deja a cada uno en el que le toca, no en el del hueco", () => {
    const solo = niveles.normalizar({ ...C, niveles: [C.niveles[1]] });
    const plata = { ...nueva, nivel: "plata", desde: "2026-12-01", visitas: [12, ...Array(12).fill(0)] };
    expect(niveles.alDia(plata, solo, HOY).nivel).toBe(null);
    expect(niveles.alDia({ ...plata, nivel: "oro" }, solo, HOY).nivel).toBe("oro");
  });

  it("con los nombres más largos sigue cabiendo", () => {
    const c = niveles.normalizar({ base: "Habituales", niveles: [{ nombre: "Diamantes", visitas: 290, ventaja: "Leche vegetal y extra de café gratis", regalo: "Un desayuno completo" }, { nombre: "Leyendas", visitas: 999, ventaja: "Mesa reservada los domingos" }] });
    expect(c.niveles[1].visitas).toBe(300);
    for (const e of [nueva, { ...nueva, nivel: "diamante", desde: "2026-12-01" }, { ...nueva, nivel: "leyendas", desde: "2026-12-01" }]) {
      const f = niveles.campos(e, c), v = niveles.vista(e, c);
      expect(f.pie.value.length).toBeLessThanOrEqual(34);
      for (const x of f.principales) expect(x.value.length).toBeLessThanOrEqual(15);
      expect(v.titular.length).toBeLessThanOrEqual(8);
      expect(v.detalle.length).toBeLessThanOrEqual(40);
    }
  });

  it("cuántos hay en cada uno", () => {
    const lista = niveles.ejemplos(C, HOY).map((x) => x.estado);
    expect(niveles.cifras([...lista, nueva], C).map((x) => [x.titulo, x.valor, x.detalle])).toEqual([["Oro", "1", "25 % de tus clientes"], ["Plata", "1", "25 % de tus clientes"], ["A punto de subir", "0", "les faltan muy pocas visitas"]]);
  });
});
