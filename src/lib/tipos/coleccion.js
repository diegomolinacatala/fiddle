import { entero, cadena, no, hoyDe, sumarDias, fechaCorta, esDia, plural, conIds, corto, queQuepa } from "./contrato";

// ============================================================================
// COLECCIÓN — un pasaporte con lo mejor de la casa: probarlo todo tiene premio
// ----------------------------------------------------------------------------
// Repetir no suma, y ahí está la gracia: quien siempre pide lo mismo prueba lo demás. Al
// completarlo, el premio queda guardado aparte y empieza un pasaporte nuevo en ese momento:
// así puede llevárselo otro día sin dejar de apuntar, y si el dueño cambia la lista mientras
// tanto, lo que ya se ganó no se pierde.
// ============================================================================

/**
 * El dibujo de cada cosa es una de MARCAS (apple/dibujo.js), salvo «texto», que son las letras
 * de la tienda. No se importa la lista: ese fichero llega hasta aquí (por cartillas.js) y sería
 * un círculo. Uno que no exista no rompe nada: quien dibuja pone el de la tienda.
 */
const dibujoValido = (d) => (typeof d === "string" && /^[a-z]{2,16}$/.test(d) && d !== "texto" && !(d in {}) ? d : "estrella");

const limpio = (e) => {
  const vistas = new Set();
  const hechas = (Array.isArray(e?.hechas) ? e.hechas : []).filter((h) => typeof h?.id === "string" && !vistas.has(h.id) && vistas.add(h.id));
  return { hechas: hechas.map((h) => ({ id: h.id, dia: esDia(h.dia) ? h.dia : null })), premios: entero(e?.premios, 0, 0, 99), completas: entero(e?.completas, 0, 0) };
};

const probada = (e, id) => e.hechas.some((h) => h.id === id);
// Se cuenta con la lista de AHORA: lo probado que el dueño ya quitó se guarda, pero no suma.
const llevadas = (e, c) => c.piezas.filter((p) => probada(e, p.id));
const pendientes = (e, c) => c.piezas.filter((p) => !probada(e, p.id));
const enLista = (piezas) => { const n = piezas.map((p) => p.nombre); return n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : n.join(""); };
const deTantas = (e, c) => `${llevadas(e, c).length} de ${c.piezas.length}`;

/** Con todo probado: un premio más y pasaporte nuevo. */
const cerrar = (e, c) => (pendientes(e, c).length ? e : { ...e, hechas: [], premios: e.premios + 1 });

/** Cómo va y qué proponerle: la gracia es que prueben lo que no conocen, y eso lo hace quien atiende. */
function consejo(e, c) {
  const faltan = pendientes(e, c);
  if (faltan.length === c.piezas.length) return "Empieza un pasaporte nuevo.";
  return faltan.length > 2 ? `Lleva ${deTantas(e, c)}. Recomiéndale ${faltan[0].nombre}.` : `Solo le ${faltan.length === 1 ? "falta" : "faltan"} ${enLista(faltan)}.`;
}

const pieza = (id, nombre, dibujo) => ({ id, nombre, dibujo });
const PIEZAS = [
  pieza("espresso", "Espresso", "taza"), pieza("croissant", "Croissant", "croissant"), pieza("tarta", "Tarta", "tarta"), pieza("chai", "Chai", "vaso"),
  pieza("cookie", "Cookie", "galleta"), pieza("zumo", "Zumo", "zumo"), pieza("hogaza", "Hogaza", "pan"), pieza("helado", "Helado", "helado"),
];

