import { euros, cifraEuros, porcentajeDe, entero, no, movimiento } from "./contrato";

// ============================================================================
// SALDO — el cliente recarga en la caja y paga con la tarjeta
// ----------------------------------------------------------------------------
// Lo que PAGA y lo que se le REGALA por recargar van en dos cuentas. Se gasta primero lo
// pagado: así lo que se le debe a un cliente baja cuanto antes y el regalo es siempre lo
// último, así que devolver «lo que queda pagado» es una sola cifra. El saldo no caduca: es
// dinero suyo.
// ============================================================================

const RECARGAS = [1000, 2000, 5000];
const MIN_RECARGA = 100; // menos de 1 € es un dedo que se fue
const POCO = 500; // por debajo, la tarjeta y la caja ofrecen recargar

const limpio = (e) => ({
  pagado: entero(e?.pagado, 0, 0),
  regalado: entero(e?.regalado, 0, 0),
  // La última recarga y su regalo, y el último pago y cuánto salió del regalo: con esto un
  // error se deshace exacto, sin convertir dinero regalado en dinero pagado.
  recarga: entero(e?.recarga, 0, 0),
  extra: entero(e?.extra, 0, 0),
  pago: entero(e?.pago, 0, 0),
  pagoRegalo: entero(e?.pagoRegalo, 0, 0),
});

const total = (e) => e.pagado + e.regalado;
const extraDe = (v, c) => (c.extra && v >= c.desde ? porcentajeDe(v, c.extra) : 0);
const queda = (n) => (n ? `Le quedan ${euros(n)}.` : "Se queda sin saldo.");
/** Cuánto más puede pagar por adelantado. El tope mira solo lo pagado: es lo que se le debe. */
const hueco = (e, c) => Math.max(0, c.maximo - e.pagado);
const corregible = (e) => Math.min(e.recarga, e.pagado);
/** No le llega para otra compra como la última. */
const poco = (e) => total(e) < Math.max(POCO, e.pago);

/** «Recarga 20 € y llévate 22 €», con la primera recarga que lleva regalo. */
function oferta(c) {
  const v = c.recargas.map((r) => r.importe).find((x) => extraDe(x, c)) ?? c.desde;
  return extraDe(v, c) ? `Recarga ${euros(v)} y llévate ${euros(v + extraDe(v, c))}` : "Recarga cuando quieras en la caja";
}

/** Los importes de los botones: de menor a mayor, sin repetir y sin pasar del tope. */
function recargasDe(lista, maximo) {
  const validas = (Array.isArray(lista) ? lista : []).map((r) => entero(r?.importe, 0, 0, maximo)).filter((v) => v >= MIN_RECARGA);
  return [...new Set(validas.length ? validas : RECARGAS.map((v) => Math.min(v, maximo)))].sort((a, b) => a - b).slice(0, 4).map((importe) => ({ importe }));
}

