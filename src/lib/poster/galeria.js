import { DISENOS } from "./disenos";
import { posterDe } from "./render";
import { catalogoDeDisenos } from "./catalogo";
import { CLASICAS, ejemplosClasicos, vistaClasica } from "./clasicas";
import { vale } from "./dibujar";
import { TIPOS, contexto, fraseDePrograma } from "../tipos/motor";
import { TIENDAS_DE_MUESTRA, tiendaDeTipo } from "../tiposDePrueba";
import { camposDelPoster } from "../apple/pase";
import { componerNegocio } from "../negocios";
import { resolverMarca } from "../apple/dibujo";
import { premioDeMarca } from "../premioDeMarca";

// ============================================================================
// LA GALERÍA DE /admin → TARJETAS (servidor)
// ----------------------------------------------------------------------------
// Todos los diseños en baldas, con tiendas inventadas y SIN tocar la base: en producción no
// existen las tiendas de muestra (/muestras es solo de dev) y aquí hacen falta igual.
//
// NO HAY LISTA QUE MANTENER: cada diseño va a la balda de su primer tipo (`tipos[0]`) y, si vale
// para casi todos, a la de los comodines. Un fichero nuevo en `disenos/` sale solo en su balda;
// un tipo nuevo en `lib/tipos` estrena la suya.
// ============================================================================

const VALE_PARA_CASI_TODO = 7; // tipos
const MAX_NOMBRE = 40;

/** Los de la cartilla de siempre no tienen tienda de muestra por tipo: cada uno, con la que mejor le va. */
const ESCENAS = {
  lacre: { nombre: "Café Dos Luces", marca: "taza", premio: "café gratis", accent: "#9a3b26" },
  vidrio: { nombre: "Bar La Espuma", marca: "jarra", premio: "caña gratis", accent: "#a87718" },
  vaquero: { nombre: "Barbería Don Tijera", marca: "tijeras", premio: "corte gratis", accent: "#22406b" },
  horno: { nombre: "Pizzería Masa Brava", marca: "pizza", premio: "pizza gratis", accent: "#b5232a" },
  pop: { nombre: "Heladería Tres Bolas", marca: "helado", premio: "helado gratis", accent: "#c2416f" },
};
const PADEL = { nombre: "Pádel La Volea", marca: "jarra", premio: "caña gratis", accent: "#1c4fc0" };
const DE_SECTOR = { padel: PADEL };
/**
 * Lo que puede contar una tarjeta de ese sector: el MISMO diseño en dos versiones, con su interruptor en la ficha
 * (28-12-2026, lo pidió Víctor: Pista con una cuenta y con dos parecían dos tarjetas iguales).
 */
const VERSIONES = {
  padel: [
    { nombre: "Partidos", cartillas: () => null },
    { nombre: "Partidos y cervezas", cartillas: (marca, premio) => [{ nombre: "Partidos", marca: "pala", meta: 8, premio }, { nombre: marca === "jarra" ? "Cervezas" : "Consumiciones", marca, meta: 6, premio }] },
  ],
};
const DE_PARTIDA = { nombre: "Horno Miga Lenta", marca: "croissant", premio: "croissant gratis", accent: "#1f5c46" };
const OTRA = { nombre: "Tartas", marca: "tarta", meta: 6, premio: "tarta gratis" };
const COMPANERAS = [{ nombre: "Cafés", marca: "taza", meta: 8, premio: "café gratis" }, { nombre: "Cookies", marca: "galleta", meta: 10, premio: "cookie gratis" }];

const baldaDe = (d) => (d.sector ? d.sector : d.tipos.length >= VALE_PARA_CASI_TODO ? "comodines" : d.tipos[0]);

/** La tienda con la que se enseña un diseño. `prueba` ({nombre, marca, accent}): la que se teclea arriba. */
function tiendaDe(d, tipo, { nombre = null, marca = null, accent = null } = {}, cuantas = 1, version = null) {
  const poster = { diseno: d.id, paleta: null };
  const vestir = (base) => ({ ...base.tema, ...(marca ? { marca } : {}), ...(accent ? { accent } : {}) });
  if (Object.hasOwn(CLASICAS, tipo)) {
    const e = ESCENAS[d.id] || DE_SECTOR[d.sector] || DE_PARTIDA, suya = marca || e.marca, premio = marca ? premioDeMarca(marca) : e.premio;
    const cartillas = version ? version.cartillas(suya, premio) : cuantas > 1 ? [{ nombre: "Puntos", marca: suya, meta: 8, premio }, ...COMPANERAS.filter((c) => c.marca !== suya), OTRA].slice(0, cuantas) : null;
    return componerNegocio("galeria", { nombre: nombre || e.nombre, tipo, config: { meta: 8, premio, cartillas, poster, tema: vestir({ tema: { estilo: "coffee", marca: suya, accent: e.accent } }) } });
  }
  const t = tiendaDeTipo(tipo);
  return componerNegocio("galeria", { nombre: nombre || t.nombre, tipo, config: { programas: { [tipo]: t.programa }, poster, tema: vestir(t) } });
}

const NADIE = { serial: "galeria", codigo: "K7M", premios: 0, sellos: 0, sellos2: 0, sellos3: 0, guardados: 0, guardados2: 0, guardados3: 0 };

