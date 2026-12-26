// HORNO — algo recién horneado sobre su pala, con una porción por punto. QUÉ es sale del dibujo de
// la tienda: pizza, donut, roscón, galleta u hogaza; con cualquier otro (una taza, unas tijeras) es una
// tarta con ese dibujo espolvoreado en cacao. Se pinta UNA vez, entero, y se recorta por las porciones
// ganadas: los ingredientes casan de una a otra. Va por encima del código, nunca debajo: el código
// tapaba media pizza y no se veía cuánto faltaba (lo vio Víctor, 26-12-2026).

const R = 124; // todo se hornea a este radio y luego se encoge a su sitio
const DE_LA_MARCA = { pizza: "pizza", donut: "donut", roscon: "roscon", galleta: "galleta", pan: "hogaza" };
const queEs = (k, marca) => DE_LA_MARCA[k.caja({ cx: 0, cy: 0, ancho: 1, marca }).nombre] || "tarta";

/** Dónde va cada cartilla: una, grande y a la derecha de la cuenta; dos o tres, en fila. */
const sitios = (n) => (n === 1 ? [{ cx: 239, cy: 121, r: 69 }] : n === 2 ? [{ cx: 107, cy: 144, r: 48 }, { cx: 251, cy: 144, r: 48 }] : [78, 179, 280].map((cx) => ({ cx, cy: 146, r: 41 })));

/** Los cacharros de la cocina, con su azar: manchas, contornos a mano y repartos parejos. */
function cocina(k, semilla) {
  const az = k.azar(semilla), n = k.n;
  return {
    az,
    mancha: (d0, d1, a, b, c, o) => { const g = az() * 360, [x, y] = k.enCirculo(0, 0, d0 + az() * (d1 - d0), g); return `<ellipse cx="${x}" cy="${y}" rx="${n(a[0] + az() * (a[1] - a[0]))}" ry="${n(b[0] + az() * (b[1] - b[0]))}" transform="rotate(${n(g + 90 * az())} ${x} ${y})" fill="${c}" opacity="${n(o[0] + az() * (o[1] - o[0]))}"/>`; },
    varias: (cuantas, f) => Array.from({ length: cuantas }, (_, i) => f(i)).join(""),
    contorno(r, a) { const q = Array.from({ length: 60 }, (_, i) => k.enCirculo(0, 0, r + Math.sin(i * 1.7) * a + Math.sin(i * 0.63 + 1) * a * 1.4, i * 6)); return `${k.curva([...q, q[0]])}Z`; },
    // En espiral de girasol, con un poco de desorden. `hueco`: desde qué radio (un donut no tiene centro).
    girasol: (cuantos, r, desde = 0, hueco = 0) => Array.from({ length: cuantos }, (_, i) => k.enCirculo(0, 0, Math.sqrt(hueco * hueco + ((i + 0.6) / cuantos) * (r * r - hueco * hueco)), desde + i * 137.5 + az() * 14)),
  };
}