export default {
  clave: "saldo",
  nombre: "Saldo",
  lema: "Recargan hoy y pagan con la tarjeta, sin buscar monedas",
  icono: "cartera",
  dinero: true,
  prepago: true,
  idealPara: ["Cafeterías de diario", "Oficinas y colegios", "Comedores y cantinas"],
  diseno: "metal",

  partida: { recargas: RECARGAS.map((importe) => ({ importe })), extra: 10, desde: 2000, maximo: 10_000, pin: 1000, soloDueno: false },
  sectores: {
    hosteleria: {},
    belleza: { recargas: [{ importe: 3000 }, { importe: 5000 }, { importe: 10_000 }], desde: 5000, maximo: 20_000, pin: 3000 },
    comercio: { recargas: [{ importe: 2000 }, { importe: 5000 }, { importe: 10_000 }], desde: 5000, maximo: 20_000, pin: 3000 },
  },
  normalizar(c) {
    const maximo = entero(c?.maximo, 10_000, 1000, 50_000);
    return {
      recargas: recargasDe(c?.recargas, maximo),
      extra: entero(c?.extra, 10, 0, 50),
      desde: Math.min(maximo, entero(c?.desde, 2000, MIN_RECARGA, 50_000)),
      maximo,
      pin: entero(c?.pin, 1000, 0, 50_000),
      soloDueno: c?.soloDueno === true,
    };
  },
  ajustes: [
    { clave: "extra", titulo: "Regalo por recargar", tipo: "porcentaje", min: 0, max: 50, paso: 1, grupo: "Lo que gana", ayuda: "Con un 10 %, quien recarga 20 € tiene 22 €. 0 es sin regalo." },
    { clave: "desde", titulo: "Regalo a partir de", tipo: "euros", min: MIN_RECARGA, max: 50_000, grupo: "Lo que gana", si: (c) => c.extra > 0 },
    { clave: "recargas", titulo: "Recargas de un toque", tipo: "lista", min: 1, max: 4, campos: [{ clave: "importe", titulo: "Importe", tipo: "euros", min: MIN_RECARGA, max: 50_000 }], nuevo: { importe: 3000 }, uno: "recarga", grupo: "En la caja", ayuda: "Los botones que salen al recargar. También se puede teclear otro importe." },
    { clave: "maximo", titulo: "Lo más que puede tener pagado", tipo: "euros", min: 1000, max: 50_000, grupo: "Seguridad", ayuda: "Es dinero que les debes hasta que lo gasten. El regalo va aparte." },
    { clave: "pin", titulo: "Pedir el PIN en pagos de más de", tipo: "euros", min: 0, max: 50_000, grupo: "Seguridad", ayuda: "El cliente lo ve en la información de su tarjeta. Así nadie paga con una foto de su código. 0 es no pedirlo nunca." },
    { clave: "soloDueno", titulo: "Solo el dueño recarga", tipo: "interruptor", grupo: "Seguridad", ayuda: "La caja cobra con la tarjeta, pero las recargas se hacen desde tu cuenta." },
  ],
  frase: (c) => `Recarga tu tarjeta en la caja y paga con ella.${c.extra ? ` Desde ${euros(c.desde)}, te llevas un ${c.extra} % más.` : ""} Tu saldo no caduca y se gasta solo aquí.`,

  inicial: () => limpio(null),
  alDia: (e) => limpio(e),

  acciones: {
    cobrar: {
      titulo: "Cobrar de su saldo", icono: "cartera", papel: "principal", visita: true,
      entrada: { tipo: "euros", etiqueta: "Importe de la compra", rapidos: [], min: 1, max: 100_000 },
      cuando: (e) => total(e) > 0,
      pin: (e, c, v) => c.pin > 0 && Math.min(v || 0, total(e)) > c.pin,
      previa(e, c, v) {
        if (!v) return "";
        const usa = Math.min(v, total(e));
        return v > usa ? `Usa ${euros(usa)} y cobra ${euros(v - usa)} aparte` : `Pagado con su saldo: le quedan ${euros(total(e) - usa)}`;
      },
      aplicar(e, c, v) {
        const usa = Math.min(v, total(e)), aparte = v - usa;
        if (!usa) return no("No tiene saldo. Recárgale primero.");
        const deLoPagado = Math.min(usa, e.pagado), deRegalo = usa - deLoPagado;
        const estado = { ...e, pagado: e.pagado - deLoPagado, regalado: e.regalado - deRegalo, pago: usa, pagoRegalo: deRegalo };
        return {
          estado,
          mensaje: `${aparte ? `Cobra ${euros(aparte)} aparte. Ha usado ${euros(usa)} de su saldo.` : "Pagado con su saldo: no cobres nada."} ${queda(total(estado))}${total(estado) < POCO ? " Ofrécele recargar." : ""}`,
          evento: `Pagó ${euros(usa)} con su saldo${aparte ? ` en una compra de ${euros(v)}` : ""}`,
          movimiento: movimiento("pago", { centimos: -usa }),
        };
      },
    },
    recargar: {
      titulo: "Recargar", icono: "mas", papel: "secundaria", visita: true,
      entrada(e, c) {
        const max = Math.max(MIN_RECARGA, hueco(e, c));
        return { tipo: "euros", etiqueta: max < c.maximo ? `Cuánto recarga (hasta ${euros(max)})` : "Cuánto recarga", rapidos: c.recargas.map((r) => r.importe).filter((v) => v <= max), min: MIN_RECARGA, max };
      },
      soloDueno: (c) => c.soloDueno,
      cuando: (e, c) => hueco(e, c) >= MIN_RECARGA || `Ya tiene el máximo: ${euros(c.maximo)}`,
      previa: (e, c, v) => (!v ? "" : extraDe(v, c) ? `Cobra ${euros(v)} y se le suman ${euros(v + extraDe(v, c))}` : `Cobra ${euros(v)}`),
      aplicar(e, c, v) {
        if (v > hueco(e, c)) return no(`Puede tener hasta ${euros(c.maximo)}: recárgale ${euros(hueco(e, c))} como mucho`);
        const extra = extraDe(v, c);
        const estado = { ...e, pagado: e.pagado + v, regalado: e.regalado + extra, recarga: v, extra };
        return {
          estado,
          mensaje: `Cobra ${euros(v)}.${extra ? ` Se lleva ${euros(extra)} de regalo.` : ""} Tiene ${euros(total(estado))}.`,
          evento: `Recarga de ${euros(v)}${extra ? ` y ${euros(extra)} de regalo` : ""}`,
          movimiento: movimiento("recarga", { centimos: v + extra, cobrado: v }),
        };
      },
    },
    devolver: {
      titulo: "Devolver un pago", icono: "volver", papel: "correccion", visita: false,
      // Solo hasta lo del último pago: más que eso sería dar saldo sin cobrarlo.
      entrada: (e) => ({ tipo: "euros", etiqueta: "Cuánto vuelve a su saldo", rapidos: e.pago ? [e.pago] : [], min: 1, max: Math.max(1, e.pago) }),
      cuando: (e) => e.pago > 0,
      previa: (e, c, v) => (v ? `Vuelve a tener ${euros(total(e) + v)}` : ""),
      aplicar(e, c, v) {
        if (v > e.pago) return no(`Su último pago fue de ${euros(e.pago)}`);
        // Al revés que al gastar: primero lo que salió del regalo, como si hubiera pagado menos.
        const deRegalo = Math.min(v, e.pagoRegalo);
        const estado = { ...e, pagado: e.pagado + v - deRegalo, regalado: e.regalado + deRegalo, pago: e.pago - v, pagoRegalo: e.pagoRegalo - deRegalo };
        return {
          estado,
          mensaje: `${euros(v)} vuelven a su saldo: no le des dinero. Tiene ${euros(total(estado))}.`,
          evento: `Corrección: ${euros(v)} de su último pago vuelven a su saldo`,
          movimiento: movimiento("ajuste", { centimos: v }),
        };
      },
    },
    corregir: {
      titulo: "Corregir la recarga", icono: "menos", papel: "correccion", visita: false,
      entrada: (e) => ({ tipo: "euros", etiqueta: "Cuánto se recargó de más", rapidos: corregible(e) ? [corregible(e)] : [], min: 1, max: Math.max(1, corregible(e)) }),
      soloDueno: (c) => c.soloDueno,
      cuando: (e) => corregible(e) > 0,
      previa: (e, c, v) => (v ? `La recarga queda en ${euros(e.recarga - v)}` : ""),
      aplicar(e, c, v) {
        if (v > corregible(e)) return no(`De esa recarga solo quedan ${euros(corregible(e))} sin gastar`);
        const recarga = e.recarga - v, extra = Math.min(e.extra, extraDe(recarga, c)), regalo = Math.min(e.regalado, e.extra - extra);
        const estado = { ...e, pagado: e.pagado - v, regalado: e.regalado - regalo, recarga, extra };
        return {
          estado,
          mensaje: `La recarga queda en ${euros(recarga)}. Si cobraste de más, devuélvele ${euros(v)}. ${queda(total(estado))}`,
          evento: `Corrección: ${euros(v)} menos en su última recarga${regalo ? ` y ${euros(regalo)} menos de regalo` : ""}`,
          movimiento: movimiento("ajuste", { centimos: -(v + regalo), cobrado: -v }),
        };
      },
    },
    reembolsar: {
      titulo: (e) => `Devolverle ${euros(e.pagado)}`, icono: "deshacer", papel: "correccion", visita: false, entrada: null,
      // Sale dinero de la caja y la tarjeta se vacía: lo hace siempre el dueño. Sin PIN: quien ya
      // no tiene la tarjeta en el móvil no podría leerlo, y él ve a quién se lo da.
      soloDueno: () => true,
      cuando: (e) => e.pagado > 0,
      previa: (e) => `Le das ${euros(e.pagado)} y su saldo queda a cero${e.regalado ? ". El regalo no se devuelve" : ""}`,
      aplicar(e) {
        if (!e.pagado) return no("No le queda dinero suyo por devolver");
        return {
          // Sin última recarga ni último pago: nada de esto se puede devolver otra vez.
          estado: limpio(null),
          mensaje: `Dale ${euros(e.pagado)}. Su saldo queda a cero.`,
          evento: `Devueltos ${euros(e.pagado)} de su saldo`,
          movimiento: movimiento("ajuste", { centimos: -total(e), cobrado: -e.pagado }),
        };
      },
    },
  },

  fusionar(a, b) {
    // Para corregir vale lo último de la tarjeta nueva; si está sin estrenar, lo de la vieja.
    const r = b.recarga ? b : a, p = b.pago ? b : a;
    return { pagado: a.pagado + b.pagado, regalado: a.regalado + b.regalado, recarga: r.recarga, extra: r.extra, pago: p.pago, pagoRegalo: p.pagoRegalo };
  },

  campos(e, c) {
    const saldo = euros(total(e), { siempre: true });
    return {
      cabecera: { label: "SALDO", value: saldo },
      principales: [
        // Suena con cada pago y cada recarga: si alguien gasta con una foto, el cliente se entera.
        { key: "saldo", label: "TU SALDO", value: saldo, changeMessage: "Tu saldo ahora es %@" },
        ...(e.pago ? [{ key: "ultimo", label: "ÚLTIMO PAGO", value: euros(e.pago, { siempre: true }) }] : []),
      ],
      pie: { label: "CÓMO SE USA", value: poco(e) ? oferta(c) : "Paga con esta tarjeta en la caja" },
      reverso: [
        { key: "pagado", label: "Pagado por ti", value: euros(e.pagado, { siempre: true }) },
        ...(e.regalado ? [{ key: "regalado", label: "De regalo", value: `${euros(e.regalado, { siempre: true })}. Se gasta después de lo tuyo.` }] : []),
        ...(c.extra ? [{ key: "oferta", label: "Al recargar", value: oferta(c) }] : []),
      ],
    };
  },

  vista(e, c) {
    const saldo = total(e), llena = e.recarga + e.extra || c.recargas.at(-1).importe;
    return {
      etiqueta: "TU SALDO",
      titular: cifraEuros(saldo, { siempre: true }), unidad: "€",
      detalle: poco(e) ? oferta(c) : e.regalado ? `Con ${euros(e.regalado)} de regalo de la casa` : "Paga con esta tarjeta en la caja",
      // Como una batería: cuánto queda de la última recarga.
      progreso: Math.min(1, saldo / llena),
      meta: null, marcas: null, piezas: null, nivel: null,
      estado: saldo ? "activa" : e.pago ? "gastada" : "nueva",
      ocasion: null,
    };
  },

  detalle: (e, c) => [
    {
      titulo: "Tu saldo",
      filas: [
        { titulo: "Disponible", valor: euros(total(e), { siempre: true }) },
        ...(e.regalado ? [{ titulo: "Pagado por ti", valor: euros(e.pagado, { siempre: true }) }, { titulo: "De regalo", valor: euros(e.regalado, { siempre: true }), detalle: "Se gasta después de lo tuyo" }] : []),
        ...(e.pago ? [{ titulo: "Último pago", valor: euros(e.pago, { siempre: true }) }] : []),
      ],
    },
    { titulo: "Si recargas", filas: c.recargas.map(({ importe }) => ({ titulo: euros(importe), valor: `Tienes ${euros(importe + extraDe(importe, c))}` })) },
  ],

  debe: (e) => ({ centimos: total(limpio(e)), unidades: 0 }),
  crm: (e) => ({ listo: total(e) > 0, cerca: total(e) > 0 && poco(e), frase: total(e) ? `${euros(total(e))} de saldo` : "Sin saldo" }),
  cifras(estados, c, ctx, movimientos) {
    const suma = (k) => estados.reduce((s, e) => s + e[k], 0), pagado = suma("pagado"), regalado = suma("regalado");
    // `cobrado` ya lleva las correcciones y lo deshecho en negativo: la suma es lo que entró.
    const cobrado = movimientos.filter((m) => m.tipo === "saldo").reduce((s, m) => s + m.cobrado, 0);
    const conSaldo = estados.filter((e) => total(e) > 0).length;
    return [
      { titulo: "Por gastar", valor: euros(pagado + regalado), detalle: regalado ? `${euros(pagado)} los han pagado tus clientes y ${euros(regalado)} son regalo tuyo` : "lo han pagado tus clientes y aún no lo han gastado" },
      { titulo: "Cobrado en recargas", valor: euros(cobrado), detalle: "en los últimos 120 días" },
      { titulo: "Tarjetas con saldo", valor: String(conSaldo), detalle: `de ${estados.length}` },
    ];
  },

  ejemplos(c) {
    const extra = extraDe(5000, c), resto = Math.min(200, extraDe(2000, c));
    return [
      { nombre: "Con saldo", estado: { pagado: 3360, regalado: extra, recarga: 5000, extra, pago: 340, pagoRegalo: 0 } },
      { nombre: "Casi vacía", estado: { pagado: 210 - resto, regalado: resto, recarga: 2000, extra: resto, pago: 480, pagoRegalo: 0 } },
      { nombre: "Recién sacada", estado: limpio(null) },
    ];
  },
};
