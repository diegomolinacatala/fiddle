import { codigoLibre } from "./codigo";
import { fechaLocal, sumarDias, inicioDelDia, diaDeFecha } from "./horario";
import { soloVisitas } from "./crm";
import { TIPO_WEB } from "./push/suscripcion";

// ============================================================================
// PLAYPADEL, LA DEMO DE LA VISITA AL CLUB (solo la web de dev y local)
// ----------------------------------------------------------------------------
// Para enseñar fiddle en un club de pádel de Castellón. Lo público del club (nombre, horario,
// teléfono, web) sale de su página, mirada el 27-12-2026. Los premios, la promo y los
// jugadores son inventados: no hay ningún acuerdo con el club ni ningún cliente suyo aquí.
//
// Qué premia la tarjeta: jugar y tomar algo después. Las reservas y los bonos ya los llevan
// en Matchpoint, y competir con eso sería empezar la visita perdiéndola.
//
// Dos tarjetas de serial FIJO (cada función de Vercel tiene su /tmp), para llevarlas puestas
// en el móvil: una a un partido del premio y otra recién sacada. Ver TARJETAS_PADEL.
// ============================================================================

export const SLUG_PADEL = "playpadel";
const ZONA = "Europe/Madrid", DIA = 86_400_000, MINUTO = 60_000;
const DIAS_DE_VIDA = 70, REGALO = 2;
const LABORABLE = [{ abre: "09:00", cierra: "23:00" }], FINDE = [{ abre: "08:00", cierra: "14:00" }];

/** Lo que se le pone a la tienda, aquí y si se monta en /admin: un solo sitio. */
export const CONFIG_PADEL = {
  cartillas: [
    { nombre: "Partidos", marca: "pala", meta: 10, premio: "pelotas gratis", modo: "relleno" },
    { nombre: "Bebidas", marca: "zumo", meta: 8, premio: "bebida gratis", modo: "relleno" },
  ],
  acciones: ["sellar", "canjear", "restar"],
  promo: "Puntos dobles de lunes a viernes hasta las 14:00",
  tema: {
    estilo: "moderno", marca: "pala", forma: "circulo", banda: "degradado", modo: "relleno", doble: "lados", cifras: "gruesas",
    // El azul de sus pistas y el amarillo de la pelota. `accent` pinta los botones de la caja.
    accent: "#1c4fc0", cardBg: "#1c4fc0", ink: "#ffffff", detalle: "#d6f23c",
    pageBg: "linear-gradient(160deg,#1c4fc0,#0f2f7a)", pageInk: "#ffffff", google: "tarjeta",
    atras: "Un punto por partido y otro por bebida. Con 10 partidos te llevas un bote de pelotas nuevo; con 8 bebidas, la siguiente la invita el club.",
  },
  horario: { zona: ZONA, semana: [...Array(5).fill(LABORABLE), FINDE, FINDE] },
  zona: ZONA,
  contacto: { telefono: "+34 683 287 382", web: "https://www.playpadelcastellon.es", instagram: "playpadelindoor", 
    botones: [{ tipo: "bookAppointment", destino: "https://playpadelcastellon.es/Booking/Grid.aspx" }, { tipo: "call", destino: "+34 683 287 382" }] },
  // Al llegar al club, la tarjeta sale sola en la pantalla de bloqueo del iPhone.
  ubicaciones: [{ lat: 39.9785909, lng: -0.0807995, texto: "¡A jugar! Enseña tu tarjeta y suma el partido." }],
  plan: "pro",
};

const serialFijo = (n) => `00000000-0000-4000-8000-${String(95_000 + n).padStart(12, "0")}`;
export const TARJETAS_PADEL = {
  aPunto: serialFijo(1), // 9/10: en la visita, un toque de la caja y sale el premio
  nueva: serialFijo(2),  // 2/10, recién sacada con sus puntos de regalo
};

const NOMBRES = [
  "Carlos", "Vicente", "Laura", "Ximo", "Marta", "Pau", "Andrea", "Sergi", "Nuria", "Álex", "Rosa", "Guille", "Elena", "Jordi", "Paula", "Rubén",
  "Lidia", "Óscar", "Cristina", "Héctor", "Amparo", "Dani", "Silvia", "Víctor", "Inés", "Joan", "Patricia", "Marcos", "Teresa", "Nacho", "Alba", "Fran",
  "Sandra", "Miguel", "Carla", "Tomás", "Bea", "Adrián", "Lucía", "Javi", "Mireia", "Raúl", "Sonia", "Iker", "Clara", "Pedro", "Gemma", "Toni",
];

/** Generador con semilla (mulberry32): los mismos jugadores en cada arranque. */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A qué hora acaba un partido, en minutos: las tardes, llenas; las mañanas entre semana, flojas. */
function horaDePartido(fecha, r) {
  if (diaDeFecha(fecha) >= 5) return 9 * 60 + 30 + Math.floor(r() * 180);
  if (r() < 0.1) return 10 * 60 + 30 + Math.floor(r() * 180);
  return 19 * 60 + Math.floor(r() * 180);
}

/** Cómo juega cada uno: cada cuántos días, desde cuándo y si dejó de venir (o vino una vez y ya). */
function perfil(i, r) {
  const cada = [3, 4, 7, 7, 10, 14][i % 6];
  // Más altas al principio: el club la enseñó a los de siempre el primer día.
  const desde = 10 + Math.floor(Math.sqrt(r()) * (DIAS_DE_VIDA - 10));
  if (i % 9 === 5) return { cada, desde, hasta: desde };
  return { cada, desde, hasta: i % 7 === 3 ? Math.min(desde, 21 + (i % 12)) : 0 };
}

