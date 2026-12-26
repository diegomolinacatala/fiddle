import { describe, expect, it } from "vitest";
import coleccion from "@/lib/tipos/coleccion";
import { MARCAS } from "@/lib/apple/dibujo";

const en = (dia) => ({ ahora: Date.parse(`${dia}T11:00:00Z`), zona: "Europe/Madrid" });
const HOY = en("2026-12-21");
const C = coleccion.partida;
const IDS = C.piezas.map((p) => p.id);
const { probar, premio, repetir, quitar } = coleccion.acciones;
const con = (ids, mas = {}) => ({ hechas: ids.map((id) => ({ id, dia: "2026-12-01" })), premios: 0, completas: 0, ...mas });
const idsDe = (e) => e.hechas.map((h) => h.id);

describe("colección: apuntar", () => {
  it("cada cosa cuenta una vez, y la caja sabe qué recomendar", () => {
    const r = probar.aplicar(con(["espresso"]), C, "tarta", HOY);
    expect(r.estado.hechas.at(-1)).toEqual({ id: "tarta", dia: "2026-12-21" });
    expect(r.mensaje).toBe("Apuntado: Tarta. Lleva 2 de 8. Recomiéndale Croissant.");
    expect(probar.aplicar(r.estado, C, "tarta", HOY)).toEqual({ ok: false, mensaje: "Tarta ya lo tiene apuntado" });
    expect(probar.aplicar(r.estado, C, "gazpacho", HOY).ok).toBe(false);
  });

  it("las opciones enseñan lo que ya probó y cuándo", () => {
    expect(probar.entrada(con(["espresso"]), C).opciones.slice(0, 2)).toEqual([
      { valor: "espresso", titulo: "Espresso", listo: false, detalle: "Probado el 1 dic" }, { valor: "croissant", titulo: "Croissant", listo: true, detalle: "Nuevo" },
    ]);
  });

  it("al llegar a la última hay premio y empieza un pasaporte nuevo", () => {
    const casi = con(IDS.slice(0, 7));
    expect(probar.previa(casi, C, "helado")).toBe("Con esto lo completa: tiene premio");
    const r = probar.aplicar(casi, C, "helado", HOY);
    expect(r.estado).toEqual({ hechas: [], premios: 1, completas: 0 });
    expect(r.mensaje).toBe("¡Lo ha probado todo! Dale su premio: Merienda gratis. Si lo quiere otro día, se queda en su tarjeta.");
  });

  it("con el premio sin recoger sigue apuntando, y al darlo no pierde lo nuevo", () => {
    const e = probar.aplicar({ hechas: [], premios: 1, completas: 0 }, C, "zumo", HOY).estado;
    expect([idsDe(e), e.premios]).toEqual([["zumo"], 1]);
    const r = premio.aplicar(e, C);
    expect(r.estado).toMatchObject({ premios: 0, completas: 1 });
    expect(idsDe(r.estado)).toEqual(["zumo"]);
    expect(premio.cuando(r.estado)).toBe(false);
    expect(premio.aplicar(r.estado, C).ok).toBe(false);
  });

  it("quien repite deja su visita sin mover nada", () => {
    const e = con(["espresso", "tarta"]);
    expect(repetir.visita).toBe(true);
    expect(repetir.aplicar(e, C).estado).toEqual(e);
    expect(repetir.aplicar(e, C).mensaje).toBe("Visita apuntada. Lleva 2 de 8. Recomiéndale Croissant.");
    expect(repetir.aplicar(con([], { premios: 1 }), C).mensaje).toBe("Visita apuntada. Tiene su premio por recoger: Merienda gratis.");
    expect(repetir.cuando(con([]))).toBe(false);
  });
});

