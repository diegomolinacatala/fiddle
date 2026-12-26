import { entero, uno, cadena, plural, no, hoyDe, sumarDias, lunesDe, diasEntre, esDia } from "./contrato";

// ============================================================================
// RACHA — venir varias semanas (o meses) seguidas y llevarse un premio
// ----------------------------------------------------------------------------
// Cuenta la SEMANA, no la visita: diez cafés el mismo lunes son una semana. La semana va de
// lunes a domingo con la hora de la tienda. Una racha rota quita las ganas de volver más que
// no haberla tenido: por eso perdona una, el récord no se pierde nunca y en ningún sitio se
// dice «has perdido tu racha».
//
// Se guarda el último DÍA que contó (`visto`), no el número de la semana: si la tienda pasa de
// semanas a meses, lo que lleva cada uno se sigue entendiendo. La semana perdonada mueve `visto`
// al último día de esa semana, y así mirar la tarjeta dos veces no la perdona dos veces.
// ============================================================================

const TIEMPOS = {
  semana: {
    uno: "semana", varios: "semanas", corto: "sem.", cortos: "sem.", letra: "S", seguidas: "seguidas",
    esta: "esta semana", viene: "la semana que viene", ritmo: "una vez por semana", mas: "Una más y premio",
    perdona: "Te perdonamos una semana", falto: "la semana que faltaste", caja: "Faltó una semana y se la perdonamos.", faltan: "Cuántas semanas le faltan",
  },
  mes: {
    uno: "mes", varios: "meses", corto: "mes", cortos: "meses", letra: "M", seguidas: "seguidos",
    esta: "este mes", viene: "el mes que viene", ritmo: "una vez al mes", mas: "Uno más y premio",
    perdona: "Te perdonamos un mes", falto: "el mes que faltaste", caja: "Faltó un mes y se lo perdonamos.", faltan: "Cuántos meses le faltan",
  },
};
const T = (c) => TIEMPOS[c.ritmo];
const cuantos = (n, c) => plural(n, T(c).uno, T(c).varios);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** «Café y bollería» dentro de una frase. Unas siglas («IPA de barril») se quedan. */
const enFrase = (t) => (/^\p{Lu}\p{Lu}/u.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

/** El primer día de la semana o del mes de ese día. */
const inicio = (dia, c) => (c.ritmo === "semana" ? lunesDe(dia) : `${dia.slice(0, 8)}01`);
/** El último día de la semana o del mes anterior al de ese día. */
const anterior = (dia, c) => sumarDias(inicio(dia, c), -1);
/** Cuántas semanas (o meses) hay de la de `a` a la de `b`. */
function pasos(a, b, c) {
  if (c.ritmo === "semana") return diasEntre(lunesDe(a), lunesDe(b)) / 7;
  const mes = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return mes(b) - mes(a);
}

const limpio = (e) => ({
  racha: entero(e?.racha, 0, 0), // las de la racha de ahora: de 0 a una menos que el premio
  visto: esDia(e?.visto) ? e.visto : null,
  perdonada: esDia(e?.perdonada) ? e.perdonada : null,
  // Todas las seguidas, también las de antes del último premio: de aquí sale el récord.
  seguidas: entero(e?.seguidas, 0, 0),
  mejor: entero(e?.mejor, 0, 0), // la mejor racha YA terminada
  premios: entero(e?.premios, 0, 0), // ganados y sin dar
  dados: entero(e?.dados, 0, 0),
});

const contada = (e, c, ctx) => Boolean(e.visto) && pasos(e.visto, hoyDe(ctx), c) <= 0;
const record = (e) => Math.max(e.mejor, e.seguidas);
/** ¿Se acaba de perdonar? (la semana pasada). Es cuando hay que decirlo. */
const recien = (e, c, ctx) => Boolean(e.perdonada) && e.racha > 0 && pasos(e.perdonada, hoyDe(ctx), c) === 1;

/** Cuenta la semana de hoy, si no estaba contada. Llegar al total es un premio y vuelta a empezar. */
function contar(e, c, ctx) {
  if (contada(e, c, ctx)) return { ...e, visto: hoyDe(ctx) };
  const racha = e.racha + 1, completa = racha >= c.dura;
  return {
    ...e, visto: hoyDe(ctx), seguidas: e.seguidas + 1,
    racha: completa ? 0 : racha, premios: e.premios + (completa ? 1 : 0),
    // Cada racha trae su semana perdonada: al empezar otra vuelve a tenerla.
    perdonada: completa || !e.racha ? null : e.perdonada,
  };
}
/** Contó esta semana, y con eso ganó un premio que sigue sin dar. */
const recienGanado = (e) => e.racha === 0 && e.premios > 0;

export default {
  clave: "racha",
  nombre: "Racha",
  lema: "Una visita por semana, cuatro semanas seguidas: premio",
  icono: "llama",
  dinero: false,
  prepago: false,
  idealPara: ["Cafeterías y panaderías", "Gimnasios", "Barberías de cada mes"],
  diseno: "fuego",

  partida: { ritmo: "semana", dura: 4, premio: "Café y bollería", comodin: true },
  sectores: {
    hosteleria: {},
    belleza: { ritmo: "mes", dura: 3, premio: "Un extra gratis" },
    comercio: { ritmo: "mes", dura: 3, premio: "Regalo sorpresa" },
  },
  normalizar: (c) => ({
    ritmo: uno(c?.ritmo, ["semana", "mes"], "semana"),
    dura: entero(c?.dura, 4, 2, 12),
    premio: cadena(c?.premio, "Café y bollería", 24),
    comodin: c?.comodin !== false,
  }),
  ajustes: [
    { clave: "ritmo", titulo: "Cada cuánto tienen que venir", tipo: "opciones", opciones: [{ valor: "semana", titulo: "Cada semana" }, { valor: "mes", titulo: "Cada mes" }], grupo: "La racha", ayuda: "Lo que suele tardar en volver un cliente bueno. Cada día es demasiado: se rompe enseguida." },
    { clave: "dura", titulo: "Cuántas seguidas para el premio", tipo: "numero", min: 2, max: 12, paso: 1, grupo: "La racha" },
    { clave: "comodin", titulo: "Perdonar una falta", tipo: "interruptor", grupo: "La racha", ayuda: "Una por racha: si una semana no puede venir, sigue donde estaba." },
    { clave: "premio", titulo: "El premio", tipo: "texto", max: 24, grupo: "El premio" },
  ],
  frase: (c) => `Ven ${T(c).ritmo} y, al llegar a ${cuantos(c.dura, c)} ${T(c).seguidas}, te llevas ${enFrase(c.premio)}.${c.comodin ? ` ${T(c).perdona} por racha.` : ""}`,

  inicial: () => limpio(null),
  alDia(e, c, ctx) {
    const s = limpio(e);
    // Si el dueño acorta la racha, quien ya se pasaba gana el premio en su próxima visita.
    s.racha = Math.min(s.racha, c.dura - 1);
    const faltas = s.visto ? pasos(s.visto, hoyDe(ctx), c) - 1 : 0;
    if (faltas <= 0) return s;
    if (faltas === 1 && c.comodin && !s.perdonada) { const dia = anterior(hoyDe(ctx), c); return { ...s, visto: dia, perdonada: dia }; }
    // Se acabó: los premios ganados y el récord se quedan.
    return { ...s, racha: 0, visto: null, perdonada: null, seguidas: 0, mejor: record(s) };
  },

  acciones: {
    visita: {
      titulo: (e, c, ctx) => (contada(e, c, ctx) ? "Añadir visita" : `Añadir ${T(c).uno} ${e.racha + 1} de ${c.dura}`),
      icono: (e, c, ctx) => (contada(e, c, ctx) ? "check" : "llama"), papel: "principal", visita: true,
      entrada: null,
      previa(e, c, _v, ctx) {
        if (contada(e, c, ctx)) return `${cap(T(c).esta)} ya cuenta: solo apunta la visita`;
        const falta = c.dura - e.racha - 1;
        return falta ? `Le ${falta === 1 ? "faltará" : "faltarán"} ${cuantos(falta, c)} para el premio` : `Completa la racha: gana ${enFrase(c.premio)}`;
      },
      aplicar(e, c, _v, ctx) {
        const estado = contar(e, c, ctx);
        if (contada(e, c, ctx)) {
          return { estado, mensaje: `Visita apuntada. ${cap(T(c).esta)} ya contaba: la siguiente, ${T(c).viene}.`, evento: `Visita (${T(c).esta} ya contaba)` };
        }
        const perdon = recien(e, c, ctx) ? ` ${T(c).caja}` : "";
        if (estado.premios > e.premios) {
          return { estado, mensaje: `Racha completa: ha ganado ${enFrase(c.premio)}. Dáselo ahora o cuando quiera.`, evento: `Racha completa: ${cuantos(c.dura, c)}. Gana ${enFrase(c.premio)}` };
        }
        const falta = c.dura - estado.racha;
        return {
          estado,
          mensaje: `Lleva ${estado.racha} de ${cuantos(c.dura, c)}. ${falta === 1 ? `Si vuelve ${T(c).viene}, premio.` : `Le faltan ${falta} para el premio.`}${perdon}`,
          evento: `${cap(T(c).uno)} ${estado.racha} de ${c.dura} de su racha`,
        };
      },
    },
    dar: {
      titulo: (_e, c) => `Dar ${enFrase(c.premio)}`, icono: "regalo", papel: "premio", visita: true,
      entrada: null,
      cuando: (e) => e.premios > 0,
      previa: (e) => (e.premios > 1 ? `Tiene ${e.premios} premios: da uno` : ""),
      aplicar(e, c, _v, ctx) {
        if (e.premios <= 0) return no("No tiene ningún premio por dar");
        // Quien viene a por el premio también ha venido: su semana cuenta sin tener que tocar dos botones.
        const cuenta = !contada(e, c, ctx), s = contar(e, c, ctx);
        const estado = { ...s, premios: s.premios - 1, dados: s.dados + 1 };
        const otro = estado.premios ? ` Le ${estado.premios === 1 ? "queda otro premio" : `quedan ${estado.premios} premios`} por recoger.` : "";
        return {
          estado,
          mensaje: `Dale ${enFrase(c.premio)} y no lo cobres.${cuenta ? ` ${cap(T(c).esta)} ya cuenta para la siguiente racha.` : ""}${otro}`,
          evento: `Premio de la racha: ${enFrase(c.premio)}`,
        };
      },
    },
    quitar: {
      titulo: (_e, c) => `Quitar ${T(c).esta}`, icono: "menos", papel: "correccion", visita: false,
      entrada: null,
      // Con el premio ya dado no se quita la semana: primero, «No se llevó el premio».
      cuando: (e, c, ctx) => contada(e, c, ctx) && (e.racha > 0 || recienGanado(e)),
      aplicar(e, c, _v, ctx) {
        if (!contada(e, c, ctx) || !(e.racha > 0 || recienGanado(e))) return no(`${cap(T(c).esta)} no está contada`);
        const ganado = recienGanado(e), seguidas = Math.max(0, e.seguidas - 1);
        const racha = Math.min(seguidas, ganado ? c.dura - 1 : e.racha - 1);
        return {
          estado: { ...e, racha, seguidas, premios: e.premios - (ganado ? 1 : 0), visto: seguidas ? anterior(hoyDe(ctx), c) : null, perdonada: racha ? e.perdonada : null },
          mensaje: `Quitada. Lleva ${racha} de ${cuantos(c.dura, c)}${ganado ? " y el premio ya no está" : ""}.`,
          evento: `Corrección: ${cuantos(1, c)} menos en su racha`,
        };
      },
    },
    // Lo que arregla una racha rota sin culpa: la tienda cerró, o nadie apuntó su visita.
    devolver: {
      titulo: (_e, c) => `Devolver ${T(c).varios}`, icono: "deshacer", papel: "correccion", visita: false,
      entrada: (e, c) => ({ tipo: "cantidad", etiqueta: T(c).faltan, min: 1, max: Math.max(1, c.dura - 1 - e.racha), inicial: 1 }),
      cuando: (e, c) => e.racha < c.dura - 1,
      previa: (e, c, v) => (v ? `Se queda en ${e.racha + v} de ${c.dura}` : ""),
      aplicar(e, c, v, ctx) {
        // El premio sale siempre de una visita de verdad: aquí, como mucho, a una de él.
        const suma = Math.min(v, c.dura - 1 - e.racha);
        if (suma <= 0) return no("Ya está a una visita del premio");
        const racha = e.racha + suma;
        return {
          estado: { ...e, racha, seguidas: e.seguidas + suma, visto: e.visto ?? anterior(hoyDe(ctx), c) },
          mensaje: `Lleva ${racha} de ${cuantos(c.dura, c)}.${contada(e, c, ctx) ? "" : ` Añade ahora la de ${T(c).esta}.`}`,
          evento: `Corrección: ${cuantos(suma, c)} más en su racha`,
        };
      },
    },
    noDado: {
      titulo: "No se llevó el premio", icono: "regalo", papel: "correccion", visita: false,
      entrada: null,
      cuando: (e) => e.dados > 0,
      aplicar(e, c) {
        if (!e.dados) return no("No se le ha dado ningún premio");
        return { estado: { ...e, premios: e.premios + 1, dados: e.dados - 1 }, mensaje: `Apuntado: vuelve a tener ${enFrase(c.premio)} por recoger.`, evento: `Corrección: no se llevó ${enFrase(c.premio)}` };
      },
    },
  },

  fusionar(a, b, c) {
    const comun = { mejor: Math.max(a.mejor, b.mejor), premios: a.premios + b.premios, dados: a.dados + b.dados };
    if (!a.visto || !b.visto) return { ...(a.visto ? a : b), ...comun };
    // Empezó en una tarjeta y siguió en la otra: se suman las semanas, y la que esté en las dos, una vez.
    const [antes, luego] = a.visto <= b.visto ? [a, b] : [b, a], van = pasos(antes.visto, luego.visto, c);
    const juntas = (k) => antes[k] + luego[k] - Math.min(antes[k], Math.max(0, luego[k] - van));
    const racha = juntas("racha"), completa = racha >= c.dura, seguidas = juntas("seguidas");
    return {
      racha: completa ? racha - c.dura : racha, visto: luego.visto, perdonada: completa ? null : luego.perdonada ?? antes.perdonada,
      seguidas, ...comun, premios: comun.premios + (completa ? 1 : 0),
    };
  },

  campos(e, c, ctx) {
    const t = T(c), r = record(e), ya = contada(e, c, ctx);
    const pie = e.premios ? "Pídelo en la caja"
      : ya ? (e.racha ? `${cap(t.esta)} ya cuenta` : `Nueva racha ${t.viene}`)
      : e.racha ? `Ven ${t.esta} y sigue tu racha` : `Ven ${t.ritmo}`;
    return {
      cabecera: { label: "RÉCORD", value: `${r} ${r === 1 ? t.corto : t.cortos}` },
      // `racha` está siempre y es el que suena: cada semana que cuenta y al ganar el premio.
      principales: e.premios
        ? [{ key: "racha", label: e.premios > 1 ? "TUS PREMIOS" : "TU PREMIO", value: e.premios > 1 ? `${e.premios} por recoger` : c.premio, changeMessage: e.premios > 1 ? "Tus premios: %@" : "Tu premio te espera: %@" }]
        : [
          { key: "racha", label: "TU RACHA", value: `${e.racha} de ${c.dura}`, changeMessage: e.racha ? "Tu racha: %@" : "Empieza otra racha: %@" },
          ...(c.premio.length <= 15 ? [{ key: "premio", label: "PREMIO", value: c.premio }] : []),
        ],
      pie: { label: t.esta.toUpperCase(), value: pie },
      reverso: [
        { key: "recompensa", label: "El premio", value: `${c.premio}, al venir ${cuantos(c.dura, c)} ${T(c).seguidas}` },
        { key: "record", label: "Tu récord", value: r ? cuantos(r, c) : "Aún por estrenar" },
        ...(c.comodin ? [{ key: "comodin", label: "Si algún día no puedes", value: e.racha && e.perdonada ? `${t.perdona}: tu racha sigue` : `${t.perdona} por racha` }] : []),
      ],
    };
  },

  vista(e, c, ctx) {
    const t = T(c), r = record(e), premio = e.premios > 0, lleva = premio ? c.dura : e.racha, falta = c.dura - lleva;
    const detalle = premio ? `Premio: ${enFrase(c.premio)}`
      : e.racha && recien(e, c, ctx) && !contada(e, c, ctx) ? `Te perdonamos ${t.falto}`
      : falta === 1 ? (contada(e, c, ctx) ? t.mas : `Ven ${t.esta} y te llevas premio`)
      : e.racha ? (contada(e, c, ctx) ? `${cap(t.esta)} ya cuenta` : `Ven ${t.esta} y sigue tu racha`)
      : contada(e, c, ctx) ? `Nueva racha ${t.viene}`
      : r ? `Empieza otra, tu récord es de ${cuantos(r, c)}` : `Ven ${t.ritmo}`;
    return {
      etiqueta: "TU RACHA", titular: String(lleva), unidad: lleva === 1 ? t.uno : t.varios, detalle,
      progreso: lleva / c.dura,
      meta: premio ? null : { nombre: c.premio, falta: `Te ${falta === 1 ? "falta" : "faltan"} ${cuantos(falta, c)}` },
      marcas: null,
      piezas: { llenas: lleva, total: c.dura, dibujos: null, nombres: Array.from({ length: c.dura }, (_, i) => `${t.letra}${i + 1}`), hechas: null },
      nivel: null, estado: premio ? "premio" : e.racha || r ? "activa" : "nueva", ocasion: null,
    };
  },

  detalle(e, c, ctx) {
    const t = T(c), r = record(e);
    return [{
      titulo: "Tu racha",
      filas: [
        ...(e.premios ? [{ titulo: e.premios > 1 ? `${e.premios} premios` : "Tu premio", valor: c.premio, detalle: "Pídelo en la caja", hecho: true }] : []),
        { titulo: "Llevas", valor: `${e.racha} de ${cuantos(c.dura, c)}`, progreso: e.racha / c.dura },
        { titulo: cap(t.esta), valor: contada(e, c, ctx) ? "Ya cuenta" : "Te espera", hecho: contada(e, c, ctx) },
        ...(e.premios ? [] : [{ titulo: "El premio", valor: c.premio }]),
        ...(c.comodin ? [{ titulo: t.perdona, valor: e.racha && e.perdonada ? "Ya está" : "1 por racha" }] : []),
        ...(r ? [{ titulo: "Tu récord", valor: cuantos(r, c) }] : []),
      ],
    }];
  },

  debe: (e) => ({ centimos: 0, unidades: entero(e?.premios, 0, 0) }),
  crm(e, c, ctx) {
    const r = record(e);
    return {
      listo: e.premios > 0,
      cerca: !e.premios && e.racha === c.dura - 1,
      frase: e.premios ? `Premio por dar: ${enFrase(c.premio)}` : e.racha ? `Lleva ${e.racha} de ${cuantos(c.dura, c)}${contada(e, c, ctx) ? "" : `, ${T(c).esta} aún no ha venido`}` : r ? `Sin racha ahora. Récord: ${cuantos(r, c)}` : "Aún sin empezar",
    };
  },
  cifras(estados, c) {
    const suma = (k) => estados.reduce((s, e) => s + e[k], 0);
    return [
      { titulo: "En racha", valor: String(estados.filter((e) => e.racha > 0).length), detalle: `clientes que vienen ${T(c).ritmo}` },
      { titulo: "A una visita del premio", valor: String(estados.filter((e) => !e.premios && e.racha === c.dura - 1).length), detalle: "vienen una vez más y lo ganan" },
      { titulo: "Premios por dar", valor: String(suma("premios")), detalle: "ganados y sin recoger" },
      { titulo: "Premios dados", valor: String(suma("dados")), detalle: "desde el principio" },
    ];
  },

  ejemplos(c, ctx) {
    const hoy = hoyDe(ctx), pasada = anterior(hoy, c), casi = c.dura - 1;
    return [
      { nombre: "A una del premio", estado: { ...limpio(null), racha: casi, visto: hoy, seguidas: casi, mejor: c.dura + 2, dados: 1 } },
      { nombre: "Premio", estado: { ...limpio(null), visto: hoy, seguidas: c.dura, mejor: c.dura + 2, premios: 1, dados: 1 } },
      { nombre: "Le perdonamos una", estado: { ...limpio(null), racha: Math.min(2, casi), visto: pasada, perdonada: pasada, seguidas: 2 } },
      { nombre: "Recién sacada", estado: limpio(null) },
    ];
  },
};
