import { euros, cifraEuros, entero, no, movimiento } from "./contrato";

// ============================================================================
// TARJETA REGALO — alguien la paga hoy y otra persona la gasta cuando quiera
// ----------------------------------------------------------------------------
// Cada una es una cosa, como un billete (`suelta`): se carga UNA vez en la caja, con el
// motivo del regalo, y se gasta en una o en varias visitas. Para otro regalo, otra tarjeta.
// Todo lo que lleva es dinero pagado: no caduca y no hay ajuste para que caduque.
// ============================================================================

// El orden no cambia nunca: en la tarjeta se guarda el número (0, sin elegir).
const MOTIVOS = [null, "sorpresa", "cumple", "navidad", "gracias"];
const NOMBRE = { sorpresa: "Para cualquier día", cumple: "Cumpleaños", navidad: "Navidad", gracias: "Dar las gracias" };
const DICE = { sorpresa: "Un regalo para ti", cumple: "Feliz cumpleaños", navidad: "Feliz Navidad", gracias: "Gracias por todo" };

const IMPORTES = [1000, 2000, 3000, 5000];
const MIN_CARGA = 100;

const limpio = (e) => {
  const saldo = entero(e?.saldo, 0, 0);
  return {
    carga: Math.max(saldo, entero(e?.carga, 0, 0)), saldo,
    motivo: entero(e?.motivo, 0, 0, MOTIVOS.length - 1),
    pago: entero(e?.pago, 0, 0), // el último, por si hay que devolverlo
  };
};

const gastado = (e) => e.carga - e.saldo;
const queda = (n) => (n ? `Le quedan ${euros(n)}.` : "La tarjeta queda gastada.");

function importesDe(lista, maximo) {
  const validos = (Array.isArray(lista) ? lista : []).map((r) => entero(r?.importe, 0, 0, maximo)).filter((v) => v >= MIN_CARGA);
  return [...new Set(validos.length ? validos : IMPORTES.map((v) => Math.min(v, maximo)))].sort((a, b) => a - b).slice(0, 4).map((importe) => ({ importe }));
}

/** Cargarla para un motivo. Las cuatro comparten la casilla del importe: un toque dice las dos cosas. */
const cargar = (motivo, titulo, icono, papel) => ({
  titulo, icono, papel,
  // Quien la compra no es quien la usa: la primera visita de esta tarjeta es la del regalado.
  visita: false,
  entrada: (e, c) => ({ tipo: "euros", etiqueta: "Importe del regalo", rapidos: c.importes.map((r) => r.importe), min: MIN_CARGA, max: c.maximo, grupo: "carga" }),
  soloDueno: (c) => c.soloDueno,
  cuando: (e) => !e.carga,
  previa: (e, c, v) => (v ? `Cobra ${euros(v)}` : ""),
  aplicar(e, c, v) {
    if (e.carga) return no("Esta tarjeta ya está cargada. Para otro regalo, saca otra.");
    return {
      estado: { carga: v, saldo: v, motivo: MOTIVOS.indexOf(motivo), pago: 0 },
      mensaje: `Cobra ${euros(v)}. La tarjeta ya está lista para regalar.`,
      evento: `Tarjeta regalo cargada con ${euros(v)} (${NOMBRE[motivo].toLowerCase()})`,
      movimiento: movimiento("carga", { centimos: v, cobrado: v }),
    };
  },
});