/** Un punto en la cartilla `i`, y el premio si la llena: la mitad se lo lleva y la mitad lo guarda. */
function sumar(c, i, ts, r) {
  const { nombre, meta, premio } = CONFIG_PADEL.cartillas[i], n = i ? "2" : "", puntos = c[`sellos${n}`] + 1;
  const evento = { tipo: `sellar${n}`, mensaje: `Punto ${nombre} ${puntos}/${meta}`, ts };
  if (puntos < meta) return { c: { ...c, [`sellos${n}`]: puntos }, eventos: [evento] };
  const guarda = r() < 0.5, saldo = guarda ? `guardados${n}` : "premios";
  return {
    c: { ...c, [`sellos${n}`]: 0, [saldo]: c[saldo] + 1 },
    eventos: [evento, { tipo: guarda ? `guardar${n}` : `canjear${n}`, mensaje: `${guarda ? "Guardó" : "Canjeó"}: ${premio}`, ts: ts + 20_000 }],
  };
}

/** Los partidos de un jugador, con lo que toma después. */
function jugar(inicial, { cada, desde, hasta }, r, { ahora, hoy }) {
  let c = inicial, eventos = [];
  for (let d = desde; d >= hasta; d -= cada) {
    const fecha = sumarDias(hoy, -d), ts = inicioDelDia(fecha, ZONA) + horaDePartido(fecha, r) * MINUTO;
    if (ts > ahora - 10 * MINUTO) continue;
    for (const i of r() < 0.6 ? [0, 1] : [0]) {
      const paso = sumar(c, i, ts + i * 30_000, r);
      c = paso.c;
      eventos = [...eventos, ...paso.eventos];
    }
  }
  return { c, eventos };
}

const SALDO = { sellos: REGALO, sellos2: 0, sellos3: 0, premios: 0, guardados: 0, guardados2: 0, guardados3: 0 };

/** Lo que siembra datosDePrueba.js: la tienda, sus jugadores y dos meses de caja. */
export function generarPadel(ahora = Date.now()) {
  const r = azar(20261227), hoy = fechaLocal(ahora, ZONA), usados = new Set(), iso = (t) => new Date(t).toISOString();
  const abrio = iso(ahora - (DIAS_DE_VIDA + 2) * DIA);
  const fijas = [
    { serial: TARJETAS_PADEL.aPunto, nombre: "Diego", plan: { cada: 7, desde: 49, hasta: 1 }, saldo: { ...SALDO, sellos: 9, sellos2: 5 } },
    { serial: TARJETAS_PADEL.nueva, nombre: null, plan: null, saldo: SALDO },
  ];
  const jugadores = NOMBRES.map((nombre, i) => ({ serial: serialFijo(100 + i), nombre, plan: perfil(i, r), saldo: null }));

  const fichas = [...fijas, ...jugadores].map(({ serial, nombre, plan, saldo }, i) => {
    const { c, eventos } = plan ? jugar(SALDO, plan, r, { ahora, hoy }) : { c: SALDO, eventos: [] };
    const alta = (eventos[0]?.ts ?? ahora - DIA) - MINUTO, codigo = codigoLibre(usados, serial);
    usados.add(codigo);
    const apunte = (e) => ({ serial, negocio: SLUG_PADEL, empleado: null, actor: "caja", ...e, ts: iso(e.ts) });
    const suyos = [{ tipo: "alta", mensaje: "Pase emitido", actor: "tap", ts: alta }, ...eventos].map(apunte);
    const ultima = eventos.length ? iso(eventos.at(-1).ts) : null, enMovil = i % 8 !== 7;
    const cliente = {
      serial, negocio: SLUG_PADEL, auth_token: `padel${String(i + 1).padStart(27, "0")}`, nombre, codigo, origen: "tap",
      ...c, ...saldo, mensaje: null, nota: null, promos_no: null, visitas: soloVisitas(suyos).length, ultima_visita: ultima,
      creado: iso(alta), actualizado: ultima ?? iso(alta), instalado: enMovil ? iso(alta) : null, desinstalado: null,
    };
    // Un teléfono de mentira detrás: sin él, instalar las dos fijas en un iPhone las fundiría en una.
    const registro = { dispositivo: `padel-${i + 1}`, pass_type: TIPO_WEB, serial, negocio: SLUG_PADEL, creado: iso(alta) };
    return { cliente, eventos: suyos, registros: enMovil ? [registro] : [] };
  });

  return {
    negocios: {
      [SLUG_PADEL]: {
        slug: SLUG_PADEL, nombre: "Play Padel", tipo: "sellos", creado: abrio,
        config: { ...CONFIG_PADEL, regalos: [{ n: REGALO, desde: abrio }], brief: "Demo para la visita a un club de pádel. Premios y jugadores inventados (lib/demoPadel.js)." },
      },
    },
    clientes: Object.fromEntries(fichas.map((f) => [f.cliente.serial, f.cliente])),
    eventos: fichas.flatMap((f) => f.eventos).sort((a, b) => a.ts.localeCompare(b.ts)),
    registros: fichas.flatMap((f) => f.registros),
  };
}
