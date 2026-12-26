import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import * as store from "@/lib/store";
import { firmarSesion } from "@/lib/auth";
import { emitirPase } from "@/lib/wallet";
import { POST as accionar } from "@/app/api/accion/route";
import { deshacerCambios, firmarInstantanea, leerInstantanea } from "@/lib/deshacer";
import { TIPOS, VISITAS_DE_TIPOS, contexto, eventoDe, normalizarPrograma } from "@/lib/tipos/motor";
import { GRUPOS, conteoGrupos, embudo, metricas, perfilDe, perfilesDe, repartoCartillas, soloVisitas } from "@/lib/crm";
import { cartillasDe, saldoCorto } from "@/lib/cartillas";
import { ACCIONES, accionPermitida, premiosDe } from "@/lib/acciones";
import { filasDeCaja } from "@/lib/caja";
import { actividadDelDia, actividadDelRango, clasificar, cuentasDeDinero, cuentasQueSalen, marcarDeshechos, queFue, ultimoSelloTexto } from "@/lib/actividad";
import { csvActividad, csvClientes } from "@/lib/exportar";
import { observaciones } from "@/lib/observaciones";
import { borrarCliente, datosDeCliente } from "@/lib/derechos";
import { limpiezaDiaria } from "@/lib/limpieza";
import { METAS, metasDe, reglasDeMetas } from "@/lib/metasAvisos";
import { LISTA_DISPAROS, contextoDe, disparosDe, elegibles, etiquetaEnvio, frasesDe, gruposQueSalen, programadoNuevo, quePuedeDar, renderTexto, saldoDeEjemplo, variablesDe, varsDeEjemplo } from "@/lib/automatizaciones";
import { DESTINOS_ESPECIALES, infoDestino } from "@/lib/envios";
import { cuentasDePlantilla, observacionesPlantilla } from "@/lib/plantilla";
import { datosDelPanel } from "@/app/[negocio]/crm/datosPrograma";

// ============================================================================
// LOS TIPOS NUEVOS (lib/tipos) EN EL CRM, LOS AVISOS, LAS HOJAS Y EL RGPD
// ----------------------------------------------------------------------------
// Lo que vale para cualquier tipo se comprueba con todos los que hay (un tipo nuevo pasa
// por aquí solo); lo del dinero, con el cashback de verdad: la caja, el libro y las hojas.
// ============================================================================

