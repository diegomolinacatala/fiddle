import { plural, entero, cadena, no, hoyDe, sumarMeses, sumarDias, fechaCorta, esDia, conIds, corto, queQuepa } from "./contrato";

// ============================================================================
// NIVELES — los que más vienen suben de nivel y tienen mejor trato
// ----------------------------------------------------------------------------
// Se sube por visitas, no por gasto: en el mostrador no hay que teclear nada. Cuentan las
// del último año y un nivel dura un año entero desde que se consigue, venga o no. Al
// acabar se vuelve a mirar: si ha seguido viniendo, sigue; si no, baja sin decir nada (en
// el teléfono solo suena subir). Dos niveles por encima del de partida, como mucho: con
// más, ni la caja se sabe las ventajas ni el cliente nota la diferencia.
// ============================================================================

/** Lo que separa dos visitas, como en el CRM (UMBRALES.horasVisita): el café y la vuelta a por pan son una. */
const HORAS_VISITA = 3;
/** El mes de ahora y los doce de antes: así ninguna visita de hace menos de un año se queda fuera. */
const MESES = 13;
/** El nivel de partida no tiene id propio; los de la tienda nunca llevan guion bajo. */
const PRIMERO = "_primero";

const mesDe = (dia) => `${dia.slice(0, 7)}-01`;
const mesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const total = (e) => e.visitas.reduce((s, n) => s + n, 0);
/** De menos a más visitas, los haya escrito como los haya escrito el dueño. */
const escalera = (c) => [...c.niveles].sort((a, b) => a.visitas - b.visitas);
/** En qué peldaño está: 0 es el de partida. */
const peldano = (e, c) => escalera(c).findIndex((n) => n.id === e.nivel) + 1;
/** El peldaño que le toca por sus visitas. */
const porVisitas = (e, c) => c.niveles.filter((n) => total(e) >= n.visitas).length;
const nivelDe = (e, c) => escalera(c)[peldano(e, c) - 1] ?? null;
const siguiente = (e, c) => escalera(c)[peldano(e, c)] ?? null;
const nombreDe = (e, c) => nivelDe(e, c)?.nombre ?? c.base;
const hasta = (e) => sumarMeses(e.desde, 12);
const mensual = (n) => (n.regalo ? `${n.regalo} al mes` : null);
const ventajas = (n) => [n.ventaja, mensual(n)].filter(Boolean).join(" · ");
const faltan = (n, quien = "Te") => `${quien} ${n === 1 ? "falta" : "faltan"} ${plural(n, "visita", "visitas")}`;
const leFaltan = (e, c) => siguiente(e, c).visitas - total(e);
/** Le queda la última quinta parte del escalón (o dos visitas, si el escalón es corto). */
const cerca = (e, c) => { const s = siguiente(e, c); return Boolean(s) && leFaltan(e, c) <= Math.max(2, (s.visitas - (nivelDe(e, c)?.visitas ?? 0)) * 0.2); };
const conRegalo = (e, c) => Boolean(nivelDe(e, c)?.regalo) && e.regalo !== e.mes;

const limpio = (e, ctx) => ({
  mes: esDia(e?.mes) ? mesDe(e.mes) : mesDe(hoyDe(ctx)),
  visitas: Array.from({ length: MESES }, (_, i) => entero(e?.visitas?.[i], 0, 0, 999)),
  nivel: typeof e?.nivel === "string" ? e.nivel : null,
  desde: esDia(e?.desde) ? e.desde : null,
  baja: e?.baja ? 1 : 0, // el último cambio fue a menos: ese no suena en el teléfono
  ultima: entero(e?.ultima, 0, 0),
  regalo: esDia(e?.regalo) ? e.regalo : null, // el mes en que ya se llevó su regalo
});

/** Corre la cuenta de visitas hasta el mes de ese día. */
function avanzar(e, dia) {
  const pasan = mesesEntre(e.mes, dia);
  return pasan > 0 ? { ...e, mes: mesDe(dia), visitas: [...Array(Math.min(pasan, MESES)).fill(0), ...e.visitas].slice(0, MESES) } : e;
}

