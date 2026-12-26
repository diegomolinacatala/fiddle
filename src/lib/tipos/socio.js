import { euros, cifraEuros, entero, uno, cadena, plural, numero, no, movimiento, hoyDe, sumarDias, sumarMeses, diasEntre, fechaCorta, esDia } from "./contrato";
import { relojLocal, aHora, horaCorta } from "../horario";

// ============================================================================
// SOCIO — paga la cuota del mes en la caja y cada día (o cada mes) tiene lo suyo
// ----------------------------------------------------------------------------
// No hay cobro automático: se paga un mes, vale hasta esa fecha y, si no renueva, se queda en
// pausa. Así no hay ni tarjeta guardada ni renovaciones que avisar con quince días.
// Nunca es «ilimitado»: hay un tope al día que no se puede quitar. Es lo que evita que un
// carné sirva para toda la oficina.
//
// Lo de cada mes va por el mes PAGADO, no por el del calendario: quien paga el 21 tiene lo
// suyo hasta el 21. `ciclo` es el último día del mes pagado en el que está (con varios meses
// pagados, no es `hasta`) y `ancla`, el día en que vence: 31-ene, 28-feb, 31-mar.
// ============================================================================

const MAX_MESES = 12; // más de un año pagado de golpe es un dedo que se fue
const DIAS_AVISO = 3; // desde aquí, la tarjeta y la caja ofrecen renovar

const limpio = (e) => {
  const hasta = esDia(e?.hasta) ? e.hasta : null;
  return {
    hasta,
    ancla: hasta ? entero(e?.ancla, Number(hasta.slice(8)), 1, 31) : null,
    ciclo: hasta ? (esDia(e?.ciclo) && e.ciclo < hasta ? e.ciclo : hasta) : null,
    // Los meses seguidos pagados y los de siempre: para saber qué queda al quitar uno.
    meses: hasta ? entero(e?.meses, 1, 0) : 0,
    total: entero(e?.total, 0, 0),
    desde: esDia(e?.desde) ? e.desde : null,
    // Lo que se le cobró la última vez, y por cada mes pagado: si la cuota sube, al quitar un mes se
    // devuelve lo que costó ESE.
    cuota: entero(e?.cuota, 0, 0),
    cuotas: hasta && Array.isArray(e?.cuotas) ? e.cuotas.map((n) => entero(n, 0, 0)).slice(-24) : [],
    usadosMes: entero(e?.usadosMes, 0, 0),
    // Lo de HOY: el día, cuántos y a qué hora fue el último (minutos), que zanja el «hoy no he venido».
    dia: esDia(e?.dia) ? e.dia : null,
    usadosDia: entero(e?.usadosDia, 0, 0),
    hora: Number.isInteger(e?.hora) ? e.hora : null,
  };
};

/** El mismo vencimiento `n` meses después (o antes), sin perder el día 31 por el camino. */
const mover = (dia, ancla, n) => sumarMeses(`${dia.slice(0, 8)}${String(ancla).padStart(2, "0")}`, n);
const activo = (e, ctx) => Boolean(e.hasta) && e.hasta >= hoyDe(ctx);
const dias = (e, ctx) => diasEntre(hoyDe(ctx), e.hasta);
const alDiaVeces = (c) => (c.cada === "dia" ? c.porDia : c.porMes);
/** Cuántos le quedan: hoy, o de su mes pagado. */
const quedan = (e, c) => Math.max(0, alDiaVeces(c) - (c.cada === "dia" ? e.usadosDia : e.usadosMes));
/** En lo que va por meses, tampoco dos el mismo día: el carné es de una persona. */
const yaHoy = (e, c) => c.cada === "mes" && e.usadosDia > 0;

