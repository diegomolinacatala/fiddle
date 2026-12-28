import { defsPelota, pelota } from "../padel";

// CAÑA — el tercer tiempo. La tarjeta entera es el vaso: la cerveza sube con cada partido y en la espuma flota
// la pelota. A la derecha, las marcas del vaso, una por punto; en la última, el premio.
const VACIO = 203, LLENO = 106;
const nivelDe = (v) => VACIO - (VACIO - LLENO) * Math.max(0, Math.min(1, v.progreso || 0));

// La cerveza es del color de la cerveza: con los colores de una tienda salía morada o azul. Con ellos, rubia.
const RUBIA = { fondo: "#ffc93c", fondo2: "#ef8e0c", tinta: "#3b1a02", suave: "#6b3a08", acento: "#ffb21c", acento2: "#fff1c9" };
const PALETAS = {
  rubia: { nombre: "Rubia", ...RUBIA },
  tostada: { nombre: "Tostada", fondo: "#f0a050", fondo2: "#b9501a", tinta: "#2c0f02", suave: "#5a2408", acento: "#d97026", acento2: "#ffe6cc" },
  limon: { nombre: "Clara de limón", fondo: "#ffe566", fondo2: "#f0c114", tinta: "#33300a", suave: "#625a10", acento: "#ffd92e", acento2: "#fdffe0" },
};
const cerveza = (p) => (Object.values(PALETAS).some((x) => x.fondo === p.fondo && x.fondo2 === p.fondo2) ? p : RUBIA);

