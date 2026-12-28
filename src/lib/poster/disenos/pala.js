import { defsPala, defsPelota, pala, pelota } from "../padel";

// PALA — una pala de carbono en grande, y los puntos son sus agujeros: cada partido encaja una pelota en
// el suyo. El último, con un aro de oro, lleva el dibujo del premio. El mango baja por detrás del código.
const ESCALA = 1.16, CX = 179, CY = 188;

/** N agujeros repartidos en filas por la parte de la cabeza que se ve (el arte de y 62 a 196). */
function agujerosDe(cuantos) {
  const arriba = (68 - CY) / ESCALA, abajo = (195 - CY) / ESCALA;
  const ancho = (y) => 2 * 91 * Math.sqrt(Math.max(0.05, 1 - ((y + 8) / 112) ** 2));
  let mejor = null;
  for (let filas = 1; filas <= 6 && filas <= cuantos; filas++) {
    const alto = (abajo - arriba) / filas, ys = Array.from({ length: filas }, (_, i) => arriba + alto * (i + 0.5));
    // Donde menos cabe es en el borde de arriba de la fila, no en su centro.
    const anchos = ys.map((y) => ancho(y - alto * 0.22)), suma = anchos.reduce((a, b) => a + b, 0), cuenta = anchos.map((w) => Math.max(1, Math.floor((cuantos * w) / suma)));
    while (cuenta.reduce((a, b) => a + b, 0) < cuantos) { const i = cuenta.map((c, j) => anchos[j] / (c + 1)).reduce((m, x, j, l) => (x > l[m] ? j : m), 0); cuenta[i]++; }
    while (cuenta.reduce((a, b) => a + b, 0) > cuantos) cuenta[cuenta.indexOf(Math.max(...cuenta))]--;
    const lado = Math.min(alto, ...cuenta.map((c, i) => anchos[i] / c));
    if (!mejor || lado > mejor.lado) mejor = { lado, ys, anchos, cuenta };
  }
  const { lado, ys, anchos, cuenta } = mejor, r = Math.min(20, lado * 0.42);
  return cuenta.flatMap((c, i) => { const paso = Math.min(anchos[i] / c, lado * 1.3); return Array.from({ length: c }, (_, j) => ({ x: (j - (c - 1) / 2) * paso, y: ys[i], r })); });
}

export default {
  id: "pala",
  nombre: "Pala",
  idea: "Una pala de carbono: cada partido encaja una pelota en un agujero",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "oscura",
  paleta: "noche",
  paletas: {
    noche: { nombre: "Noche", fondo: "#07122e", fondo2: "#1c4fc0", tinta: "#ffffff", suave: "#a9bfee", acento: "#d6f23c", acento2: "#ffc145" },
    fuego: { nombre: "Fuego", fondo: "#1c0708", fondo2: "#b3241f", tinta: "#fff6f0", suave: "#ecb5a8", acento: "#ff7a2f", acento2: "#ffc145" },
    menta: { nombre: "Menta", fondo: "#04201f", fondo2: "#0c8274", tinta: "#f2fffb", suave: "#a3d8cd", acento: "#4df0c0", acento2: "#ffc145" },
  },

  fondo(v, k) {
    const { p } = k;
    const rayos = Array.from({ length: 9 }, (_, i) => `<path d="M${-60 + i * 62} 460L${40 + i * 62} -20H${58 + i * 62}L${-28 + i * 62} 460Z" fill="#ffffff" opacity="${i % 2 ? 0.025 : 0.05}"/>`).join("");
    return k.defs(
      k.radial("luz", [[0, k.mezcla(p.fondo2, "#ffffff", 0.12), 1], [0.42, p.fondo2, 0.75], [1, p.fondo, 0]], { cx: 179, cy: 170, r: 230, puntos: true }),
      // Bajo los campos de Wallet la pala se apaga: el cuello claro no dejaba leer el premio.
      k.lineal("baja", [[0, p.fondo, 0], [1, p.fondo, 0.94]], { x1: 0, y1: 318, x2: 0, y2: 362, puntos: true }),
      ...defsPala(k, { cara: k.mezcla(p.fondo, "#15171d", 0.55), canto: p.acento }),
    ) + k.lleno(p.fondo) + k.lleno(k.url("luz")) + rayos
      + pala(k, {
        x: CX, y: CY, escala: ESCALA, agujeros: [], acento: p.acento,
        adorno: `<path d="M-110 60L110 -30V-6L-110 84Z" fill="${p.acento}" opacity="0.9"/><path d="M-110 92L110 2V10L-110 100Z" fill="${p.acento}" opacity="0.55"/><path d="M-110 -130H-40L-110 -40Z" fill="${p.fondo2}" opacity="0.8"/>`,
      })
      + k.lleno(k.url("baja")) + k.cabecera({ dibujo: "pala", fuente: "ancha", tam: 13, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas, sitios = agujerosDe(total);
    const cuerpo = sitios.map((a, j) => {
      const x = CX + a.x * ESCALA, y = CY + a.y * ESCALA, r = a.r * ESCALA, ultimo = j === total - 1, hay = j < llenas;
      const agujero = `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="${k.url("hondo")}"/><path d="${k.arco(x, y, r, 95, 235)}" fill="none" stroke="#fff" stroke-width="${k.n(Math.max(0.8, r * 0.08))}" opacity="0.55"/><path d="${k.arco(x, y, r * 0.93, 290, 70)}" fill="none" stroke="#000" stroke-width="${k.n(r * 0.16)}" opacity="0.7"/>`;
      if (ultimo) return `${hay ? `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="${p.acento2}"/>` : agujero}<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="none" stroke="${k.url("oro")}" stroke-width="${k.n(Math.max(1.2, r * 0.13))}"/>${k.dibujo({ cx: x, cy: y, ancho: r * 1.14, alto: r * 1.14, color: hay ? "#2a1a00" : p.acento2, marca: c.marca })}`;
      if (!hay) return agujero;
      return `${agujero}<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r * 1.5)}" fill="${k.url("brilla")}"/>${pelota(k, { x, y, r: r * 0.93, giro: (j * 53 + 15) % 180 })}`;
    }).join("");
    return k.defs(...defsPelota(k), k.radial("brilla", [[0.5, "#eaff5a", 0.55], [1, "#eaff5a", 0]]), k.radial("hondo", [[0, "#000", 1], [0.8, k.oscurecer(p.fondo, 0.5), 1], [1, "#000", 1]]), k.lineal("oro", [[0, "#fff0bd", 1], [0.5, "#d99a2b", 1], [1, "#ffe08a", 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }))
      + cuerpo
      + k.texto(v.titular, { x: 35, y: 93, tam: k.tam(v.titular, { fuente: "ancha", max: 48, ancho: 50 }), fuente: "ancha", color: p.tinta })
      + k.texto(v.unidad, { x: 323, y: 93, tam: 17, fuente: "ancha", color: p.tinta, ancla: "fin", ancho: 54 });
  },
};
