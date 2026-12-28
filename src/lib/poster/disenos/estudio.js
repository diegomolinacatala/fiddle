import { CABEZA, CORAZON, carbono, defsPelota, pelota, puno, relieve, taladros } from "../padel";

// ESTUDIO — un bodegón: una pala lacada con el puño de cuero, apoyada en papel de estudio con la luz de lado,
// y las pelotas en fila. Como la foto de un catálogo caro: mucho aire y una sola cosa que mirar.
const CUERO = "#a8652f"; // el puño es de cuero con cualquier color de tienda

export default {
  id: "estudio",
  nombre: "Estudio",
  idea: "La foto de catálogo: una pala lacada con el puño de cuero y mucho aire",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "clara",
  paleta: "arena",
  paletas: {
    arena: { nombre: "Arena", fondo: "#ece3d3", fondo2: "#cdbd9f", tinta: "#23201a", suave: "#6b6150", acento: "#1d4437", acento2: "#a8652f" },
    cielo: { nombre: "Cielo", fondo: "#dfe6ee", fondo2: "#b3c3d6", tinta: "#13203a", suave: "#4d5f7d", acento: "#1c3f94", acento2: "#9b6237" },
    rosa: { nombre: "Rosa palo", fondo: "#f0ddd6", fondo2: "#d9b5a8", tinta: "#3a1d1b", suave: "#7d5650", acento: "#7c2230", acento2: "#a8693c" },
  },

  fondo(v, k) {
    const { p } = k, X = 253, Y = 153, G = 55, S = 0.94, forma = `${CABEZA}${CORAZON}${taladros(k)}`;
    const dentro = `translate(${X} ${Y}) rotate(${G}) scale(${S})`, laca = p.acento;
    return k.defs(
      k.radial("papel", [[0, k.aclarar(p.fondo, 0.6), 1], [0.5, p.fondo, 1], [1, k.mezcla(p.fondo, p.fondo2, 0.75), 1]], { cx: 80, cy: 60, r: 430, puntos: true }),
      carbono(k, { celda: 1.9, claro: k.mezcla(laca, "#ffffff", 0.04), oscuro: k.oscurecer(laca, 0.35) }),
      relieve(k, "canto", { grueso: 1.5, fuerza: 3.6, brillo: 0.85, exponente: 26, alto: 50 }), relieve(k, "fino", { grueso: 0.7, fuerza: 1.8, brillo: 0.6, exponente: 20, alto: 52 }),
      k.lineal("cuero", [[0, k.oscurecer(CUERO, 0.45), 1], [0.3, k.aclarar(CUERO, 0.22), 1], [0.6, CUERO, 1], [1, k.oscurecer(CUERO, 0.5), 1]], { x1: 0, y1: 0, x2: 1, y2: 0 }),
      k.lineal("reflejo", [[0, "#ffffff", 0.02], [0.3, "#ffffff", 0.05], [0.31, "#ffffff", 0.17], [0.5, "#ffffff", 0.07], [0.51, "#ffffff", 0], [1, "#000000", 0.25]], { x1: 0, y1: 0.1, x2: 1, y2: 0.8 }),
      k.lineal("latón", [[0, "#f7e2b0", 1], [0.5, "#b98a3c", 1], [1, "#f3d890", 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }),
      k.difuminar("lejos", 15), k.difuminar("cerca", 3.5),
    ) + k.lleno(k.url("papel"))
      // Dos sombras: la larga de la ventana y la de contacto.
      + `<g fill="${k.mezcla(p.tinta, p.fondo2, 0.2)}"><path d="${CABEZA}M-15 136H15V240H-15Z" transform="translate(26 34) ${dentro}" opacity="0.34" filter="${k.url("lejos")}"/><path d="${forma}M-15 136H15V240H-15Z" fill-rule="evenodd" transform="translate(7 10) ${dentro}" opacity="0.5" filter="${k.url("cerca")}"/></g>`
      + `<g transform="${dentro}">${puno(k, { tapon: k.oscurecer(laca, 0.4) })}<path d="${forma}" fill-rule="evenodd" fill="${k.oscurecer(laca, 0.45)}" filter="${k.url("canto")}"/><g filter="${k.url("fino")}"><path d="${forma}" fill-rule="evenodd" fill="${k.url("carbono")}" transform="translate(0 -0.500) scale(0.935)"/></g>`
      + `<path d="${CABEZA}" transform="translate(0 -0.500) scale(0.885)" fill="none" stroke="${k.url("latón")}" stroke-width="1.300"/><path d="${forma}" fill-rule="evenodd" fill="${k.url("reflejo")}"/></g>`
      + k.cabecera({ dibujo: "pala", fuente: "serif", tam: 18, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas;
    const tam = k.tam(v.titular, { fuente: "serif", max: 78, ancho: 70 }), ancho = k.ancho(v.titular, { fuente: "serif", tam });
    const { lado, puntos } = k.rejilla(total, { x0: 34, y0: 136, x1: 146, y1: 192, hueco: total > 14 ? 2 : 5, maxFilas: 5 });
    const r = Math.min(13, lado * 0.47);
    const fila = puntos.map((q, j) => {
      if (j === total - 1) { const hay = j < llenas; return `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r)}" fill="${hay ? p.acento : p.fondo}" stroke="${p.acento}" stroke-width="1.300"/>${k.dibujo({ cx: q.x, cy: q.y, ancho: r * 1.12, alto: r * 1.12, color: hay ? p.fondo : p.acento, marca: c.marca })}`; }
      if (j < llenas) return `<ellipse cx="${k.n(q.x + r * 0.45)}" cy="${k.n(q.y + r * 0.6)}" rx="${k.n(r)}" ry="${k.n(r * 0.75)}" fill="${p.tinta}" opacity="0.42" filter="${k.url("suelo")}"/>${pelota(k, { x: q.x, y: q.y, r, giro: (j * 67 + 20) % 180 })}`;
      return `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r * 0.92)}" fill="${p.fondo}" fill-opacity="0.72" stroke="${p.tinta}" stroke-width="1" stroke-opacity="0.45"/>`;
    }).join("");
    return k.defs(...defsPelota(k), k.difuminar("suelo", 2.2))
      + k.texto(v.titular, { x: 34, y: 122, tam, fuente: "serif", color: p.tinta }) + k.texto(v.unidad, { x: 39 + ancho, y: 122, tam: 19, fuente: "serifCursiva", color: p.suave }) + fila;
  },
};
