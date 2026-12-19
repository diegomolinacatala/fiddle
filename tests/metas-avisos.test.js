import { describe, it, expect } from "vitest";
import { METAS, normalizarMetas, validarCambioDeMetas, reglasDeMetas, idDeMeta, metasDeConfig } from "@/lib/metasAvisos";
import { horaHabitual, horaTranquila, horasDeAviso, minutosDeEnvio, minutosDeVisita, diasHabituales, diasQueAbre, colaBinomial, AZAR_MAX, ANTES, HORA_DE_PARTIDA } from "@/lib/horaDeAviso";
import { DISPAROS, LISTA_DISPAROS, validarReglas, tocaAhoraA } from "@/lib/automatizaciones";

describe("las metas", () => {
  it("vienen apagadas y con nuestro texto: nada sale solo con un despliegue", () => {
    const m = normalizarMetas(undefined);
    expect(Object.keys(m)).toEqual(METAS.map((x) => x.clave));
    expect(Object.values(m).every((x) => x.activa === false && x.texto === null)).toBe(true);
    expect(reglasDeMetas(undefined).every((r) => !r.activa)).toBe(true);
  });

  it("cada una es una regla con un disparo que existe, sin hora (la pone cada cliente), en su orden", () => {
    const reglas = reglasDeMetas({});
    expect(reglas.map((r) => r.id)).toEqual(METAS.map((m) => idDeMeta(m.clave)));
    for (const r of reglas) {
      expect(DISPAROS[r.disparo]).toBeDefined();
      expect(r.horaPropia).toBe(true);
    }
  });

  it("solo se cambia el interruptor y el texto; un texto mal escrito se dice", () => {
    const r = validarCambioDeMetas({ premio: { activa: true, texto: "Tu {premio}, aquí" } }, {});
    expect(r.metas.premio).toEqual({ activa: true, texto: "Tu {premio}, aquí" });
    expect(validarCambioDeMetas({ premio: { texto: "Tu {premo}" } }, {}).error).toMatch(/premo/);
    expect(validarCambioDeMetas({ inventada: { activa: true } }, {}).error).toBeTruthy();
    expect(validarCambioDeMetas({ premio: { texto: "x".repeat(200) } }, {}).error).toMatch(/letras/);
    // Volver a nuestro texto: null (o el mismo que el nuestro).
    expect(validarCambioDeMetas({ premio: { texto: null } }, r.metas).metas.premio.texto).toBeNull();
    expect(validarCambioDeMetas({ premio: { texto: METAS[0].texto } }, r.metas).metas.premio.texto).toBeNull();
    // Lo demás se queda como estaba.
    expect(validarCambioDeMetas({ recuperar: { activa: true } }, r.metas).metas.premio.activa).toBe(true);
  });

  it("su texto propio sale en la regla", () => {
    expect(reglasDeMetas({ premio: { activa: true, texto: "Ven a por tu {premio}" } })[0].texto).toBe("Ven a por tu {premio}");
  });

  it("el disparo de solo-meta no se ofrece en las reglas a medida, y su id está reservado", () => {
    expect(LISTA_DISPAROS.find((d) => d.key === "a_punto_tarda").soloMeta).toBe(true);
    expect(validarReglas([{ id: "x", disparo: "a_punto_tarda", texto: "Hola", hora: "10:00" }]).error).toBeTruthy();
    expect(validarReglas([{ id: "meta-premio", disparo: "sin_venir", texto: "Hola", hora: "10:00" }]).error).toMatch(/reservado/);
  });
});

