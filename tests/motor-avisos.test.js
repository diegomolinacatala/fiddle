import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// El motor de verdad contra el store de ficheros, con el reloj parado a mano:
// visitas en días concretos, un pase instalado y el tiempo avanzando.
const store = await import("@/lib/store");
const motor = await import("@/lib/motorAvisos");
const { mandarAhora, enviarPendientes } = await import("@/lib/campanas");
const { SEMILLAS } = await import("@/lib/negocios");

// Valencia en septiembre = UTC+2.
const valencia = (fecha, hora) => new Date(`${fecha}T${hora}:00+02:00`);

/**
 * La tienda enciende sus reglas a medida: el interruptor y cada una. Con las metas
 * ya guardadas (todas apagadas): si no, las reglas de partida encendidas harían
 * de metas (metasDeConfig) y aquí se prueban las reglas.
 */
const encender = () => store.saveNegocio("delicanteria", {
  metasAvisos: {},
  avisosActivos: true,
  automatizaciones: SEMILLAS.delicanteria.automatizaciones.map((r) => ({ ...r, activa: true })),
});

let dir;
beforeEach(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "sellos-avisos-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("APPLE_PASS_TYPE_ID", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  await encender();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

let n = 0;
/** Cliente de La Delicantería con la tarjeta en un teléfono y visitas esos días (a las 9:00). */
async function cliente(visitas = [], { instalado = true, sellos = 0, alta = "2026-08-01" } = {}) {
  vi.setSystemTime(valencia(alta, "09:00"));
  n += 1;
  const serial = `serial-${n}`;
  await store.crearCliente({ serial, negocio: "delicanteria", authToken: "t".repeat(24) });
  if (instalado) {
    await store.registrarPase({ dispositivo: `web-${n}`, pushToken: "{}", passType: "web", serial, negocio: "delicanteria" });
  }
  for (const dia of visitas) {
    vi.setSystemTime(valencia(dia, "09:00"));
    await store.addEvento(serial, "sellar", "Sello", { negocio: "delicanteria", actor: "caja" });
    await store.registrarVisita(serial);
  }
  if (sellos) await store.saveCliente({ serial, sellos });
  return serial;
}

async function pasada(fecha, hora) {
  vi.setSystemTime(valencia(fecha, hora));
  return motor.repasarTodas();
}

const envioDe = (r, regla) => r.find((x) => x.negocio === "delicanteria").envios.find((e) => e.regla === regla);

describe("reserva de promociones", () => {
  it("una sola campaña gana aunque coincidan dos reglas, el manager y el reloj", async () => {
    const serial = await cliente(["2026-08-28", "2026-09-01"]);
    vi.setSystemTime(valencia("2026-09-24", "12:10"));
    const n = await store.getNegocio("delicanteria");
    const regla = () => motor.repasarNegocio(n, { soloRegla: "te-echamos-de-menos" });
    const pendiente = { id: "cita", accion: "enviar", destino: "momento", texto: "Hoy", cuando: new Date().toISOString() };
    const [a, b, manual, reloj] = await Promise.all([
      regla(), regla(), mandarAhora(n, "todos", "Esta tarde"),
      enviarPendientes({ ...n, enviosProgramados: [pendiente] }),
    ]);
    expect(reloj).toHaveLength(1);
    expect([a.envios[0], b.envios[0], manual, reloj[0]].filter(r => r.destinatarios === 1)).toHaveLength(1);
    expect(await store.listCampanas(n.slug)).toMatchObject([{ seriales: [serial] }]);
  });

  it("conserva los destinatarios no compartidos, respeta la tienda y no libera tras un fallo", async () => {
    const [a, b, c] = [await cliente(), await cliente(), await cliente()];
    const reservar = (lista, dias = 7) => store.reservarPromociones("delicanteria", lista, dias);
    expect(await store.reservarPromociones("nube", [a], 7)).toEqual([]);
    const grupos = await Promise.all([reservar([a, b, a]), reservar([c, b])]);
    expect(grupos.flat().sort()).toEqual([a, b, c].sort());
    // Sin campaña registrada, como al caer la función tras avisar a Wallet.
    expect(await reservar([a, b, c])).toEqual([]);
    vi.setSystemTime(Date.now() + 7 * 86400000);
    expect(await reservar([a], 10)).toEqual([]);
    expect(await reservar([b])).toEqual([b]);
  });
});

describe("encendidos o no", () => {
  it("si su plan no lleva los avisos automáticos no sale nada, ni a mano", async () => {
    await store.saveNegocio("delicanteria", { plan: "basico" });
    await cliente(["2026-08-28", "2026-09-01"]);
    const r = await pasada("2026-09-24", "12:10");
    expect(r.find((x) => x.negocio === "delicanteria").envios).toEqual([]);
    const negocio = await store.getNegocio("delicanteria");
    expect((await motor.repasarNegocio(negocio, { soloRegla: "te-echamos-de-menos" })).envios).toEqual([]);
    // Las reglas siguen ahí, encendidas como estaban.
    expect(negocio.automatizaciones.every((x) => x.activa)).toBe(true);
  });

  it("con el interruptor de la tienda apagado no sale nada solo, aunque las reglas estén encendidas", async () => {
    await store.saveNegocio("delicanteria", { avisosActivos: false });
    await cliente(["2026-08-28", "2026-09-01"]);
    const r = await pasada("2026-09-24", "12:10");
    expect(r.find((x) => x.negocio === "delicanteria").envios).toEqual([]);
  });

  it("sin tocar nada (lo de partida) no sale nada", async () => {
    await store.saveNegocio("delicanteria", { avisosActivos: false, automatizaciones: SEMILLAS.delicanteria.automatizaciones });
    await cliente(["2026-08-28", "2026-09-01"]);
    const r = await pasada("2026-09-24", "12:10");
    expect(r.find((x) => x.negocio === "delicanteria").envios).toEqual([]);
  });

  it("«Enviar ahora» funciona con el interruptor apagado: lo pide el manager", async () => {
    await store.saveNegocio("delicanteria", { avisosActivos: false });
    await cliente(["2026-08-28", "2026-09-01"]);
    vi.setSystemTime(valencia("2026-09-24", "12:10"));
    const negocio = await store.getNegocio("delicanteria");
    const r = await motor.repasarNegocio(negocio, { soloRegla: "te-echamos-de-menos" });
    expect(r.envios[0]).toMatchObject({ destinatarios: 1 });
  });
});

describe("te echamos de menos (21 días, a las 12:00)", () => {
  it("sale a su hora, una sola vez, y deja rastro en la ficha", async () => {
    const serial = await cliente(["2026-08-28", "2026-09-01"]);

    expect(envioDe(await pasada("2026-09-24", "11:45"), "te-echamos-de-menos")).toBeUndefined();

    const r = await pasada("2026-09-24", "12:10");
    expect(envioDe(r, "te-echamos-de-menos")).toMatchObject({ destinatarios: 1 });
    const c = await store.getCliente(serial);
    expect(c.mensaje).toBe("Hace unas semanas que no te vemos. ¿Un café esta semana? Tu tarjeta sigue sumando.");
    expect((await store.listEventos(serial)).find((e) => e.tipo === "campana").actor).toBe("automatico");

    // El reloj vuelve a pasar: nada nuevo.
    expect(envioDe(await pasada("2026-09-24", "12:25"), "te-echamos-de-menos")).toMatchObject({ destinatarios: 0 });
    expect(envioDe(await pasada("2026-09-28", "12:05"), "te-echamos-de-menos")).toMatchObject({ destinatarios: 0 });
  });

  it("el domingo y los festivos no sale nada", async () => {
    await cliente(["2026-09-01"]);
    const domingo = await pasada("2026-09-27", "12:10");
    expect(domingo.find((x) => x.negocio === "delicanteria").envios).toEqual([]);
  });

  it("si vuelve y deja de venir otra vez, se le vuelve a decir", async () => {
    const serial = await cliente(["2026-08-01"]);
    await pasada("2026-09-01", "12:05");
    expect((await store.getCliente(serial)).mensaje).toBeTruthy();

    vi.setSystemTime(valencia("2026-09-02", "09:00"));
    await store.registrarVisita(serial); // vino: el mensaje se retira solo
    expect((await store.getCliente(serial)).mensaje).toBeNull();

    expect(envioDe(await pasada("2026-09-24", "12:05"), "te-echamos-de-menos")).toMatchObject({ destinatarios: 1 });
  });

  it("sin la tarjeta en el teléfono no hay a dónde mandarlo", async () => {
    await cliente(["2026-09-01"], { instalado: false });
    expect(envioDe(await pasada("2026-09-24", "12:05"), "te-echamos-de-menos")).toMatchObject({ destinatarios: 0 });
  });
});

describe("la racha", () => {
  it("cuatro días seguidos: a la mañana siguiente, promo; al cerrar, se quita", async () => {
    // Lunes a jueves; el viernes 25 por la mañana le llega.
    const serial = await cliente(["2026-09-21", "2026-09-22", "2026-09-23", "2026-09-24"], { alta: "2026-09-21" });

    const r = await pasada("2026-09-25", "08:05");
    expect(envioDe(r, "racha")).toMatchObject({ destinatarios: 1 });
    expect((await store.getCliente(serial)).mensaje).toMatch(/^4 días seguidos viniendo/);

    // El viernes cierra a las 16:30: a las 16:45 la promo de hoy ya no vale.
    const cierre = await pasada("2026-09-25", "16:45");
    expect(cierre.find((x) => x.negocio === "delicanteria").retirados).toBe(1);
    expect((await store.getCliente(serial)).mensaje).toBeNull();
  });

  it("el sábado sale al abrir (8:30), no a las 8:00", async () => {
    await cliente(["2026-09-22", "2026-09-23", "2026-09-24", "2026-09-25"], { alta: "2026-09-22" });
    expect(envioDe(await pasada("2026-09-26", "08:10"), "racha")).toBeUndefined();
    expect(envioDe(await pasada("2026-09-26", "08:35"), "racha")).toMatchObject({ destinatarios: 1 });
  });
});

describe("una sola cosa a la vez", () => {
  it("a quien encaja en dos reglas le llega la primera de la lista", async () => {
    // Cartilla completa y 25 días sin venir: premio pendiente (10:00) y te echamos de menos (12:00).
    const serial = await cliente(["2026-08-30"], { sellos: 8 });
    expect(envioDe(await pasada("2026-09-24", "10:05"), "premio-pendiente")).toMatchObject({ destinatarios: 1 });
    // A las 12:00 le tocaría la otra, pero la pausa de 3 días lo impide.
    expect(envioDe(await pasada("2026-09-24", "12:05"), "te-echamos-de-menos")).toMatchObject({ destinatarios: 0 });
    expect((await store.getCliente(serial)).mensaje).toMatch(/cookie gratis te está esperando/);
  });
});

describe("enviar ahora y la pantalla", () => {
  it("el manager puede mandar una regla fuera de su hora; lo demás se respeta", async () => {
    await cliente(["2026-09-01"]);
    vi.setSystemTime(valencia("2026-09-24", "09:00"));
    const negocio = await store.getNegocio("delicanteria");
    const r = await motor.repasarNegocio(negocio, { soloRegla: "te-echamos-de-menos" });
    expect(r.envios).toEqual([expect.objectContaining({ regla: "te-echamos-de-menos", destinatarios: 1 })]);
    expect((await motor.repasarNegocio(negocio, { soloRegla: "te-echamos-de-menos" })).envios[0].destinatarios).toBe(0);
  });

  it("la pantalla sabe a cuántos les llegaría cada regla y si el reloj anda", async () => {
    await cliente(["2026-09-01"]);
    await cliente(["2026-09-02"], { instalado: false });
    vi.setSystemTime(valencia("2026-09-24", "09:00"));
    let d = await motor.datosAvisos("delicanteria");
    expect(d.conteos["te-echamos-de-menos"]).toEqual({ encajan: 2, llegaria: 1 });
    expect(d.reloj.ultimo).toBeNull();

    await pasada("2026-09-24", "12:05");
    d = await motor.datosAvisos("delicanteria");
    expect(d.reloj.ultimo).toBeTruthy();
    expect(d.historial[0]).toMatchObject({ etiqueta: "Te echamos de menos", automatico: true, destinatarios: 1 });
    expect(d.conteos["te-echamos-de-menos"].llegaria).toBe(0);
  });
});

describe("una tienda sin horario", () => {
  it("no manda nada sola, aunque tenga avisos encendidos; a mano, sí", async () => {
    // Nube (tienda de prueba) no tiene horario; le encendemos una regla a medida.
    vi.setSystemTime(valencia("2026-09-18", "09:00"));
    await store.saveNegocio("nube", { avisosActivos: true, automatizaciones: [{ id: "sin-estrenar", nombre: "Sin estrenar", activa: true, disparo: "sin_estrenar", valor: 3, hora: "11:00", dias: [], texto: "Estrénala" }] });
    await store.crearCliente({ serial: "nube-1", negocio: "nube", authToken: "t".repeat(24) });
    await store.registrarPase({ dispositivo: "web-nube", pushToken: "{}", passType: "web", serial: "nube-1", negocio: "nube" });

    // Jueves a las 11:05: "Tarjeta sin estrenar" (11:00) le tocaría si hubiera horario.
    const r = await pasada("2026-09-24", "11:05");
    expect(r.find((x) => x.negocio === "nube").envios).toEqual([]);
    expect((await store.getCliente("nube-1")).mensaje).toBeNull();

    const nube = await store.getNegocio("nube");
    const aMano = await motor.repasarNegocio(nube, { soloRegla: "sin-estrenar" });
    expect(aMano.envios[0]).toMatchObject({ regla: "sin-estrenar", destinatarios: 1 });
  });
});

describe("el estado del pase (abierto / cerrado)", () => {
  it("se apunta y se empuja solo cuando cambia: al abrir, al cerrar y a medianoche", async () => {
    const r = async (fecha, hora) => (await pasada(fecha, hora)).find((x) => x.negocio === "delicanteria").estadoPase;
    expect(await r("2026-09-24", "12:00")).toBe("Abierto hasta las 18:30");
    expect(await r("2026-09-24", "12:15")).toBeNull(); // igual: nada que empujar
    expect(await r("2026-09-24", "18:30")).toBe("Cerrado hasta mañana");
    expect(await r("2026-09-24", "23:45")).toBeNull();
    expect(await r("2026-09-25", "00:00")).toBe("Cerrado hasta las 7:30");
    expect(await r("2026-09-25", "07:30")).toBe("Abierto hasta las 16:30"); // viernes cierra antes
    expect((await store.getNegocio("delicanteria")).estadoPase).toBe("Abierto hasta las 16:30");
  });

  it("sin horario no hay estado que poner", async () => {
    await store.saveNegocio("delicanteria", { horario: null });
    expect((await pasada("2026-09-24", "12:00")).find((x) => x.negocio === "delicanteria").estadoPase).toBeNull();
  });
});

describe("refrescar_pases: las tarjetas al día sin entrar en /admin", () => {
  it("se toma una vez y se vacía", async () => {
    await store.pedirRefrescoDePases(["delicanteria", "no-existe"]);
    await store.pedirRefrescoDePases(["delicanteria"]);
    expect(await store.tomarPasesPorRefrescar()).toEqual(["delicanteria", "no-existe"]);
    expect(await store.tomarPasesPorRefrescar()).toEqual([]);
  });

  it("el reloj la recoge y no se cae por una tienda que no existe", async () => {
    await store.pedirRefrescoDePases(["delicanteria", "no-existe"]);
    vi.setSystemTime(valencia("2026-09-15", "10:00"));
    await motor.repasarTodas();
    expect(await store.tomarPasesPorRefrescar()).toEqual([]);
  });
});

describe("las metas", () => {
  /** Solo metas: las reglas a medida apagadas. */
  const soloMetas = (metasAvisos) => store.saveNegocio("delicanteria", { avisosActivos: false, metasAvisos });

  it("«Recuperar» sale a cada uno una hora antes de su hora de siempre, una sola vez", async () => {
    await soloMetas({ recuperar: { activa: true } });
    // Viene a las 9:00 cada pocos días y deja de venir.
    const serial = await cliente(["2026-08-24", "2026-08-27", "2026-08-31", "2026-09-03"], { alta: "2026-08-24" });
    // Viernes 25 (3 semanas largas sin venir): a las 7:45 aún no le toca (su aviso es a las 8:00).
    expect(envioDe(await pasada("2026-09-25", "07:45"), "meta-recuperar")?.destinatarios ?? 0).toBe(0);
    expect(envioDe(await pasada("2026-09-25", "08:05"), "meta-recuperar")).toMatchObject({ destinatarios: 1 });
    expect((await store.getCliente(serial)).mensaje).toMatch(/Hace tiempo que no te vemos/);
    const [c] = await store.listCampanas("delicanteria");
    expect(c.grupo).toBe("auto:meta-recuperar");
    // Al día siguiente (sábado, abre a las 8:30) no se le repite.
    expect(envioDe(await pasada("2026-09-26", "08:35"), "meta-recuperar")?.destinatarios ?? 0).toBe(0);
  });

  it("quien viene siempre martes y jueves lo recibe uno de esos días, no un miércoles", async () => {
    await soloMetas({ recuperar: { activa: true } });
    const serial = await cliente(
      ["2026-07-07", "2026-07-09", "2026-07-14", "2026-07-16", "2026-07-21", "2026-07-23", "2026-07-28", "2026-07-30"],
      { alta: "2026-07-07" },
    );
    // Miércoles 26 de agosto: ya toca por días, pero no es su día.
    expect(envioDe(await pasada("2026-08-26", "08:05"), "meta-recuperar")?.destinatarios ?? 0).toBe(0);
    expect((await store.getCliente(serial)).mensaje).toBeNull();
    // Jueves 27, a su hora.
    expect(envioDe(await pasada("2026-08-27", "08:05"), "meta-recuperar")).toMatchObject({ destinatarios: 1 });
  });

  it("apagada no sale; y sin horario tampoco", async () => {
    await soloMetas({ recuperar: { activa: false } });
    await cliente(["2026-08-24", "2026-08-27", "2026-08-31", "2026-09-03"], { alta: "2026-08-24" });
    expect(envioDe(await pasada("2026-09-25", "08:05"), "meta-recuperar")).toBeUndefined();
    await store.saveNegocio("delicanteria", { metasAvisos: { recuperar: { activa: true } }, horario: null });
    expect(envioDe(await pasada("2026-09-25", "08:05"), "meta-recuperar")).toBeUndefined();
  });

  it("con un texto propio, sale el suyo", async () => {
    await soloMetas({ recuperar: { activa: true, texto: "Te echamos de menos en {tienda}" } });
    const serial = await cliente(["2026-08-24", "2026-08-27", "2026-08-31", "2026-09-03"], { alta: "2026-08-24" });
    await pasada("2026-09-25", "08:05");
    expect((await store.getCliente(serial)).mensaje).toBe("Te echamos de menos en La Delicantería");
  });
});

describe("lo de antes de las metas (una tienda que ya avisaba, como Forn Almenar)", () => {
  /** Como estaba Forn Almenar: interruptor encendido y tres reglas de partida encendidas, sin metas guardadas. */
  const comoAntes = async () => {
    const reglas = SEMILLAS.delicanteria.automatizaciones.map((r) => ({
      ...r, activa: ["a-un-paso", "te-echamos-de-menos", "segunda-visita"].includes(r.id),
      ...(r.id === "te-echamos-de-menos" ? { texto: "Te echamos de menos, {tienda}" } : {}),
    }));
    // Escrito a mano en la fila, como lo dejó la versión de antes (sin metasAvisos).
    await store.saveNegocio("delicanteria", { avisosActivos: true, automatizaciones: reglas });
    const f = path.join(dir, "negocios.json");
    const todo = JSON.parse(readFileSync(f, "utf8"));
    delete todo.delicanteria.config.metasAvisos;
    writeFileSync(f, JSON.stringify(todo));
  };

  it("sus reglas encendidas son sus metas encendidas, con su texto, y no salen dos veces", async () => {
    await comoAntes();
    const n = await store.getNegocio("delicanteria");
    expect(n.metasGuardadas).toBe(false);
    expect(n.metasAvisos.recuperar).toEqual({ activa: true, texto: "Te echamos de menos, {tienda}" });
    expect(n.metasAvisos.a_punto.activa).toBe(true);
    expect(n.metasAvisos.segunda.activa).toBe(true);
    expect(n.metasAvisos.premio.activa).toBe(false);

    const serial = await cliente(["2026-08-24", "2026-08-27", "2026-08-31", "2026-09-03"], { alta: "2026-08-24" });
    const r = await pasada("2026-09-25", "12:05");
    // La regla «te echamos de menos» (12:00) no sale: ya salió la meta a su hora (8:00).
    expect(envioDe(r, "te-echamos-de-menos")).toBeUndefined();
    await pasada("2026-09-25", "08:05");
    expect((await store.getCliente(serial)).mensaje).toBe("Te echamos de menos, La Delicantería");
    expect((await store.listCampanas("delicanteria")).map((c) => c.grupo)).toEqual(["auto:meta-recuperar"]);
  });

  it("guardar otra cosa de la tienda no las fija", async () => {
    await comoAntes();
    await store.saveNegocio("delicanteria", { promo: "2x1" });
    const n = await store.getNegocio("delicanteria");
    expect(n.metasGuardadas).toBe(false);
    expect(n.metasAvisos.recuperar.activa).toBe(true);
  });
});
