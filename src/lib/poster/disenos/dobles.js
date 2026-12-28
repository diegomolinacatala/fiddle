import { defsPala, defsPelota, pala, pelota } from "../padel";

// DOBLES — el pádel se juega en pareja, y esta tarjeta también: a un lado el club y al otro lo que se gana, que
// puede ser de otro negocio. El dibujo del premio es el de la tarjeta (una jarra, una hamburguesa…): nunca el logo de
// nadie. Un cartel de velada, con la trama de los tebeos.
const CORTE = "M20 0H214L132 448H20Z", OTRO = "M214 0H338V448H132Z";

export default {
  id: "dobles",
  nombre: "Dobles",
  idea: "A un lado el partido y al otro el premio, aunque lo ponga otro negocio",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "oscura",
  paleta: "derbi",
  paletas: {
    derbi: { nombre: "Derbi", fondo: "#123a9e", fondo2: "#d3222a", tinta: "#ffffff", suave: "#d5e0ff", acento: "#ffd12e", acento2: "#2f74f2" },
    selva: { nombre: "Selva", fondo: "#0b5138", fondo2: "#c2570c", tinta: "#ffffff", suave: "#c9ecd9", acento: "#d6f23c", acento2: "#159a68" },
    violeta: { nombre: "Violeta", fondo: "#3d1a86", fondo2: "#c21e6b", tinta: "#ffffff", suave: "#e0d1ff", acento: "#ffd12e", acento2: "#7a42e6" },
  },

  fondo(v, k) {
    const { p } = k, rayos = (cx, cy, color, n = 18) => Array.from({ length: n }, (_, i) => { const [a, b] = k.enCirculo(cx, cy, 520, (i * 360) / n), [c, d] = k.enCirculo(cx, cy, 520, ((i + 0.5) * 360) / n); return `<path d="M${cx} ${cy}L${a} ${b}L${c} ${d}Z" fill="${color}"/>`; }).join("");
    const trama = (color, invertida) => Array.from({ length: 15 }, (_, f) => Array.from({ length: 34 }, (_, i) => { const y = 442 - f * 9, r = 3.9 * (1 - f / 15); return `<circle cx="${k.n(15 + i * 10 + (f % 2) * 5)}" cy="${y}" r="${k.n(r)}"/>`; }).join("")).join("").replace(/^/, `<g fill="${color}" opacity="${invertida ? 0.3 : 0.35}">`) + "</g>";
    const derecha = k.oscurecer(p.fondo2, 0.08);
    return k.defs(k.recorte("izq", `<path d="${CORTE}"/>`), k.recorte("der", `<path d="${OTRO}"/>`), k.sombra("filo", { dx: 3, dy: 0, r: 5, a: 0.5 }), k.lineal("baja", [[0, p.fondo, 0], [1, p.fondo, 1]], { x1: 0, y1: 300, x2: 0, y2: 372, puntos: true }), ...defsPala(k, { cara: "#161a24", canto: p.acento }))
      + `<g clip-path="${k.url("izq")}">${k.lleno(p.fondo)}<g opacity="0.55">${rayos(92, 126, p.acento2)}</g>${trama(k.oscurecer(p.fondo, 0.5))}</g>`
      + `<g clip-path="${k.url("der")}">${k.lleno(derecha)}<g opacity="0.55">${rayos(257, 118, k.aclarar(p.fondo2, 0.16))}</g>${trama(k.oscurecer(p.fondo2, 0.6), true)}</g>`
      + `<g clip-path="${k.url("izq")}">${pala(k, { x: 111, y: 119, escala: 0.6, giro: 24, acento: p.acento, adorno: `<path d="M-110 66L110 -24V8L-110 98Z" fill="${p.acento2}"/><path d="M-110 -130H-30L-110 -30Z" fill="${p.acento}"/>` })}</g>`
      + `<path d="M214 0L132 448" stroke="#ffffff" stroke-width="6" filter="${k.url("filo")}"/>${k.lleno(k.url("baja"))}`
      + k.cabecera({ dibujo: "pala", fuente: "estrechaCursiva", tam: 19, mayusculas: true, espaciado: 0.4, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas;
    const { lado, puntos } = k.rejilla(total, { x0: 40, x1: 318, y0: 168, y1: 193, hueco: total > 14 ? 2.5 : 5, maxFilas: total > 14 ? 2 : 1 });
    const cuenta = puntos.map((q, j) => (j === total - 1
      ? `<circle cx="${q.x}" cy="${q.y}" r="${k.n(lado * 0.5)}" fill="${p.acento}"/>${k.dibujo({ cx: q.x, cy: q.y, ancho: lado * 0.62, alto: lado * 0.62, color: "#14161c", marca: c.marca })}`
      : j < llenas ? pelota(k, { x: q.x, y: q.y, r: lado * 0.47, giro: (j * 61 + 12) % 180 }) : `<circle cx="${q.x}" cy="${q.y}" r="${k.n(lado * 0.42)}" fill="#ffffff" fill-opacity="0.1" stroke="#ffffff" stroke-width="1.300" stroke-opacity="0.75"/>`)).join("");
    const rotulo = (t, o) => k.texto(t, { ...o, fuente: "estrechaCursiva", color: "#0d0f16", extra: 'stroke="#0d0f16" stroke-width="420" stroke-linejoin="round"' }) + k.texto(t, { ...o, fuente: "estrechaCursiva" });
    // La pegatina del premio: su silueta engordada en blanco, con su sombra.
    return k.defs(...defsPelota(k), `<filter id="${k.id("pegatina")}" x="-30%" y="-30%" width="160%" height="170%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="4.500" result="g"/><feGaussianBlur in="g" stdDeviation="0.6" result="s"/><feFlood flood-color="#ffffff"/><feComposite in2="s" operator="in" result="blanco"/><feOffset in="g" dx="4" dy="5" result="o"/><feFlood flood-color="#0d0f16"/><feComposite in2="o" operator="in" result="negro"/><feMerge><feMergeNode in="negro"/><feMergeNode in="blanco"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`)
      + `<g filter="${k.url("pegatina")}" transform="rotate(7 262 106)">${k.dibujo({ cx: 262, cy: 106, ancho: 92, alto: 88, color: k.mezcla(p.acento, "#d97a00", 0.3), marca: c.marca })}</g>`
      + `<rect x="20" y="160" width="318" height="41" fill="#0d0f16" opacity="0.88"/><rect x="20" y="158.500" width="318" height="2" fill="${p.acento}"/>${cuenta}`
      + rotulo(v.titular, { x: 35, y: 152, tam: k.tam(v.titular, { fuente: "estrechaCursiva", max: 62, ancho: 54 }), color: "#ffffff" })
      + rotulo(v.unidad, { x: 39 + k.ancho(v.titular, { fuente: "estrechaCursiva", tam: k.tam(v.titular, { fuente: "estrechaCursiva", max: 62, ancho: 54 }) }), y: 152, tam: 20, color: p.acento });
  },
};