describe("los disparos de las metas", () => {
  const x = (perfil, extra = {}) => ({ perfil: { visitas: 3, diasSinVenir: 0, ritmo: 3, estado: "activo", ...perfil }, pendiente: false, cercana: null, ...extra });

  it("recuperar: por su ritmo, pero sin dramas", () => {
    const d = DISPAROS.recuperar;
    // Viene a diario y falta 4 días, o una semana: no se ha ido.
    expect(d.incluye(x({ ritmo: 1, diasSinVenir: 4, estado: "riesgo" }))).toBe(false);
    expect(d.incluye(x({ ritmo: 1, diasSinVenir: 8, estado: "riesgo" }))).toBe(false);
    // Nunca antes de 3 semanas…
    expect(d.incluye(x({ ritmo: 1, diasSinVenir: 21 }))).toBe(true);
    expect(d.incluye(x({ ritmo: 7, diasSinVenir: 17 }))).toBe(false);
    // …y si suele tardar más, más del doble de lo suyo.
    expect(d.incluye(x({ ritmo: 14, diasSinVenir: 30 }))).toBe(false);
    expect(d.incluye(x({ ritmo: 14, diasSinVenir: 35 }))).toBe(true);
    // Ni a quien vino una vez (es «segunda visita») ni a quien se fue hace meses.
    expect(d.incluye(x({ visitas: 1, diasSinVenir: 40 }))).toBe(false);
    expect(d.incluye(x({ ritmo: 3, diasSinVenir: 130 }))).toBe(false);
  });

  it("a un punto: solo si ya tarda lo que suele (y al menos 2 días)", () => {
    const d = DISPAROS.a_punto_tarda;
    const cerca = { cercana: { faltan: 1 } };
    expect(d.incluye(x({ diasSinVenir: 4, ritmo: 3 }, cerca))).toBe(true);
    expect(d.incluye(x({ diasSinVenir: 2, ritmo: 3 }, cerca))).toBe(false);
    expect(d.incluye(x({ diasSinVenir: 1, ritmo: 1 }, cerca))).toBe(false);
    expect(d.incluye(x({ diasSinVenir: 2, ritmo: 1 }, cerca))).toBe(true);
    expect(d.incluye(x({ diasSinVenir: 9 }, { cercana: { faltan: 2 } }))).toBe(false);
    // Con un premio esperando ya le avisa la meta del premio.
    expect(d.incluye(x({ diasSinVenir: 9 }, { ...cerca, pendiente: true }))).toBe(false);
  });
});

describe("a qué hora le llega a cada uno", () => {
  it("su hora: la mediana de sus visitas, con 3 o más", () => {
    expect(horaHabitual([540, 545, 600])).toBe(545);
    expect(horaHabitual([540, 600])).toBeNull();
  });

  it("el rato tranquilo: la hora con menos gente de las que tienen movimiento", () => {
    // 9h: 10 visitas, 11h: 4, 13h: 1 (casi nadie: no cuenta), 17h: 6.
    const v = new Map([["a", [...Array(10).fill(9 * 60), ...Array(4).fill(11 * 60), 13 * 60, ...Array(6).fill(17 * 60)]]]);
    expect(horaTranquila(v)).toBe(11 * 60 + 30);
    expect(horaTranquila(new Map())).toBeNull();
  });

  it("suya, la de los parecidos (su estado), un rato tranquilo o la de partida", () => {
    const ctx = (serial, estado) => ({ serial, perfil: { estado } });
    const porSerial = new Map([
      ...["r1", "r2", "r3", "r4", "r5"].map((s) => [s, [600, 600, 600]]),
      ["yo", [480, 490, 500]],
    ]);
    const contextos = [ctx("yo", "activo"), ...["r1", "r2", "r3", "r4", "r5"].map((s) => ctx(s, "riesgo")), ctx("nuevo-riesgo", "riesgo"), ctx("nuevo", "nuevo")];
    const h = horasDeAviso(contextos, porSerial);
    expect(h.get("yo")).toEqual({ minutos: 490, por: "suya" });
    expect(h.get("nuevo-riesgo")).toEqual({ minutos: 600, por: "parecidos" });
    expect(h.get("nuevo").por).toBe("tranquila");
    expect(horasDeAviso([ctx("solo", "nuevo")], new Map()).get("solo")).toEqual({ minutos: HORA_DE_PARTIDA, por: "partida" });
  });

  it("sale una hora antes; antes de abrir, al abrir; después de cerrar, nada", () => {
    expect(minutosDeEnvio({ minutos: 9 * 60 })).toBe(9 * 60 - ANTES);
    const horario = { zona: "Europe/Madrid", semana: Array(7).fill([{ abre: "08:00", cierra: "14:00" }]), cerrados: [] };
    const reloj = (h) => ({ fecha: "2026-09-24", minutos: h });
    // Suele venir a las 8:15 -> tocaría a las 7:15 -> sale al abrir.
    expect(tocaAhoraA(minutosDeEnvio({ minutos: 8 * 60 + 15 }), horario, reloj(7 * 60 + 20))).toBe(false);
    expect(tocaAhoraA(minutosDeEnvio({ minutos: 8 * 60 + 15 }), horario, reloj(8 * 60 + 5))).toBe(true);
    // Suele venir a las 15:30 -> 14:30, con la tienda cerrada: ese día no.
    expect(tocaAhoraA(minutosDeEnvio({ minutos: 15 * 60 + 30 }), horario, reloj(14 * 60 + 35))).toBe(false);
  });

  it("las visitas se leen con la hora de la tienda y siete sellos de golpe son una", () => {
    const e = (serial, iso) => ({ serial, tipo: "sellar", ts: iso });
    const m = minutosDeVisita([e("a", "2026-09-24T07:00:00Z"), e("a", "2026-09-24T07:01:00Z"), e("a", "2026-09-25T07:30:00Z")], "Europe/Madrid");
    expect(m.get("a")).toEqual([9 * 60, 9 * 60 + 30]);
  });
});