export default {
  id: "cana",
  nombre: "Caña",
  idea: "La cerveza sube con cada partido y la pelota flota en la espuma",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular", "progreso"],
  tono: "clara",
  paleta: "rubia",
  paletas: PALETAS,

  colores: (v, k) => cerveza(k.p),

  // El fondo es la cerveza de abajo, que no cambia, y el vaso vacío de arriba.
  fondo(v, k) {
    const p = cerveza(k.p);
    return k.defs(
      k.lineal("vaso", [[0, k.mezcla(p.acento2, p.fondo, 0.12), 1], [1, k.mezcla(p.acento2, p.fondo, 0.42), 1]], { x1: 0, y1: 0, x2: 0, y2: 230, puntos: true }),
      k.lineal("jugo", [[0, p.fondo, 1], [0.5, p.acento, 1], [1, k.mezcla(p.fondo, p.fondo2, 0.55), 1]], { x1: 0, y1: 200, x2: 0, y2: 448, puntos: true }),
      k.lineal("lados", [[0, p.fondo2, 0.75], [0.16, p.fondo2, 0], [0.84, p.fondo2, 0], [1, p.fondo2, 0.75]], { x1: 20, y1: 0, x2: 338, y2: 0, puntos: true }),
    ) + k.lleno(k.url("vaso")) + `<rect y="203" width="358" height="250" fill="${k.url("jugo")}"/>${k.lleno(k.url("lados"))}`
      + k.cabecera({ dibujo: "pala", fuente: "redonda", tam: 16, color: p.tinta });
  },

  frente(v, k) {
    const p = cerveza(k.p), [c] = v.cartillas, { llenas, total } = v.piezas, y0 = nivelDe(v), az = k.azar("cana");
    const ola = (y, a, f) => k.curva(Array.from({ length: 16 }, (_, i) => [-14 + i * 26, y + Math.sin(i * 0.85 + f) * a]));
    // Burbujas: en hilos que suben, más gordas arriba.
    const burbujas = Array.from({ length: 13 }, () => { const x = 24 + az() * 310, fase = az() * 6; return Array.from({ length: 15 }, (_, i) => { const y = 440 - i * 27 - az() * 20, r = 0.7 + ((440 - y) / 380) * 2 * (0.5 + az()); return y > y0 + 12 ? `<circle cx="${k.n(x + Math.sin(i * 0.9 + fase) * 3)}" cy="${k.n(y)}" r="${k.n(r)}" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="0.6" stroke-opacity="0.8"/>` : ""; }).join(""); }).join("");
    const alto = 25, bolas = Array.from({ length: 58 }, (_, i) => { const x = 8 + (i * 342) / 57 + (az() - 0.5) * 8, r = 6 + az() * 7; return `<circle cx="${k.n(x)}" cy="${k.n(y0 - alto + 7 + az() * 6 + (r - 9) * 0.3)}" r="${k.n(r)}"/>`; }).join("");
    const pompas = Array.from({ length: 70 }, () => `<circle cx="${k.n(20 + az() * 318)}" cy="${k.n(y0 - alto + 4 + az() * (alto + 2))}" r="${k.n(0.7 + az() * 2)}" fill="${k.mezcla(p.acento2, p.fondo2, 0.45)}" opacity="${k.n(0.2 + az() * 0.35)}"/>`).join("");
    // Las marcas del vaso.
    const marcas = Array.from({ length: total }, (_, i) => { const y = VACIO - ((VACIO - LLENO) * (i + 1)) / total, ya = i < llenas, ultima = i === total - 1; return ultima ? "" : `<path d="M${total > 14 && i % 2 ? 315 : 309} ${k.n(y)}H322" stroke="${p.tinta}" stroke-width="2" stroke-linecap="round" opacity="${ya ? 0.95 : 0.42}"/>`; }).join("");
    const bx = 214, br = 31, by = y0 - alto - br * 0.44, tam = k.tam(v.titular, { fuente: "redonda", max: 84, ancho: 96 }), ancho = k.ancho(v.titular, { fuente: "redonda", tam });
    const defs = k.defs(...defsPelota(k), k.lineal("sube", [[0, k.aclarar(p.fondo, 0.25), 1], [1, p.fondo, 1]], { x1: 0, y1: y0, x2: 0, y2: 206, puntos: true }), k.lineal("espuma", [[0, "#ffffff", 1], [1, k.mezcla("#ffffff", p.acento2, 0.9), 1]], { x1: 0, y1: y0 - alto - 6, x2: 0, y2: y0 + 5, puntos: true }), k.lineal("cantos", [[0, p.fondo2, 0.75], [0.16, p.fondo2, 0], [0.84, p.fondo2, 0], [1, p.fondo2, 0.75]], { x1: 20, y1: 0, x2: 338, y2: 0, puntos: true }), k.difuminar("poco", 2.4));
    const liquido = `<path d="${ola(y0, 1.6, 0)}V205H-14Z" fill="${k.url("sube")}"/><rect y="${k.n(y0)}" width="358" height="${k.n(205 - y0)}" fill="${k.url("cantos")}"/>`;
    const espuma = `<g fill="${p.fondo2}" opacity="0.38" transform="translate(0 4)" filter="${k.url("poco")}"><path d="${ola(y0 - 4, 3, 1)}V${k.n(y0 + 4)}H-14Z"/></g><g fill="${k.url("espuma")}">${bolas}<path d="M-14 ${k.n(y0 - alto + 8)}H380V${k.n(y0 + 1)}${ola(y0 + 2, 3, 1).replace("M", "L")}V${k.n(y0 - alto + 8)}Z"/></g>${pompas}`;
    return defs + liquido + burbujas
      + pelota(k, { x: bx, y: by, r: br, giro: 28 })
      + espuma + marcas
      + `<circle cx="311" cy="${LLENO - 2}" r="15" fill="${v.estado === "premio" ? p.tinta : "#ffffff"}" stroke="${p.tinta}" stroke-width="1.800"/>` + k.dibujo({ cx: 311, cy: LLENO - 2, ancho: 17, alto: 17, color: v.estado === "premio" ? "#ffffff" : p.tinta, marca: c.marca })
      + k.texto(v.titular, { x: 33, y: 119, tam, fuente: "redonda", color: p.tinta }) + k.texto(v.unidad, { x: 39 + ancho, y: 119, tam: 21, fuente: "redonda", color: p.tinta })
      + k.parrafo(v.detalle, { x: 36, y: 140, tam: 13.5, ancho: 128, max: 2, fuente: "redonda", color: p.tinta, alto: 1.2 });
  },
};