/** Días de más (vacaciones de la tienda, dos tarjetas pagadas): se corre el vencimiento entero. */
function alargar(e, n) {
  if (n <= 0) return e;
  const [a, b] = [e.ciclo, e.hasta].map((d) => { const [ano, mes] = d.split("-").map(Number); return ano * 12 + mes; });
  const hasta = sumarDias(e.hasta, n), ancla = Number(hasta.slice(8));
  // El mes en curso se vuelve a contar desde el final: si no, se colaría uno de pocos días con su cupo entero.
  return { ...e, hasta, ancla, ciclo: mover(hasta, ancla, a - b) };
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** «1 café al día», «corte, 2 al mes»: así no hace falta pedirle al dueño el plural. */
const incluye = (c) => { const n = alDiaVeces(c), cada = c.cada === "dia" ? "al día" : "al mes"; return n === 1 ? `1 ${c.cosa} ${cada}` : `${c.cosa}, ${n} ${cada}`; };
const alMes = (c) => `${euros(c.cuota)} al mes`;
const quedanDias = (n) => (n <= 0 ? "Último día" : n === 1 ? "Queda 1 día" : `Quedan ${n} días`);
const aviso = (e, ctx) => { const n = dias(e, ctx); return n > DIAS_AVISO ? "" : n <= 0 ? " Hoy es su último día: ofrécele renovar." : ` Le ${n === 1 ? "queda 1 día" : `quedan ${n} días`}: ofrécele renovar.`; };
/** Cuándo vuelve a tener, si le queda otro mes pagado. */
const vuelve = (e) => (e.ciclo < e.hasta ? sumarDias(e.ciclo, 1) : null);

export default {
  clave: "socio",
  nombre: "Socio",
  lema: "Una cuota al mes y vienen a aprovecharla",
  icono: "credencial",
  dinero: false,
  prepago: true,
  idealPara: ["Peluquerías y barberías", "Cafeterías con gente de oficina", "Gimnasios y estudios"],
  diseno: "credencial",

  partida: { cosa: "café", cada: "dia", porDia: 1, porMes: 2, cuota: 2500, ventaja: "", soloDueno: false },
  sectores: {
    hosteleria: {},
    belleza: { cosa: "corte", cada: "mes", porMes: 2 },
    comercio: { cosa: "regalo", cada: "mes", porMes: 1, cuota: 1000, ventaja: "10 % en toda la tienda" },
  },
  normalizar: (c) => ({
    cosa: cadena(c?.cosa, "café", 20),
    cada: uno(c?.cada, ["dia", "mes"], "dia"),
    porDia: entero(c?.porDia, 1, 1, 3),
    porMes: entero(c?.porMes, 2, 1, 20),
    cuota: entero(c?.cuota, 2500, 100, 50_000),
    ventaja: cadena(c?.ventaja, "", 30),
    soloDueno: c?.soloDueno === true,
  }),
  ajustes: [
    { clave: "cosa", titulo: "Qué incluye", tipo: "texto", max: 20, grupo: "Lo que tiene el socio", ayuda: "En singular: café, corte, clase." },
    { clave: "cada", titulo: "Cada cuánto", tipo: "opciones", opciones: [{ valor: "dia", titulo: "Cada día" }, { valor: "mes", titulo: "Cada mes" }], grupo: "Lo que tiene el socio" },
    { clave: "porDia", titulo: "Cuántos al día", tipo: "numero", min: 1, max: 3, paso: 1, grupo: "Lo que tiene el socio", si: (c) => c.cada === "dia", ayuda: "Con uno basta. No se puede poner sin límite: siempre hay quien reparte los suyos." },
    { clave: "porMes", titulo: "Cuántos al mes", tipo: "numero", min: 1, max: 20, paso: 1, grupo: "Lo que tiene el socio", si: (c) => c.cada === "mes", ayuda: "Como mucho uno al día, para que nadie preste su tarjeta." },
    { clave: "ventaja", titulo: "Otra ventaja", tipo: "texto", max: 30, grupo: "Lo que tiene el socio", ayuda: "Por ejemplo: 10 % en lo demás. Se la recordamos a quien atiende. Vacío es sin más." },
    { clave: "cuota", titulo: "Cuota al mes", tipo: "euros", min: 100, max: 50_000, grupo: "La cuota", ayuda: "Para un café al día, lo que cuestan unos 15. Para dos cortes al mes, algo menos que los dos sueltos." },
    { clave: "soloDueno", titulo: "Solo el dueño cobra la cuota", tipo: "interruptor", grupo: "La cuota" },
  ],
  frase: (c) => `Hazte socio por ${alMes(c)}: ${incluye(c)}${c.ventaja ? ` y además ${c.ventaja}` : ""}. Se paga en la tienda y nunca se cobra sola: si un mes no renuevas, tu tarjeta te espera.`,

  inicial: () => limpio(null),
  alDia(e, c, ctx) {
    const s = limpio(e), hoy = hoyDe(ctx);
    if (s.dia !== hoy || !s.usadosDia) Object.assign(s, { dia: null, usadosDia: 0, hora: null });
    // Empezó otro de sus meses pagados: lo de cada mes vuelve a estar entero.
    while (s.ciclo && s.ciclo < hoy && s.ciclo < s.hasta) {
      const sigue = mover(s.ciclo, s.ancla, 1);
      Object.assign(s, { ciclo: sigue < s.hasta ? sigue : s.hasta, usadosMes: 0 });
    }
    return s;
  },

  acciones: {
    usar: {
      titulo: (e, c) => (c.cada === "dia" ? `Usar su ${c.cosa} de hoy` : `Usar 1 ${c.cosa}`), icono: "check", papel: "principal", visita: true,
      entrada: null,
      cuando(e, c, ctx) {
        if (!activo(e, ctx)) return false;
        const hora = e.hora === null ? "" : `, a las ${horaCorta(aHora(e.hora))}`;
        if (c.cada === "dia") return quedan(e, c) > 0 || `Ya ha usado lo de hoy${hora}`;
        if (quedan(e, c) <= 0) return `Este mes ya ha usado ${c.porMes} de ${c.porMes}${vuelve(e) ? `. Tiene más desde el ${fechaCorta(vuelve(e))}` : ""}`;
        return yaHoy(e, c) ? `Hoy ya ha usado uno${hora}. Como mucho, uno al día` : true;
      },
      previa(e, c) {
        const n = quedan(e, c) - 1;
        if (c.cada === "dia" && c.porDia === 1) return "Entra en su cuota: no cobres nada";
        return `Entra en su cuota. ${n ? `Le ${n === 1 ? "queda" : "quedan"} ${n} más` : "Es lo último que le queda"} ${c.cada === "dia" ? "hoy" : "este mes"}`;
      },
      aplicar(e, c, _v, ctx) {
        if (!activo(e, ctx)) return no("Su mes de socio ha terminado: ofrécele renovar");
        if (quedan(e, c) <= 0 || yaHoy(e, c)) return no(c.cada === "dia" || yaHoy(e, c) ? "Ya ha usado lo de hoy" : "Ya ha usado lo de este mes");
        const estado = { ...e, usadosMes: e.usadosMes + 1, usadosDia: e.usadosDia + 1, dia: hoyDe(ctx), hora: relojLocal(ctx.ahora, ctx.zona).minutos };
        const n = quedan(estado, c), donde = c.cada === "dia" ? "Hoy" : "Este mes";
        const resto = n ? ` ${donde} le ${n === 1 ? "queda" : "quedan"} ${n} más.` : c.cada === "mes" ? " Ya ha usado todo lo de este mes." : dias(e, ctx) > 0 ? " Mañana puede repetir." : "";
        return {
          estado,
          mensaje: `No cobres su ${c.cosa}: entra en su cuota.${resto}${c.ventaja ? ` Recuerda: ${c.ventaja}.` : ""}${aviso(e, ctx)}`,
          evento: `${cap(c.cosa)} de socio (${c.cada === "dia" ? estado.usadosDia : estado.usadosMes} de ${alDiaVeces(c)} ${c.cada === "dia" ? "hoy" : "este mes"})`,
        };
      },
    },
    // Dos acciones con el mismo cobro: a quien no es socio es LO que hay que hacer (el botón
    // grande); a quien ya lo es, un botón pequeño al lado de usar lo suyo.
    activar: {
      titulo: (e, c) => `${e.hasta ? "Renovar un mes" : "Hacer socio"}: ${euros(c.cuota)}`, icono: "credencial", papel: "principal", visita: true,
      entrada: null,
      soloDueno: (c) => c.soloDueno,
      cuando: (e, _c, ctx) => !activo(e, ctx),
      previa: (e, c, _v, ctx) => `Cobra ${euros(c.cuota)}. Será socio hasta el ${fechaCorta(sumarMeses(hoyDe(ctx), 1))}`,
      aplicar(e, c, _v, ctx) {
        if (activo(e, ctx)) return no("Ya es socio: usa «Renovar un mes»");
        const hoy = hoyDe(ctx), hasta = sumarMeses(hoy, 1);
        return {
          estado: { ...e, hasta, ancla: Number(hoy.slice(8)), ciclo: hasta, meses: 1, total: e.total + 1, desde: e.desde ?? hoy, cuota: c.cuota, cuotas: [c.cuota], usadosMes: 0 },
          mensaje: `Cobra ${euros(c.cuota)}. Es socio hasta el ${fechaCorta(hasta)}: ya puede usar su ${c.cosa}.`,
          evento: `${e.total ? "Vuelve a ser socio" : "Se hace socio"}: ${euros(c.cuota)}, hasta el ${fechaCorta(hasta, { ano: true })}`,
          movimiento: movimiento("cuota", { cobrado: c.cuota, unidades: 1 }),
        };
      },
    },
    renovar: {
      titulo: (e, c) => `Renovar un mes: ${euros(c.cuota)}`, icono: "cartera", papel: "secundaria", visita: true,
      entrada: null,
      soloDueno: (c) => c.soloDueno,
      cuando(e, _c, ctx) {
        if (!activo(e, ctx)) return false;
        return mover(e.hasta, e.ancla, 1) <= sumarMeses(hoyDe(ctx), MAX_MESES) || `Ya lo tiene pagado hasta el ${fechaCorta(e.hasta, { ano: true })}`;
      },
      previa: (e, c) => `Cobra ${euros(c.cuota)}. Será socio hasta el ${fechaCorta(mover(e.hasta, e.ancla, 1))}, sin perder los días que le quedan`,
      aplicar(e, c, _v, ctx) {
        if (!activo(e, ctx)) return no("Su mes de socio ha terminado: actívalo de nuevo");
        const hasta = mover(e.hasta, e.ancla, 1);
        if (hasta > sumarMeses(hoyDe(ctx), MAX_MESES)) return no("Ya tiene un año pagado");
        return {
          estado: { ...e, hasta, meses: e.meses + 1, total: e.total + 1, cuota: c.cuota, cuotas: [...e.cuotas, c.cuota].slice(-24) },
          mensaje: `Cobra ${euros(c.cuota)}. Es socio hasta el ${fechaCorta(hasta)}.`,
          evento: `Cuota de socio: ${euros(c.cuota)}, hasta el ${fechaCorta(hasta, { ano: true })}`,
          movimiento: movimiento("cuota", { cobrado: c.cuota, unidades: 1 }),
        };
      },
    },
    devolver: {
      titulo: "Quitar el último uso", icono: "deshacer", papel: "correccion", visita: false,
      entrada: null,
      cuando: (e, c, ctx) => activo(e, ctx) && (c.cada === "dia" ? e.usadosDia : e.usadosMes) > 0,
      aplicar(e, c, _v, ctx) {
        if (!activo(e, ctx) || !(c.cada === "dia" ? e.usadosDia : e.usadosMes)) return no("No hay ningún uso que quitar");
        const usadosDia = Math.max(0, e.usadosDia - 1);
        const estado = { ...e, usadosMes: Math.max(0, e.usadosMes - 1), usadosDia, dia: usadosDia ? e.dia : null, hora: usadosDia ? e.hora : null };
        const n = quedan(estado, c);
        return {
          estado,
          mensaje: `Quitado. ${c.cada === "dia" ? "Hoy" : "Este mes"} vuelve a tener ${n === 1 ? `1 ${c.cosa}` : `${n} usos`}.`,
          evento: `Corrección: un uso menos (${c.cosa})`,
        };
      },
    },
    quitar: {
      titulo: "Quitar un mes", icono: "menos", papel: "correccion", visita: false,
      entrada: null,
      soloDueno: (c) => c.soloDueno,
      cuando: (e, _c, ctx) => activo(e, ctx) && e.meses > 0,
      previa(e, _c, _v, ctx) { const hasta = e.meses > 1 ? mover(e.hasta, e.ancla, -1) : ""; return hasta >= hoyDe(ctx) ? `Se queda hasta el ${fechaCorta(hasta)}` : "Deja de ser socio"; },
      aplicar(e, _c, _v, ctx) {
        if (!activo(e, ctx) || !e.meses) return no("No tiene ningún mes que quitar");
        const total = Math.max(0, e.total - 1), hasta = e.meses > 1 ? mover(e.hasta, e.ancla, -1) : null;
        const sigue = hasta && hasta >= hoyDe(ctx), pagada = e.cuotas.at(-1) ?? e.cuota;
        return {
          // Lo que haya usado hoy se queda: quitar el mes y volver a cobrarlo no da otro café.
          estado: limpio({ ...e, hasta, meses: e.meses - 1, cuotas: e.cuotas.slice(0, -1), total, desde: total ? e.desde : null }),
          mensaje: `Quitado un mes: devuelve ${euros(pagada)} si se los cobraste. ${sigue ? `Es socio hasta el ${fechaCorta(hasta)}` : "Ahora no es socio"}.`,
          evento: `Corrección: un mes de socio menos (${euros(pagada)})`,
          movimiento: movimiento("ajuste", { cobrado: -pagada, unidades: -1 }),
        };
      },
    },
    // Cerrar por vacaciones o que haya estado malo: lo decide el dueño, que es quien lo regala.
    alargar: {
      titulo: "Regalar días", icono: "reloj", papel: "correccion", visita: false,
      entrada: { tipo: "cantidad", etiqueta: "Cuántos días", min: 1, max: 31, inicial: 7 },
      soloDueno: () => true,
      cuando: (e, _c, ctx) => activo(e, ctx),
      previa: (e, _c, v) => (v ? `Será socio hasta el ${fechaCorta(sumarDias(e.hasta, v))}` : ""),
      aplicar(e, _c, v, ctx) {
        if (!activo(e, ctx)) return no("Su mes de socio ha terminado");
        const estado = alargar(e, v);
        return { estado, mensaje: `Regalados ${plural(v, "día", "días")}: es socio hasta el ${fechaCorta(estado.hasta)}.`, evento: `${plural(v, "día", "días")} de socio de regalo, hasta el ${fechaCorta(estado.hasta, { ano: true })}` };
      },
    },
  },

  fusionar(a, b, _c, ctx) {
    const [vale, otra] = (a.hasta ?? "") > (b.hasta ?? "") ? [a, b] : [b, a];
    // Las dos pagadas: los días de la otra se suman, que también son suyos.
    const dos = activo(vale, ctx) && activo(otra, ctx);
    return {
      ...(dos ? alargar(vale, dias(otra, ctx)) : vale),
      meses: vale.meses + (dos ? otra.meses : 0),
      cuotas: dos ? [...otra.cuotas, ...vale.cuotas].slice(-24) : vale.cuotas,
      usadosMes: vale.usadosMes + (dos ? otra.usadosMes : 0),
      total: a.total + b.total, desde: [a.desde, b.desde].filter(Boolean).sort()[0] ?? null,
      // Lo usado hoy con cualquiera de las dos cuenta: cambiar de móvil no da otro café.
      dia: a.dia ?? b.dia, usadosDia: a.usadosDia + b.usadosDia, hora: a.hora === null && b.hora === null ? null : Math.max(a.hora ?? 0, b.hora ?? 0),
    };
  },

  campos(e, c, ctx) {
    const es = activo(e, ctx), n = quedan(e, c), uno1 = `1 ${c.cosa}`, trae = incluye(c);
    const hay = n === 0 ? "Ya usado" : n > 1 ? `Quedan ${n}` : uno1.length <= 15 ? uno1 : "Queda 1";
    // `hasta` está siempre y es el que suena: al hacerse socio y al renovar. Que se acabe el mes no
    // lo cambia, así que no suena.
    const hasta = (label, value, changeMessage) => ({ key: "hasta", label, value, changeMessage });
    return {
      cabecera: e.hasta ? { label: "SOCIO", value: es ? "Activo" : "En pausa" } : { label: "CUOTA", value: euros(c.cuota) },
      principales: es
        ? [{ key: "hoy", label: c.cada === "dia" ? "HOY" : "ESTE MES", value: hay }, hasta("HASTA EL", fechaCorta(e.hasta), "Eres socio hasta el %@")]
        : e.hasta
          ? [{ key: "hoy", label: "TU CUOTA", value: alMes(c) }, hasta("SOCIO HASTA", fechaCorta(e.hasta), "Has sido socio hasta el %@")]
          : [...(trae.length <= 15 ? [{ key: "hoy", label: "INCLUYE", value: cap(trae) }] : []), hasta("TU CARNÉ", "Sin activar", "Tu carné: %@")],
      pie: {
        label: es ? "TU MES" : "EN LA CAJA",
        value: es ? `${quedanDias(dias(e, ctx))}${dias(e, ctx) <= DIAS_AVISO ? ". Renueva en la caja" : ""}` : e.hasta ? "Renueva cuando quieras" : `Hazte socio por ${alMes(c)}`,
      },
      reverso: [
        { key: "incluye", label: "Qué incluye", value: `${cap(trae)}${c.ventaja ? `. Y además: ${c.ventaja}` : ""}` },
        { key: "cuota", label: "La cuota", value: `${alMes(c)}. Se paga en la tienda y nunca se cobra sola.` },
        ...(es ? [{ key: "vale", label: "Pagado hasta", value: fechaCorta(e.hasta, { ano: true }) }] : []),
        ...(e.desde ? [{ key: "desde", label: "Socio desde", value: fechaCorta(e.desde, { ano: true }) }] : []),
      ],
    };
  },

  vista(e, c, ctx) {
    const es = activo(e, ctx), n = quedan(e, c), d = es ? dias(e, ctx) : 0;
    const nada = { meta: null, marcas: null, nivel: null, ocasion: null };
    if (!e.hasta) {
      return { ...nada, etiqueta: "HAZTE SOCIO", titular: cifraEuros(c.cuota), unidad: "€ al mes", detalle: `Incluye ${incluye(c)}`, progreso: 0, estado: "nueva",
        // Vacías, no null: con null, un diseño que las dibuja no valía y la tarjeta nueva salía con otro.
        piezas: { llenas: 0, total: c.cada === "mes" ? c.porMes : 24, dibujos: null, nombres: null, hechas: null } };
    }
    const largo = `${cap(c.cosa)}: te quedan ${n} este mes`;
    const detalle = !es ? "Renueva y sigue donde estabas"
      : c.cada === "dia" ? (n === 1 ? `Tu ${c.cosa} de hoy te espera` : n ? `${cap(c.cosa)}: te quedan ${n} hoy` : d ? "Hasta mañana: lo de hoy ya está" : "Lo de hoy ya está")
      : n === 1 ? `Te queda 1 ${c.cosa} este mes` : n ? (largo.length <= 40 ? largo : `Te quedan ${n} este mes`) : vuelve(e) ? `Lo de este mes ya está. Más el ${fechaCorta(vuelve(e))}` : "Lo de este mes ya está";
    return {
      ...nada, etiqueta: "SOCIO", titular: es ? "Activo" : "Pausa", unidad: null, detalle,
      progreso: Math.min(1, d / 30),
      meta: es ? { nombre: "Renovar", falta: quedanDias(d) } : null,
      // Por meses se cuentan los que le quedan; por días, los días que le quedan de carné.
      piezas: { ...(c.cada === "mes" ? { llenas: es ? n : 0, total: c.porMes } : { llenas: Math.min(24, d), total: 24 }), dibujos: null, nombres: null, hechas: null },
      estado: es ? "activa" : "caducada",
    };
  },

  detalle(e, c, ctx) {
    const es = activo(e, ctx), n = quedan(e, c), cuando = c.cada === "dia" ? "hoy" : "este mes";
    return [{
      titulo: "Tu carné de socio",
      filas: [
        {
          titulo: cap(c.cosa), valor: `${alDiaVeces(c)} ${c.cada === "dia" ? "al día" : "al mes"}`,
          ...(es ? { detalle: `${n ? `Te ${n === 1 ? "queda" : "quedan"} ${n} ${cuando}` : `Lo de ${cuando} ya está`}${e.hora === null ? "" : `. Usado hoy a las ${horaCorta(aHora(e.hora))}`}`, hecho: n === 0 } : {}),
        },
        ...(c.ventaja ? [{ titulo: "Además", valor: c.ventaja }] : []),
        e.hasta
          ? { titulo: es ? "Socio hasta" : "Fuiste socio hasta", valor: fechaCorta(e.hasta, { ano: true }), ...(es ? { detalle: quedanDias(dias(e, ctx)), progreso: Math.min(1, dias(e, ctx) / 30) } : {}) }
          : { titulo: "Carné", valor: "Sin activar", detalle: "Se activa en la caja" },
        { titulo: "Cuota", valor: alMes(c), detalle: "Se paga en la tienda y nunca se cobra sola" },
        ...(e.desde ? [{ titulo: "Socio desde", valor: fechaCorta(e.desde, { ano: true }), detalle: plural(e.total, "mes pagado", "meses pagados") }] : []),
      ],
    }];
  },

  debe: (e, ctx) => ({ centimos: 0, unidades: activo(limpio(e), ctx) ? 1 : 0 }),
  crm(e, c, ctx) {
    const es = activo(e, ctx), n = es ? quedan(e, c) : 0;
    return {
      // Lo de cada día no se «recoge»: saldrían todos los socios todos los días.
      listo: c.cada === "mes" && n > 0,
      cerca: es && dias(e, ctx) <= DIAS_AVISO,
      frase: es ? `Socio hasta el ${fechaCorta(e.hasta)}${c.cada === "mes" ? `, le ${n === 1 ? "queda" : "quedan"} ${n} de ${c.porMes}` : ""}` : e.hasta ? `En pausa desde el ${fechaCorta(e.hasta)}` : "Aún no es socio",
    };
  },
  cifras(estados, c, ctx, movimientos) {
    const socios = estados.filter((e) => activo(e, ctx));
    const cobrado = movimientos.filter((m) => m.tipo === "socio").reduce((s, m) => s + m.cobrado, 0);
    const media = socios.length ? Math.round((socios.reduce((s, e) => s + e.usadosMes, 0) / socios.length) * 10) / 10 : 0;
    return [
      { titulo: "Socios", valor: String(socios.length), detalle: "con la cuota pagada hoy" },
      { titulo: "Cobrado en cuotas", valor: euros(cobrado), detalle: "en los últimos 120 días" },
      { titulo: "Lo usan", valor: media === 1 ? "1 vez" : `${numero(media)} veces`, detalle: "cada socio, de media, en su mes" },
      { titulo: "Por renovar", valor: String(socios.filter((e) => dias(e, ctx) <= 7).length), detalle: "terminan en los próximos 7 días" },
    ];
  },

  ejemplos(c, ctx) {
    const hoy = hoyDe(ctx);
    const socio = (n, mas = {}) => { const hasta = sumarDias(hoy, n); return { ...limpio({ hasta, meses: 3, total: 3, cuota: c.cuota, desde: sumarMeses(hasta, -3) }), ...mas }; };
    return [
      { nombre: "Al corriente", estado: socio(19, { usadosMes: c.cada === "dia" ? 8 : 0 }) },
      { nombre: "Usado hoy", estado: socio(12, { usadosMes: alDiaVeces(c), usadosDia: c.cada === "dia" ? c.porDia : 1, dia: hoy, hora: 552 }) },
      { nombre: "A punto de terminar", estado: socio(2, { usadosMes: c.cada === "dia" ? 20 : 1 }) },
      { nombre: "En pausa", estado: socio(-6) },
      { nombre: "Recién sacada", estado: limpio(null) },
    ];
  },
};