export default {
  clave: "coleccion",
  nombre: "Colección",
  lema: "Un pasaporte para que prueben toda tu carta",
  icono: "diana",
  dinero: false,
  prepago: false,
  idealPara: ["Heladerías", "Cafeterías con carta larga", "Cervecerías y bares de tapas"],
  diseno: "pasaporte",

  partida: { piezas: PIEZAS, premio: "Merienda gratis" },
  sectores: {
    hosteleria: {},
    belleza: { premio: "Vale de 10 €", piezas: [pieza("corte", "Corte", "tijeras"), pieza("peinado", "Peinado", "peine"), pieza("color", "Color", "bote"), pieza("tratamiento", "Tratamiento", "flor"), pieza("manicura", "Manicura", "corazon"), pieza("cejas", "Cejas", "estrella")] },
    comercio: { premio: "Vale de 10 €", piezas: [pieza("novedades", "Novedades", "rayo"), pieza("basicos", "Básicos", "estrella"), pieza("accesorios", "Accesorios", "corazon"), pieza("hogar", "Hogar", "flor"), pieza("regalos", "Regalos", "arbol")] },
  },
  normalizar(c) {
    const piezas = (Array.isArray(c?.piezas) ? c.piezas : []).filter((p) => cadena(p?.nombre, null)).slice(0, 16)
      .map((p) => pieza(p.id, cadena(p.nombre, "", 14), dibujoValido(p.dibujo)));
    // Con una o dos no hay nada que coleccionar.
    return { piezas: conIds(piezas.length >= 3 ? piezas : PIEZAS), premio: cadena(c?.premio, "Merienda gratis", 24) };
  },
  ajustes: [
    { clave: "piezas", titulo: "Qué hay que probar", tipo: "lista", min: 3, max: 16, uno: "cosa", nuevo: { nombre: "", dibujo: "estrella" }, grupo: "El pasaporte",
      ayuda: "Entre 6 y 8 es lo que mejor funciona. Pon lo que quieras que descubran, no solo lo que ya piden todos.",
      campos: [{ clave: "nombre", titulo: "Nombre", tipo: "texto", max: 14 }, { clave: "dibujo", titulo: "Dibujo", tipo: "marca" }] },
    { clave: "premio", titulo: "Premio por probarlo todo", tipo: "texto", max: 24, grupo: "El pasaporte" },
  ],
  frase: (c) => `Prueba ${c.piezas.length} cosas distintas de la casa y tienes premio: ${c.premio}. Cada una se apunta una vez y no hay prisa: tu pasaporte no caduca.`,

  inicial: () => ({ hechas: [], premios: 0, completas: 0 }),
  // Si el dueño quita de la lista justo lo que le faltaba, lo tiene completo.
  alDia: (e, c) => cerrar(limpio(e), c),

  acciones: {
    probar: {
      titulo: "Apuntar lo que prueba", icono: "mas", papel: "principal", visita: true,
      entrada: (e, c) => ({
        tipo: "opcion", etiqueta: "Qué ha probado hoy",
        opciones: c.piezas.map((p) => { const h = e.hechas.find((x) => x.id === p.id); return { valor: p.id, titulo: p.nombre, listo: !h, detalle: !h ? "Nuevo" : h.dia ? `Probado el ${fechaCorta(h.dia)}` : "Ya probado" }; }),
      }),
      previa(e, c, v) {
        const p = c.piezas.find((x) => x.id === v);
        if (!p) return "";
        if (probada(e, v)) return `${p.nombre} ya lo tiene: no suma otra vez`;
        const lleva = llevadas(e, c).length + 1;
        return lleva === c.piezas.length ? "Con esto lo completa: tiene premio" : `Llevará ${lleva} de ${c.piezas.length}`;
      },
      aplicar(e, c, v, ctx) {
        const p = c.piezas.find((x) => x.id === v);
        if (!p) return no("Eso ya no está en la lista");
        if (probada(e, v)) return no(`${p.nombre} ya lo tiene apuntado`);
        const s = cerrar({ ...e, hechas: [...e.hechas, { id: v, dia: hoyDe(ctx) }] }, c), completa = s.premios > e.premios;
        return {
          estado: s,
          mensaje: completa ? `¡Lo ha probado todo! Dale su premio: ${c.premio}. Si lo quiere otro día, se queda en su tarjeta.` : `Apuntado: ${p.nombre}. ${consejo(s, c)}`,
          evento: completa ? `Probó ${p.nombre} y completó el pasaporte` : `Probó ${p.nombre} (${deTantas(s, c)})`,
        };
      },
    },
    premio: {
      titulo: (e, c) => `Dar su premio: ${c.premio}`, icono: "regalo", papel: "premio", visita: true, entrada: null,
      cuando: (e) => e.premios > 0,
      previa: (e) => (e.premios > 1 ? `Le ${e.premios === 2 ? "queda otro" : `quedan ${e.premios - 1}`} guardado${e.premios === 2 ? "" : "s"}` : ""),
      aplicar(e, c) {
        if (!e.premios) return no("No tiene ningún premio por recoger");
        const s = { ...e, premios: e.premios - 1, completas: e.completas + 1 };
        return { estado: s, mensaje: `Dale su premio: ${c.premio}. ${consejo(s, c)}`, evento: `Premio del pasaporte: ${c.premio}` };
      },
    },
    // Sin esto, quien repite no dejaba rastro y el panel lo daría por perdido aunque venga a diario.
    repetir: {
      titulo: "Hoy repite", icono: "check", papel: "secundaria", visita: true, entrada: null,
      cuando: (e) => e.hechas.length > 0 || e.premios + e.completas > 0,
      previa: () => "Cuenta la visita, sin apuntar nada nuevo",
      aplicar: (e, c) => ({ estado: e, mensaje: `Visita apuntada. ${e.premios ? `Tiene su premio por recoger: ${c.premio}.` : consejo(e, c)}`, evento: "Visita sin probar nada nuevo" }),
    },
    quitar: {
      titulo: "Quitar algo apuntado", icono: "menos", papel: "correccion", visita: false,
      // Con el pasaporte recién completado no queda nada suelto: se elige cuál no había probado
      // y el premio vuelve a ser un pasaporte al que le falta esa.
      entrada: (e, c) => ({ tipo: "opcion", etiqueta: "Qué no había probado", opciones: (llevadas(e, c).length ? llevadas(e, c) : c.piezas).map((p) => ({ valor: p.id, titulo: p.nombre, detalle: "", listo: true })) }),
      cuando: (e, c) => llevadas(e, c).length > 0 || e.premios > 0,
      previa(e, c, v) {
        const p = c.piezas.find((x) => x.id === v);
        return !p ? "" : llevadas(e, c).length ? `Quita ${p.nombre}` : `Quita ${p.nombre} y el premio por recoger`;
      },
      aplicar(e, c, v, ctx) {
        const p = c.piezas.find((x) => x.id === v), suelta = p && probada(e, v);
        if (!p || (!suelta && (llevadas(e, c).length || !e.premios))) return no("Eso no lo tiene apuntado");
        const s = suelta ? { ...e, hechas: e.hechas.filter((h) => h.id !== v) }
          : { ...e, premios: e.premios - 1, hechas: c.piezas.filter((x) => x.id !== v).map((x) => ({ id: x.id, dia: hoyDe(ctx) })) };
        return { estado: s, mensaje: `Quitado: ${p.nombre}. Lleva ${deTantas(s, c)}.`, evento: `Corrección: quita ${p.nombre}${suelta ? "" : " y el premio por recoger"}` };
      },
    },
  },

  // Lo probado en las dos, una vez y con su primera fecha; si entre las dos está todo, premio.
  fusionar(a, b, c) {
    const juntas = [...a.hechas, ...b.hechas].sort((x, y) => (x.dia ?? "").localeCompare(y.dia ?? ""));
    return cerrar(limpio({ hechas: juntas, premios: a.premios + b.premios, completas: a.completas + b.completas }), c);
  },

  campos(e, c) {
    const faltan = pendientes(e, c), listo = e.premios > 0, empieza = faltan.length === c.piezas.length, n = c.piezas.length;
    return {
      cabecera: { label: "LLEVAS", value: listo ? `${n} de ${n}` : deTantas(e, c) },
      principales: listo
        ? [{ key: "pasaporte", label: e.premios > 1 ? `TUS ${e.premios} PREMIOS` : "TU PREMIO", value: corto(c.premio, 24), changeMessage: "¡Lo has probado todo! Tu premio: %@" }]
        : [
          { key: "pasaporte", label: "TU PASAPORTE", value: deTantas(e, c), changeMessage: empieza && e.completas ? "Empiezas otro pasaporte: %@" : `Llevas %@.${faltan.length <= 3 ? ` Solo te ${faltan.length === 1 ? "falta" : "faltan"}: ${enLista(faltan)}` : ""}` },
          { key: "premio", label: "PREMIO", value: corto(c.premio, 15) },
        ],
      pie: { label: "CÓMO VAS", value: listo ? "Pídelo en la caja" : empieza ? "Empieza por el que quieras" : queQuepa(36, `Te falta probar: ${faltan.map((p) => p.nombre).join(", ")}`, `Te faltan ${faltan.length} por probar`) },
      reverso: [
        { key: "lista", label: "Qué hay que probar", value: c.piezas.map((p) => `${p.nombre}${probada(e, p.id) ? ": probado" : ""}`).join("\n") },
        ...(e.completas ? [{ key: "completas", label: "Pasaportes completados", value: String(e.completas) }] : []),
      ],
    };
  },

  vista(e, c) {
    const n = c.piezas.length, listo = e.premios > 0, lleva = listo ? n : llevadas(e, c).length, faltan = n - lleva;
    return {
      etiqueta: "TU PASAPORTE",
      titular: String(lleva), unidad: `de ${n}`,
      detalle: listo ? "Lo has probado todo" : `Prueba los ${n} y tienes premio`,
      progreso: lleva / n,
      meta: listo ? null : { nombre: c.premio, falta: `Te ${faltan === 1 ? "falta" : "faltan"} ${faltan}` },
      marcas: null,
      piezas: { llenas: lleva, total: n, dibujos: c.piezas.map((p) => p.dibujo), nombres: c.piezas.map((p) => p.nombre), hechas: c.piezas.flatMap((p, i) => (listo || probada(e, p.id) ? [i] : [])) },
      nivel: null,
      estado: listo ? "premio" : lleva || e.completas ? "activa" : "nueva",
      ocasion: null,
    };
  },

  detalle: (e, c) => [
    ...(e.premios ? [{ titulo: "Por recoger", filas: [{ titulo: c.premio, ...(e.premios > 1 ? { valor: String(e.premios) } : {}), detalle: "Por probarlo todo. Se pide en la caja.", hecho: true }] }] : []),
    { titulo: "Pasaporte", filas: c.piezas.map((p) => { const h = e.hechas.find((x) => x.id === p.id); return { titulo: p.nombre, detalle: !h ? "Por probar" : h.dia ? `Probado el ${fechaCorta(h.dia)}` : "Probado", hecho: Boolean(h) }; }) },
    ...(e.completas ? [{ titulo: "Hasta ahora", filas: [{ titulo: "Pasaportes completados", valor: String(e.completas) }] }] : []),
  ],

  debe: () => ({ centimos: 0, unidades: 0 }),
  crm(e, c) {
    const faltan = pendientes(e, c);
    return {
      listo: e.premios > 0,
      cerca: faltan.length <= 2 && faltan.length < c.piezas.length,
      frase: e.premios ? `Tiene su premio por recoger: ${c.premio}` : faltan.length <= 2 ? `Solo le ${faltan.length === 1 ? "falta" : "faltan"} ${enLista(faltan)}` : `Lleva ${deTantas(e, c)}`,
    };
  },
  cifras(estados, c) {
    // Quien ya completó uno lo ha probado todo, aunque su pasaporte de ahora esté en blanco.
    const cuentas = c.piezas.map((p) => ({ nombre: p.nombre, n: estados.filter((e) => e.premios || e.completas || probada(e, p.id)).length }));
    const orden = [...cuentas].sort((a, b) => b.n - a.n), clientes = (n) => plural(n, "cliente lo ha probado", "clientes lo han probado");
    return [
      { titulo: "Pasaportes completados", valor: String(estados.reduce((s, e) => s + e.completas + e.premios, 0)), detalle: "desde el principio" },
      ...(orden[0].n ? [
        { titulo: "Lo más probado", valor: orden[0].nombre, detalle: clientes(orden[0].n) },
        { titulo: "Lo menos probado", valor: orden.at(-1).nombre, detalle: clientes(orden.at(-1).n) },
      ] : []),
    ];
  },

  ejemplos(c, ctx) {
    const hoy = hoyDe(ctx);
    // Salteadas, que es como se rellena un pasaporte de verdad.
    const hechas = c.piezas.filter((_, i) => i % 3 !== 2 && i < c.piezas.length - 1).map((p, i) => ({ id: p.id, dia: sumarDias(hoy, -9 * (i + 1)) }));
    return [
      { nombre: "A medias", estado: { hechas, premios: 0, completas: 0 } },
      { nombre: "Completa", estado: { hechas: [], premios: 1, completas: 0 } },
      { nombre: "Empezando", estado: { hechas: [], premios: 0, completas: 0 } },
    ];
  },
};