function alDia(e, c, ctx) {
  const hoy = hoyDe(ctx), lista = escalera(c);
  let s = limpio(e, ctx);
  // Un nivel que la tienda ya no tiene: el que le toque por sus visitas.
  s = peldano(s, c) ? { ...s, desde: s.desde ?? hoy } : { ...s, nivel: null, desde: null };
  // Cada año que se cumple se mira con las visitas que tenía ESE día, no con las de hoy.
  while (s.nivel && hoy > hasta(s)) {
    const fin = hasta(s);
    s = avanzar(s, fin);
    const toca = porVisitas(s, c);
    s = toca >= peldano(s, c) ? { ...s, desde: fin } : { ...s, nivel: lista[toca - 1]?.id ?? null, desde: toca ? fin : null, baja: 1 };
  }
  s = avanzar(s, hoy);
  // Sube también sin visita de por medio: si la tienda pasa a pedir menos, no hay que esperar.
  const toca = porVisitas(s, c);
  return toca > peldano(s, c) ? { ...s, nivel: lista[toca - 1].id, desde: hoy, baja: 0 } : s;
}

const NIVELES = [
  { id: "plata", nombre: "Plata", visitas: 12, ventaja: "Un extra gratis", regalo: "" },
  { id: "oro", nombre: "Oro", visitas: 50, ventaja: "Un extra gratis", regalo: "Un café" },
];
const nivel = (id, nombre, visitas, ventaja, regalo = "") => ({ id, nombre, visitas, ventaja, regalo });

/** A qué niveles lo puede pasar el dueño: nunca por debajo del que ya tiene ganado por visitas. */
const aElegir = (e, c) => [{ id: PRIMERO, nombre: c.base }, ...escalera(c)]
  .map((n, i) => ({ ...n, i })).filter((n) => n.i >= porVisitas(e, c) && n.i !== peldano(e, c));

