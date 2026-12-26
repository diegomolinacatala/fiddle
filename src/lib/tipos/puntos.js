import { euros, miles, plural, entero, cadena, no, hoyDe, sumarMeses, fechaCorta, esDia, conIds, corto, queQuepa } from "./contrato";

// ============================================================================
// PUNTOS POR EURO — cada euro suma puntos y el cliente elige en qué los gasta
// ----------------------------------------------------------------------------
// El primer premio va cerca a propósito: quien llega pronto a uno sigue juntando para el
// siguiente. Los puntos son un regalo de la tienda, no dinero: no van al libro de
// movimientos y caducan si el cliente no viene en un año. Cambiar el catálogo no toca los
// puntos de nadie: solo cambia lo que se puede pedir con ellos.
// ============================================================================

/** Más de esto no cabe en la tarjeta (y sería un dedo que se fue). */
const TOPE = 999_999;

// ------------------------------------------------------------------ las cuentas
const puntosDe = (centimos, c) => Math.round((centimos * c.porEuro) / 100);
/** Del más barato al más caro, los haya escrito como los haya escrito el dueño. */
const catalogo = (c) => [...c.premios].sort((a, b) => a.puntos - b.puntos);
const alcanzados = (e, c) => catalogo(c).filter((p) => e.puntos >= p.puntos);
const siguiente = (e, c) => catalogo(c).find((p) => e.puntos < p.puntos) ?? null;
const enPuntos = (n) => plural(n, "punto", "puntos");
const faltan = (n, quien = "Te") => `${quien} ${n === 1 ? "falta" : "faltan"} ${miles(n)}`;

const limpio = (e) => ({
  puntos: entero(e?.puntos, 0, 0, TOPE),
  ganados: entero(e?.ganados, 0, 0),
  canjes: entero(e?.canjes, 0, 0),
  regalo: entero(e?.regalo, 0, 0),
  ultimo: Number.isFinite(e?.ultimo) ? Math.round(e.ultimo) : 0,
  visto: esDia(e?.visto) ? e.visto : null,
});

const PREMIOS = [
  { id: "cafe", nombre: "Café", puntos: 250 },
  { id: "cafe-y-bollo", nombre: "Café y bollo", puntos: 500 },
  { id: "desayuno-para-2", nombre: "Desayuno para 2", puntos: 1000 },
];

