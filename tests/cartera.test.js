import { describe, it, expect } from "vitest";
import { conEstado, agenda, cifras, leerCuenta, leerActividad, etapaVigente, ETAPAS, RETIRADAS } from "../src/lib/cartera.js";
import { planDeCartera, escribirTienda, leerTienda, leerHistorial, lineaDe } from "../src/lib/sincroniaCartera.js";

const HOY = "2026-12-13";

describe("cartera: las cuentas", () => {
  it("una etapa retirada pasa a la suya", () => {
    for (const [vieja, nueva] of Object.entries(RETIRADAS)) {
      expect(ETAPAS.some((e) => e.id === nueva)).toBe(true);
      if (!ETAPAS.some((e) => e.id === vieja)) expect(etapaVigente(vieja)).toBe(nueva);
    }
    expect(etapaVigente("inventada")).toBe("prospecto");
    expect(etapaVigente("quiere_pagar")).toBe("quiere_pagar");
  });

  it("se enfría, vence y sale una sola vez en Hoy", () => {
    const cuentas = conEstado([
      { id: "a", nombre: "A", etapa: "interesada", prioridad: "alta", proxima_fecha: "2026-12-10", proximo: "Llamar", creado: "2026-11-01T00:00:00Z" },
      { id: "b", nombre: "B", etapa: "contactada", prioridad: "media", creado: "2026-11-01T00:00:00Z" },
      { id: "c", nombre: "C", etapa: "contactada", prioridad: "baja", creado: "2026-11-01T00:00:00Z" },
      { id: "d", nombre: "D", etapa: "baja", prioridad: "media", creado: "2026-11-01T00:00:00Z" },
      { id: "e", nombre: "E", etapa: "prueba", prioridad: "media", proximo: "Ver", proxima_fecha: HOY, creado: "2026-12-12T00:00:00Z" },
    ], [{ cuenta: "a", fecha: "2026-12-12" }], { hoy: HOY });
    const [a, b, c, d, e] = cuentas;
    expect(a.vencida).toBe(true);
    expect(a.fria).toBe(false); // visitada ayer
    expect(b.fria).toBe(true);
    expect(c.enJuego).toBe(false); // «No volvemos» no cuenta
    expect(d.enJuego).toBe(false);
    expect(e.paraHoy).toBe(true);
    const grupos = agenda(cuentas, { hoy: HOY });
    const ids = grupos.flatMap((g) => g.cuentas.map((x) => x.id));
    expect(ids).toEqual(["a", "e", "b"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("suma las cuotas de clientes y de quien quiere pagar", () => {
    const r = cifras(conEstado([
      { id: "a", nombre: "A", etapa: "cliente", prioridad: "media", cuota: 35 },
      { id: "b", nombre: "B", etapa: "quiere_pagar", prioridad: "media", cuota: 49 },
      { id: "c", nombre: "C", etapa: "prospecto", prioridad: "baja" },
    ], [], { hoy: HOY }));
    expect(r.mensual).toBe(35);
    expect(r.prometido).toBe(49);
    expect(r.porEtapa.prospecto).toBe(0);
  });

  it("valida lo que llega del navegador", () => {
    expect(leerCuenta({ nombre: "" }).error).toBeTruthy();
    expect(leerCuenta({ nombre: "X", etapa: "nada" }).error).toBeTruthy();
    expect(leerCuenta({ cuota: "35,5" }, { parcial: true }).cuenta.cuota).toBe(35.5);
    expect(leerCuenta({ negocio: "/Forn Almenar" }, { parcial: true }).error).toBeTruthy();
    expect(leerCuenta({ negocio: "/forn-almenar-2" }, { parcial: true }).cuenta.negocio).toBe("forn-almenar-2");
    expect(leerActividad({ cuenta: "a", tipo: "etapa", texto: "x" }, { hoy: HOY }).error).toBeTruthy();
    expect(leerActividad({ cuenta: "a", tipo: "whatsapp", texto: " hola " }, { hoy: HOY }).actividad).toEqual({ cuenta: "a", tipo: "whatsapp", texto: "hola", fecha: HOY });
  });
});

const NOTA = `---
tipo: tienda
estado: interesada
sector: cafetería
contacto: ["[[Ana (Café X)]]"]
plan:
proxima_accion: Volver a pasar
tags: []
---
# Café X

## Resumen
Una cafetería de prueba.

## Tareas
![[Tareas.base#Por tienda]]
`;
const PERSONA = `---
tipo: persona
rol: dueña
tienda: ["[[Café X]]"]
telefono: 600000000
email:
---
# Ana (Café X)
`;
const CITA = `---
tipo: cita
estado: hecha
fecha: 2026-12-01
tienda: ["[[Café X]]"]
---
# Visita a Café X

## Qué pasó
Le gustó la demo.
`;

let n = 0;
const nuevoId = () => `id${++n}`;

/** Una vuelta entera en memoria: aplica el plan a las notas y a las filas, como el script. */
function vuelta(estado, hoy = HOY) {
  const plan = planDeCartera({ ...estado, hoy, nuevoId });
  const notas = new Map(estado.notas.map((x) => [x.archivo, { ...x }]));
  for (const { archivo, props, historial } of plan.cambiarNota) notas.get(archivo).texto = escribirTienda(notas.get(archivo).texto, { props, historial });
  for (const { archivo, texto, lineas } of plan.crearNota) notas.set(archivo, { archivo, texto: lineas?.length ? escribirTienda(texto, { historial: { anadir: lineas } }) : texto });
  for (const { de, a } of plan.renombrar) { const x = notas.get(de); notas.delete(de); notas.set(a, { ...x, archivo: a }); }
  let cuentas = estado.cuentas.map((c) => ({ ...c }));
  for (const { cuenta } of plan.importar) cuentas.push({ ...cuenta, actualizado: "2026-12-13T10:00:00Z" });
  for (const { id, cambios } of plan.cambiarFila) cuentas = cuentas.map((c) => (c.id === id ? { ...c, ...cambios } : c));
  for (const { id, archivo, base } of plan.crearNota) cuentas = cuentas.map((c) => (c.id === id ? { ...c, vault: { archivo, base } } : c));
  let actividades = estado.actividades.map((a) => ({ ...a }));
  for (const a of plan.crearActividad) actividades.push({ ...a });
  for (const { id, cambios } of plan.cambiarActividad) actividades = actividades.map((a) => (a.id === id ? { ...a, ...cambios } : a));
  const fuera = new Set(plan.borrarActividad.map((b) => b.id));
  actividades = actividades.filter((a) => !fuera.has(a.id));
  return { plan, estado: { ...estado, notas: [...notas.values()], cuentas, actividades } };
}

describe("cartera: a la par con el vault", () => {
  const inicio = () => ({
    notas: [{ archivo: "Tiendas/Café X.md", texto: NOTA, editado: "2026-12-12T10:00:00Z" }],
    personas: [{ archivo: "Personas/Ana (Café X).md", texto: PERSONA }],
    citas: [{ archivo: "Citas/Visita a Café X.md", texto: CITA }],
    cuentas: [],
    actividades: [],
  });

  it("sin personas en el vault no borra las que trae el CRM (el contacto de un alta)", () => {
    const { estado } = vuelta(inicio());
    const conAlta = estado.cuentas.map((c) => ({ ...c, personas: [{ nombre: "Del alta", rol: "dueño", telefono: "611111111", email: null }] }));
    const otra = vuelta({ ...estado, personas: [], cuentas: conAlta });
    expect(otra.plan.cambiarFila.filter((c) => "personas" in c.cambios)).toHaveLength(0);
  });

  it("importa la tienda con sus personas, su resumen y sus citas, y la segunda vuelta no hace nada", () => {
    const { plan, estado } = vuelta(inicio());
    expect(plan.importar).toHaveLength(1);
    const c = estado.cuentas[0];
    expect(c).toMatchObject({ nombre: "Café X", etapa: "interesada", proximo: "Volver a pasar", resumen: "Una cafetería de prueba." });
    expect(c.personas).toEqual([{ nombre: "Ana (Café X)", rol: "dueña", telefono: "600000000", email: null }]);
    expect(estado.actividades).toHaveLength(1);
    expect(estado.actividades[0]).toMatchObject({ tipo: "visita", fecha: "2026-12-01", cuenta: c.id });
    expect(leerTienda(estado.notas[0].texto, "Tiendas/Café X.md").crm).toBe(c.id);
    expect(estado.notas[0].texto).not.toContain("## Historial");
    const otra = vuelta(estado);
    expect(otra.plan.importar.length + otra.plan.cambiarNota.length + otra.plan.crearActividad.length + otra.plan.cambiarFila.length).toBe(0);
  });

  it("lo cambiado en el CRM va a la nota y lo cambiado en la nota, al CRM", () => {
    let { estado } = vuelta(inicio());
    const id = estado.cuentas[0].id;
    // En el CRM: pasa a «Quiere pagar» con fecha; en el vault: otro sector.
    estado.cuentas[0] = { ...estado.cuentas[0], etapa: "quiere_pagar", proxima_fecha: "2026-12-20", quien: "diego", actualizado: "2026-12-13T11:00:00Z" };
    estado.notas[0].texto = estado.notas[0].texto.replace("sector: cafetería", "sector: horno");
    ({ estado } = vuelta(estado));
    const nota = leerTienda(estado.notas[0].texto, estado.notas[0].archivo);
    expect(nota.campos).toMatchObject({ etapa: "quiere_pagar", proxima_fecha: "2026-12-20", quien: "diego", sector: "horno" });
    expect(estado.notas[0].texto).toContain("estado: quiere pagar");
    expect(estado.notas[0].texto).toContain("responsable: Diego");
    expect(estado.cuentas.find((c) => c.id === id).sector).toBe("horno");
  });

  it("el historial de aquí va a la nota y lo que escribe Claude allí entra aquí", () => {
    let { estado } = vuelta(inicio());
    const id = estado.cuentas[0].id;
    estado.actividades.push({ id: "w1", cuenta: id, tipo: "whatsapp", fecha: "2026-12-13", texto: "Dice que sí", autor: "victor", vault: null });
    ({ estado } = vuelta(estado));
    expect(estado.notas[0].texto).toContain("- 2026-12-13 · WhatsApp · Víctor: Dice que sí ^crm-w1");
    expect(estado.actividades.find((a) => a.id === "w1").vault).toEqual({ archivo: "Tiendas/Café X.md" });

    // Claude apunta en el vault una línea sin id.
    estado.notas[0].texto = estado.notas[0].texto.replace("^crm-w1", "^crm-w1\n- 2026-12-14 · Llamada: Quedamos el lunes");
    ({ estado } = vuelta(estado));
    const nueva = estado.actividades.find((a) => a.texto === "Quedamos el lunes");
    expect(nueva).toMatchObject({ tipo: "llamada", fecha: "2026-12-14", autor: null, cuenta: id });
    expect(estado.notas[0].texto).toContain(`Quedamos el lunes ^crm-${nueva.id}`);

    // Borrar aquí deja lápida: la línea se va y la fila cae.
    estado.actividades = estado.actividades.map((a) => (a.id === "w1" ? { ...a, borrada: "2026-12-14T00:00:00Z" } : a));
    ({ estado } = vuelta(estado));
    expect(estado.notas[0].texto).not.toContain("^crm-w1");
    expect(estado.actividades.some((a) => a.id === "w1")).toBe(false);

    // Quitar la línea en el vault la quita aquí.
    estado.notas[0].texto = estado.notas[0].texto.split("\n").filter((l) => !l.includes(nueva.id)).join("\n");
    ({ estado } = vuelta(estado));
    expect(estado.actividades.some((a) => a.id === nueva.id)).toBe(false);
  });

  it("una cafetería nueva en el CRM tiene nota, y cambiarle el nombre la renombra", () => {
    let { estado } = vuelta(inicio());
    estado.cuentas.push({ id: "n1", nombre: "Café Nuevo", etapa: "contactada", prioridad: "alta", origen: "Instagram", actualizado: "2026-12-13T12:00:00Z" });
    estado.actividades.push({ id: "v1", cuenta: "n1", tipo: "visita", fecha: HOY, texto: "Primera visita", autor: "diego", vault: null });
    ({ estado } = vuelta(estado));
    const nota = estado.notas.find((x) => x.archivo === "Tiendas/Café Nuevo.md");
    expect(nota.texto).toContain("crm: n1");
    expect(nota.texto).toContain("prioridad: alta");
    expect(leerHistorial(leerTienda(nota.texto, nota.archivo) && nota.texto.split("---").slice(2).join("---"))[0]).toMatchObject({ id: "v1", tipo: "visita" });

    estado.cuentas = estado.cuentas.map((c) => (c.id === "n1" ? { ...c, nombre: "Café Renombrado", actualizado: "2026-12-14T00:00:00Z" } : c));
    const r = vuelta(estado);
    expect(r.plan.renombrar).toEqual([{ de: "Tiendas/Café Nuevo.md", a: "Tiendas/Café Renombrado.md" }]);
  });

  it("escribe entre comillas lo que YAML leería mal y lo lee igual", () => {
    const texto = escribirTienda(NOTA, { props: { proxima_accion: "Llamar: a las 10 #urgente", motivo: "- caro" } });
    const leida = leerTienda(texto, "Tiendas/Café X.md");
    expect(leida.campos.proximo).toBe("Llamar: a las 10 #urgente");
    expect(leida.campos.motivo).toBe("- caro");
  });

  it("la línea del historial va y vuelve", () => {
    const linea = lineaDe({ id: "x1", fecha: HOY, tipo: "reunion", autor: "diego", texto: "Con\nel dueño" });
    expect(leerHistorial(`## Historial\n${linea}\n`)[0]).toMatchObject({ id: "x1", tipo: "reunion", autor: "Diego", texto: "Con el dueño" });
  });
});
