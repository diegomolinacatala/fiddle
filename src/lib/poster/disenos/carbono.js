import { CABEZA, agujero, carbono, medioAncho, relieve, repartir } from "../padel";

// CARBONO — la pala tan de cerca que es la tarjeta entera: sarga de carbono mate y, taladrado en ella, un agujero
// por partido. Cada uno que se juega se remata con un casquillo de oro; el último lleva grabado el premio.
const E = 1.62, CX = 179, CY = 54 + 122 * E;
const sitios = (n) => repartir(n, { alto: [(80 - CY) / E, (197 - CY) / E], mitad: (y) => medioAncho(Math.max(-121, y)) - 13, radio: 11.5, llenado: 0.36, maxPaso: 1.35 });

export default {
  id: "carbono",
  nombre: "Carbono",
  idea: "La pala de cerca: cada partido remata un agujero en oro",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "oscura",
  paleta: "oro",
  paletas: {
    oro: { nombre: "Oro", fondo: "#0c0d10", fondo2: "#2a2d34", tinta: "#f7f1e4", suave: "#b9b1a0", acento: "#e2b45c", acento2: "#fff0c4" },
    azul: { nombre: "Azul", fondo: "#071229", fondo2: "#1b3a80", tinta: "#f3f7ff", suave: "#a9bbde", acento: "#dfe6f2", acento2: "#ffffff" },
    cobre: { nombre: "Cobre", fondo: "#140d0b", fondo2: "#3b2820", tinta: "#fff3ea", suave: "#cbb0a1", acento: "#dd8a5c", acento2: "#ffdcc4" },
  },
  claveFondo: (v) => v.piezas.total,

  // Los agujeros van en el fondo: son de la pala, no del cliente.
  fondo(v, k) {
    const { p } = k, taladros = sitios(v.piezas.total).map((a) => agujero(k, a.x, a.y, a.r)).join("");
    return k.defs(
      carbono(k, { celda: 1.7, claro: k.mezcla(p.fondo, p.fondo2, 0.72), oscuro: k.oscurecer(p.fondo, 0.15) }),
      relieve(k, "canto", { grueso: 1.1, fuerza: 3.4, brillo: 0.75, color: k.mezcla(p.acento2, "#ffffff", 0.4), exponente: 18 }),
      k.radial("sala", [[0, k.mezcla(p.fondo2, p.acento, 0.12), 1], [0.7, p.fondo, 1], [1, k.oscurecer(p.fondo, 0.5), 1]], { cx: 60, cy: 10, r: 300, puntos: true }),
      // La luz de una ventana alta, que resbala por la cara.
      k.radial("luz", [[0, "#ffffff", 0.27], [0.4, "#ffffff", 0.09], [1, "#ffffff", 0]], { cx: 92, cy: 92, r: 190, puntos: true }),
      k.lineal("noche", [[0, "#000", 0], [0.5, "#000", 0.25], [1, "#000", 0.8]], { x1: 90, y1: 60, x2: 300, y2: 400, puntos: true }),
      k.lineal("baja", [[0, p.fondo, 0], [1, p.fondo, 0.92]], { x1: 0, y1: 312, x2: 0, y2: 368, puntos: true }),
      k.lineal("marco", [[0, k.mezcla(p.fondo2, "#ffffff", 0.3), 1], [0.5, p.fondo2, 1], [1, p.fondo, 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }),
      k.recorte("cara", `<path d="${CABEZA}" transform="translate(${CX} ${CY}) scale(${E})"/>`), k.difuminar("cae", 7),
    ) + k.lleno(k.url("sala"))
      + `<path d="${CABEZA}" transform="translate(${CX + 5} ${CY + 9}) scale(${E})" fill="#000" opacity="0.7" filter="${k.url("cae")}"/>`
      + `<g transform="translate(${CX} ${CY}) scale(${E})"><path d="${CABEZA}" fill="${k.url("marco")}" filter="${k.url("canto")}"/><g filter="${k.url("canto")}"><path d="${CABEZA}${taladros}" fill-rule="evenodd" fill="${k.url("carbono")}" transform="translate(0 -0.500) scale(0.945)"/></g><path d="${CABEZA}" transform="translate(0 -0.500) scale(0.9)" fill="none" stroke="${p.acento}" stroke-width="0.700" opacity="0.75"/></g>`
      + `<g clip-path="${k.url("cara")}">${k.lleno(k.url("luz"))}${k.lleno(k.url("noche"))}</g>${k.lleno(k.url("baja"))}`
      + k.cabecera({ dibujo: "pala", fuente: "sans", tam: 14.5, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas, S = 0.945 * E;
    const casquillos = sitios(total).map((a, j) => {
      const x = k.n(CX + a.x * S), y = k.n(CY - 0.5 * E + a.y * S), r = a.r * S, ultimo = j === total - 1, hay = j < llenas;
      const hondo = `<circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${k.url("hondo")}"/><path d="${k.arco(x, y, r * 0.95, 300, 75)}" fill="none" stroke="#000" stroke-width="${k.n(r * 0.16)}" opacity="0.65"/><path d="${k.arco(x, y, r * 0.98, 115, 215)}" fill="none" stroke="#fff" stroke-width="${k.n(Math.max(0.5, r * 0.05))}" opacity="0.5"/>`;
      const aro = (o = 1) => `<circle cx="${x}" cy="${y}" r="${k.n(r * 0.94)}" fill="none" stroke="${k.url("oro")}" stroke-width="${k.n(r * 0.26)}" opacity="${o}"/><circle cx="${x}" cy="${y}" r="${k.n(r * 1.07)}" fill="none" stroke="#000" stroke-width="0.700" opacity="0.6"/><circle cx="${x}" cy="${y}" r="${k.n(r * 0.81)}" fill="none" stroke="${k.oscurecer(p.acento, 0.65)}" stroke-width="0.800"/><path d="${k.arco(x, y, r * 0.98, 285, 350)}" fill="none" stroke="#fff" stroke-width="${k.n(r * 0.07)}" stroke-linecap="round" opacity="0.95"/>`;
      if (ultimo) return `${hondo}${hay ? `<circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${k.url("oro")}"/>` : ""}${aro(hay ? 1 : 0.55)}${k.dibujo({ cx: x, cy: y, ancho: r * 0.98, alto: r * 0.98, color: hay ? k.oscurecer(p.acento, 0.78) : p.acento, marca: c.marca })}`;
      return hondo + (hay ? aro() : "");
    }).join("");
    const cifra = { tam: k.tam(v.titular, { fuente: "serif", max: 58, ancho: 58 }), fuente: "serif" };
    return k.defs(k.lineal("oro", [[0, p.acento2, 1], [0.28, p.acento, 1], [0.5, k.oscurecer(p.acento, 0.42), 1], [0.72, p.acento, 1], [1, p.acento2, 1]], { x1: 0.1, y1: 0, x2: 0.9, y2: 1 }), k.radial("hondo", [[0, "#000", 1], [0.75, k.oscurecer(p.fondo, 0.55), 1], [1, k.mezcla(p.fondo, p.fondo2, 0.6), 1]], { cx: 0.6, cy: 0.65, r: 0.6 }))
      + casquillos + k.texto(v.titular, { x: 74, y: 288, ...cifra, color: p.tinta, ancla: "medio" }) + k.texto(v.unidad, { x: 284, y: 288, tam: 25, fuente: "serif", color: p.acento, ancla: "medio" });
  },
};
