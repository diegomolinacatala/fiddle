import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

vi.mock("@/lib/wallet", async (original) => ({ ...(await original()), notificarNegocio: vi.fn(async () => ({ total: 0 })) }));

import * as store from "@/lib/store";
import { firmarSesion } from "@/lib/auth";
import { notificarNegocio } from "@/lib/wallet";
import { esSlug, ESTILOS, temaPorDefecto } from "@/lib/negocios";
import { datosNegocioNuevo, patchNegocio, patchNegocioAdmin } from "@/lib/validacion";
import { TIPOS, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { posterValido } from "@/lib/poster/catalogo";
import { PUT as guardar } from "@/app/api/negocio/route";
import { GET as listar, POST as crear, PUT as editar } from "@/app/api/admin/negocios/route";
import { avisosDelCambio, deudaDeTienda, patchDeTipo } from "@/app/api/admin/negocios/cambioDeTipo";
import {
  acotar, atrasPropio, avisoDeAjuste, cabe, cambiarPieza, cuerpoDeGuardar, cuerpoDePrevia, gruposDeAjustes, huella, leerCifra, limites, limpio, piezaNueva, sePuedeAnadir, sePuedeQuitar, textoDeCifra, textoDeEuros,
} from "@/app/[negocio]/manager/programa";

const ACCIONES = ["sellar", "canjear", "restar", "visita"];
const TIPO = "cashback", partida = normalizarPrograma(TIPO, null);
const deps = { esSlug, ESTILOS, temaPorDefecto };
const con = (extra = {}) => ({ tipo: TIPO, programa: partida, posterValido, ESTILOS, temaPorDefecto, ...extra });

describe("lo que se puede guardar en una tienda con un tipo nuevo", () => {
  it("su config se pone encima de la que tenía y la limpia el tipo", () => {
    const { patch } = patchNegocio({ programa: { porcentaje: 7, minimo: -40, inventado: 1 } }, ACCIONES, con({ programa: { ...partida, meses: 3 } }));
    expect(patch).toEqual({ programas: { [TIPO]: { ...partida, porcentaje: 7, minimo: 0, meses: 3 } } });
  });

  it("nada de una tienda de puntos, ni el tipo: lo guardado se queda como estaba", () => {
    const { patch } = patchNegocio({ tipo: "sellos", meta: 3, premio: "x", acciones: [], cartillas: null, cartillasAparcadas: null, regalo: 2 }, ACCIONES, con());
    expect(patch).toEqual({});
  });

  it("una tienda de siempre no admite config de los nuevos, sí un diseño a pantalla completa, y lo suyo va igual", () => {
    for (const tipo of ["sellos", "descuento", null, "constructor"]) {
      expect(patchNegocio({ programa: { porcentaje: 7 } }, ACCIONES, con({ tipo, programa: null })).error, tipo).toBeTruthy();
      const r = patchNegocio({ poster: { diseno: "moneda" } }, ACCIONES, con({ tipo, programa: null }));
      // La cartilla, desde el 23-12-2026 (lib/poster/clasicas.js). En producción lo corta la ruta.
      if (tipo === "sellos") expect(r.patch.poster).toEqual({ diseno: "moneda", paleta: null });
      else expect(r.error, tipo).toBeTruthy();
    }
    expect(patchNegocio({ meta: 6, premio: " café ", regalo: 2 }, ACCIONES, { tipo: "sellos" }).patch).toEqual({ meta: 6, premio: "café", regalo: 2 });
  });

  it("el diseño y su paleta tienen que existir; null vuelve al de partida", () => {
    const pon = (poster) => patchNegocio({ poster }, ACCIONES, con());
    expect(pon({ diseno: "moneda", paleta: "marca" }).patch).toEqual({ poster: { diseno: "moneda", paleta: "marca" } });
    expect(pon({ diseno: "moneda" }).patch).toEqual({ poster: { diseno: "moneda", paleta: null } });
    expect(pon(null).patch).toEqual({ poster: null });
    for (const malo of ["moneda", {}, { diseno: "nada" }, { diseno: "constructor" }, { diseno: ["moneda"] }, { diseno: "moneda", paleta: "rosa-chicle" }, { diseno: "moneda", paleta: { a: 1 } }]) {
      expect(pon(malo).error, JSON.stringify(malo)).toBe("Ese diseño no existe");
    }
    // Sin el catálogo (quien llame sin pasarlo) no se guarda nada a ciegas.
    expect(patchNegocio({ poster: { diseno: "moneda" } }, ACCIONES, con({ posterValido: null })).error).toBeTruthy();
  });

  it("«Cómo funciona» solo se guarda como suyo si lo ha escrito la tienda", () => {
    const pon = (atras, programa) => patchNegocio({ tema: { atras }, ...(programa ? { programa } : {}) }, ACCIONES, con()).patch.tema;
    expect(pon("Los martes, el doble.")).toEqual({ atras: "Los martes, el doble.", atrasDe: TIPO });
    expect(pon(null).atrasDe).toBeNull();
    expect(pon(TIPOS[TIPO].frase(partida)).atrasDe).toBeNull();
    expect(pon(TIPOS[TIPO].frase({ ...partida, porcentaje: 9 }), { porcentaje: 9 }).atrasDe).toBeNull();
    expect(patchNegocio({ tema: { atras: "Un punto por visita" } }, ACCIONES, { tipo: "sellos" }).patch.tema).toEqual({ atras: "Un punto por visita" });
  });

  it("el admin, con las mismas reglas", () => {
    expect(patchNegocioAdmin({ brief: "x", meta: 3, programa: { porcentaje: 4 } }, ACCIONES, con()).patch).toEqual({ brief: "x", programas: { [TIPO]: { ...partida, porcentaje: 4 } } });
  });
});

describe("una tienda nueva", () => {
  const alta = (extra) => ({ slug: "panaderia", nombre: "Panadería", ...extra });

  it("con un tipo nuevo nace con lo de partida de su sector", () => {
    const r = datosNegocioNuevo(alta({ tipo: TIPO, sector: "comercio" }), { ...deps, tiposNuevos: true });
    expect(r.datos.tipo).toBe(TIPO);
    expect(r.programas).toEqual({ [TIPO]: { ...partida, ...TIPOS[TIPO].sectores.comercio } });
    expect(datosNegocioNuevo(alta({ tipo: TIPO, sector: "constructor" }), { ...deps, tiposNuevos: true }).programas).toEqual({ [TIPO]: partida });
  });

  it("si no están abiertos no se puede elegir; los de siempre, igual que antes", () => {
    expect(datosNegocioNuevo(alta({ tipo: TIPO }), deps).error).toMatch(/aún no/);
    for (const tipo of [undefined, "sellos", "loquesea"]) {
      const r = datosNegocioNuevo(alta({ tipo }), { ...deps, tiposNuevos: true });
      expect(r.datos).toMatchObject({ tipo: "sellos", meta: 8, acciones: ["sellar", "canjear"] });
      expect(r).not.toHaveProperty("programas");
    }
  });
});

// Un tipo prepago de mentira: los de verdad se escriben en otro sitio y aquí se prueba el cambio.
const PREPAGO = {
  ...TIPOS[TIPO], clave: "monedero-de-prueba", prepago: true,
  alDia: (e) => e, debe: (e) => ({ centimos: e.saldo || 0, unidades: e.usos || 0 }),
};

describe("rutas", () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), "fiddle-programa-"));
    vi.stubEnv("DATA_DIR", dir);
    vi.stubEnv("SUPABASE_URL", "");
    TIPOS[PREPAGO.clave] = PREPAGO;
    notificarNegocio.mockClear();
  });
  afterEach(() => { delete TIPOS[PREPAGO.clave]; vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

  const pedir = async (ruta, metodo, sesion, body) => new NextRequest(`http://localhost${ruta}`, {
    method: metodo, headers: { cookie: `sesion=${await firmarSesion(...sesion)}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const DUENO = ["nube", "manager"], ADMIN = ["plataforma", "admin", undefined, { usuario: "victor" }];
  const dueno = async (body) => { const r = await guardar(await pedir("/api/negocio?b=nube", "PUT", DUENO, body)); return { status: r.status, ...(await r.json()) }; };
  const admin = async (body) => { const r = await editar(await pedir("/api/admin/negocios", "PUT", ADMIN, { slug: "nube", ...body })); return { status: r.status, ...(await r.json()) }; };
  const cliente = async (serial, programa, extra = {}) => {
    await store.crearCliente({ serial, negocio: "nube", authToken: "t".repeat(20), programa });
    if (Object.keys(extra).length) await store.saveCliente({ ...(await store.getCliente(serial)), ...extra });
  };

  it("el dueño guarda su config y su diseño, nunca el tipo, y se ponen al día las tarjetas", async () => {
    await store.saveNegocio("nube", { tipo: TIPO, programas: { [TIPO]: { porcentaje: 6 }, otro: { a: 1 } } });
    const d = await dueno({ tipo: "sellos", programa: { minimo: 250 }, poster: { diseno: "moneda", paleta: "noche" } });
    expect(d).toMatchObject({ status: 200, tipo: TIPO, programa: { ...partida, porcentaje: 6, minimo: 250 }, poster: { diseno: "moneda", paleta: "noche" } });
    expect(notificarNegocio).toHaveBeenCalledTimes(1);
    const n = await store.getNegocio("nube");
    expect(n.programas.otro).toEqual({ a: 1 }); // lo de otro tipo no se toca
    expect(n.tema.atras).toBe(TIPOS[TIPO].frase(n.programa)); // «Cómo funciona» dice lo de ahora
    expect((await dueno({ poster: { diseno: "nada" } })).status).toBe(400);
    expect((await dueno({ horario: null })).status).toBe(200);
    expect(notificarNegocio).toHaveBeenCalledTimes(1);
  });

  it("lo que escribió en «Cómo funciona» se queda aunque cambie la config", async () => {
    await store.saveNegocio("nube", { tipo: TIPO });
    await dueno({ tema: { atras: "Los martes, el doble." } });
    expect((await dueno({ programa: { porcentaje: 9 } })).tema.atras).toBe("Los martes, el doble.");
    expect((await dueno({ tema: { atras: null } })).tema.atras).toMatch(/9 %/);
  });

  it("el dueño de una tienda de puntos no se cuela en un tipo nuevo", async () => {
    expect((await dueno({ programa: { porcentaje: 9 } })).status).toBe(400);
    const d = await dueno({ tipo: TIPO, meta: 7 });
    expect(d).toMatchObject({ status: 200, tipo: "sellos", meta: 7, programa: null });
  });

  it("el admin crea una tienda con un tipo nuevo, solo si están abiertos", async () => {
    const nueva = async (slug) => crear(await pedir("/api/admin/negocios", "POST", ADMIN, { slug, nombre: "Prueba", tipo: TIPO, sector: "belleza" }));
    expect((await nueva("prueba-uno")).status).toBe(201);
    expect(await store.getNegocio("prueba-uno")).toMatchObject({ tipo: TIPO, programa: { ...partida, bienvenida: 200 }, regalos: [] });
    const abierta = await listar(await pedir("/api/admin/negocios", "GET", ADMIN));
    expect(abierta.headers.get("x-tipos-nuevos")).toBe("1");
    expect(Array.isArray(await abierta.json())).toBe(true);
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await nueva("prueba-dos")).status).toBe(400);
    expect((await listar(await pedir("/api/admin/negocios", "GET", ADMIN))).headers.get("x-tipos-nuevos")).toBe("0");
    expect((await admin({ tipo: TIPO })).status).toBe(403);
    vi.stubEnv("TIPOS_NUEVOS", "1");
    expect((await admin({ tipo: TIPO })).status).toBe(200);
    // Con los nuevos cerrados, la que ya lleva uno puede volver a los de siempre.
    vi.stubEnv("TIPOS_NUEVOS", "");
    expect((await admin({ tipo: "sellos" })).status).toBe(200);
  });

  it("ida y vuelta: las cartillas, el regalo y el texto vuelven como estaban", async () => {
    const cartillas = [{ nombre: "Cafés", marca: "taza", meta: 7, premio: "café gratis" }, { nombre: "Cookies", marca: "estrella", meta: 5, premio: "cookie gratis" }];
    await dueno({ cartillas, regalo: 2, tema: { atras: "Ven y suma." } });
    const antes = await store.getNegocio("nube");
    const ida = await admin({ tipo: TIPO });
    expect(ida).toMatchObject({ status: 200, tipo: TIPO, programa: partida, regalos: [] });
    // Cualquier guardado mientras tanto no se lo lleva por delante.
    await dueno({ nombre: "Nube", meta: 3, cartillas: null, programa: { porcentaje: 8 } });
    const vuelta = await admin({ tipo: "sellos" });
    expect(vuelta).toMatchObject({ status: 200, tipo: "sellos", meta: 7, premio: "café gratis", acciones: antes.acciones, cartillas: antes.cartillas, tema: { atras: "Ven y suma." } });
    // Quien se la sacó con el otro tipo no tuvo regalo; quien se la saque ahora, sí.
    expect(vuelta.regalos.map((r) => r.n)).toEqual([2, 0, 2]);
    expect((await admin({ tipo: TIPO })).programa.porcentaje).toBe(8);
  });

  it("la que nació con un tipo nuevo y pasa a los de siempre no sigue contando el de antes", async () => {
    await crear(await pedir("/api/admin/negocios", "POST", ADMIN, { slug: "prueba-tres", nombre: "Prueba", tipo: TIPO }));
    const n = await store.getNegocio("prueba-tres");
    await store.saveNegocio("prueba-tres", { tema: n.tema }); // cualquier guardado deja la frase en el tema
    const a = async (tipo) => (await editar(await pedir("/api/admin/negocios", "PUT", ADMIN, { slug: "prueba-tres", tipo }))).json();
    expect(await a("sellos")).toMatchObject({ tipo: "sellos", meta: 8, cartillas: null, programa: null, tema: { atras: expect.stringMatching(/^Un punto por visita/) } });
    expect(await a("descuento")).toMatchObject({ tipo: "descuento", meta: 1, tema: { atras: expect.stringMatching(/^Cupón/) } });
    expect((await a(TIPO)).tema.atras).toBe(TIPOS[TIPO].frase(partida));
  });

  it("con algo pagado sin gastar no se cambia sin confirmarlo: dice a cuántos y cuánto", async () => {
    await store.saveNegocio("nube", { tipo: PREPAGO.clave });
    await cliente("a", { [PREPAGO.clave]: { saldo: 1250 } });
    await cliente("b", { [PREPAGO.clave]: { saldo: 0, usos: 3 } });
    await cliente("c", { [PREPAGO.clave]: { saldo: 0 } });
    await cliente("d", null);
    const no = await admin({ tipo: "sellos" });
    expect(no).toMatchObject({ status: 409, confirmar: true, debe: { tarjetas: 2, centimos: 1250, unidades: 3 } });
    expect(no.error).toMatch(/^2 tarjetas tienen algo pagado sin gastar: 12,50 € y 3 usos/);
    expect((await admin({ tipo: "sellos", confirmar: "sí" })).status).toBe(409);
    expect((await store.getNegocio("nube")).tipo).toBe(PREPAGO.clave);
    expect(notificarNegocio).not.toHaveBeenCalled();

    expect(await admin({ tipo: "sellos", confirmar: true })).toMatchObject({ status: 200, tipo: "sellos" });
    expect((await store.getCliente("a")).programa[PREPAGO.clave].saldo).toBe(1250); // sigue guardado
  });

  it.each(Object.values(TIPOS).filter((x) => x.prepago).map((x) => [x.clave, x]))("%s: lo pagado sin gastar cuenta aunque no sea dinero, y lo gastado o sin tocar no", async (clave, tipo) => {
    await store.saveNegocio("nube", { tipo: clave });
    const n = await store.getNegocio("nube"), ctx = contexto(n), debe = (e) => { const d = tipo.debe(e, ctx); return d.centimos > 0 || d.unidades > 0; };
    const estados = [...tipo.ejemplos(n.programa, ctx).map((e) => e.estado), tipo.inicial(n.programa, ctx)];
    const esperadas = estados.filter(debe).length;
    expect(esperadas).toBeGreaterThan(0);
    expect(esperadas).toBeLessThan(estados.length);
    for (const [i, e] of estados.entries()) await cliente(`c${i}`, { [clave]: e });
    const d = await admin({ tipo: "cashback" });
    expect(d).toMatchObject({ status: 409, confirmar: true, debe: { tarjetas: esperadas } });
    expect(d.debe.centimos + d.debe.unidades).toBeGreaterThan(0);
    expect(d.error).toMatch(new RegExp(`^${esperadas} tarjeta`));
    expect(await admin({ tipo: "cashback", confirmar: true })).toMatchObject({ status: 200, tipo: "cashback" });
    expect((await store.getCliente("c0")).programa[clave]).toEqual(estados[0]);
    // De vuelta, cada uno con lo suyo: del cashback, que es un regalo, no hay nada que avisar.
    expect(await admin({ tipo: clave })).toMatchObject({ status: 200, tipo: clave, programa: n.programa });
  });

  it("a cupón avisa de quien lo vería usado; un tipo que no existe, no", async () => {
    await cliente("a", null, { premios: 2 });
    expect(await admin({ tipo: "descuento" })).toMatchObject({ status: 409, debe: { tarjetas: 0 } });
    expect(await admin({ tipo: "descuento", confirmar: true })).toMatchObject({ status: 200, tipo: "descuento", meta: 1, acciones: ["canjear"], cartillas: null });
    for (const tipo of ["constructor", "", null, 7]) expect((await admin({ tipo })).status, String(tipo)).toBe(400);
    expect((await admin({ tipo: "descuento" })).status).toBe(200); // el mismo: nada que hacer
  });
});

describe("el cambio, suelto", () => {
  it("lo que no es de pago no obliga a nada", () => {
    const n = { slug: "x", tipo: TIPO, programa: partida, tema: {} };
    expect(deudaDeTienda([{ programa: { [TIPO]: { saldo: 900 } } }], n)).toEqual({ tarjetas: 0, centimos: 0, unidades: 0 });
    expect(avisosDelCambio(n, "sellos", [{ programa: { [TIPO]: { saldo: 900 } } }]).textos).toEqual([]);
  });

  it("el diseño se queda solo si el tipo nuevo lo tiene", () => {
    const n = { slug: "x", tipo: "sellos", meta: 8, regalos: [], tema: {}, programas: {} };
    expect(patchDeTipo({ ...n, poster: { diseno: "moneda", paleta: null } }, TIPO)).not.toHaveProperty("poster");
    expect(patchDeTipo({ ...n, poster: { diseno: "ya-no-esta", paleta: null } }, TIPO).poster).toBeNull();
  });
});

describe("el editor, sin pantalla", () => {
  const TODOS = Object.values(TIPOS);
  // Lo que sabe pintar FormularioAjustes.js. Un ajuste de otra clase saldría como un texto suelto.
  const CLASES = ["numero", "euros", "porcentaje", "texto", "interruptor", "opciones", "marca", "lista"];
  const tienda = (tipo, extra = {}) => ({ slug: "x", nombre: "Prueba", tipo, programa: normalizarPrograma(tipo, null), poster: null, contacto: {}, tema: { ...temaPorDefecto({ estilo: "coffee" }) }, ...extra });

  it.each(TODOS.map((t) => [t.clave, t]))("%s: todos sus ajustes se pueden pintar y ninguno se pierde", (clave, tipo) => {
    for (const config of [normalizarPrograma(clave, null), ...Object.values(tipo.sectores).map((s) => normalizarPrograma(clave, s))]) {
      const vistos = gruposDeAjustes(tipo.ajustes, config).flatMap((g) => g.ajustes);
      expect(vistos).toEqual(expect.arrayContaining(tipo.ajustes.filter((a) => !a.si)));
      for (const a of tipo.ajustes) {
        for (const x of [a, ...(a.campos || [])]) {
          expect(CLASES, `${clave}.${x.clave}`).toContain(x.tipo);
          expect(x.titulo, `${clave}.${x.clave}`).toBeTruthy();
          if (x.tipo === "opciones") expect(x.opciones.every((o) => o.titulo)).toBe(true);
        }
        // Lo que se enseña de partida es lo que se guardaría: sin avisos y sin cambios pendientes.
        expect(avisoDeAjuste(a, config[a.clave], config[a.clave]), `${clave}.${a.clave}`).toBeNull();
        if (["numero", "euros", "porcentaje"].includes(a.tipo)) expect(cabe(config[a.clave], a), `${clave}.${a.clave}`).toBe(true);
      }
      expect(tipo.frase(config)).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it.each(TODOS.flatMap((t) => t.ajustes.filter((a) => a.tipo === "lista").map((a) => [`${t.clave}.${a.clave}`, t, a])))("%s: cambiar, quitar y añadir no toca el id de las demás", (_, tipo, a) => {
    const config = normalizarPrograma(tipo.clave, null), lista = config[a.clave], ids = lista.map((p) => p.id);
    const campo = a.campos.find((c) => c.tipo === "texto") || a.campos[0];
    const otro = campo.tipo === "texto" ? "Otra cosa" : lista[0][campo.clave] + 100;
    const limpia = (l) => normalizarPrograma(tipo.clave, { ...config, [a.clave]: l })[a.clave];
    const cambiada = cambiarPieza(lista, 0, campo.clave, otro);
    expect(lista[0][campo.clave]).not.toBe(otro); // no se toca la de antes
    expect(limpia(cambiada).map((p) => p.id).sort()).toEqual([...ids].sort());
    if (sePuedeQuitar(a, lista)) expect(limpia(lista.slice(1)).map((p) => p.id).sort()).toEqual(ids.slice(1).sort());
    expect(piezaNueva(a)).not.toHaveProperty("id");
    if (sePuedeAnadir(a, lista)) {
      const nueva = { ...piezaNueva(a), ...(campo.tipo === "texto" ? { [campo.clave]: "Una nueva" } : {}) };
      const con = limpia([...lista, nueva]);
      if (con.length > lista.length) expect(ids.every((id) => con.some((p) => p.id === id))).toBe(true);
    }
  });

  it("los euros se escriben como se escriben y se guardan en céntimos", () => {
    const E = { tipo: "euros" };
    for (const [texto, centimos] of [["12,50", 1250], ["12.5", 1250], ["1.000", 100000], ["1.250,75", 125075], [" 20 € ", 2000], ["0", 0]]) expect(leerCifra(texto, E), texto).toBe(centimos);
    for (const malo of ["", "abc", "-3", "1,2,3"]) expect(leerCifra(malo, E), malo).toBeNull();
    expect([0, 5, 1250, 100000].map(textoDeEuros)).toEqual(["0", "0,05", "12,50", "1000"]);
    for (const c of [0, 5, 99, 1250, 100000]) expect(leerCifra(textoDeEuros(c), E)).toBe(c);
    expect([cabe(null, {}), cabe(3, { min: 5 }), acotar(99, { min: 1, max: 30 })]).toEqual([false, false, 30]);
    expect(limites({ ...E, min: 100, max: 100000 })).toBe("Entre 1 € y 1.000 €");
  });

  it("los medios, solo donde el paso los admite (un 2,5 % sí, dos cafés y medio no)", () => {
    const medio = { tipo: "porcentaje", min: 1, max: 30, paso: 0.5 }, entero = { tipo: "numero", min: 0, max: 5000, paso: 10 };
    expect(["2,5", "2.5", "5", "7 %", "2,"].map((x) => leerCifra(x, medio))).toEqual([2.5, 2.5, 5, 7, 2]);
    expect(["1.000", "7,5", "", "x"].map((x) => leerCifra(x, entero))).toEqual([1000, null, null, null]);
    expect([textoDeCifra(5.5, medio), textoDeCifra(1250, entero), textoDeCifra(1250, { tipo: "euros" })]).toEqual(["5,5", "1250", "12,50"]);
    expect(avisoDeAjuste(medio, 0.5, 1.5)).toBe("Se guardará 1,5.");
    // Lo que enseñan los botones de más y menos se puede leer: si no, salía en rojo al tocarlos.
    for (const t of TODOS) for (const a of t.ajustes.flatMap((x) => [x, ...(x.campos || [])])) {
      if (["numero", "porcentaje"].includes(a.tipo)) expect(leerCifra(textoDeCifra(a.min + a.paso, a), a), `${t.clave}.${a.clave}`).toBe(a.min + a.paso);
    }
  });

  it("dice lo que va a cambiar al guardar", () => {
    expect(avisoDeAjuste({ tipo: "texto" }, "  ", "café gratis")).toBe("Vacío, pondremos «café gratis».");
    expect(avisoDeAjuste({ tipo: "texto" }, "", "")).toBeNull();
    expect(avisoDeAjuste({ tipo: "euros" }, 500, 1000)).toBe("Se guardará 10 €.");
    expect(avisoDeAjuste({ tipo: "lista" }, [1, 2, 3], [1, 2])).toMatch(/^Se guardarán 2 de 3/);
  });

  it("lo que manda el editor lo acepta el servidor tal cual, sin nada de la cartilla ni la plantilla", () => {
    for (const { clave } of TODOS) {
      const d = { ...tienda(clave), atras: null }, cuerpo = cuerpoDeGuardar(d);
      expect(Object.keys(cuerpo).sort()).toEqual(["contacto", "nombre", "poster", "programa", "tema"]);
      expect(cuerpo.tema).not.toHaveProperty("estilo");
      const r = patchNegocio(cuerpo, ACCIONES, con({ tipo: clave, programa: d.programa }));
      expect(r.error, clave).toBeUndefined();
      expect(r.patch.programas).toEqual({ [clave]: d.programa });
      expect(cuerpoDePrevia("x", limpio(d), { catalogo: true })).toMatchObject({ negocio: "x", tipo: clave, ejemplo: 0, catalogo: true });
    }
  });

  it("solo hay cambios si se guardaría algo distinto", () => {
    const d = { ...tienda(TIPO), atras: null };
    expect(huella({ ...d, programa: { ...d.programa, inventado: 1 } })).toBe(huella(d));
    expect(huella({ ...d, programa: { ...d.programa, porcentaje: 9 } })).not.toBe(huella(d));
    expect(huella({ ...d, poster: { diseno: "moneda", paleta: "noche" } })).not.toBe(huella(d));
    expect(huella({ ...d, atras: "  " })).toBe(huella(d));
    expect(atrasPropio({ tipo: TIPO, tema: { atras: "Lo mío", atrasDe: TIPO } })).toBe("Lo mío");
    expect(atrasPropio({ tipo: TIPO, tema: { atras: "La frase" } })).toBeNull();
  });
});