describe("colección: el dueño cambia la lista", () => {
  const sin = (...ids) => coleccion.normalizar({ ...C, piezas: C.piezas.filter((p) => !ids.includes(p.id)) });

  it("quitar lo que le faltaba lo completa, una sola vez", () => {
    const e = coleccion.alDia(con(IDS.slice(0, 7)), sin("helado"), HOY);
    expect(e).toEqual({ hechas: [], premios: 1, completas: 0 });
    expect(coleccion.alDia(e, sin("helado"), HOY)).toEqual(e);
  });

  it("lo probado que se quita no suma, pero vuelve si vuelve a la lista", () => {
    const e = coleccion.alDia(con(["espresso", "tarta"]), sin("tarta"), HOY);
    expect(coleccion.vista(e, sin("tarta"))).toMatchObject({ titular: "1", unidad: "de 7" });
    expect(coleccion.vista(e, C)).toMatchObject({ titular: "2", unidad: "de 8" });
  });

  it("añadir cosas no se lleva un premio ya ganado", () => {
    const mas = coleccion.normalizar({ ...C, piezas: [...C.piezas, { nombre: "Horchata", dibujo: "vaso" }] });
    expect(mas.piezas).toHaveLength(9);
    const e = coleccion.alDia({ hechas: [], premios: 1, completas: 0 }, mas, HOY);
    expect(premio.cuando(e)).toBe(true);
    expect(coleccion.vista(e, mas)).toMatchObject({ estado: "premio", progreso: 1, titular: "9" });
  });

  it("poner otra cosa en el hueco de una borrada no se la da por probada a nadie", () => {
    const otra = coleccion.normalizar({ ...C, piezas: C.piezas.map((p) => (p.id === "tarta" ? { nombre: "Flan", dibujo: "tarta" } : p)) });
    expect(coleccion.vista(con(["tarta"]), otra).titular).toBe("0");
    // Renombrarla sí la conserva: es la misma.
    const misma = coleccion.normalizar({ ...C, piezas: C.piezas.map((p) => (p.id === "tarta" ? { ...p, nombre: "Tarta de queso" } : p)) });
    expect(coleccion.vista(con(["tarta"]), misma)).toMatchObject({ titular: "1", piezas: { hechas: [2] } });
  });

  it("con menos de tres no hay colección, y un dibujo que no vale es una estrella", () => {
    expect(coleccion.normalizar({ piezas: [{ nombre: "Té" }, { nombre: "Café" }] }).piezas).toHaveLength(8);
    expect(coleccion.normalizar({ piezas: [{ nombre: "Té", dibujo: "<svg>" }, { nombre: "Café", dibujo: "taza" }, { nombre: "Agua", dibujo: "texto" }] }).piezas.map((p) => p.dibujo)).toEqual(["estrella", "taza", "estrella"]);
    for (const s of Object.values(coleccion.sectores)) for (const p of s.piezas ?? C.piezas) expect(MARCAS).toContain(p.dibujo);
  });
});

describe("colección: arreglar un error", () => {
  it("se quita solo lo que tiene apuntado", () => {
    const e = con(["espresso", "tarta"]);
    expect(quitar.entrada(e, C).opciones.map((o) => o.valor)).toEqual(["espresso", "tarta"]);
    expect(idsDe(quitar.aplicar(e, C, "espresso", HOY).estado)).toEqual(["tarta"]);
    expect(quitar.aplicar(e, C, "zumo", HOY).ok).toBe(false);
    expect(quitar.cuando(con([]), C)).toBe(false);
  });

  it("si el error fue la última, el premio vuelve a ser un pasaporte al que le falta esa", () => {
    const completa = probar.aplicar(con(IDS.slice(0, 7)), C, "helado", HOY).estado;
    expect(quitar.previa(completa, C, "helado")).toBe("Quita Helado y el premio por recoger");
    const { estado } = quitar.aplicar(completa, C, "helado", HOY);
    expect(estado.premios).toBe(0);
    expect(idsDe(estado)).toEqual(IDS.slice(0, 7));
    expect(coleccion.alDia(estado, C, HOY)).toEqual(estado);
  });
});