/** Lo que puede llevar la tarjeta: [{nombre, cliente, negocio, version?}]. En la cartilla, también con dos y tres premios. */
function estadosDe(d, tipo, prueba) {
  if (d.sector) {
    const todas = VERSIONES[d.sector].map((v) => ({ v, negocio: tiendaDe(d, tipo, prueba, 1, v) })).filter(({ negocio }) => vale(d, vistaClasica(ejemplosClasicos(negocio)[0].cliente, negocio)));
    return todas.flatMap(({ v, negocio }) => ejemplosClasicos(negocio).map((e) => ({ nombre: e.nombre, version: todas.length > 1 ? v.nombre : null, negocio, cliente: { ...NADIE, ...e.cliente } })));
  }
  if (Object.hasOwn(CLASICAS, tipo)) {
    const una = tiendaDe(d, tipo, prueba), sola = ejemplosClasicos(una).map((e) => ({ nombre: e.nombre, negocio: una, cliente: { ...NADIE, ...e.cliente } }));
    return [...sola, ...[2, 3].map((n) => { const negocio = tiendaDe(d, tipo, prueba, n); return { nombre: `${n === 2 ? "Dos" : "Tres"} premios`, negocio, cliente: { ...NADIE, ...ejemplosClasicos(negocio)[0].cliente } }; })];
  }
  const negocio = tiendaDe(d, tipo, prueba);
  return TIPOS[tipo].ejemplos(negocio.programa, contexto(negocio)).map((e) => ({ nombre: e.nombre, negocio, cliente: { ...NADIE, programa: { [tipo]: e.estado } } }));
}

const suelto = (f) => (f ? { label: f.label ?? "", value: f.value } : null);
function camposDe({ cliente, negocio }) {
  const { headerFields, primaryFields, footerFields } = camposDelPoster(cliente, negocio);
  return { cabecera: suelto(headerFields?.[0]), principales: primaryFields.map(suelto), pie: suelto(footerFields?.[0]) };
}

function carta(d, tipo) {
  const estados = estadosDe(d, tipo), { negocio } = estados[0];
  const { paleta, paletas } = catalogoDeDisenos(tipo, { programa: negocio.programa, tema: negocio.tema, negocio }).find((x) => x.id === d.id);
  return { id: d.id, tipo, nombre: d.nombre, idea: d.idea, tienda: negocio.nombre, premio: negocio.premio, marca: negocio.tema.marca, paleta, paletas, estados: estados.map((e) => ({ nombre: e.nombre, ...(e.version ? { version: e.version } : {}), campos: camposDe(e) })) };
}

/** Las baldas con sus cartas, sin dibujar nada. */
export function baldas() {
  const todos = Object.values(DISENOS), en = (id) => todos.filter((d) => baldaDe(d) === id);
  const tipos = Object.entries(TIPOS).map(([tipo, t]) => ({ id: tipo, titulo: t.nombre, frase: fraseDePrograma(componerNegocio("galeria", { nombre: "x", tipo, config: { programas: { [tipo]: tiendaDeTipo(tipo).programa } } })), cartas: en(tipo).map((d) => carta(d, tipo)) }));
  return [
    { id: "sellos", titulo: "Puntos por visita", frase: "La cartilla de toda la vida, a pantalla completa. Con uno, dos o tres premios.", cartas: en("sellos").map((d) => carta(d, "sellos")) },
    { id: "padel", titulo: "Pádel", frase: "Para un club: un punto por partido y, al final, la caña.", cartas: en("padel").map((d) => carta(d, "sellos")) },
    ...tipos,
    { id: "comodines", titulo: "Le van a casi todas", frase: "Valen para casi cualquier tipo de tarjeta.", cartas: en("comodines").map((d) => carta(d, d.tipos[0])) },
  ].filter((b) => b.cartas.length);
}

/** Tiendas inventadas para el «Sorpréndeme». */
export const sorpresas = () => TIENDAS_DE_MUESTRA.map(({ nombre, tema }) => ({ nombre, marca: tema.marca, accent: tema.accent }));

/** Una tarjeta entera para la web (/api/poster/escaparate): de «Tu tienda», nunca un nombre que parezca un cliente. */
export function escaparateDe(diseno) {
  const d = Object.hasOwn(DISENOS, String(diseno)) ? DISENOS[diseno] : null;
  if (!d) return null;
  const [e] = estadosDe(d, d.tipos[0], { nombre: "Tu tienda" });
  return { poster: { ...posterDe(e.cliente, e.negocio, { diseno: d.id, paleta: d.paleta }), clave: `escaparate:${d.id}` }, campos: camposDe(e) };
}

const HEX = /^#[0-9a-f]{6}$/i;
/**
 * El dibujo de una carta, listo para pintar (webpDe). null si no existe. Todo llega de una
 * dirección: el nombre va dibujado letra a letra, la marca tiene que existir y el color ser un hex.
 */
export function dibujoDe({ diseno, tipo, estado = 0, paleta = null, nombre = null, marca = null, accent = null }) {
  const d = Object.hasOwn(DISENOS, String(diseno)) ? DISENOS[diseno] : null;
  if (!d || !d.tipos.includes(tipo)) return null;
  const prueba = { nombre: String(nombre || "").trim().slice(0, MAX_NOMBRE) || null, marca: marca ? resolverMarca(marca) : null, accent: HEX.test(accent || "") ? accent : null };
  if (prueba.marca?.startsWith("propia:")) prueba.marca = null; // un icono subido vive en su tienda
  const lista = estadosDe(d, tipo, prueba), e = lista[Math.max(0, Math.min(lista.length - 1, Math.floor(Number(estado)) || 0))];
  const elegida = paleta === "marca" || Object.hasOwn(d.paletas, String(paleta)) ? paleta : d.paleta;
  const poster = posterDe(e.cliente, e.negocio, { diseno: d.id, paleta: elegida });
  // La memoria de los dibujos va por tienda, y aquí todas se llaman igual: lo que cambia va en la clave.
  return { ...poster, clave: `galeria:${JSON.stringify([d.id, tipo, elegida, prueba])}` };
}
