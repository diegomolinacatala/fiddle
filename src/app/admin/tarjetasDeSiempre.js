import { componerNegocio } from "@/lib/negocios";
import { MODOS } from "@/lib/apple/dibujo";
import { premioDeMarca } from "@/lib/premioDeMarca";

// ============================================================================
// LA BALDA DE «LAS DE SIEMPRE» (/admin → Tarjetas)
// ----------------------------------------------------------------------------
// La tarjeta de la banda, la que llevan hoy las tiendas: una por cada manera de contar los
// puntos (MODOS de lib/apple/dibujo.js: uno nuevo sale solo) y las de varios premios. No van
// por el servidor: se pintan aquí con CaraDelPase, lo mismo que la tarjeta web.
// ============================================================================

const C = { banda: "clara" };
// Cómo se llama y con qué tienda se enseña cada modo. Uno sin entrada sale igual, con lo de partida.
const MODO = {
  casillas: ["Casillas", { nombre: "Café Lumbre", premio: "café gratis", tema: { ...C, marca: "taza", accent: "#a2542a", cardBg: "#fdf4ea", ink: "#3d2416" } }],
  relleno: ["Se llena", { nombre: "Matcha Verde", premio: "matcha gratis", tema: { ...C, marca: "vaso", accent: "#4f7f27", cardBg: "#eef2df", ink: "#22361b" } }],
  porciones: ["Porciones", { nombre: "Tartas Lola", premio: "tarta gratis", tema: { ...C, marca: "tarta", accent: "#b8325a", cardBg: "#fde7ec", ink: "#4b1626" } }],
  pizza: ["Pizza", { nombre: "Masa Brava", premio: "pizza gratis", tema: { ...C, marca: "pizza", accent: "#b5232a", cardBg: "#fff3e0", ink: "#5a1a12" } }],
  barra: ["Una barra", { nombre: "Gimnasio Nueve Vidas", premio: "sesión gratis", tema: { ...C, marca: "pesa", accent: "#c2571a", cardBg: "#17161a", ink: "#f3efe6", detalle: "#f2a25c" } }],
  anillos: ["Un aro", { nombre: "Rizo Libre", premio: "peinado gratis", tema: { ...C, marca: "peine", accent: "#6a4fc0", cardBg: "#f0eafb", ink: "#2c2150" } }],
  cifra: ["La cifra", { nombre: "Tijera Fina", premio: "corte gratis", tema: { ...C, marca: "tijeras", accent: "#2f5f8a", cardBg: "#e6eef5", ink: "#1f3346" } }],
};
const cartilla = (nombre, marca, premio, modo) => ({ nombre, marca, premio, modo, meta: 8 });
const VARIAS = [
  { id: "dos", nombre: "Dos premios", sellos2: 3, tienda: { nombre: "La Galletería", premio: "cookie gratis", tema: { ...C, marca: "galleta", doble: "lados", accent: "#7a4a2a", cardBg: "#f3e9df", ink: "#3a2318" }, cartillas: [cartilla("Cookies", "galleta", "cookie gratis", "relleno"), cartilla("Cafés", "taza", "café gratis", "relleno")] } },
  { id: "tres", nombre: "Tres premios", sellos2: 3, sellos3: 6, tienda: { nombre: "Horno Miga Lenta", premio: "croissant gratis", tema: { ...C, marca: "croissant", doble: "filas", accent: "#1f5c46", cardBg: "#f6f3e8", ink: "#17392c" }, cartillas: [cartilla("Bollería", "croissant", "croissant gratis", "barra"), cartilla("Cafés", "taza", "café gratis", "barra"), cartilla("Cookies", "galleta", "cookie gratis", "barra")] } },
];

const ESTADOS = [["A medias", 5], ["Recién sacada", 0], ["Premio listo", 8]];

export const DE_SIEMPRE = [
  ...MODOS.map((modo) => ({ id: modo, nombre: MODO[modo]?.[0] || modo, tienda: { ...(MODO[modo] || MODO.casillas)[1], tema: { ...(MODO[modo] || MODO.casillas)[1].tema, modo } } })),
  ...VARIAS,
].map((c) => ({ ...c, deSiempre: true, idea: "La tarjeta de la banda: se cambia entera en el editor, pieza a pieza.", estados: ESTADOS.map(([nombre]) => ({ nombre })) }));

/** Lo que pinta CaraDelPase. `prueba`: la tienda que se teclea arriba ({nombre, marca, accent}). */
export function caraDeSiempre(c, estado = 0, prueba = null) {
  const { nombre, tema, cartillas } = c.tienda, premio = prueba?.marca ? premioDeMarca(prueba.marca) : c.tienda.premio, marca = prueba?.marca || tema.marca;
  const negocio = componerNegocio(`siempre-${c.id}`, {
    nombre: prueba?.nombre || nombre, tipo: "sellos",
    config: { meta: 8, premio, tema: { ...tema, marca, ...(prueba?.accent ? { accent: prueba.accent, detalle: undefined, cardBg: "#fbf7f0", ink: "#2a211b" } : {}) }, ...(cartillas ? { cartillas: cartillas.map((x, i) => (i || !prueba?.marca ? x : { ...x, nombre: "Puntos", marca, premio })) } : {}) },
  });
  const sellos = ESTADOS[estado]?.[1] ?? 5, otra = (n) => (estado === 1 ? 0 : n || 0);
  return { negocio, cliente: { serial: `siempre-${c.id}`, codigo: "K7M", premios: 0, sellos, sellos2: otra(c.sellos2), sellos3: otra(c.sellos3) } };
}