describe("colección: dos tarjetas en una", () => {
  it("junta lo de las dos, con la primera fecha de cada cosa", () => {
    const a = con(["espresso", "tarta"]), b = { ...con([]), hechas: [{ id: "tarta", dia: "2026-12-20" }, { id: "zumo", dia: "2026-12-20" }] };
    expect(coleccion.fusionar(a, b, C, HOY).hechas).toEqual([{ id: "espresso", dia: "2026-12-01" }, { id: "tarta", dia: "2026-12-01" }, { id: "zumo", dia: "2026-12-20" }]);
  });
  it("si entre las dos está todo, tiene premio, y los que ya tenía no se pierden", () => {
    expect(coleccion.fusionar(con(IDS.slice(0, 5), { premios: 1 }), con(IDS.slice(3), { completas: 2 }), C, HOY)).toEqual({ hechas: [], premios: 2, completas: 2 });
  });
});

describe("colección: lo que ve el cliente y el dueño", () => {
  it("lo que lleva y lo que falta, con sus dibujos en su sitio", () => {
    const e = con(["espresso", "croissant", "chai", "cookie", "hogaza"]);
    expect(coleccion.vista(e, C)).toMatchObject({ titular: "5", unidad: "de 8", progreso: 0.625, meta: { falta: "Te faltan 3" }, piezas: { llenas: 5, total: 8, hechas: [0, 1, 3, 4, 6] } });
    expect(coleccion.campos(e, C)).toMatchObject({ principales: [{ key: "pasaporte", value: "5 de 8" }, { key: "premio", value: "Merienda gratis" }], pie: { value: "Te falta probar: Tarta, Zumo, Helado" } });
    expect(coleccion.campos(con(["espresso"]), C).pie.value).toBe("Te faltan 7 por probar");
  });

  it("con la lista más larga y los nombres más largos sigue cabiendo", () => {
    const c = coleccion.normalizar({ premio: "Merienda para toda la familia", piezas: Array.from({ length: 20 }, (_, i) => ({ nombre: `Especialidad n.º ${i}`, dibujo: "taza" })) });
    expect(c.piezas).toHaveLength(16);
    expect(new Set(c.piezas.map((p) => p.id)).size).toBe(16);
    for (const n of [0, 1, 13, 15]) {
      const e = con(c.piezas.slice(0, n).map((p) => p.id)), f = coleccion.campos(e, c);
      expect(f.pie.value.length).toBeLessThanOrEqual(36);
      for (const x of f.principales) expect(x.value.length).toBeLessThanOrEqual(15);
      expect(coleccion.vista(e, c).detalle.length).toBeLessThanOrEqual(40);
    }
  });

  it("el aviso del teléfono dice el premio al completarlo y el pasaporte nuevo al recogerlo", () => {
    const suena = (e) => coleccion.campos(e, C).principales.find((f) => f.key === "pasaporte");
    expect(suena(con([], { premios: 1 }))).toMatchObject({ value: "Merienda gratis", changeMessage: "¡Lo has probado todo! Tu premio: %@" });
    expect(suena(con([], { completas: 1 }))).toMatchObject({ value: "0 de 8", changeMessage: "Empiezas otro pasaporte: %@" });
    expect(suena(con(IDS.slice(0, 6))).changeMessage).toBe("Llevas %@. Solo te faltan: Hogaza y Helado");
  });

  it("qué se prueba más y qué menos: quien ya completó uno lo ha probado todo", () => {
    const cifras = coleccion.cifras([con(["espresso", "tarta"]), con(["espresso"]), con([], { completas: 1 })], C);
    expect(cifras.map((x) => x.valor)).toEqual(["1", "Espresso", "Helado"]);
    expect(coleccion.crm(con(IDS.slice(0, 6)), C)).toEqual({ listo: false, cerca: true, frase: "Solo le faltan Hogaza y Helado" });
    expect(coleccion.crm(con([], { premios: 1 }), C).listo).toBe(true);
  });
});