export default {
  clave: "regalo",
  nombre: "Tarjeta regalo",
  lema: "Tú cobras hoy y mañana entra un cliente nuevo",
  icono: "regalo",
  dinero: true,
  prepago: true,
  suelta: true,
  idealPara: ["Casi cualquier tienda", "Peluquerías y belleza", "Pastelerías en Navidad"],
  diseno: "lazo",

  partida: { importes: IMPORTES.map((importe) => ({ importe })), maximo: 20_000, pin: 1000, soloDueno: false },
  sectores: {
    hosteleria: {},
    belleza: { importes: [{ importe: 2000 }, { importe: 3000 }, { importe: 5000 }, { importe: 10_000 }], pin: 3000 },
    comercio: { importes: [{ importe: 2000 }, { importe: 3000 }, { importe: 5000 }, { importe: 10_000 }], pin: 3000 },
  },
  normalizar(c) {
    const maximo = entero(c?.maximo, 20_000, 1000, 100_000);
    return { importes: importesDe(c?.importes, maximo), maximo, pin: entero(c?.pin, 1000, 0, 100_000), soloDueno: c?.soloDueno === true };
  },
  ajustes: [
    { clave: "importes", titulo: "Importes de un toque", tipo: "lista", min: 1, max: 4, campos: [{ clave: "importe", titulo: "Importe", tipo: "euros", min: MIN_CARGA, max: 100_000 }], nuevo: { importe: 4000 }, uno: "importe", grupo: "En la caja", ayuda: "Los botones que salen al venderla. También se puede teclear otro importe." },
    { clave: "maximo", titulo: "Lo más que puede llevar", tipo: "euros", min: 1000, max: 100_000, grupo: "Seguridad", ayuda: "Es dinero que ya has cobrado y que debes hasta que lo gasten." },
    { clave: "pin", titulo: "Pedir el PIN en pagos de más de", tipo: "euros", min: 0, max: 100_000, grupo: "Seguridad", ayuda: "Quien tiene la tarjeta lo ve en su información. Así nadie paga con una foto del código. 0 es no pedirlo nunca." },
    { clave: "soloDueno", titulo: "Solo el dueño las carga", tipo: "interruptor", grupo: "Seguridad", ayuda: "La caja cobra con ellas, pero se venden desde tu cuenta." },
  ],
  frase: () => "Una tarjeta para regalar: se carga en la caja con el importe que quieras y se gasta aquí, de una vez o en varias. No caduca y no se cambia por dinero.",

  inicial: () => limpio(null),
  alDia: (e) => limpio(e),

  acciones: {
    cobrar: {
      titulo: "Cobrar de la tarjeta", icono: "cartera", papel: "principal", visita: true,
      entrada: { tipo: "euros", etiqueta: "Importe de la compra", rapidos: [], min: 1, max: 100_000 },
      cuando: (e) => e.saldo > 0,
      pin: (e, c, v) => c.pin > 0 && Math.min(v || 0, e.saldo) > c.pin,
      previa(e, c, v) {
        if (!v) return "";
        const usa = Math.min(v, e.saldo);
        return v > usa ? `Usa ${euros(usa)} y cobra ${euros(v - usa)} aparte` : `Pagado con el regalo: le quedan ${euros(e.saldo - usa)}`;
      },
      aplicar(e, c, v) {
        const usa = Math.min(v, e.saldo), aparte = v - usa, saldo = e.saldo - usa;
        if (!usa) return no("Esta tarjeta no tiene saldo");
        return {
          estado: { ...e, saldo, pago: usa },
          mensaje: `${aparte ? `Cobra ${euros(aparte)} aparte. Ha usado ${euros(usa)} del regalo.` : "Pagado con su tarjeta regalo: no cobres nada."} ${queda(saldo)}`,
          evento: `Pagó ${euros(usa)} con la tarjeta regalo${aparte ? ` en una compra de ${euros(v)}` : ""}`,
          movimiento: movimiento("pago", { centimos: -usa }),
        };
      },
    },
    cargar: cargar("sorpresa", "Cargar tarjeta", "regalo", "principal"),
    cargarCumple: cargar("cumple", "De cumpleaños", "destello", "secundaria"),
    cargarNavidad: cargar("navidad", "De Navidad", "copo", "secundaria"),
    cargarGracias: cargar("gracias", "Para dar las gracias", "estrella", "secundaria"),
    motivo: {
      titulo: "Cambiar el motivo", icono: "editar", papel: "correccion", visita: false,
      entrada: (e) => ({ tipo: "opcion", etiqueta: "Qué se celebra", opciones: MOTIVOS.slice(1).map((m, i) => ({ valor: m, titulo: NOMBRE[m], detalle: DICE[m], listo: i + 1 !== e.motivo })) }),
      cuando: (e) => e.saldo > 0,
      aplicar(e, c, v) {
        if (!Object.hasOwn(NOMBRE, String(v))) return no("Elige qué se celebra");
        if (MOTIVOS[e.motivo] === v) return no("Ya es el que tiene");
        return { estado: { ...e, motivo: MOTIVOS.indexOf(v) }, mensaje: `Ahora la tarjeta dice «${DICE[v]}».`, evento: `Motivo del regalo: ${NOMBRE[v].toLowerCase()}` };
      },
    },
    devolver: {
      titulo: "Devolver un pago", icono: "volver", papel: "correccion", visita: false,
      // Solo hasta lo del último pago: más que eso sería dar saldo sin cobrarlo.
      entrada: (e) => ({ tipo: "euros", etiqueta: "Cuánto vuelve a la tarjeta", rapidos: e.pago ? [e.pago] : [], min: 1, max: Math.max(1, e.pago) }),
      cuando: (e) => e.pago > 0,
      previa: (e, c, v) => (v ? `Vuelve a tener ${euros(e.saldo + v)}` : ""),
      aplicar(e, c, v) {
        if (v > e.pago) return no(`Su último pago fue de ${euros(e.pago)}`);
        return {
          estado: { ...e, saldo: e.saldo + v, pago: e.pago - v },
          mensaje: `${euros(v)} vuelven a la tarjeta: no le des dinero. Tiene ${euros(e.saldo + v)}.`,
          evento: `Corrección: ${euros(v)} del último pago vuelven a la tarjeta`,
          movimiento: movimiento("ajuste", { centimos: v }),
        };
      },
    },
    corregir: {
      titulo: "Corregir el importe", icono: "editar", papel: "correccion", visita: false,
      // Se teclea lo que TENÍA que llevar: como no se recarga, vale para subir y para bajar.
      entrada(e, c) {
        const min = Math.max(MIN_CARGA, gastado(e));
        return { tipo: "euros", etiqueta: "De cuánto tenía que ser", rapidos: c.importes.map((r) => r.importe).filter((v) => v >= min && v !== e.carga), min, max: Math.max(c.maximo, e.carga) };
      },
      soloDueno: (c) => c.soloDueno,
      cuando: (e) => e.saldo > 0,
      previa: (e, c, v) => (!v || v === e.carga ? "" : v > e.carga ? `Cobra ${euros(v - e.carga)} más` : `Pasa de ${euros(e.carga)} a ${euros(v)}`),
      aplicar(e, c, v) {
        const cambia = v - e.carga, saldo = e.saldo + cambia;
        if (!cambia) return no(`Ya es de ${euros(e.carga)}`);
        if (saldo < 0) return no(`Ya se han gastado ${euros(gastado(e))} de esta tarjeta`);
        return {
          estado: { ...e, carga: v, saldo },
          mensaje: `${cambia > 0 ? `Cobra ${euros(cambia)} más.` : `Si cobraste de más, devuelve ${euros(-cambia)}.`} La tarjeta es de ${euros(v)}. ${queda(saldo)}`,
          evento: `Corrección: la tarjeta regalo pasa de ${euros(e.carga)} a ${euros(v)}`,
          movimiento: movimiento("ajuste", { centimos: cambia, cobrado: cambia }),
        };
      },
    },
    reembolsar: {
      titulo: (e) => `Anular y devolver ${euros(e.saldo)}`, icono: "deshacer", papel: "correccion", visita: false, entrada: null,
      // Sale dinero de la caja y alguien se queda sin regalo: lo decide siempre el dueño.
      soloDueno: () => true,
      cuando: (e) => e.saldo > 0,
      previa: (e) => `Devuelves ${euros(e.saldo)} y la tarjeta queda sin saldo`,
      aplicar(e) {
        if (!e.saldo) return no("No le queda saldo por devolver");
        const usado = gastado(e);
        return {
          // Sin estrenar vuelve a estar por cargar; empezada, queda gastada. Sin último pago:
          // lo ya devuelto en dinero no puede volver además a la tarjeta.
          estado: usado ? { ...e, carga: usado, saldo: 0, pago: 0 } : limpio(null),
          mensaje: `Devuelve ${euros(e.saldo)} a quien la compró. La tarjeta queda sin saldo.`,
          evento: `Tarjeta regalo anulada: devueltos ${euros(e.saldo)}`,
          movimiento: movimiento("ajuste", { centimos: -e.saldo, cobrado: -e.saldo }),
        };
      },
    },
  },

  // Dos tarjetas regalo no se juntan solas (`suelta`). Esto es para la tienda que ya lleva otro
  // tipo de tarjeta: al juntarse las del cliente, el saldo de los regalos no se pierde.
  fusionar: (a, b) => ({ carga: a.carga + b.carga, saldo: a.saldo + b.saldo, motivo: b.motivo || a.motivo, pago: b.pago || a.pago }),

  campos(e) {
    const saldo = euros(e.saldo, { siempre: true });
    return {
      cabecera: { label: "SALDO", value: e.carga ? saldo : "0 €" },
      principales: [
        // Suena con cada pago: si alguien gasta con una foto, quien tiene la tarjeta se entera.
        { key: "saldo", label: e.carga ? "TE QUEDAN" : "TARJETA REGALO", value: e.carga ? saldo : "Sin activar", changeMessage: "Tu tarjeta regalo: %@" },
        ...(gastado(e) ? [{ key: "carga", label: "ERA DE", value: euros(e.carga) }] : []),
      ],
      pie: { label: "CÓMO SE USA", value: !e.carga ? "Elige el importe en la caja" : e.saldo ? "Gástala cuando quieras, sin prisa" : "Gastada. ¡Gracias por venir!" },
      reverso: [
        ...(e.carga ? [{ key: "importe", label: "Importe del regalo", value: euros(e.carga, { siempre: true }) }] : []),
        { key: "caduca", label: "Caducidad", value: "No caduca. Puedes gastarla en varias visitas." },
      ],
    };
  },

  vista: (e) => ({
    etiqueta: e.carga ? "PARA TI" : "TARJETA REGALO",
    titular: cifraEuros(e.saldo), unidad: "€",
    detalle: !e.carga ? "Elige el importe en la caja" : e.saldo ? DICE[MOTIVOS[e.motivo] || "sorpresa"] : "Esperamos que te gustara",
    progreso: e.carga ? e.saldo / e.carga : 0,
    meta: null, marcas: null, piezas: null, nivel: null,
    estado: !e.carga ? "nueva" : e.saldo ? "activa" : "gastada",
    ocasion: MOTIVOS[e.motivo] || "sorpresa",
  }),

  detalle: (e) => [{
    titulo: "Tu tarjeta regalo",
    filas: e.carga
      ? [
        { titulo: "Te quedan", valor: euros(e.saldo, { siempre: true }), progreso: e.saldo / e.carga },
        { titulo: "Era de", valor: euros(e.carga, { siempre: true }) },
        ...(e.pago ? [{ titulo: "Último pago", valor: euros(e.pago, { siempre: true }) }] : []),
        { titulo: "Caducidad", valor: "No caduca" },
      ]
      : [{ titulo: "Sin activar", detalle: "Elige el importe en la caja y ya se puede regalar" }],
  }],

  debe: (e) => ({ centimos: limpio(e).saldo, unidades: 0 }),
  crm: (e) => ({ listo: e.saldo > 0, cerca: false, frase: !e.carga ? "Sin activar" : e.saldo ? `${euros(e.saldo)} de regalo por gastar` : "Regalo gastado" }),
  cifras(estados, c, ctx, movimientos) {
    const vivas = estados.filter((e) => e.saldo > 0), sinEstrenar = vivas.filter((e) => !gastado(e)).length;
    // `cobrado` ya lleva las correcciones y lo deshecho en negativo: la suma es lo que entró.
    const vendido = movimientos.filter((m) => m.tipo === "regalo").reduce((s, m) => s + m.cobrado, 0);
    return [
      { titulo: "Por gastar", valor: euros(vivas.reduce((s, e) => s + e.saldo, 0)), detalle: "ya lo has cobrado y aún no lo han gastado" },
      { titulo: "Vendido", valor: euros(vendido), detalle: "en los últimos 120 días" },
      { titulo: "Sin estrenar", valor: String(sinEstrenar), detalle: `de ${vivas.length} con saldo` },
    ];
  },

  ejemplos: () => [
    { nombre: "De cumpleaños", estado: { carga: 3000, saldo: 3000, motivo: 2, pago: 0 } },
    { nombre: "De Navidad, empezada", estado: { carga: 5000, saldo: 1850, motivo: 3, pago: 1240 } },
    { nombre: "De gracias", estado: { carga: 2000, saldo: 2000, motivo: 4, pago: 0 } },
    { nombre: "Sin activar", estado: limpio(null) },
    { nombre: "Gastada", estado: { carga: 3000, saldo: 0, motivo: 2, pago: 650 } },
  ],
};