// Lo que se repite de una cosa a otra, en (x, y). Los colores son de comida: no salen de la paleta.
const hoja = (k, x, y, g, t) => `<g transform="translate(${x} ${y}) rotate(${k.n(g)}) scale(${k.n(t)})"><path d="M-13 1.5Q-4 -8 13 1Q-2 11 -13 1.5Z" fill="#3b1a05" opacity="0.42" transform="translate(1.5 2.6)"/><path d="M-13 0Q-4 -9.5 13 -0.5Q-2 9.5 -13 0Z" fill="#2f7a24"/><path d="M-13 0Q-4 -9.5 13 -0.5Q-1 -2 -13 0Z" fill="#5fae3a"/><path d="M-12 0Q0 -1.6 11.5 -0.5" fill="none" stroke="#c9ec9a" stroke-width="0.7" opacity="0.8"/></g>`;
const bola = (k, x, y, r, c) => `<ellipse cx="${k.n(x + r * 0.16)}" cy="${k.n(y + r * 0.3)}" rx="${k.n(r * 1.04)}" ry="${k.n(r)}" fill="#2a0c02" opacity="0.42"/><circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${k.oscurecer(c, 0.3)}"/><circle cx="${k.n(x - r * 0.08)}" cy="${k.n(y - r * 0.1)}" r="${k.n(r * 0.86)}" fill="${c}"/><circle cx="${k.n(x - r * 0.2)}" cy="${k.n(y - r * 0.24)}" r="${k.n(r * 0.52)}" fill="${k.aclarar(c, 0.22)}"/><ellipse cx="${k.n(x - r * 0.36)}" cy="${k.n(y - r * 0.44)}" rx="${k.n(r * 0.24)}" ry="${k.n(r * 0.15)}" transform="rotate(-35 ${k.n(x - r * 0.36)} ${k.n(y - r * 0.44)})" fill="#fff" opacity="0.9"/>`;
const naranja = (k, x, y, r) => `<circle cx="${k.n(x + r * 0.1)}" cy="${k.n(y + r * 0.2)}" r="${r}" fill="#2a0c02" opacity="0.4"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f07f13"/><circle cx="${x}" cy="${y}" r="${k.n(r * 0.86)}" fill="#ffe2ad"/>${Array.from({ length: 8 }, (_, i) => `<path d="${k.gajo(x, y, r * 0.1, r * 0.77, i * 45 + 4, i * 45 + 41)}" fill="${i % 2 ? "#ff9d2b" : "#ffab45"}"/>`).join("")}`;
const onza = (k, x, y, l, g) => `<g transform="translate(${x} ${y}) rotate(${k.n(g)})"><path d="M${-l} ${-l * 0.7}L${l * 0.8} ${-l * 0.9}L${l} ${l * 0.6}L${-l * 0.3} ${l}L${-l * 1.05} ${l * 0.4}Z" fill="#1c0a03" opacity="0.45" transform="translate(${k.n(l * 0.12)} ${k.n(l * 0.3)})"/><path d="M${-l} ${-l * 0.7}L${l * 0.8} ${-l * 0.9}L${l} ${l * 0.6}L${-l * 0.3} ${l}L${-l * 1.05} ${l * 0.4}Z" fill="#3d1d0e" stroke="#3d1d0e" stroke-width="${k.n(l * 0.3)}" stroke-linejoin="round"/><path d="M${-l * 0.7} ${-l * 0.5}L${l * 0.6} ${-l * 0.68}L${l * 0.5} ${l * 0.1}L${-l * 0.6} ${l * 0.2}Z" fill="#6b3a20"/><path d="M${-l * 0.6} ${-l * 0.42}L${l * 0.4} ${-l * 0.56}" stroke="#c98d63" stroke-width="${k.n(l * 0.14)}" stroke-linecap="round"/></g>`;
const FIDEOS = ["#ffffff", "#ffd23f", "#45b8f2", "#ff4f79", "#5cc97f"];
const fideo = (k, x, y, g, c, t = 1) => `<g transform="translate(${x} ${y}) rotate(${k.n(g)}) scale(${t})"><rect x="-5" y="-0.6" width="10.6" height="4" rx="2" fill="#2a0c02" opacity="0.35"/><rect x="-5" y="-1.9" width="10" height="3.8" rx="1.9" fill="${c}"/><rect x="-3.6" y="-1.2" width="5" height="1" rx="0.5" fill="#fff" opacity="0.65"/></g>`;
const espiga = (k, x, y, g, t) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${t})"><path d="M0 46Q2 10 0 -34" fill="none" stroke="#a8761f" stroke-width="2.4" stroke-linecap="round"/>${Array.from({ length: 6 }, (_, i) => [-1, 1].map((s) => `<path d="M0 ${14 - i * 9}Q${s * 11} ${8 - i * 9} ${s * 8} ${-5 - i * 9}Q${s * 1} ${2 - i * 9} 0 ${14 - i * 9}Z" fill="${s < 0 ? "#f0c25a" : "#d79a2f"}" stroke="#8a5a12" stroke-width="0.6"/><path d="M${s * 8} ${-5 - i * 9}L${s * 13} ${-20 - i * 9}" stroke="#d9a53c" stroke-width="0.8"/>`).join("")).join("")}<path d="M0 -38Q5 -46 0 -58Q-5 -46 0 -38Z" fill="#e6b144" stroke="#8a5a12" stroke-width="0.6"/></g>`;

