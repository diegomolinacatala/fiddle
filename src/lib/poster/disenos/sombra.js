import { CABEZA, CORAZON, agujero, defsPelota, pelota, repartir } from "../padel";

// SOMBRA — sol de tarde en la pista: de la pala solo se ve su sombra en el suelo, y por cada agujero pasa una
// mancha de luz. Cada partido deja una pelota en la suya; en la última, pintado en el suelo, el premio.
// La cabeza girada cae casi en un círculo, con el centro algo corrido hacia la punta: ahí caben las pelotas.
const E = 1.12, CX = 194, CY = 181, G = 43, RX = CX + 13 * E, RY = CY - 14 * E, R = 92;
const sitios = (n) => repartir(n, { alto: [(75 - RY) / E, (197 - RY) / E], mitad: (y) => Math.sqrt(Math.max(9, R * R - y * y)), radio: 18, llenado: 0.42, maxPaso: 1.2 });

export default {
  id: "sombra",
  nombre: "Sombra",
  idea: "La sombra de la pala en la pista, con el sol pasando por sus agujeros",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "oscura",
  paleta: "tierra",
  paletas: {
    tierra: { nombre: "Tierra", fondo: "#a8431f", fondo2: "#d9703f", tinta: "#fffaf2", suave: "#ffe0cd", acento: "#ffe9c9", acento2: "#ffc145" },
    azul: { nombre: "Azul", fondo: "#1546b4", fondo2: "#3f7df0", tinta: "#ffffff", suave: "#d3e2ff", acento: "#eaf2ff", acento2: "#ffc145" },
    verde: { nombre: "Verde", fondo: "#17694a", fondo2: "#35a273", tinta: "#ffffff", suave: "#cdeedd", acento: "#eefbe9", acento2: "#ffc145" },
  },
  claveFondo: (v) => v.piezas.total,

  fondo(v, k) {
    const { p } = k, huecos = sitios(v.piezas.total).map((a) => agujero(k, RX + a.x * E, RY + a.y * E, a.r * E)).join("");
    const pala = `<g transform="translate(${CX} ${CY}) rotate(${G}) scale(${E})"><path d="${CABEZA}${CORAZON}" fill="#fff" fill-rule="evenodd"/><path d="M-15 138H15V244H-15Z" fill="#fff"/></g>`;
    return k.defs(
      k.radial("sol", [[0, k.aclarar(p.fondo2, 0.28), 1], [0.45, p.fondo2, 1], [1, p.fondo, 1]], { cx: 60, cy: 40, r: 470, puntos: true }),
      `<filter id="${k.id("arena")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.85 0.6" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.6 0 0 0 -0.72"/></filter>`,
      k.difuminar("penumbra", 1.5), k.mascara("hueco", `<g filter="${k.url("penumbra")}">${pala}<path d="${huecos}" fill="#000"/></g>`),
      k.lineal("baja", [[0, p.fondo, 0], [1, p.fondo, 0.85]], { x1: 0, y1: 315, x2: 0, y2: 375, puntos: true }),
    ) + k.lleno(k.url("sol")) + `<path d="M-10 306L368 262" stroke="#fff" stroke-width="7" opacity="0.93"/><path d="M300 270L320 460" stroke="#fff" stroke-width="7" opacity="0.93"/>`
      + `<rect width="358" height="448" filter="${k.url("arena")}" opacity="0.24"/>`
      + `<g mask="${k.url("hueco")}">${k.lleno(k.mezcla(k.oscurecer(p.fondo, 0.72), "#10122a", 0.35), 'opacity="0.66"')}</g>${k.lleno(k.url("baja"))}`
      + k.cabecera({ dibujo: "pala", fuente: "sansGruesa", tam: 14.5, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas;
    return k.defs(...defsPelota(k), k.difuminar("cae", 1.8)) + sitios(total).map((a, j) => {
      const x = k.n(RX + a.x * E), y = k.n(RY + a.y * E), r = a.r * E, ultimo = j === total - 1, hay = j < llenas;
      if (ultimo) return `${hay ? `<circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${p.acento2}"/>` : ""}${k.dibujo({ cx: x, cy: y, ancho: r * 1.2, alto: r * 1.2, color: hay ? "#2c1604" : "#ffffff", marca: c.marca })}`;
      return hay ? `<ellipse cx="${k.n(x + r * 0.42)}" cy="${k.n(y + r * 0.48)}" rx="${k.n(r * 0.95)}" ry="${k.n(r * 0.76)}" transform="rotate(42 ${k.n(x + r * 0.42)} ${k.n(y + r * 0.48)})" fill="${k.oscurecer(p.fondo, 0.86)}" opacity="0.5" filter="${k.url("cae")}"/>${pelota(k, { x, y, r: r * 0.86, giro: (j * 67 + 20) % 180 })}` : "";
    }).join("");
  },
};