export default {
  clave: "puntos",
  nombre: "Puntos por euro",
  lema: "Cada euro suma puntos y tu cliente elige el premio",
  icono: "estrella",
  dinero: false,
  prepago: false,
  idealPara: ["Panaderías y pastelerías", "Cafeterías con cocina", "Tiendas"],
  diseno: "cumbre",

  partida: { porEuro: 10, premios: PREMIOS, bienvenida: 50, meses: 12 },
  // Donde la compra es mayor, vales en euros: valen en cualquier tienda sin tocar nada.
  sectores: {
    hosteleria: {},
    belleza: { bienvenida: 100, premios: [{ id: "vale-de-5", nombre: "Vale de 5 €", puntos: 750 }, { id: "vale-de-10", nombre: "Vale de 10 €", puntos: 1500 }, { id: "vale-de-20", nombre: "Vale de 20 €", puntos: 2800 }] },
    comercio: { bienvenida: 100, premios: [{ id: "vale-de-5", nombre: "Vale de 5 €", puntos: 1000 }, { id: "vale-de-10", nombre: "Vale de 10 €", puntos: 2000 }, { id: "vale-de-25", nombre: "Vale de 25 €", puntos: 4500 }] },
  },
  normalizar(c) {
    const premios = (Array.isArray(c?.premios) ? c.premios : []).filter((p) => cadena(p?.nombre, null)).slice(0, 4)
      .map((p) => ({ id: p.id, nombre: cadena(p.nombre, "", 24), puntos: entero(p.puntos, 250, 10, 100_000) }));
    return {
      porEuro: entero(c?.porEuro, 10, 1, 100),
      premios: conIds(premios.length ? premios : PREMIOS),
      bienvenida: entero(c?.bienvenida, 50, 0, 5000),
      meses: entero(c?.meses, 12, 0, 36),
    };
  },
  ajustes: [
    { clave: "premios", titulo: "Premios", tipo: "lista", min: 1, max: 4, uno: "premio", nuevo: { nombre: "", puntos: 750 }, grupo: "Lo que gana",
      ayuda: "El primero, cerca: que lo consiga en dos o tres semanas. Lo que valga el premio, entre el 5 y el 7 % de lo que ha gastado.",
      campos: [{ clave: "nombre", titulo: "Qué es", tipo: "texto", max: 24 }, { clave: "puntos", titulo: "Cuesta", tipo: "numero", min: 10, max: 100_000, paso: 10, sufijo: "puntos" }] },
    { clave: "porEuro", titulo: "Puntos por cada euro", tipo: "numero", min: 1, max: 100, paso: 1, sufijo: "puntos", grupo: "Lo que gana", ayuda: "Con 10, un café de 1,70 € son 17 puntos: sin decimales." },
    { clave: "bienvenida", titulo: "Puntos de regalo al empezar", tipo: "numero", min: 0, max: 5000, paso: 10, sufijo: "puntos", grupo: "Lo que gana", ayuda: "Con algo ya sumado se vuelve antes. 0 es sin regalo." },
    { clave: "meses", titulo: "Caducan si no viene en", tipo: "numero", min: 0, max: 36, paso: 1, sufijo: "meses", grupo: "Cómo se usa", ayuda: "Cada visita vuelve a contar desde cero. 0 es que no caducan nunca." },
  ],
  frase(c) {
    const lista = catalogo(c).map((p) => `${p.nombre} (${miles(p.puntos)})`);
    const premios = lista.length > 1 ? `${lista.slice(0, -1).join(", ")} o ${lista.at(-1)}` : lista[0];
    return `Cada euro suma ${enPuntos(c.porEuro)} y los cambias por: ${premios}.${c.meses ? ` Caducan si no vienes en ${plural(c.meses, "mes", "meses")}.` : ""}`;
  },

  inicial: (c, ctx) => ({ puntos: c.bienvenida, ganados: 0, canjes: 0, regalo: c.bienvenida, ultimo: 0, visto: hoyDe(ctx) }),
  alDia(e, c, ctx) {
    const s = limpio(e);
    const caduca = c.meses && s.visto ? sumarMeses(s.visto, c.meses) : null;
    // `regalo` a 0: quien vuelve pasado el año con una tarjeta nueva se queda sus puntos de bienvenida.
    return caduca && s.puntos > 0 && hoyDe(ctx) > caduca ? { ...s, puntos: 0, regalo: 0, ultimo: 0 } : s;
  },

  acciones: {
    sumar: {
      titulo: "Sumar puntos", icono: "mas", papel: "principal", visita: true,
      entrada: { tipo: "euros", etiqueta: "Importe de la compra", rapidos: [], min: 1, max: 100_000, grupo: "compra" },
      previa(e, c, v) {
        if (!v) return "";
        const llega = alcanzados({ puntos: e.puntos + puntosDe(v, c) }, c).at(-1), tenia = alcanzados(e, c).at(-1);
        return `Suma ${enPuntos(puntosDe(v, c))}${llega && llega !== tenia ? ` y llega a ${llega.nombre}` : ""}`;
      },
      aplicar(e, c, v, ctx) {
        const gana = puntosDe(v, c), puntos = Math.min(TOPE, e.puntos + gana), s = { ...e, puntos };
        const llega = alcanzados(s, c).at(-1), nuevo = llega && llega !== alcanzados(e, c).at(-1), sig = siguiente(s, c);
        const luego = nuevo || !sig ? `Ya puede pedir: ${llega.nombre}. Pregúntale si lo quiere.` : `${faltan(sig.puntos - puntos, "Le")} para ${sig.nombre}.`;
        return {
          estado: { ...s, ganados: e.ganados + gana, ultimo: gana, visto: hoyDe(ctx) },
          mensaje: `${gana ? `+${enPuntos(gana)}` : "Es muy poco para sumar puntos"}. Tiene ${miles(puntos)}. ${luego}`,
          evento: `Compra de ${euros(v)}: +${enPuntos(gana)}`,
        };
      },
    },
    canjear: {
      titulo: "Dar un premio", icono: "regalo", papel: "premio", visita: true,
      entrada: (e, c) => ({
        tipo: "opcion", etiqueta: "Qué premio quiere",
        opciones: catalogo(c).map((p) => ({ valor: p.id, titulo: p.nombre, listo: e.puntos >= p.puntos, detalle: e.puntos >= p.puntos ? enPuntos(p.puntos) : faltan(p.puntos - e.puntos, "Le") })),
      }),
      cuando(e, c) {
        const primero = catalogo(c)[0];
        return e.puntos >= primero.puntos || `${faltan(primero.puntos - e.puntos, "Le")} para ${primero.nombre}`;
      },
      previa(e, c, v) {
        const p = c.premios.find((x) => x.id === v);
        return !p ? "" : e.puntos >= p.puntos ? `Gasta ${miles(p.puntos)} y le quedan ${enPuntos(e.puntos - p.puntos)}` : `${faltan(p.puntos - e.puntos, "Le")} para ${p.nombre}`;
      },
      aplicar(e, c, v, ctx) {
        const p = c.premios.find((x) => x.id === v);
        if (!p) return no("Ese premio ya no está en la lista");
        if (e.puntos < p.puntos) return no(`${faltan(p.puntos - e.puntos, "Le")} para ${p.nombre}`);
        const puntos = e.puntos - p.puntos;
        return {
          estado: { ...e, puntos, canjes: e.canjes + 1, ultimo: -p.puntos, visto: hoyDe(ctx) },
          mensaje: `Dale su premio: ${p.nombre}. Le quedan ${enPuntos(puntos)}.`,
          evento: `Premio: ${p.nombre} (-${enPuntos(p.puntos)})`,
        };
      },
    },
    devolver: {
      titulo: "Devolución", icono: "deshacer", papel: "correccion", visita: false,
      entrada: { tipo: "euros", etiqueta: "Importe que devuelve", rapidos: [], min: 1, max: 100_000 },
      cuando: (e) => e.puntos > 0,
      previa: (e, c, v) => (v ? `Quita ${enPuntos(Math.min(e.puntos, puntosDe(v, c)))}` : ""),
      aplicar(e, c, v) {
        // Si ya gastó los de esa compra, se quitan los que haya: nunca se queda debiendo puntos.
        const quita = Math.min(e.puntos, puntosDe(v, c));
        return {
          estado: { ...e, puntos: e.puntos - quita, ganados: Math.max(0, e.ganados - quita), ultimo: -quita },
          mensaje: `Quitados ${enPuntos(quita)} por la devolución. Le quedan ${miles(e.puntos - quita)}.`,
          evento: `Devolución de ${euros(v)}: -${enPuntos(quita)}`,
        };
      },
    },
    corregir: {
      titulo: "Corregir puntos", icono: "editar", papel: "correccion", visita: false,
      entrada: (e) => ({ tipo: "cantidad", etiqueta: "Cuántos tiene que tener", min: 0, max: TOPE, inicial: e.puntos }),
      previa: (e, c, v) => (v === null || v === e.puntos ? "" : `De ${miles(e.puntos)} a ${enPuntos(v)}`),
      aplicar(e, c, v, ctx) {
        if (v === e.puntos) return no(`Ya tiene ${enPuntos(v)}`);
        return {
          // `visto` es hoy: sin eso, los puntos devueltos a quien llevaba un año sin venir caducarían al momento.
          estado: { ...e, puntos: v, ganados: Math.max(0, e.ganados + v - e.puntos), ultimo: v - e.puntos, visto: hoyDe(ctx) },
          mensaje: `Corregido: ahora tiene ${enPuntos(v)}.`,
          evento: `Corrección: de ${miles(e.puntos)} a ${enPuntos(v)}`,
        };
      },
    },
  },

  fusionar: (a, b) => ({
    // Los puntos de bienvenida cuentan una vez, aunque se haya sacado dos tarjetas.
    puntos: Math.min(TOPE, a.puntos + b.puntos - Math.min(a.regalo, b.regalo, b.puntos)),
    ganados: a.ganados + b.ganados, canjes: a.canjes + b.canjes, regalo: Math.max(a.regalo, b.regalo),
    ultimo: b.ganados ? b.ultimo : a.ultimo,
    visto: [a.visto, b.visto].filter(Boolean).sort().at(-1) ?? null,
  }),

  campos(e, c) {
    const sig = siguiente(e, c), ya = alcanzados(e, c), mejor = ya.at(-1);
    const falta = sig ? sig.puntos - e.puntos : 0;
    const caduca = c.meses && e.visto && e.puntos ? sumarMeses(e.visto, c.meses) : null;
    return {
      cabecera: { label: "PUNTOS", value: miles(e.puntos) },
      principales: sig ? [
        { key: "siguiente", label: "SIGUIENTE", value: corto(sig.nombre, 15) },
        { key: "falta", label: falta === 1 ? "FALTA" : "FALTAN", value: enPuntos(falta), changeMessage: `Te ${falta === 1 ? "falta" : "faltan"} %@ para ${sig.nombre}${mejor ? `. Ya puedes pedir: ${mejor.nombre}` : ""}` },
      ] : [{ key: "falta", label: c.premios.length > 1 ? "TUS PREMIOS" : "TU PREMIO", value: c.premios.length > 1 ? "Elige el tuyo" : corto(mejor.nombre, 24), changeMessage: "Ya tienes premio: %@" }],
      pie: { label: "CÓMO VAS", value: !sig ? "Pídelo en la caja" : ya.length > 1 ? `Ya puedes elegir entre ${ya.length} premios` : mejor ? queQuepa(34, `Ya puedes pedir: ${mejor.nombre}`) : `${enPuntos(c.porEuro)} por cada euro` },
      reverso: [
        { key: "catalogo", label: "En qué gastar tus puntos", value: catalogo(c).map((p) => `${p.nombre}: ${enPuntos(p.puntos)}`).join("\n") },
        ...(caduca ? [{ key: "caduca", label: "Tus puntos duran hasta", value: `${fechaCorta(caduca, { ano: true })}. Cada visita lo alarga.` }] : []),
      ],
    };
  },

  vista(e, c) {
    const sig = siguiente(e, c), lista = catalogo(c), tope = lista.at(-1).puntos, nueva = !e.ganados && !e.canjes;
    return {
      etiqueta: "TUS PUNTOS",
      titular: miles(e.puntos), unidad: e.puntos === 1 ? "punto" : "puntos",
      detalle: !sig ? (lista.length > 1 ? "Tienes premio para elegir" : "Ya tienes tu premio") : nueva && e.regalo && e.puntos ? `${miles(e.regalo)} de regalo por empezar` : `${enPuntos(c.porEuro)} por cada euro`,
      progreso: sig ? e.puntos / sig.puntos : 1,
      meta: sig ? { nombre: sig.nombre, falta: faltan(sig.puntos - e.puntos) } : null,
      marcas: lista.map((p) => ({ parte: p.puntos / tope, nombre: p.nombre, hecho: e.puntos >= p.puntos })),
      piezas: null, nivel: null,
      estado: !sig ? "premio" : nueva ? "nueva" : "activa",
      ocasion: null,
    };
  },

  detalle: (e, c) => [
    { titulo: "Puntos", filas: [
      { titulo: "Disponibles", valor: miles(e.puntos) },
      ...(e.ultimo ? [{ titulo: "Último movimiento", valor: `${e.ultimo > 0 ? "+" : "-"}${miles(Math.abs(e.ultimo))}` }] : []),
      { titulo: "Por cada euro", valor: enPuntos(c.porEuro) },
    ] },
    { titulo: "Premios", filas: catalogo(c).map((p) => {
      const falta = p.puntos - e.puntos;
      return { titulo: p.nombre, valor: enPuntos(p.puntos), detalle: falta > 0 ? `Faltan ${miles(falta)}: unos ${euros(Math.ceil(falta / c.porEuro) * 100)} de compra` : "Listo para pedir", hecho: falta <= 0, progreso: Math.min(1, e.puntos / p.puntos) };
    }) },
  ],

  debe: () => ({ centimos: 0, unidades: 0 }),
  crm(e, c) {
    const sig = siguiente(e, c), mejor = alcanzados(e, c).at(-1);
    return {
      listo: Boolean(mejor),
      cerca: Boolean(sig) && sig.puntos - e.puntos <= sig.puntos * 0.2,
      frase: `${enPuntos(e.puntos)}. ${mejor ? `Puede pedir: ${mejor.nombre}` : `${faltan(sig.puntos - e.puntos, "Le")} para ${sig.nombre}`}`,
    };
  },
  cifras(estados, c) {
    const listos = estados.filter((e) => alcanzados(e, c).length).length, primero = catalogo(c)[0];
    return [
      { titulo: "Pueden pedir premio", valor: miles(listos), detalle: `clientes con ${enPuntos(primero.puntos)} o más` },
      { titulo: "Premios dados", valor: miles(estados.reduce((s, e) => s + e.canjes, 0)), detalle: "desde el principio" },
      { titulo: "Puntos por gastar", valor: miles(estados.reduce((s, e) => s + e.puntos, 0)), detalle: "entre todos tus clientes" },
    ];
  },

  ejemplos(c, ctx) {
    const [a, b] = catalogo(c), tope = catalogo(c).at(-1).puntos, visto = hoyDe(ctx);
    // Entre el primer premio y el segundo: se ve que ya puede pedir uno y que va a por otro.
    const medio = Math.round(b ? a.puntos + (b.puntos - a.puntos) * 0.36 : a.puntos * 0.68);
    return [
      { nombre: "A mitad de camino", estado: { puntos: medio, ganados: medio + a.puntos, canjes: 1, regalo: c.bienvenida, ultimo: 3 * c.porEuro, visto } },
      { nombre: "Premio listo", estado: { puntos: Math.round(tope * 1.24), ganados: tope * 2, canjes: 2, regalo: c.bienvenida, ultimo: 12 * c.porEuro, visto } },
      { nombre: "Recién sacada", estado: { puntos: c.bienvenida, ganados: 0, canjes: 0, regalo: c.bienvenida, ultimo: 0, visto } },
    ];
  },
};
