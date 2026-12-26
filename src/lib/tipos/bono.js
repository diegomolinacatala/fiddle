import { euros, entero, cadena, miles, no, movimiento } from "./contrato";

// ============================================================================
// BONO — pagan diez hoy y los van gastando
// ----------------------------------------------------------------------------
// Un toque por visita y nada que teclear. Lo que se guarda son USOS, no euros: si mañana sube
// el café, los que ya están pagados siguen siendo cafés. Un bono nuevo se suma a lo que quede,
// y ninguno caduca.
// ============================================================================

const TOPE = 99; // por gastar a la vez: más es haber vendido dos veces el mismo
const POCOS = 2; // con esto se le ofrece renovar
const MAX_PIEZAS = 24; // las que caben dibujadas

const limpio = (e) => {
  const quedan = entero(e?.quedan, 0, 0, 9999);
  return {
    quedan, total: Math.max(quedan, entero(e?.total, 0, 0, 9999)), // «7 de 10»
    // El último bono vendido (cuántos y por cuánto): lo que se devuelve si se anula.
    bono: entero(e?.bono, 0, 0), precio: entero(e?.precio, 0, 0),
  };
};

// Los textos no dicen «ninguno» ni «los»: lo que lleva el bono puede ser «clases».
const cuantos = (n, c) => `${miles(n)} ${n === 1 ? c.uno : c.varios}`;
const oferta = (c) => `${cuantos(c.usos, c)} por ${euros(c.precio)}`;
const anulables = (e) => Math.min(e.quedan, e.bono);
const leQuedan = (n) => (n === 1 ? "le queda 1" : `le quedan ${n}`);
/** Lo que vale lo que queda del último bono: a partes iguales de lo que pagó. */
const devolucion = (e) => (e.bono ? Math.round((e.precio * anulables(e)) / e.bono) : 0);
/** Lo escribe el dueño: «Café» en medio de una frase es «café». Las siglas se quedan. */
const enFrase = (t) => (/^\p{Lu}(\p{Ll}|$)/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

function gastar(e, c, n) {
  if (n > e.quedan) return no(e.quedan ? `Solo le quedan ${cuantos(e.quedan, c)}` : "No le queda nada en el bono. Véndele otro.");
  const quedan = e.quedan - n;
  const resto = !quedan ? "Se le ha acabado: ofrécele otro bono." : `L${leQuedan(quedan).slice(1)}${quedan <= POCOS ? ": puedes ofrecerle otro bono." : "."}`;
  return {
    estado: { ...e, quedan },
    mensaje: `${cuantos(n, c)} de su bono: no cobres nada. ${resto}`,
    evento: `Usó ${cuantos(n, c)} de su bono (quedan ${quedan})`,
    movimiento: movimiento("uso", { unidades: -n }),
  };
}

export default {
  clave: "bono",
  nombre: "Bono",
  lema: "Pagan diez hoy y vuelven a gastarlos",
  icono: "nota",
  dinero: false,
  prepago: true,
  idealPara: ["Cafeterías de diario", "Peluquerías y barberías", "Gimnasios y estudios"],
  diseno: "ticket",

  // Nueve cafés de 1,70 €: el décimo es el regalo.
  partida: { uno: "café", varios: "cafés", usos: 10, precio: 1530, soloDueno: false },
  sectores: {
    hosteleria: {},
    belleza: { uno: "corte", varios: "cortes", usos: 5, precio: 6750 },
    comercio: { uno: "uso", varios: "usos", usos: 5, precio: 4500 },
  },
  normalizar: (c) => ({
    uno: enFrase(cadena(c?.uno, "café", 14)),
    varios: enFrase(cadena(c?.varios, "cafés", 14)),
    usos: entero(c?.usos, 10, 2, MAX_PIEZAS),
    precio: entero(c?.precio, 1530, 100, 100_000),
    soloDueno: c?.soloDueno === true,
  }),
  ajustes: [
    { clave: "uno", titulo: "Qué se lleva cada vez", tipo: "texto", max: 14, grupo: "El bono", ayuda: "En singular: café, corte, clase." },
    { clave: "varios", titulo: "Y si son varios", tipo: "texto", max: 14, grupo: "El bono", ayuda: "En plural: cafés, cortes, clases." },
    { clave: "usos", titulo: "Cuántos lleva", tipo: "numero", min: 2, max: MAX_PIEZAS, paso: 1, grupo: "El bono" },
    { clave: "precio", titulo: "Precio del bono", tipo: "euros", min: 100, max: 100_000, grupo: "El bono", ayuda: "Lo que mejor se entiende: cobra uno menos de los que lleva. Los bonos ya vendidos no cambian." },
    { clave: "soloDueno", titulo: "Solo el dueño los vende", tipo: "interruptor", grupo: "Seguridad", ayuda: "La caja los va gastando, pero venderlos y anularlos se hace desde tu cuenta." },
  ],
  frase: (c) => `Un bono de ${oferta(c)}. Enseña tu tarjeta en la caja y ve gastándolo cuando quieras. No caduca.`,

  inicial: () => limpio(null),
  alDia: (e) => limpio(e),

  acciones: {
    usar: {
      titulo: (e, c) => `Usar ${cuantos(1, c)}`, icono: "check", papel: "principal", visita: true, entrada: null,
      cuando: (e) => e.quedan > 0,
      previa: (e) => (e.quedan > 1 ? `Y ${leQuedan(e.quedan - 1)}` : "Y se le acaba el bono"),
      aplicar: (e, c) => gastar(e, c, 1),
    },
    usarVarios: {
      titulo: "Usar varios", icono: "mas", papel: "secundaria", visita: true,
      entrada: (e, c) => ({ tipo: "cantidad", etiqueta: `Cantidad de ${c.varios}`, min: 2, max: Math.max(2, e.quedan), inicial: 2 }),
      cuando: (e) => e.quedan >= 2,
      previa: (e, c, v) => (v ? `Gasta ${cuantos(v, c)} y ${e.quedan > v ? leQuedan(e.quedan - v) : "se le acaba el bono"}` : ""),
      aplicar: (e, c, v) => gastar(e, c, v),
    },
    vender: {
      titulo: (e, c) => `Vender bono de ${c.usos}`, icono: "cartera", papel: "secundaria", visita: true, entrada: null,
      soloDueno: (c) => c.soloDueno,
      cuando: (e, c) => e.quedan + c.usos <= TOPE || `Ya tiene ${cuantos(e.quedan, c)} por gastar`,
      previa: (e, c) => `Cobra ${euros(c.precio)}`,
      aplicar(e, c) {
        const quedan = e.quedan + c.usos;
        if (quedan > TOPE) return no(`Ya tiene ${cuantos(e.quedan, c)} por gastar`);
        return {
          estado: { quedan, total: quedan, bono: c.usos, precio: c.precio },
          mensaje: `Cobra ${euros(c.precio)}. Tiene ${cuantos(quedan, c)} por gastar.`,
          evento: `Bono vendido: ${oferta(c)}`,
          movimiento: movimiento("bono", { cobrado: c.precio, unidades: c.usos }),
        };
      },
    },
    devolver: {
      titulo: (e, c) => `Devolver ${cuantos(1, c)}`, icono: "volver", papel: "correccion", visita: false, entrada: null,
      // Nunca por encima de lo que tenía: eso sería regalar usos sin venderlos.
      cuando: (e) => e.quedan < e.total,
      previa: (e, c) => `Vuelve a tener ${cuantos(e.quedan + 1, c)}`,
      aplicar(e, c) {
        if (e.quedan >= e.total) return no("Todavía no ha gastado nada");
        return {
          estado: { ...e, quedan: e.quedan + 1 },
          mensaje: `Devuelto a su bono. Tiene ${cuantos(e.quedan + 1, c)}.`,
          evento: `Corrección: ${cuantos(1, c)} de vuelta a su bono`,
          movimiento: movimiento("ajuste", { unidades: 1 }),
        };
      },
    },
    anular: {
      titulo: "Anular el último bono", icono: "deshacer", papel: "correccion", visita: false, entrada: null,
      soloDueno: (c) => c.soloDueno,
      cuando: (e) => anulables(e) > 0,
      previa: (e, c) => `Se quitan ${cuantos(anulables(e), c)} y le devuelves ${euros(devolucion(e))}`,
      aplicar(e, c) {
        const quita = anulables(e), dinero = devolucion(e), quedan = e.quedan - quita;
        if (!quita) return no("No hay ningún bono que anular");
        return {
          // Lo que le quedaba de antes sigue ahí. El total baja lo mismo: si no, lo que se acaba
          // de devolver en dinero podría volver además al bono con «Devolver».
          estado: { quedan, total: e.total - quita, bono: 0, precio: 0 },
          mensaje: `Bono anulado. Si lo cobraste, devuélvele ${euros(dinero)}. ${quedan ? `Le queda${quedan === 1 ? "" : "n"} ${cuantos(quedan, c)} de antes.` : "Se queda sin bono."}`,
          evento: `Bono anulado: ${cuantos(quita, c)} menos y ${euros(dinero)} devueltos`,
          movimiento: movimiento("ajuste", { cobrado: -dinero, unidades: -quita }),
        };
      },
    },
  },

  fusionar(a, b) {
    // «De cuántos» solo cuenta los de una tarjeta a la que le quede algo: 7 de 10 y 0 de 10 son 7 de 10.
    const ultimo = b.bono && (b.quedan || !a.quedan) ? b : a, quedan = a.quedan + b.quedan;
    const total = quedan ? [a, b].reduce((s, e) => s + (e.quedan ? e.total : 0), 0) : Math.max(a.total, b.total);
    return { quedan, total, bono: ultimo.bono, precio: ultimo.precio };
  },

  campos: (e, c) => ({
    cabecera: { label: "QUEDAN", value: e.total ? `${e.quedan} de ${e.total}` : "0" },
    principales: [{ key: "bono", label: "TU BONO", value: e.total ? cuantos(e.quedan, c) : "Sin activar", changeMessage: "Tu bono ahora: %@" }],
    pie: { label: "CÓMO SE USA", value: !e.quedan ? oferta(c) : e.quedan <= POCOS ? "Renueva cuando quieras" : "Enseña el código y disfruta" },
    reverso: [
      { key: "nuevo", label: "Un bono nuevo", value: `${oferta(c)}. Se suma a lo que te quede.` },
      { key: "caduca", label: "Caducidad", value: "Tu bono no caduca." },
    ],
  }),

  vista(e, c) {
    const de = e.total || c.usos, total = Math.min(MAX_PIEZAS, de);
    return {
      etiqueta: !e.quedan ? "BONO" : e.quedan === 1 ? "TE QUEDA" : "TE QUEDAN",
      titular: String(e.quedan), unidad: e.quedan === 1 ? c.uno : c.varios,
      detalle: !e.quedan ? oferta(c) : e.quedan <= POCOS ? "Renueva cuando quieras" : `Bono de ${cuantos(e.bono || c.usos, c)}`,
      progreso: e.quedan / de,
      meta: null, marcas: null,
      // Con dos bonos juntos no caben todos: se dibuja la proporción, y si queda uno se ve uno.
      piezas: { llenas: e.quedan ? Math.max(1, Math.round((e.quedan * total) / de)) : 0, total, dibujos: null, nombres: null, hechas: null },
      nivel: null,
      estado: e.quedan ? "activa" : e.total ? "gastada" : "nueva",
      ocasion: null,
    };
  },

  detalle: (e, c) => [{
    titulo: "Tu bono",
    filas: [
      e.total ? { titulo: "Te quedan", valor: `${e.quedan} de ${e.total}`, progreso: e.quedan / e.total } : { titulo: "Sin activar", detalle: "Pídelo en la caja y empieza a usarlo" },
      { titulo: e.total ? "Un bono nuevo" : "El bono", valor: euros(c.precio), detalle: `${cuantos(c.usos, c)}${e.quedan ? ", que se suman a lo que te queda" : ""}` },
      { titulo: "Caducidad", valor: "No caduca" },
    ],
  }],

  debe: (e) => ({ centimos: 0, unidades: limpio(e).quedan }),
  crm: (e, c) => ({ listo: e.quedan > 0, cerca: e.quedan > 0 && e.quedan <= POCOS, frase: e.quedan ? `${cuantos(e.quedan, c)} por gastar` : e.total ? "Bono gastado" : "Sin bono" }),
  cifras(estados, c, ctx, movimientos) {
    const porGastar = estados.reduce((s, e) => s + e.quedan, 0), pocos = estados.filter((e) => e.quedan > 0 && e.quedan <= POCOS).length;
    // `cobrado` ya lleva lo anulado y lo deshecho en negativo: la suma es lo que entró.
    const cobrado = movimientos.filter((m) => m.tipo === "bono").reduce((s, m) => s + m.cobrado, 0);
    return [
      { titulo: "Por gastar", valor: cuantos(porGastar, c), detalle: "ya está pagado y se lo debes a tus clientes" },
      { titulo: "Cobrado en bonos", valor: euros(cobrado), detalle: "en los últimos 120 días" },
      { titulo: "A punto de acabarlo", valor: String(pocos), detalle: `les quedan ${POCOS} o menos: ofréceles otro` },
    ];
  },

  ejemplos: (c) => {
    const con = (quedan) => ({ quedan, total: c.usos, bono: c.usos, precio: c.precio });
    return [
      { nombre: "A medias", estado: con(Math.max(1, Math.round(c.usos * 0.7))) },
      { nombre: "Se acaba", estado: con(Math.min(POCOS, c.usos)) },
      { nombre: "Sin bono", estado: limpio(null) },
      { nombre: "Gastado", estado: con(0) },
      { nombre: "Dos bonos juntos", estado: { ...con(c.usos), quedan: 2 * c.usos, total: 2 * c.usos } },
    ];
  },
};