export default {
  clave: "niveles",
  nombre: "Niveles",
  lema: "Tus mejores clientes, con trato de mejores clientes",
  icono: "trofeo",
  dinero: false,
  prepago: false,
  idealPara: ["Cafeterías de barrio", "Peluquerías y barberías", "Locales con clientes de siempre"],
  diseno: "gema",

  // Una visita al mes es Plata y una a la semana, Oro.
  partida: { base: "Cliente", niveles: NIVELES },
  sectores: {
    hosteleria: {},
    belleza: { niveles: [nivel("plata", "Plata", 4, "Café o refresco"), nivel("oro", "Oro", 9, "Un extra gratis")] },
    comercio: { niveles: [nivel("plata", "Plata", 4, "Envuelto gratis"), nivel("oro", "Oro", 10, "Ofertas antes")] },
  },
  normalizar(c) {
    const niveles = (Array.isArray(c?.niveles) ? c.niveles : []).filter((n) => cadena(n?.nombre, null)).slice(0, 2)
      .map((n) => ({ id: n.id, nombre: cadena(n.nombre, "", 8), visitas: entero(n.visitas, 12, 1, 300), ventaja: cadena(n.ventaja, "Un extra gratis", 24), regalo: cadena(n.regalo, "", 16) }));
    return { base: cadena(c?.base, "Cliente", 8), niveles: conIds(niveles.length ? niveles : NIVELES) };
  },
  ajustes: [
    { clave: "niveles", titulo: "Niveles", tipo: "lista", min: 1, max: 2, uno: "nivel", nuevo: { nombre: "Oro", visitas: 50, ventaja: "Un extra gratis", regalo: "" }, grupo: "Los niveles",
      ayuda: "Que al más alto llegue uno de cada diez: si llegan todos, no es especial.",
      campos: [
        { clave: "nombre", titulo: "Nombre", tipo: "texto", max: 8 },
        { clave: "visitas", titulo: "Se consigue con", tipo: "numero", min: 1, max: 300, paso: 1, sufijo: "visitas en un año" },
        { clave: "ventaja", titulo: "Ventaja de siempre", tipo: "texto", max: 24, ayuda: "Algo que la caja dé sin pensar: leche vegetal, un extra, un café mientras espera." },
        { clave: "regalo", titulo: "Regalo cada mes", tipo: "texto", max: 16, ayuda: "Por ejemplo, un café. Vacío es sin regalo." },
      ] },
    { clave: "base", titulo: "Cómo se llama quien empieza", tipo: "texto", max: 8, grupo: "Los niveles" },
  ],
  frase(c) {
    const pasos = escalera(c).map((n, i) => (i ? `con ${n.visitas}, ${n.nombre}` : `Con ${plural(n.visitas, "visita", "visitas")} en un año eres ${n.nombre}`)).join(" y ");
    return `${pasos}. Cada nivel tiene sus ventajas y te dura 12 meses.`;
  },

  inicial: (c, ctx) => ({ mes: mesDe(hoyDe(ctx)), visitas: Array(MESES).fill(0), nivel: null, desde: null, baja: 0, ultima: 0, regalo: null }),
  alDia,

  acciones: {
    visita: {
      titulo: "Añadir visita", icono: "mas", papel: "principal", visita: true, entrada: null,
      cuando: (e, c, ctx) => ctx.ahora - e.ultima >= HORAS_VISITA * 3_600_000 || "Esta visita ya está apuntada",
      previa(e, c) {
        const sig = siguiente(e, c);
        if (!sig) return `Es ${nombreDe(e, c)}: ${ventajas(nivelDe(e, c))}`;
        const quedan = leFaltan(e, c) - 1;
        return quedan ? `Con esta le ${quedan === 1 ? "falta" : "faltan"} ${quedan} para ${sig.nombre}` : `Con esta sube a ${sig.nombre}`;
      },
      aplicar(e, c, _v, ctx) {
        if (ctx.ahora - e.ultima < HORAS_VISITA * 3_600_000) return no("Esta visita ya está apuntada");
        const s = alDia({ ...e, visitas: [e.visitas[0] + 1, ...e.visitas.slice(1)], ultima: ctx.ahora }, c, ctx);
        const actual = nivelDe(s, c), sig = siguiente(s, c), sube = peldano(s, c) > peldano(e, c);
        return {
          estado: s,
          mensaje: sube ? `Sube a ${actual.nombre}. Cuéntale sus ventajas: ${ventajas(actual)}.`
            : `Visita apuntada.${actual ? ` Es ${actual.nombre}, dale su ventaja: ${actual.ventaja}.` : ""}${conRegalo(s, c) ? ` Este mes tiene de regalo: ${actual.regalo}.` : ""}${sig ? ` ${faltan(leFaltan(s, c), "Le")} para ${sig.nombre}.` : ""}`,
          evento: sube ? `Visita: sube a ${actual.nombre}` : `Visita (${total(s)} en el último año)`,
        };
      },
    },
    regalo: {
      titulo: (e, c) => `Regalo del mes: ${nivelDe(e, c)?.regalo ?? ""}`, icono: "regalo", papel: "premio", visita: true, entrada: null,
      cuando: (e, c) => (!nivelDe(e, c)?.regalo ? false : conRegalo(e, c) || `El de este mes ya lo tiene. El siguiente, el ${fechaCorta(sumarMeses(e.mes, 1))}`),
      previa: () => "Uno al mes, sin cobrarlo",
      aplicar(e, c) {
        if (!conRegalo(e, c)) return no("El regalo de este mes ya lo tiene");
        const n = nivelDe(e, c);
        return { estado: { ...e, regalo: e.mes }, mensaje: `Dale su regalo del mes: ${n.regalo}. No se lo cobres.`, evento: `Regalo del mes por ser ${n.nombre}: ${n.regalo}` };
      },
    },
    // Al estrenar la tarjeta los de siempre empezarían de cero: el dueño los pone donde merecen.
    cambiar: {
      titulo: "Cambiar de nivel", icono: "trofeo", papel: "correccion", visita: false, soloDueno: () => true,
      entrada: (e, c) => ({ tipo: "opcion", etiqueta: "A qué nivel pasa", opciones: aElegir(e, c).map((n) => ({ valor: n.id, titulo: n.nombre, detalle: n.visitas ? ventajas(n) : "El de partida", listo: true })) }),
      cuando: (e, c) => aElegir(e, c).length > 0,
      previa: (e, c, v) => { const n = aElegir(e, c).find((x) => x.id === v); return !n ? "" : n.i ? `Será ${n.nombre} durante un año` : `Vuelve a ser ${n.nombre}`; },
      aplicar(e, c, v, ctx) {
        const n = aElegir(e, c).find((x) => x.id === v);
        if (!n) return no("Ese nivel ya lo tiene ganado");
        const sube = n.i > peldano(e, c), estado = { ...e, nivel: n.i ? n.id : null, desde: n.i ? hoyDe(ctx) : null, baja: sube ? 0 : 1 };
        return {
          estado,
          mensaje: n.i ? `Ahora es ${n.nombre} hasta el ${fechaCorta(hasta(estado), { ano: true })}. Sus ventajas: ${ventajas(n)}.` : `Ahora es ${n.nombre}.`,
          evento: `Cambio de nivel a mano: de ${nombreDe(e, c)} a ${n.nombre}`,
        };
      },
    },
    quitar: {
      titulo: "Quitar una visita", icono: "menos", papel: "correccion", visita: false, entrada: null,
      cuando: (e) => total(e) > 0,
      previa: (e) => `Le quedan ${plural(total(e) - 1, "visita", "visitas")}`,
      aplicar(e, c, _v, ctx) {
        const i = e.visitas.findIndex((n) => n > 0);
        if (i < 0) return no("No tiene visitas que quitar");
        // Sin la última hora: la visita buena se puede apuntar justo después.
        let s = { ...e, visitas: e.visitas.map((n, j) => (j === i ? n - 1 : n)), ultima: 0 };
        // Solo baja si subió hoy con esa visita: un nivel ganado antes dura su año.
        const toca = porVisitas(s, c), baja = e.desde === hoyDe(ctx) && porVisitas(e, c) >= peldano(e, c) && toca < peldano(e, c);
        if (baja) s = { ...s, nivel: escalera(c)[toca - 1]?.id ?? null, desde: toca ? e.desde : null, baja: 1 };
        return {
          estado: s,
          mensaje: `Visita quitada. Le quedan ${total(s)}${baja ? ` y vuelve a ser ${nombreDe(s, c)}` : ""}.`,
          evento: `Corrección: una visita menos${baja ? ` (vuelve a ${nombreDe(s, c)})` : ""}`,
        };
      },
    },
  },

  fusionar(a, b, c, ctx) {
    // Se queda el nivel más alto; con el mismo, el que más le dure. El regalo del mes, uno.
    const pa = peldano(a, c), pb = peldano(b, c), mejor = pa > pb || (pa === pb && (a.desde ?? "") > (b.desde ?? "")) ? a : b;
    return alDia({
      mes: b.mes, visitas: b.visitas.map((n, i) => n + a.visitas[i]), nivel: mejor.nivel, desde: mejor.desde, baja: pa > pb ? 0 : b.baja,
      ultima: Math.max(a.ultima, b.ultima), regalo: [a.regalo, b.regalo].filter(Boolean).sort().at(-1) ?? null,
    }, c, ctx);
  },

  campos(e, c) {
    const actual = nivelDe(e, c), sig = siguiente(e, c), ensena = actual ?? sig;
    return {
      cabecera: { label: "VISITAS", value: String(total(e)) },
      principales: [
        // Bajar no se anuncia: el campo cambia en silencio.
        { key: "nivel", label: "TU NIVEL", value: nombreDe(e, c), ...(e.baja ? {} : { changeMessage: actual ? `Ya eres %@. Tus ventajas: ${ventajas(actual)}` : "Eres %@" }) },
        // A quien empieza se le enseña lo que le espera, no un hueco.
        { key: "ventaja", label: actual ? "TU VENTAJA" : `EN ${sig.nombre.toUpperCase()}`, value: corto(mensual(ensena) ?? ensena.ventaja, 15) },
      ],
      pie: { label: "CÓMO VAS", value: sig ? queQuepa(34, `${faltan(leFaltan(e, c))} para ${sig.nombre}`, faltan(leFaltan(e, c))) : `${actual.nombre} hasta el ${fechaCorta(hasta(e), { ano: true })}` },
      reverso: [
        ...(actual ? [{ key: "tienes", label: `Tus ventajas de ${actual.nombre}`, value: [actual.ventaja, mensual(actual)].filter(Boolean).join("\n") }, { key: "hasta", label: `Eres ${actual.nombre} hasta el`, value: `${fechaCorta(hasta(e), { ano: true })}, como mínimo` }] : []),
        { key: "niveles", label: "Los niveles", value: escalera(c).map((n) => `${n.nombre}, con ${plural(n.visitas, "visita", "visitas")} en un año: ${ventajas(n)}`).join("\n") },
      ],
    };
  },

  vista(e, c) {
    const lista = escalera(c), i = peldano(e, c), actual = nivelDe(e, c), sig = siguiente(e, c), tope = lista.at(-1).visitas;
    const desde = actual?.visitas ?? 0;
    return {
      etiqueta: "TU NIVEL",
      titular: nombreDe(e, c), unidad: null,
      detalle: sig ? `${faltan(leFaltan(e, c))} para ${sig.nombre}` : mensual(actual) ?? actual.ventaja,
      // De un nivel al siguiente. Quien lo tiene de otro año puede llevar menos visitas de las que pide.
      progreso: sig ? Math.max(0, (total(e) - desde) / (sig.visitas - desde)) : 1,
      meta: sig ? { nombre: sig.nombre, falta: faltan(leFaltan(e, c)) } : null,
      marcas: lista.map((n, j) => ({ parte: n.visitas / tope, nombre: n.nombre, hecho: j < i })),
      piezas: null,
      nivel: { indice: i, total: lista.length + 1, nombre: nombreDe(e, c), nombres: [c.base, ...lista.map((n) => n.nombre)] },
      estado: !sig ? "premio" : i || total(e) ? "activa" : "nueva",
      ocasion: null,
    };
  },

  detalle(e, c) {
    const actual = nivelDe(e, c), i = peldano(e, c);
    return [
      { titulo: nombreDe(e, c), filas: [
        { titulo: "Visitas en el último año", valor: String(total(e)) },
        ...(actual ? [{ titulo: actual.ventaja, detalle: "Siempre que venga", hecho: true }] : []),
        ...(actual?.regalo ? [{ titulo: mensual(actual), valor: conRegalo(e, c) ? "Disponible" : "Ya usado", detalle: conRegalo(e, c) ? "Uno cada mes" : `El siguiente, el ${fechaCorta(sumarMeses(e.mes, 1))}`, hecho: conRegalo(e, c) }] : []),
        ...(actual ? [{ titulo: "Dura hasta el", valor: fechaCorta(hasta(e), { ano: true }) }] : []),
      ] },
      { titulo: "Los niveles", filas: escalera(c).map((n, j) => ({ titulo: n.nombre, valor: plural(n.visitas, "visita", "visitas"), detalle: ventajas(n), hecho: j < i, progreso: j < i ? 1 : Math.min(1, total(e) / n.visitas) })) },
    ];
  },

  debe: () => ({ centimos: 0, unidades: 0 }),
  crm(e, c) {
    const actual = nivelDe(e, c), sig = siguiente(e, c), regalo = conRegalo(e, c);
    return {
      listo: regalo, cerca: cerca(e, c),
      frase: `${nombreDe(e, c)}. ${regalo ? `Tiene su regalo del mes: ${actual.regalo}` : sig ? `${faltan(leFaltan(e, c), "Le")} para ${sig.nombre}` : plural(total(e), "visita en un año", "visitas en un año")}`,
    };
  },
  cifras(estados, c) {
    const cuantos = (i) => estados.filter((e) => peldano(e, c) === i).length;
    const parte = (n) => (estados.length ? `${Math.round((n / estados.length) * 100)} % de tus clientes` : "de tus clientes");
    return [
      ...escalera(c).map((n, i) => ({ titulo: n.nombre, valor: String(cuantos(i + 1)), detalle: parte(cuantos(i + 1)) })).reverse(),
      { titulo: "A punto de subir", valor: String(estados.filter((e) => cerca(e, c)).length), detalle: "les faltan muy pocas visitas" },
    ];
  },

  ejemplos(c, ctx) {
    const hoy = hoyDe(ctx), lista = escalera(c);
    const con = (visitas, n) => ({
      mes: mesDe(hoy), visitas: Array.from({ length: MESES }, (_, i) => Math.floor(visitas / MESES) + (i < visitas % MESES ? 1 : 0)),
      nivel: n?.id ?? null, desde: n ? sumarDias(hoy, -7) : null, baja: 0, ultima: 0, regalo: null,
    });
    // A mitad de camino del siguiente, que es donde mejor se ve la escalera.
    const entre = (a, b) => a + Math.floor((b - a) * 0.55);
    return [...lista.map((n, i) => ({ nombre: n.nombre, estado: con(lista[i + 1] ? entre(n.visitas, lista[i + 1].visitas) : Math.ceil(n.visitas * 1.22), n) })).reverse(), { nombre: c.base, estado: con(entre(0, lista[0].visitas), null) }];
  },
};
