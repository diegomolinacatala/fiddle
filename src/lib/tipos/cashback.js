import { euros, cifraEuros, porcentajeDe, entero, decimal, numero, no, movimiento, hoyDe, sumarMeses, fechaCorta, esDia } from "./contrato";

// ============================================================================
// CASHBACK — un tanto por ciento de cada compra vuelve como saldo para la siguiente
// ----------------------------------------------------------------------------
// Es un regalo de la tienda, no dinero que el cliente haya pagado: por eso caduca si no
// viene en un año y no se cambia por efectivo. Al usarlo se gasta primero el saldo y solo
// suma lo que de verdad se paga en ese momento (si no, el saldo se daría cashback a sí mismo).
// ============================================================================

const limpio = (e) => ({
  saldo: entero(e?.saldo, 0, 0),
  // Lo que se le regaló al empezar: al juntar dos tarjetas suyas cuenta una vez.
  regalo: entero(e?.regalo, 0, 0),
  ganado: entero(e?.ganado, 0, 0),
  ultimo: Number.isFinite(e?.ultimo) ? Math.round(e.ultimo) : 0,
  visto: esDia(e?.visto) ? e.visto : null,
});

const usable = (e, c) => e.saldo >= Math.max(1, c.minimo);

export default {
  clave: "cashback",
  nombre: "Cashback",
  lema: "Una parte de cada compra vuelve para la siguiente",
  icono: "deshacer",
  dinero: true,
  prepago: false,
  idealPara: ["Panaderías y pastelerías", "Tiendas", "Peluquerías que venden producto"],
  diseno: "moneda",

  partida: { porcentaje: 5, bienvenida: 100, minimo: 100, meses: 12 },
  sectores: { hosteleria: {}, belleza: { porcentaje: 5, bienvenida: 200 }, comercio: { porcentaje: 3, bienvenida: 200 } },
  normalizar: (c) => ({
    porcentaje: decimal(c?.porcentaje, 5, 1, 30),
    bienvenida: entero(c?.bienvenida, 100, 0, 5000),
    minimo: entero(c?.minimo, 100, 0, 5000),
    meses: entero(c?.meses, 12, 0, 36),
  }),
  ajustes: [
    { clave: "porcentaje", titulo: "Cuánto vuelve", tipo: "porcentaje", min: 1, max: 30, paso: 0.5, grupo: "Lo que gana", ayuda: "Entre el 3 y el 7 % es lo normal. Por debajo, en un café no se nota." },
    { clave: "bienvenida", titulo: "Saldo de regalo al empezar", tipo: "euros", min: 0, max: 5000, grupo: "Lo que gana", ayuda: "Para que la primera vez ya tenga algo que gastar. 0 es sin regalo." },
    { clave: "minimo", titulo: "Desde cuánto se puede usar", tipo: "euros", min: 0, max: 5000, grupo: "Cómo se usa" },
    { clave: "meses", titulo: "Caduca si no viene en", tipo: "numero", min: 0, max: 36, paso: 1, sufijo: "meses", grupo: "Cómo se usa", ayuda: "Cada visita vuelve a contar desde cero. 0 es que no caduca nunca." },
  ],
  frase: (c) => `El ${numero(c.porcentaje)} % de cada compra vuelve a tu tarjeta para gastarlo aquí${c.minimo > 1 ? ` a partir de ${euros(c.minimo)}` : ""}. No se cambia por dinero${c.meses ? ` y caduca si no vienes en ${c.meses} meses` : ""}.`,

  inicial: (c, ctx) => ({ saldo: c.bienvenida, regalo: c.bienvenida, ganado: 0, ultimo: 0, visto: hoyDe(ctx) }),
  alDia(e, c, ctx) {
    const s = limpio(e);
    const caduca = c.meses && s.visto ? sumarMeses(s.visto, c.meses) : null;
    return caduca && s.saldo > 0 && hoyDe(ctx) > caduca ? { ...s, saldo: 0, regalo: 0, ultimo: 0 } : s;
  },

  acciones: {
    sumar: {
      titulo: "Sumar", icono: "mas", papel: "principal", visita: true,
      entrada: { tipo: "euros", etiqueta: "Importe de la compra", rapidos: [], min: 1, max: 100_000, grupo: "compra" },
      previa: (e, c, v) => (v ? `Le vuelven ${euros(porcentajeDe(v, c.porcentaje))}` : ""),
      aplicar(e, c, v, ctx) {
        const gana = porcentajeDe(v, c.porcentaje);
        return {
          estado: { ...e, saldo: e.saldo + gana, ganado: e.ganado + gana, ultimo: gana, visto: hoyDe(ctx) },
          mensaje: `Le vuelven ${euros(gana)}. Tiene ${euros(e.saldo + gana)}.`,
          evento: `Compra de ${euros(v)}: +${euros(gana)} de cashback`,
          movimiento: movimiento("cashback", { centimos: gana }),
        };
      },
    },
    usar: {
      titulo: (e) => `Usar ${euros(e.saldo)}`, icono: "cartera", papel: "premio", visita: true,
      entrada: { tipo: "euros", etiqueta: "Importe de la compra", rapidos: [], min: 1, max: 100_000, grupo: "compra" },
      cuando: (e, c) => (e.saldo <= 0 ? false : usable(e, c) || `Se usa a partir de ${euros(c.minimo)}`),
      previa(e, c, v) {
        if (!v) return "";
        const usa = Math.min(v, e.saldo);
        return v > usa ? `Usa ${euros(usa)} y cobra ${euros(v - usa)}` : `Pagado con su saldo: no cobres nada`;
      },
      aplicar(e, c, v, ctx) {
        if (!usable(e, c)) return no(`Se usa a partir de ${euros(c.minimo)}`);
        const usa = Math.min(v, e.saldo), paga = v - usa, gana = porcentajeDe(paga, c.porcentaje);
        const saldo = e.saldo - usa + gana;
        return {
          estado: { ...e, saldo, ganado: e.ganado + gana, ultimo: gana - usa, visto: hoyDe(ctx) },
          mensaje: paga ? `Cobra ${euros(paga)}. Ha usado ${euros(usa)} y le quedan ${euros(saldo)}.` : `Pagado con su saldo. Le quedan ${euros(saldo)}.`,
          evento: `Usó ${euros(usa)} de cashback en una compra de ${euros(v)}`,
          movimiento: [movimiento("pago", { centimos: -usa }), ...(gana ? [movimiento("cashback", { centimos: gana })] : [])],
        };
      },
    },
    quitar: {
      titulo: "Quitar saldo", icono: "menos", papel: "correccion", visita: false,
      entrada: (e) => ({ tipo: "euros", etiqueta: "Cuánto quitar", rapidos: [], min: 1, max: Math.max(1, e.saldo) }),
      cuando: (e) => e.saldo > 0,
      aplicar(e, c, v) {
        const quita = Math.min(v, e.saldo);
        return {
          estado: { ...e, saldo: e.saldo - quita, ultimo: -quita },
          mensaje: `Quitados ${euros(quita)}. Le quedan ${euros(e.saldo - quita)}.`,
          evento: `Corrección: -${euros(quita)} de cashback`,
          movimiento: movimiento("ajuste", { centimos: -quita }),
        };
      },
    },
  },

  fusionar: (a, b) => ({
    saldo: a.saldo + b.saldo - Math.min(a.regalo, b.regalo, b.saldo),
    regalo: Math.max(a.regalo, b.regalo),
    ganado: a.ganado + b.ganado, ultimo: b.ganado ? b.ultimo : a.ultimo,
    visto: [a.visto, b.visto].filter(Boolean).sort().at(-1) ?? null,
  }),

  campos(e, c) {
    const caduca = c.meses && e.visto && e.saldo ? sumarMeses(e.visto, c.meses) : null;
    return {
      cabecera: { label: "VUELVE", value: `${numero(c.porcentaje)} %` },
      principales: [{ key: "saldo", label: "TU SALDO", value: euros(e.saldo, { siempre: true }), changeMessage: "Tu saldo ahora es %@" }],
      pie: { label: "PARA QUÉ", value: usable(e, c) ? "Úsalo en tu próxima compra" : `Se usa desde ${euros(c.minimo)}` },
      reverso: [
        { key: "ganado", label: "Has ganado en total", value: euros(e.ganado, { siempre: true }) },
        ...(caduca ? [{ key: "caduca", label: "Tu saldo dura hasta", value: `${fechaCorta(caduca, { ano: true })}. Cada visita lo alarga.` }] : []),
      ],
    };
  },

  vista: (e, c) => ({
    etiqueta: "TU SALDO",
    titular: cifraEuros(e.saldo, { siempre: true }), unidad: "€",
    detalle: `Vuelve el ${numero(c.porcentaje)} % de cada compra`,
    progreso: c.minimo > 1 ? Math.min(1, e.saldo / c.minimo) : null,
    meta: c.minimo > 1 && !usable(e, c) ? { nombre: "Usar tu saldo", falta: `Te faltan ${euros(c.minimo - e.saldo)}` } : null,
    marcas: null, piezas: null, nivel: null,
    estado: usable(e, c) ? "activa" : e.ganado ? "activa" : "nueva",
    ocasion: null,
  }),

  detalle: (e, c) => [{
    titulo: "Tu cashback",
    filas: [
      { titulo: "Disponible", valor: euros(e.saldo, { siempre: true }) },
      ...(e.ultimo ? [{ titulo: "Último movimiento", valor: `${e.ultimo > 0 ? "+" : ""}${euros(e.ultimo, { siempre: true })}` }] : []),
      { titulo: "Ganado en total", valor: euros(e.ganado, { siempre: true }) },
      { titulo: "Vuelve de cada compra", valor: `${numero(c.porcentaje)} %` },
    ],
  }],

  debe: (e) => ({ centimos: entero(e?.saldo, 0, 0), unidades: 0 }),
  crm: (e, c) => ({ listo: usable(e, c) && e.saldo > c.bienvenida, cerca: false, frase: e.saldo ? `${euros(e.saldo)} para gastar` : "Sin saldo" }),
  cifras(estados, c, ctx, movimientos) {
    const de = movimientos.filter((m) => m.tipo === "cashback");
    // Las correcciones no son ni dado ni usado.
    const suma = (concepto) => de.reduce((s, m) => s + (m.concepto === concepto ? m.centimos : 0), 0), dado = suma("cashback"), usado = -suma("pago");
    return [
      { titulo: "Por gastar", valor: euros(estados.reduce((s, e) => s + e.saldo, 0)), detalle: "lo que tus clientes tienen ahora en la tarjeta" },
      { titulo: "Devuelto", valor: euros(dado), detalle: "en los últimos 120 días" },
      { titulo: "Usado", valor: euros(usado), detalle: "en los últimos 120 días" },
    ];
  },

  ejemplos: (c, ctx) => [
    { nombre: "Con saldo", estado: { saldo: 1285, ganado: 2140, ultimo: 85, visto: hoyDe(ctx) } },
    { nombre: "Recién sacada", estado: { saldo: c.bienvenida, regalo: c.bienvenida, ganado: 0, ultimo: 0, visto: hoyDe(ctx) } },
    { nombre: "Mucho saldo", estado: { saldo: 4710, ganado: 12300, ultimo: 240, visto: hoyDe(ctx) } },
  ],
};