const AHORA = Date.parse("2026-12-21T11:00:00Z");
const DIA = 864e5;
const ZONA = "Europe/Madrid";
const tienda = (tipo, extra = {}) => ({ slug: "prueba", nombre: "Prueba", tipo, meta: 1, premio: "x", acciones: [], tema: {}, programa: normalizarPrograma(tipo, null), ...extra });
const FEO = /undefined|NaN|\[object|\bsellos?\b/i;

describe.each(Object.keys(TIPOS))("el CRM con el tipo %s", (clave) => {
  const tipo = TIPOS[clave], negocio = tienda(clave), ctx = contexto(negocio, AHORA);
  // `saldoCorto` mira el reloj de verdad: sin pararlo en AHORA, el ejemplo «Socio hasta el
  // 23 dic» empezó a fallar solo el 23 de diciembre.
  beforeEach(() => { vi.useFakeTimers({ now: AHORA, toFake: ["Date"] }); });
  afterEach(() => { vi.useRealTimers(); });
  const cliente = (estado, extra = {}) => ({
    serial: "s", codigo: "ABC", creado: new Date(AHORA - 40 * DIA).toISOString(), instalado: new Date(AHORA - 40 * DIA).toISOString(),
    visitas: 6, ultima_visita: new Date(AHORA - 2 * DIA).toISOString(), sellos: 0, guardados: 0, premios: 0, programa: { [clave]: estado }, ...extra,
  });
  const casos = [["recién sacada", tipo.inicial(negocio.programa, ctx)], ...tipo.ejemplos(negocio.programa, ctx).map((e) => [e.nombre, e.estado])];

  it.each(casos)("%s: lo listo, lo cerca y la frase son los del tipo; el estado, el de su ritmo", (_n, estado) => {
    const c = cliente(estado), p = perfilDe(c, negocio, AHORA);
    const suyo = tipo.crm(tipo.alDia(estado, negocio.programa, ctx), negocio.programa, ctx);
    expect(p).toMatchObject({ esPrograma: true, frase: suyo.frase, completa: suyo.listo, porDar: Number(suyo.listo), visitas: 6 });
    expect(GRUPOS.premio_listo.incluye(p)).toBe(suyo.listo);
    if (!suyo.cerca) expect(GRUPOS.a_punto.incluye(p)).toBe(false);
    // El ritmo no sabe de tipos: el mismo cliente en una tienda de puntos sale igual.
    const dePuntos = perfilDe({ ...c, programa: null }, tienda("sellos", { meta: 8, programa: null }), AHORA);
    expect([p.estado, p.cadencia, p.retraso]).toEqual([dePuntos.estado, dePuntos.cadencia, dePuntos.retraso]);
    expect(saldoCorto(c, negocio)).toBe(suyo.frase);
    expect(p.frase).not.toMatch(FEO);
  });

  it("sin cartilla: ni reparto, ni premios de la caja de siempre, ni acciones de puntos", () => {
    const c = cliente(casos.at(-1)[1], { sellos: 9, guardados: 2 }), n = { ...negocio, cartillas: [{ nombre: "Café", meta: 8, premio: "café" }], acciones: ["sellar", "canjear", "guardar"] };
    expect(cartillasDe(c, n)).toEqual([]);
    expect(repartoCartillas([c], [perfilDe(c, n, AHORA)], n)).toEqual([]);
    expect(premiosDe(c, n)).toEqual([]);
    expect(filasDeCaja(c, n)).toEqual([]);
    for (const a of Object.keys(ACCIONES)) expect(accionPermitida(n, a), a).toBe(false);
  });

  it("los grupos y el embudo cuentan sin hablar de cartillas", () => {
    const perfiles = casos.map(([, e]) => perfilDe(cliente(e), negocio, AHORA));
    const grupos = conteoGrupos(perfiles);
    expect(grupos.map((g) => g.key)).not.toContain("campeones");
    expect(conteoGrupos([], negocio).map((g) => g.key)).toEqual(grupos.map((g) => g.key));
    expect(grupos.find((g) => g.key === "premio_listo").total).toBe(perfiles.filter((p) => p.completa).length);
    for (const g of grupos) expect([g.label, g.descripcion].join(" "), g.key).not.toMatch(/cartilla|puntos?\b|premio/i);
    // El que no puede cumplir nadie con esta tarjeta no sale vacío para siempre; con gente, siempre.
    const da = quePuedeDar(negocio, AHORA), salen = gruposQueSalen(grupos.map((g) => ({ ...g, total: 0 })), negocio).map((g) => g.key);
    expect([salen.includes("a_punto"), salen.includes("premio_listo")]).toEqual([da.cerca, da.listo]);
    expect(gruposQueSalen(grupos.map((g) => ({ ...g, total: 1 })), negocio)).toHaveLength(grupos.length);
    expect(embudo(perfiles).map((x) => x.key)).toEqual(["sacaron", "quedaron", "estrenaron", "volvieron"]);
  });

  it("cada acción se cuenta UNA vez y se lee en castellano", () => {
    for (const [k, a] of Object.entries(tipo.acciones)) {
      const evento = eventoDe(clave, k);
      expect(VISITAS_DE_TIPOS.includes(evento), k).toBe(a.visita === true);
      const ts = new Date(AHORA).toISOString();
      expect(soloVisitas([{ serial: "s", tipo: evento, ts }, { serial: "s", tipo: evento, ts: new Date(AHORA + 6e4).toISOString() }]).length).toBe(a.visita ? 1 : 0);
      expect(["sello", "premio", "correccion"]).toContain(clasificar(evento).clase);
      expect(queFue(evento)).not.toMatch(FEO);
      expect(ultimoSelloTexto({ ts, tipo: evento }, ZONA, AHORA + 5 * 6e4)).toBe("Última vez hace 5 min");
      // Ni un punto ni un premio de ninguna cartilla, tampoco si la tienda vuelve a los puntos.
      const { totales } = actividadDelDia([{ serial: "s", tipo: evento, mensaje: "x", actor: "caja", ts }], "2026-12-21", { zona: ZONA, cartillas: 1 });
      expect(totales.porCartilla).toEqual([{ sellos: 0, quitados: 0, premios: 0, guardados: 0 }]);
      expect(totales).toMatchObject({ atendidos: 1 });
      expect(Object.values(totales.programa).reduce((s, x) => s + x, 0)).toBe(1);
    }
  });

  it("los avisos: solo metas que puedan cumplirse, y textos que se rellenan enteros", () => {
    const da = quePuedeDar(negocio, AHORA), metas = metasDe(negocio);
    expect(metas.map((m) => m.clave)).toEqual(METAS.filter((m) => !m.pide || da[m.pide]).map((m) => m.clave));
    expect(metas.map((m) => m.clave)).toEqual(expect.arrayContaining(["segunda", "recuperar"]));
    for (const m of metas) expect(`${m.titulo} ${m.frase} ${m.texto}`, m.clave).not.toMatch(/cartilla|puntos?\b|suma en/i);
    for (const d of disparosDe(negocio).filter((x) => !x.soloMeta)) expect(d.sugerencia, d.key).not.toMatch(/cartilla|puntos?\b|cookie|suma/i);
    expect(disparosDe(negocio).map((d) => d.key)).not.toContain("cerca_premio");
    expect(variablesDe(negocio).map((v) => v.clave)).not.toEqual(expect.arrayContaining(["faltan"]));
    expect(frasesDe(negocio).length).toBeGreaterThan(0);

    const todas = reglasDeMetas(Object.fromEntries(METAS.map((m) => [m.clave, { activa: true, texto: null }])), negocio);
    expect(todas.map((r) => r.id)).toEqual(metas.map((m) => `meta-${m.clave}`));
    for (const [, estado] of casos) {
      const c = cliente(estado, { ultima_visita: new Date(AHORA - 35 * DIA).toISOString(), nombre: "Ana" });
      const perfil = perfilDe(c, negocio, AHORA), x = contextoDe(c, perfil, negocio, { hoy: "2026-12-21" });
      const llegan = todas.filter((r) => elegibles(r, [x], undefined, { ahora: AHORA }).length).map((r) => r.id);
      // «Que usen lo que tienen»: a quien tiene algo listo según su tipo, y a nadie más.
      expect(llegan.includes("meta-premio")).toBe(perfil.completa);
      expect(llegan.includes("meta-a_punto")).toBe(perfil.cerca && !perfil.completa);
      for (const texto of [...todas.map((r) => r.texto), "Hola {nombre}, tu {premio}: te faltan {faltan}. {si_cerca} {si_premio}"]) {
        const dicho = renderTexto(texto, x.vars);
        expect(dicho.trim().length, texto).toBeGreaterThan(3);
        expect(dicho, texto).not.toMatch(/[{}]|undefined|NaN|\bsellos?\b/);
      }
    }
    expect(JSON.stringify(saldoDeEjemplo(negocio))).not.toMatch(/undefined|NaN/);
  });

  it("lo que se le dice a quien está a punto se entiende fuera de la tarjeta; si no puede pasar, la muestra no lo enseña", () => {
    for (const sector of [null, ...Object.keys(tipo.sectores || {})]) {
      const n = tienda(clave, { programa: normalizarPrograma(clave, sector ? tipo.sectores[sector] : null) });
      const da = quePuedeDar(n, AHORA), vars = varsDeEjemplo(null, n);
      expect(vars.si_cerca, sector).toBe(da.casi || "");
      expect(Boolean(vars.si_premio), sector).toBe(da.listo);
      // «Te faltan 40 para café», no: de qué, y para qué cosa suya.
      if (da.cerca) expect(da.casi, sector).toMatch(/^(Te falta|Queda)n? .*\p{L}{3,} para .+\.$/u);
      if (da.cerca) expect(da.casi, sector).not.toMatch(/\d para |undefined|null/);
    }
  });

  it("los envíos a mano y los programados, con sus palabras también cuando salen en el historial", () => {
    for (const g of ["a_punto", "premio_listo"]) {
      expect(infoDestino(g, negocio)).toMatchObject({ key: g, label: GRUPOS[g].programa.label });
      expect(etiquetaEnvio(g, [], negocio)).toBe(GRUPOS[g].programa.label);
    }
    expect(infoDestino("momento", negocio).idea).not.toMatch(/sum/);
    expect(programadoNuevo([], {}, { negocio }).texto).not.toMatch(/café|sum/);
  });

  it("la plantilla habla de operaciones, no de puntos", () => {
    const [accion] = Object.keys(tipo.acciones), eventos = Array.from({ length: 60 }, (_, i) => ({
      serial: `s${i % 20}`, tipo: eventoDe(clave, accion), actor: "caja", empleado: i % 4 ? "a" : "b", ts: new Date(AHORA - (i % 12) * DIA + (i % 5) * 36e5).toISOString(),
    }));
    const cuentas = cuentasDePlantilla(eventos, { plantilla: ["a", "b", "c"].map((id) => ({ id, nombre: id.toUpperCase(), alta: "2026-01-01", baja: null })), zona: ZONA });
    expect(cuentas.programa).toBe(true);
    const textos = observacionesPlantilla(cuentas).map((o) => `${o.texto} ${o.detalle ?? ""}`).join(" ");
    expect(textos.length).toBeGreaterThan(20);
    expect(textos).not.toMatch(/puntos?\b/i);
  });

  it("la hoja de clientes dice cómo va cada uno y no lleva columnas de cartilla", () => {
    const clientes = casos.map(([, e], i) => { const c = cliente(e, { serial: `s${i}` }); return { cliente: c, perfil: perfilDe(c, negocio, AHORA) }; });
    const [cabecera, ...filas] = csvClientes(clientes, negocio).replace(/^﻿/, "").trim().split("\r\n");
    expect(cabecera).toContain("Cómo va");
    expect(cabecera).not.toMatch(/Puntos|Premios canjeados|Guardados/);
    expect(cabecera.includes("Saldo (€)")).toBe(tipo.dinero);
    // «Le quedan», solo si son cosas que se gastan: estar al corriente de una cuota no lo es.
    expect(cabecera.includes("Le quedan")).toBe(clientes.some(({ perfil }) => perfil.debe.unidades > 1));
    expect(filas).toHaveLength(clientes.length);
    expect(filas.join("\n")).not.toMatch(FEO);
  });

  it("sin clientes todavía, nada se rompe", () => {
    const { perfiles } = perfilesDe([], negocio, AHORA);
    expect(metricas(perfiles, [], [], AHORA)).toMatchObject({ total: 0, porDar: 0 });
    expect(actividadDelDia([], "2026-12-21", { zona: ZONA, cartillas: 1, movimientos: [] }).dinero).toMatchObject({ cobrado: 0, usos: 0 });
  });
});

describe("las tiendas de siempre no cambian", () => {
  it("ni metas, ni disparos, ni grupos, ni la forma de la actividad", () => {
    for (const n of [tienda("sellos", { programa: null }), tienda("descuento", { programa: null })]) {
      expect(metasDe(n)).toBe(METAS);
      expect(disparosDe(n)).toBe(LISTA_DISPAROS);
      expect(perfilDe({ creado: new Date(AHORA).toISOString(), visitas: 1 }, n, AHORA)).not.toHaveProperty("esPrograma");
      expect(conteoGrupos([], n).map((g) => g.key)).toEqual(Object.keys(GRUPOS));
      expect(infoDestino("a_punto", n)).toEqual(infoDestino("a_punto"));
      expect(infoDestino("a_punto").label).toBe(GRUPOS.a_punto.label);
      expect(infoDestino("momento", n).idea).toBe(DESTINOS_ESPECIALES.momento.idea);
      expect(etiquetaEnvio("premio_listo", [], n)).toBe(GRUPOS.premio_listo.label);
      expect(programadoNuevo([], {}, { negocio: n }).texto).toBe(programadoNuevo([]).texto);
    }
    const act = actividadDelDia([{ serial: "s", tipo: "sellar", mensaje: "x", actor: "caja", ts: new Date(AHORA).toISOString() }], "2026-12-21", { zona: ZONA, cartillas: 1 });
    expect(act).not.toHaveProperty("dinero");
    expect(act.totales).not.toHaveProperty("programa");
    expect(act.totales.porCartilla[0].sellos).toBe(1);
  });
  it("las observaciones: el mismo hallazgo, sin decir que suma donde no suma", () => {
    const datos = { rejilla: Array.from({ length: 7 }, () => Array(24).fill(0)), horario: null, metricas: { total: 0 }, grupos: [{ key: "premio_listo", total: 5 }, { key: "a_punto", total: 4 }] };
    const textos = (programa) => observaciones({ ...datos, programa }).map((o) => o.texto).join(" ");
    expect(textos(false)).toMatch(/premio sin recoger/);
    expect(textos(true)).not.toMatch(/premio|puntos/);
    expect(textos(true)).toMatch(/algo por usar/);
  });
});

describe("el libro: qué cuenta y qué no", () => {
  const mov = (id, concepto, x = {}, min = id) => ({ id, serial: "s", tipo: "t", concepto, centimos: 0, cobrado: 0, unidades: 0, actor: "caja", empleado: null, ts: new Date(AHORA + min * 6e4).toISOString(), ...x });

  it("deshacer dos de golpe marca las dos y su anulación, no la buena de antes", () => {
    const libro = [
      mov(1, "recarga", { centimos: 2200, cobrado: 2000 }),
      mov(2, "recarga", { centimos: 1100, cobrado: 1000 }), mov(3, "pago", { centimos: -300 }),
      mov(4, "anulacion", { centimos: -800, cobrado: -1000 }),
    ];
    expect(marcarDeshechos(libro).map((m) => m.deshecho)).toEqual([false, true, true, true]);
    expect(cuentasDeDinero(marcarDeshechos(libro))).toMatchObject({ cobrado: 2000, sumado: 2200, gastado: 0, corregido: 0 });
  });
  it("una anulación que no cuadra con nada cuenta como corrección: el cajón sigue cuadrando", () => {
    const libro = [mov(1, "recarga", { centimos: 1000, cobrado: 1000 }), mov(2, "anulacion", { centimos: -700, cobrado: -700 })];
    expect(cuentasDeDinero(marcarDeshechos(libro))).toMatchObject({ cobrado: 300, sumado: 1000, corregido: -700 });
  });
  it("usos de un bono, con lo corregido dentro; las cuotas no son usos", () => {
    const libro = [mov(1, "bono", { cobrado: 9000, unidades: 10 }), mov(2, "uso", { unidades: -3 }), mov(3, "ajuste", { unidades: 1 }), mov(4, "ajuste", { cobrado: -4000, unidades: -5 })];
    expect(cuentasDeDinero(marcarDeshechos(libro))).toMatchObject({ cobrado: 5000, vendidos: 5, usos: 2 });
    expect(cuentasQueSalen({ dinero: false, prepago: true }, libro).map((c) => c.clave)).toEqual(["cobrado", "usos"]);
    expect(cuentasQueSalen({ dinero: false, prepago: true }, [mov(1, "cuota", { cobrado: 1500, unidades: 1 })]).map((c) => c.clave)).toEqual(["cobrado"]);
    expect(cuentasQueSalen({ dinero: false, prepago: false }, []).map((c) => c.clave)).toEqual([]);
    expect(cuentasQueSalen({ dinero: true, prepago: false }, []).map((c) => c.clave)).toEqual(["sumado", "gastado"]);
  });
  it("un movimiento que se quedó sin su línea en el historial no le quita la suya al siguiente", () => {
    const [clave] = Object.keys(TIPOS), accion = Object.keys(TIPOS[clave].acciones);
    const suyo = (m) => ({ ...m, tipo: clave }), ts = (seg) => new Date(AHORA + seg * 1000).toISOString();
    const libro = [suyo(mov(1, "recarga", { centimos: 3000, ts: ts(0) })), suyo(mov(2, "recarga", { centimos: 1000, ts: ts(20) })), suyo(mov(3, "pago", { centimos: -200, ts: ts(40) }))];
    const eventos = [[accion[0], 20.4], [accion[1], 40.4]].map(([a, seg]) => ({ serial: "s", tipo: eventoDe(clave, a), mensaje: a, actor: "caja", ts: ts(seg) }));
    const { filas } = actividadDelDia(eventos, "2026-12-21", { zona: ZONA, cartillas: 1, movimientos: libro });
    expect(filas.map((f) => [f.clase === "libro", f.centimos])).toEqual([[true, 3000], [false, 1000], [false, -200]]);
  });
  it("lo cobrado y lo gastado de cada día, en la hora de la tienda", () => {
    const libro = [mov(1, "recarga", { centimos: 2000, cobrado: 2000 }), mov(2, "pago", { centimos: -500 }, 24 * 60), mov(3, "caducidad", { centimos: -100 }, 24 * 60)];
    const act = actividadDelRango([], "2026-12-21", "2026-12-22", { zona: ZONA, cartillas: 1, movimientos: libro });
    expect(act.porDia.map((d) => [d.fecha, d.dinero.cobrado, d.dinero.gastado])).toEqual([["2026-12-21", 2000, 0], ["2026-12-22", 0, 500]]);
    expect(act.dinero).toMatchObject({ cobrado: 2000, sumado: 2000, gastado: 500 });
    expect(act.filas).toHaveLength(3);
  });
});

describe("de verdad: la caja, el panel, las hojas y el borrado", () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "crm-programa-"));
    for (const [k, v] of [["DATA_DIR", dir], ["SUPABASE_URL", ""], ["APPLE_PASS_TYPE_ID", ""], ["GOOGLE_WALLET_ISSUER_ID", ""]]) vi.stubEnv(k, v);
  });
  afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  const crear = async (tipo, slug = "prueba") => {
    await store.crearNegocio({ slug, nombre: "Prueba", tipo, meta: 1, premio: "x", acciones: [], tema: {} });
    return (await emitirPase(slug, { origen: "tap" })).cliente;
  };
  const pedir = async (serial, accion, valor) => {
    const sesion = await firmarSesion("prueba", "manager");
    const r = await accionar(new NextRequest("http://x/api/accion", { method: "POST", headers: { cookie: `sesion=${sesion}` }, body: JSON.stringify({ serial, accion, valor }) }));
    const d = await r.json();
    expect(d, `${accion} ${valor}`).toMatchObject({ ok: true });
    return d;
  };
  const enFichero = (nombre, f) => {
    const ruta = path.join(dir, `${nombre}.json`), datos = JSON.parse(readFileSync(ruta, "utf8"));
    f(datos);
    writeFileSync(ruta, JSON.stringify(datos));
  };

  /** Una buena de 20 €, otra apuntada mal y deshecha, y una corrección de 0,30 €. */
  async function jornada() {
    const c = await crear("cashback");
    await pedir(c.serial, "sumar", 2000);
    const foto = await leerInstantanea(await firmarInstantanea(await store.getCliente(c.serial)), c.serial);
    await pedir(c.serial, "sumar", 9000);
    expect(await deshacerCambios(await store.getCliente(c.serial), foto, { actor: "manager", toques: 1 })).toMatchObject({ ok: true });
    await pedir(c.serial, "quitar", 30);
    return c;
  }

  it("el panel: una visita, la frase en la lista, las cifras sin lo deshecho y el estado en crudo fuera", async () => {
    await jornada();
    const d = await datosDelPanel("prueba");
    expect(d.metricas).toMatchObject({ total: 1, visitas30: 1 });
    expect(d.clientes[0].perfil).toMatchObject({ esPrograma: true, visitas: 1, frase: expect.stringContaining("€") });
    expect(d.clientes[0]).not.toHaveProperty("programa");
    expect(d.clientes[0].perfil).not.toHaveProperty("programa");
    expect(d.cartillas).toEqual([]);
    expect(d.negocio.programa).toBeTruthy();
    expect(d.movimientos.map((m) => m.concepto).sort()).toEqual(["ajuste", "anulacion", "cashback", "cashback"]);
    // Lo devuelto es lo de la compra buena: los 90 € mal apuntados no pasaron.
    expect(d.cifras.find((x) => x.titulo === "Devuelto").valor).toBe("1 €");
    expect(d.cifras.find((x) => x.titulo === "Por gastar").valor).toBe("1,70 €");
  });

  it("una tienda de puntos sale igual que siempre, sin libro ni cifras", async () => {
    await crear("sellos");
    const d = await datosDelPanel("prueba");
    for (const k of ["cifras", "movimientos"]) expect(d).not.toHaveProperty(k);
    expect(d.negocio).not.toHaveProperty("programa");
    expect(await datosDelPanel("no-existe")).toBeNull();
  });

  it("la actividad: importes en su fila, lo deshecho con su anulación y sin contar, y la hoja suma lo mismo", async () => {
    await jornada();
    const d = await datosDelPanel("prueba"), hoy = new Date().toLocaleDateString("sv-SE", { timeZone: ZONA });
    const act = actividadDelDia(d.eventos, hoy, { zona: ZONA, cartillas: 1, movimientos: d.movimientos });
    expect(act.totales).toMatchObject({ atendidos: 1, programa: { operaciones: 1, canjes: 0, correcciones: 1 } });
    expect(act.dinero).toEqual({ cobrado: 0, sumado: 100, gastado: 0, corregido: -30, vendidos: 0, usos: 0 });
    expect(act.porDia[0].dinero).toEqual(act.dinero);
    const suyas = act.filas.filter((f) => f.clase !== "alta");
    expect(suyas.map((f) => [f.que, f.centimos, Boolean(f.deshecho)]).sort((a, b) => a[1] - b[1])).toEqual([
      ["Anulación", -450, true], ["Quitar saldo", -30, false], ["Sumar", 100, false], ["Cashback", 450, true],
    ]);
    const cuentas = cuentasQueSalen(TIPOS.cashback, d.movimientos);
    const csv = csvActividad({ fecha: hoy, filas: act.filas, codigoDe: () => "ABC", negocio: d.negocio, cuentas });
    const [cab, ...filas] = csv.replace(/^﻿/, "").trim().split("\r\n").map((l) => l.split(";"));
    const i = cab.findIndex((x) => x.includes("Cambio en su saldo"));
    const suma = filas.reduce((s, f) => s + Number((f[i] || "0").replaceAll('"', "").replace(",", ".")), 0);
    expect(suma).toBeCloseTo(0.7);
    expect(cab.join()).not.toMatch(/Cartilla|Cobrado/);
  });

  it("lo que se descarga el cliente lleva su saldo y sus movimientos; al borrarla, el libro se queda sin nadie", async () => {
    const c = await jornada(), negocio = await store.getNegocio("prueba");
    const datos = await datosDeCliente(await store.getCliente(c.serial), negocio);
    expect(datos.movimientosDelSaldo).toHaveLength(4);
    expect(datos.tarjeta.saldo).toMatchObject({ saldoEnEuros: 1.7, comoVa: expect.any(String) });
    expect(JSON.stringify(datos)).not.toMatch(/undefined|NaN|auth_token/);
    // La tienda vuelve a los puntos: su saldo de antes sigue guardado, así que también se le da.
    expect(datos.tarjeta).not.toHaveProperty("deTiposAnteriores");
    const dePuntos = await datosDeCliente(await store.getCliente(c.serial), { ...negocio, tipo: "sellos", programa: null });
    expect(dePuntos.tarjeta).toMatchObject({ saldo: { cartillas: [{ puntos: 0 }] }, deTiposAnteriores: { cashback: expect.any(Object) } });

    await borrarCliente(await store.getCliente(c.serial), negocio, { motivo: "cliente" });
    await limpiezaDiaria({ forzar: true, ahora: Date.now() + 25 * 36e5 });
    expect(await store.getCliente(c.serial)).toBeNull();
    const libro = await store.movimientosDeNegocio("prueba");
    expect(libro).toHaveLength(4);
    expect(libro.every((m) => m.serial === null)).toBe(true);
    // Y el dueño sigue viendo sus cuentas, sin saber de quién eran.
    const act = actividadDelDia([], new Date().toLocaleDateString("sv-SE", { timeZone: ZONA }), { zona: ZONA, cartillas: 1, movimientos: libro });
    expect(act.filas.every((f) => f.serial === null && f.mensaje)).toBe(true);
  });

  it("el plazo nunca borra una tarjeta con dinero pagado dentro; una con regalo, sí", async () => {
    const c = await crear("cashback"), otro = (await emitirPase("prueba", { origen: "tap" })).cliente;
    const prepago = Object.values(TIPOS).find((t) => t.prepago);
    const estado = prepago.ejemplos(normalizarPrograma(prepago.clave, null), contexto({}, Date.now())).map((e) => e.estado)
      .find((e) => prepago.debe(e, contexto({}, Date.now())).centimos || prepago.debe(e, contexto({}, Date.now())).unidades);
    enFichero("clientes", (todos) => {
      for (const s of [c.serial, otro.serial]) todos[s].creado = new Date(Date.now() - 900 * DIA).toISOString();
      todos[c.serial].programa = { [prepago.clave]: estado };
    });
    expect((await limpiezaDiaria({ forzar: true })).caducados).toBe(1);
    expect((await store.getCliente(c.serial)).borrado_en).toBeFalsy();
    expect((await store.getCliente(otro.serial)).borrado_en).toBeTruthy();
  });

  it("borrar la tienda se lleva su libro, y solo el suyo", async () => {
    await jornada();
    enFichero("movimientos", (lista) => lista.push({ ...lista[0], id: 99, negocio: "otra", serial: "z" }));
    await store.borrarNegocio("prueba");
    expect(JSON.parse(readFileSync(path.join(dir, "movimientos.json"), "utf8")).map((m) => m.negocio)).toEqual(["otra"]);
  });
});