// Cada cosa: `hueco` (el radio del agujero), `alto` (lo que se le ve de canto) y `canto` (sus capas, de
// abajo arriba), `pinta` entera a radio R, y lo que deja en la mesa, alrededor de (0, 0).
const COSAS = {
  pizza: {
    hueco: 0, alto: 5, canto: ["#8a4a17", "#c98638"],
    defs: (k) => [
      k.radial("masa", [[0.84, "#f7d58f", 1], [0.92, "#e9ac56", 1], [0.98, "#b9692a", 1], [1, "#7d3c12", 1]], { cx: 0, cy: 0, r: R + 1.5, puntos: true }),
      k.radial("queso", [[0, "#ffdf7c", 1], [0.75, "#fbc64c", 1], [1, "#eda02c", 1]], { cx: -20, cy: -30, r: R, puntos: true }), k.radial("salami", [[0, "#dd4a30", 1], [0.7, "#c22d1b", 1], [1, "#a01c10", 1]], { cx: 0.4, cy: 0.35, r: 0.65 }),
    ],
    pinta(k) {
      const { az, mancha, varias, contorno, girasol } = cocina(k, "masa"), n = k.n;
      const salami = girasol(17, 97).map(([x, y]) => { const r = 12.5 + az() * 1.6; return `<ellipse cx="${n(x + 1.6)}" cy="${n(y + 2.8)}" rx="${n(r + 0.7)}" ry="${n(r)}" fill="#6b1f05" opacity="0.5"/><circle cx="${x}" cy="${y}" r="${n(r)}" fill="#8f150e"/><circle cx="${n(x - 0.4)}" cy="${n(y - 0.5)}" r="${n(r * 0.89)}" fill="${k.url("salami")}"/>${varias(7, () => { const [a, b] = k.enCirculo(x, y, Math.sqrt(az()) * r * 0.75, az() * 360); return `<circle cx="${a}" cy="${b}" r="${n(0.6 + az())}" fill="#ffc3a3" opacity="0.6"/>`; })}<path d="${k.arco(x, y, r * 0.7, 285, 350)}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" opacity="0.5"/>`; }).join("");
      const olivas = girasol(8, 92, 23).map(([x, y]) => `<circle cx="${n(x + 0.9)}" cy="${n(y + 1.7)}" r="4.9" fill="#3b1a05" opacity="0.45"/><circle cx="${x}" cy="${y}" r="3.6" fill="none" stroke="#22201f" stroke-width="2.7"/>`).join("");
      return `<path d="${contorno(R, 0.7)}" fill="${k.url("masa")}"/>${varias(40, () => mancha(112, 120, [2, 8], [1, 3], "#fff0c4", [0.25, 0.65]))}${varias(60, () => mancha(113, 123, [1.5, 7], [1.2, 4.2], az() < 0.35 ? "#5a2509" : "#a3551c", [0.2, 0.65]))}`
        + `<path d="${contorno(R - 15, 1)}" fill="#c22f12"/><path d="${contorno(R - 18, 1.6)}" fill="${k.url("queso")}"/>${varias(50, () => mancha(8, 96, [5, 18], [4, 13], ["#fff3bd", "#ffe48c", "#f3a834", "#e98a22"][Math.floor(az() * 4)], [0.22, 0.6]))}${varias(28, () => mancha(12, 100, [1.5, 6], [1, 4], "#a84a12", [0.2, 0.55]))}`
        + salami + olivas + girasol(9, 84, 60).map(([x, y]) => hoja(k, x, y, az() * 360, 0.85 + az() * 0.35)).join("");
    },
    mesa: (k) => bola(k, -10, 22, 17, "#e2331f") + bola(k, 19, 33, 12.5, "#e2331f") + `<path d="M-10 8l-7 -3l5 6l-6 5l8 -1l3 6l2 -7l7 0l-6 -5l3 -6z" fill="#3f8a2c"/>` + hoja(k, 4, -14, 24, 1.6) + hoja(k, -16, -26, 140, 1.4) + hoja(k, 18, -32, -40, 1.1),
  },

  galleta: {
    hueco: 0, alto: 7, canto: ["#7a4418", "#a9682b"],
    defs: (k) => [k.radial("galleta", [[0, "#f0c17c", 1], [0.62, "#e0a254", 1], [0.9, "#c07f36", 1], [1, "#8a5120", 1]], { cx: -14, cy: -20, r: R + 8, puntos: true })],
    pinta(k) {
      const { az, mancha, varias, contorno, girasol } = cocina(k, "galleta"), n = k.n;
      const grietas = varias(15, () => { const [x, y] = k.enCirculo(0, 0, 30 + az() * 78, az() * 360), g = az() * 360; return `<path d="M-14 0Q-6 ${n(-5 + az() * 10)} 0 0T14 ${n(-3 + az() * 6)}" transform="translate(${x} ${y}) rotate(${n(g)})" fill="none" stroke="#8a5120" stroke-width="${n(1.2 + az() * 1.5)}" stroke-linecap="round" opacity="0.5"/>`; });
      return `<path d="${contorno(R - 1, 1.9)}" fill="${k.url("galleta")}"/>${varias(56, () => mancha(5, 116, [4, 16], [3, 11], az() < 0.55 ? "#ffdca2" : "#a9682b", [0.12, 0.38]))}${grietas}${varias(110, () => mancha(4, 119, [0.6, 1.8], [0.6, 1.5], az() < 0.5 ? "#fff0cf" : "#7a4418", [0.3, 0.75]))}`
        + girasol(25, 108).map(([x, y]) => onza(k, x, y, 6.5 + az() * 5, az() * 360)).join("");
    },
    mesa: (k) => onza(k, -8, 20, 14, 12) + onza(k, 20, 4, 9.5, 60) + onza(k, -20, -14, 8, -30) + onza(k, 10, -24, 6, 15) + onza(k, 25, 32, 5, 100),
  },

  donut: {
    hueco: 45, alto: 9, canto: ["#8a4f1d", "#c98a45"],
    defs: (k, glasa) => [
      k.radial("bollo", [[0.35, "#9c5f28", 1], [0.46, "#dda15b", 1], [0.86, "#e0a55f", 1], [1, "#9a5c25", 1]], { cx: 0, cy: 0, r: R, puntos: true }),
      k.lineal("glasa", [[0, k.aclarar(glasa, 0.34), 1], [0.55, glasa, 1], [1, k.oscurecer(glasa, 0.17), 1]], { x1: -70, y1: -100, x2: 60, y2: 110, puntos: true }),
    ],
    pinta(k, { glasa }) {
      const { az, contorno, girasol } = cocina(k, "donut"), onda = (r, a, f) => { const q = Array.from({ length: 72 }, (_, i) => k.enCirculo(0, 0, r + Math.sin((i * f * Math.PI) / 36) * a + Math.sin(i * 0.71) * a * 0.5, i * 5)); return `${k.curva([...q, q[0]])}Z`; };
      const bano = `${onda(108, 4.6, 11)}${onda(61, 2.6, 7)}`;
      return `<path fill-rule="evenodd" d="${contorno(R - 1, 0.7)}${contorno(45, 0.4)}" fill="${k.url("bollo")}"/><path fill-rule="evenodd" d="${bano}" fill="#5b2408" opacity="0.35" transform="translate(1.5 3.5)"/><path fill-rule="evenodd" d="${bano}" fill="${k.url("glasa")}"/><path d="${bano}" fill="none" stroke="${k.aclarar(glasa, 0.55)}" stroke-width="1.6" opacity="0.7"/>`
        + `<path d="${k.arco(0, 0, 95, 292, 338)}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.6"/><path d="${k.arco(0, 0, 95, 345, 352)}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.5"/><path d="${k.arco(0, 0, 70, 120, 168)}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.35"/>`
        + girasol(66, 101, 10, 67).map(([x, y], i) => fideo(k, x, y, az() * 360, FIDEOS[i % 5], 1.05)).join("");
    },
    mesa: (k) => { const az = k.azar("fideos"); return Array.from({ length: 24 }, (_, i) => fideo(k, k.n(-34 + az() * 68), k.n(-46 + az() * 92), az() * 360, FIDEOS[i % 5], 1)).join(""); },
  },

  roscon: {
    hueco: 50, alto: 10, canto: ["#7a3d10", "#b8691f"],
    defs: (k) => [k.radial("brioche", [[0.39, "#8f4a14", 1], [0.5, "#cf7f28", 1], [0.68, "#f3b858", 1], [0.86, "#cc7a24", 1], [1, "#7f3f10", 1]], { cx: 0, cy: 0, r: R, puntos: true })],
    pinta(k) {
      const { az, mancha, varias, contorno, girasol } = cocina(k, "roscon"), n = k.n;
      const almendra = ([x, y]) => `<g transform="translate(${x} ${y}) rotate(${n(az() * 360)})"><ellipse cx="0.8" cy="1.6" rx="6.4" ry="3.6" fill="#5b2408" opacity="0.4"/><ellipse rx="6.2" ry="3.4" fill="#fbe6bf"/><ellipse rx="6.2" ry="3.4" fill="none" stroke="#c98c45" stroke-width="0.8"/></g>`;
      const azucar = ([x, y]) => `<path d="${k.poligono(x, y, 1.6 + az() * 2.2, 5, { giro: az() * 72 })}" fill="#ffffff" stroke="#d8c7a8" stroke-width="0.4"/>`;
      const fruta = varias(9, (i) => { const [x, y] = k.enCirculo(0, 0, 87, i * 40 + 20); return i % 3 === 0 ? bola(k, x, y, 14, "#d3202c") : i % 3 === 1 ? naranja(k, x, y, 16) : `<g transform="translate(${x} ${y}) rotate(${i * 40 + 20})"><rect x="-17" y="-6" width="34" height="14" rx="6" fill="#2a0c02" opacity="0.4"/><rect x="-17" y="-8.5" width="34" height="14" rx="6" fill="#3d9a4a"/><rect x="-14" y="-6.5" width="26" height="4.5" rx="2.2" fill="#a4e39a" opacity="0.8"/></g>`; });
      return `<path fill-rule="evenodd" d="${contorno(R - 1, 1.5)}${contorno(50, 1)}" fill="${k.url("brioche")}"/>${varias(36, () => mancha(56, 116, [5, 15], [3, 7], az() < 0.5 ? "#ffd98c" : "#8f4a14", [0.12, 0.34]))}<path d="${k.arco(0, 0, 104, 285, 345)}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.4"/>`
        + girasol(24, 114, 0, 58).map(almendra).join("") + fruta + girasol(58, 116, 40, 56).map(azucar).join("");
    },
    mesa: (k) => naranja(k, -10, 14, 25) + bola(k, 21, -12, 11, "#d3202c") + bola(k, 8, -29, 8.5, "#d3202c") + hoja(k, -14, -28, 200, 1.3),
  },

  hogaza: {
    hueco: 0, alto: 12, canto: ["#5f300f", "#8f4f1f"],
    defs: (k) => [k.radial("corteza", [[0, "#e8b06a", 1], [0.55, "#c47f3a", 1], [0.88, "#91521f", 1], [1, "#5f300f", 1]], { cx: -18, cy: -26, r: R + 12, puntos: true })],
    pinta(k) {
      const { az, mancha, varias, contorno } = cocina(k, "hogaza"), n = k.n;
      // Los cortes de antes de hornear, en cruz: se abren y enseñan la miga. A los lados, los pequeños.
      const tajo = (g, r0, r1, a) => `<g transform="rotate(${g})"><path d="M0 ${-r0}Q${a} ${-(r0 + r1) / 2} 0 ${-r1}Q${-a} ${-(r0 + r1) / 2} 0 ${-r0}Z" fill="#4f260b"/><path d="M${n(a * 0.12)} ${-r0 - 3}Q${n(a * 1.02)} ${-(r0 + r1) / 2} ${n(a * 0.12)} ${-r1 + 3}Q${n(-a * 0.62)} ${-(r0 + r1) / 2} ${n(a * 0.12)} ${-r0 - 3}Z" fill="#f4d6a0"/><path d="M${n(a * 0.16)} ${-r0 - 9}Q${n(a * 0.5)} ${-(r0 + r1) / 2} ${n(a * 0.16)} ${-r1 + 9}" fill="none" stroke="#dda963" stroke-width="2.4" opacity="0.8"/></g>`;
      return `<path d="${contorno(R - 1, 1.3)}" fill="${k.url("corteza")}"/>${varias(70, () => mancha(5, 114, [5, 18], [3, 10], az() < 0.5 ? "#f0c07a" : "#6b3510", [0.1, 0.28]))}`
        + varias(22, () => mancha(10, 96, [10, 26], [6, 15], "#fff6e6", [0.1, 0.26])) + varias(260, () => mancha(2, 116, [0.4, 1.5], [0.4, 1.3], "#ffffff", [0.35, 0.9]))
        + [0, 90, 180, 270].map((g) => tajo(g + 45, 9, 98, 26) + tajo(g + 14, 66, 108, 11) + tajo(g + 76, 66, 108, 11)).join("");
    },
    mesa: (k) => espiga(k, -14, 6, -16, 1) + espiga(k, 16, 10, 18, 0.86),
  },

  // La de cualquier dibujo: nata, el dibujo en cacao y una corona de rosetas con fruta.
  tarta: {
    hueco: 0, alto: 17, canto: ["#d59a4e", "#fff1d8", "#d59a4e", "#fff1d8"],
    defs: (k, glasa) => [k.radial("nata", [[0, k.mezcla(glasa, "#ffffff", 0.9), 1], [0.7, k.mezcla(glasa, "#fff9ee", 0.72), 1], [1, k.mezcla(glasa, "#fff9ee", 0.4), 1]], { cx: -18, cy: -26, r: R + 10, puntos: true })],
    pinta(k, { glasa, marca }) {
      const { az, varias, girasol } = cocina(k, "tarta"), n = k.n, crema = k.mezcla(glasa, "#ffffff", 0.5), honda = k.mezcla(glasa, k.oscurecer(glasa, 0.4), 0.55);
      const roseta = (i) => { const g = i * 15 + 7.5, [x, y] = k.enCirculo(0, 0, 107, g); return `<g transform="translate(${x} ${y}) rotate(${n(g)})"><circle cx="1" cy="2.4" r="14" fill="#5b2408" opacity="0.28"/><circle r="13.6" fill="${honda}"/><circle cx="-0.8" cy="-0.9" r="12.2" fill="${crema}"/><path d="M-9 3A9.4 9.4 0 1 1 7 6A6.6 6.6 0 1 1 -3 -5A4 4 0 1 1 3 1" fill="none" stroke="${honda}" stroke-width="2" stroke-linecap="round" opacity="0.75"/><circle cx="-1" cy="-1.4" r="3" fill="#fff"/></g>`; };
      const cacao = "#54260f";
      return `<circle r="${R - 1}" fill="${k.url("nata")}"/><circle r="91" fill="none" stroke="${honda}" stroke-width="1.4" opacity="0.5"/>`
        + girasol(190, 84).map(([x, y]) => `<circle cx="${n(x + (az() - 0.5) * 12)}" cy="${n(y + (az() - 0.5) * 12)}" r="${n(0.4 + az() * 0.9)}" fill="${cacao}" opacity="${n(0.12 + az() * 0.35)}"/>`).join("")
        + k.dibujo({ cx: 1.4, cy: 2, ancho: 126, alto: 118, color: "#ffffff", marca, opacidad: 0.8 }) + k.dibujo({ cx: 0, cy: 0, ancho: 126, alto: 118, color: cacao, marca })
        + varias(24, roseta) + varias(8, (i) => { const [x, y] = k.enCirculo(0, 0, 107, i * 45 + 22.5); return bola(k, x, y, 9.4, "#d3202c"); });
    },
    mesa: (k) => bola(k, -12, 20, 15, "#d3202c") + bola(k, 16, 28, 12, "#d3202c") + bola(k, 12, -2, 10, "#d3202c") + hoja(k, -12, -12, 30, 1.5) + hoja(k, 14, -26, 150, 1.2),
  },
};