describe("qué días, solo si no es casualidad", () => {
  const LJ = [0, 1, 2, 3, 4, 5]; // abre de lunes a sábado
  it("martes y jueves de siempre: esos días", () => {
    expect(diasHabituales([1, 3, 1, 3, 1, 3, 1, 3], LJ)).toEqual([1, 3]);
  });
  it("con pocas visitas, nada: con 5 todo parece costumbre", () => {
    expect(diasHabituales([1, 1, 1, 3, 3], LJ)).toBeNull();
  });
  it("repartido por la semana, nada", () => {
    expect(diasHabituales([0, 1, 2, 3, 4, 5, 0, 2], LJ)).toBeNull();
  });
  it("casi siempre esos días, pero no tanto como para descartar el azar, nada", () => {
    // 5 de 6 en dos días de seis: por azar pasa un 2 % de las veces.
    expect(diasHabituales([1, 1, 3, 3, 3, 5], LJ)).toBeNull();
    expect(colaBinomial(6, 5, 1 / 3)).toBeGreaterThan(AZAR_MAX);
  });
  it("si sus días son casi todos los que abre, no dicen nada", () => {
    expect(diasHabituales([0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], [0, 1, 2, 3, 4])).toBeNull();
  });
  it("los días que abre salen del horario", () => {
    expect(diasQueAbre({ semana: [[{ abre: "08:00", cierra: "14:00" }], null, null, null, null, null, null] })).toEqual([0]);
    expect(diasQueAbre(null)).toHaveLength(7);
  });
});

describe("una tienda que ya avisaba (Forn Almenar)", () => {
  // Sus reglas de partida, tal cual están en producción el 19-12-2026: encendidas y con
  // nuestros textos de antes, que nunca cambió.
  const automatizaciones = [
    { id: "premio-pendiente", disparo: "premio_listo", activa: false, texto: DISPAROS.premio_listo.sugerencia },
    { id: "a-un-paso", disparo: "cerca_premio", activa: true, texto: DISPAROS.cerca_premio.sugerencia },
    { id: "te-echamos-de-menos", disparo: "sin_venir", activa: true, texto: DISPAROS.sin_venir.sugerencia },
    { id: "segunda-visita", disparo: "segunda_visita", activa: true, texto: DISPAROS.segunda_visita.sugerencia },
  ];

  it("sus tres reglas pasan a metas, con los textos nuevos y no los de antes", () => {
    const m = metasDeConfig({ metasAvisos: null, automatizaciones, avisosActivos: true });
    expect(m.premio).toEqual({ activa: false, texto: null });
    expect(m.a_punto).toEqual({ activa: true, texto: null });
    expect(m.recuperar).toEqual({ activa: true, texto: null });
    expect(m.segunda).toEqual({ activa: true, texto: null });
    const textos = Object.fromEntries(reglasDeMetas(m).map((r) => [r.meta, r.texto]));
    expect(textos.recuperar).toBe(METAS.find((x) => x.clave === "recuperar").texto);
  });

  it("un texto que escribió la tienda se queda", () => {
    const propio = automatizaciones.map((r) => (r.id === "a-un-paso" ? { ...r, texto: "Un punto y es tuyo, {nombre}." } : r));
    expect(metasDeConfig({ metasAvisos: null, automatizaciones: propio, avisosActivos: true }).a_punto.texto).toBe("Un punto y es tuyo, {nombre}.");
  });

  it("sin el interruptor de antes, nada se enciende (La Delicantería)", () => {
    const m = metasDeConfig({ metasAvisos: null, automatizaciones, avisosActivos: false });
    expect(Object.values(m).every((x) => !x.activa)).toBe(true);
  });
});