export default {
  id: "horno",
  nombre: "Horno",
  idea: "Recién horneado, con una porción por punto: pizza, galleta, donut, roscón, hogaza o una tarta con tu dibujo",
  tipos: ["sellos"],
  necesita: ["cartillas"],
  tono: "oscura",
  paleta: "pizarra",
  // `glasa`: el glaseado del donut y la nata de la tarta. Con los colores de la tienda, sale del suyo.
  paletas: {
    pizarra: { nombre: "Pizarra", fondo: "#23262a", fondo2: "#0f1113", tinta: "#fff8ec", suave: "#c9c5bd", acento: "#ffb52e", acento2: "#ff5a36", glasa: "#ff86ab" },
    mantel: { nombre: "Mantel", fondo: "#a81a20", fondo2: "#6f0b12", tinta: "#fff6e6", suave: "#ffd0c0", acento: "#ffd257", acento2: "#ffffff", glasa: "#ffc2cf" },
    albahaca: { nombre: "Albahaca", fondo: "#1f4a33", fondo2: "#0c2618", tinta: "#fdfbea", suave: "#bfd6bd", acento: "#ffcb4d", acento2: "#ff6b45", glasa: "#b5dd8c" },
  },

  fondo(v, k) {
    const { p } = k, n = k.n, donde = sitios(v.cartillas.length), una = donde.length === 1, az = k.azar("harina");
    const harina = Array.from({ length: 170 }, () => { const x = 14 + az() * 330, y = 48 + az() * 300; return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(0.25 + az() * az() * 1.2)}" opacity="${n(0.15 + az() * 0.5)}"/>`; }).join("");
    const cuadros = p.acento2 !== "#ffffff" ? "" : Array.from({ length: 12 }, (_, i) => `<rect x="${i * 36 - 7}" width="18" height="448"/><rect y="${i * 36 - 9}" width="358" height="18"/>`).join("");
    // La pala (con una) o una tabla redonda por cartilla. La madera, con sus vetas a lo largo del mango.
    const giro = una ? -17 : 0, tablas = donde.map(({ cx, cy, r }, i) => {
      const t = r * 1.12, forma = una ? `<path d="M-40 ${n(t * 0.86)}Q-17 ${n(t + 12)} -15 ${n(t + 34)}V206a15 15 0 0 0 30 0V${n(t + 34)}Q17 ${n(t + 12)} 40 ${n(t * 0.86)}Z"/>` : "";
      const vetas = Array.from({ length: 17 }, (_, j) => { const x = -t + ((j + 0.5) * 2 * t) / 17; return `<path d="${k.curva(Array.from({ length: 13 }, (_, q) => [n(x + Math.sin(q * 0.7 + j * 1.3) * (1 + (j % 3))), n(-t + (q * (una ? 330 : 2 * t)) / 12)]))}"/>`; }).join("");
      return k.defs(k.recorte(`tabla${i}`, `<circle r="${n(t)}"/>${forma}`))
        + `<g transform="translate(${cx} ${cy}) rotate(${giro})"><g filter="${k.url("cae")}"><g fill="${k.url("madera")}"><circle r="${n(t)}"/>${forma}</g></g><g clip-path="${k.url(`tabla${i}`)}"><g fill="none" stroke="#6b3a17" stroke-width="1" opacity="0.38">${vetas}</g></g><circle r="${n(t - 0.8)}" fill="none" stroke="#ffdcae" stroke-width="0.9" opacity="0.55"/>${una ? `<circle cx="0" cy="205" r="5.2" fill="${p.fondo2}"/><path d="M-5.2 205a5.2 5.2 0 0 1 10.4 0" fill="none" stroke="#5f3011" stroke-width="1.4"/>` : ""}</g>`;
    }).join("");
    const cosas = v.cartillas.map((c) => queEs(k, c.marca)), lados = una ? [[63, 280, cosas[0]]] : [[63, 280, cosas[0]], [295, 280, cosas.at(-1)]];
    return k.defs(
      k.radial("luz", [[0, k.aclarar(p.fondo, 0.18), 1], [0.55, p.fondo, 1], [1, p.fondo2, 1]], { cx: una ? 220 : 179, cy: 105, r: 350, puntos: true }),
      k.radial("madera", [[0, "#e0a666", 1], [0.7, "#c98746", 1], [1, "#9c5c2b", 1]], { cx: -20, cy: -30, r: 260, puntos: true }), k.sombra("cae", { dx: 4, dy: 9, r: 9, a: 0.55 }),
    ) + k.lleno(k.url("luz")) + `<g fill="#ffffff" fill-opacity="0.12">${cuadros}</g><g fill="#fff6e4" opacity="0.75">${harina}</g>${tablas}`
      + lados.map(([x, y, que]) => `<g transform="translate(${x} ${y})">${COSAS[que].mesa(k)}</g>`).join("")
      + k.cabecera({ fuente: "redonda", tam: 15.5, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, n = k.n, donde = sitios(v.cartillas.length), una = donde.length === 1, glasa = p.glasa || k.tono(p.acento, { s: 0.72, l: 0.72 }), defs = new Set([k.difuminar("cae", 4)]);
    const horneado = (c, i) => {
      const { cx, cy, r } = donde[i], que = queEs(k, c.marca), cosa = COSAS[que], { llenas, total } = una ? v.piezas : c, giro = 360 / total, aire = total > 12 ? 1.1 : 2;
      cosa.defs(k, glasa).forEach((d) => defs.add(d));
      // Las porciones ganadas en un solo trazo, cada una separada un pelo de las demás.
      const gajo = (j) => { const [ox, oy] = k.enCirculo(0, 0, aire / Math.sin((Math.min(90, giro / 2) * Math.PI) / 180), giro * (j + 0.5)); return k.gajo(ox, oy, cosa.hueco, R + 3, giro * j, giro * (j + 1)); };
      const corte = total === 1 ? k.gajo(0, 0, cosa.hueco, R + 3, 0, 360) : Array.from({ length: llenas }, (_, j) => gajo(j)).join("");
      defs.add(k.recorte(`gana${i}`, `<path d="${corte || "M0 0"}"/>`));
      // Lo que falta: la marca del corte en la madera, el dibujo a fuego (el de la tarta) y las migas.
      const az = k.azar(`migas${i}`), faltan = total - llenas, rayas = Array.from({ length: faltan + 1 }, (_, j) => `M${k.enCirculo(0, 0, cosa.hueco, giro * (llenas + j)).join(" ")}L${k.enCirculo(0, 0, R - 3, giro * (llenas + j)).join(" ")}`).join("");
      const migas = Array.from({ length: Math.min(60, faltan * 9) }, () => { const [x, y] = k.enCirculo(0, 0, cosa.hueco + 14 + az() * (100 - cosa.hueco), giro * llenas + az() * giro * faltan); return `<path d="${k.poligono(x, y, 0.9 + az() * 2, 5, { giro: az() * 90 })}" fill="${az() < 0.5 ? "#f6cf92" : "#7a3a12"}"/>`; }).join("");
      const hueco = !faltan ? "" : `<path d="${rayas}" stroke="#5f3011" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/><circle r="${R - 3}" fill="none" stroke="#5f3011" stroke-width="2" stroke-dasharray="6 6" opacity="0.5"/>${que === "tarta" ? k.dibujo({ cx: 0, cy: 0, ancho: 126, alto: 118, color: "#5f3011", marca: c.marca, opacidad: 0.34 }) : ""}${migas}`;
      // El canto: las mismas porciones unas sobre otras. Es lo que se ve donde falta la de al lado.
      const canto = Array.from({ length: Math.ceil(cosa.alto / 1.5) }, (_, j) => { const alto = cosa.alto - j * 1.5; return `<path d="${corte}" transform="translate(0 ${n(alto)})" fill="${cosa.canto[Math.min(cosa.canto.length - 1, Math.floor((j * 1.5 * cosa.canto.length) / cosa.alto))]}"/>`; }).join("");
      defs.add(k.radial("horneo", [[0, "#ffffff", 0.2], [0.55, "#ffffff", 0], [1, "#3b1200", 0.24]], { cx: -48, cy: -62, r: 195, puntos: true }));
      const s = n(r / R * 1000) / 1000;
      return `<g transform="translate(${cx} ${n(cy - (cosa.alto * s) / 2)}) scale(${s})">${hueco}${!llenas ? "" : `<path d="${corte}" fill="#2a0f02" opacity="0.6" transform="translate(4 ${n(cosa.alto + 6)})" filter="${k.url("cae")}"/>${canto}<g clip-path="${k.url(`gana${i}`)}">${cosa.pinta(k, { glasa, marca: c.marca })}<circle r="${R + 4}" fill="${k.url("horneo")}"/></g>`}</g>`;
    };
    const cuerpo = v.cartillas.map(horneado).join("");
    const letras = una
      ? k.texto(String(v.titular), { x: 33, y: 117, tam: k.tam(String(v.titular), { fuente: "redonda", max: 78, ancho: 104 }), fuente: "redonda", color: p.tinta }) + k.texto(v.unidad, { x: 36, y: 138, tam: 17, fuente: "redonda", color: p.acento, ancho: 100 })
        + k.parrafo(v.detalle, { x: 36, y: 160, tam: 12.5, fuente: "redonda", ancho: 108, max: 3, color: p.suave, alto: 1.25 })
      : v.cartillas.map((c, i) => k.texto(`${c.llenas}/${c.total}`, { x: donde[i].cx, y: 71, tam: donde.length === 2 ? 26 : 22, fuente: "redonda", color: p.tinta, ancla: "medio" })
        + k.texto(c.completa ? `¡${c.premio}!` : c.guardados ? `${c.nombre} · ${c.guardados} gratis` : c.nombre, { x: donde[i].cx, y: 86, tam: 12, fuente: "redonda", color: c.completa || c.guardados ? p.acento : p.suave, ancla: "medio", ancho: 286 / donde.length - 8 })).join("");
    return k.defs(...defs) + cuerpo + letras;
  },
};
