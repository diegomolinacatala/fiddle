// MAREA — tu saldo es lo que hay dentro. La cifra flota en el líquido y, donde moja, se dobla
// como se dobla todo en el agua. Cada compra sube la marea.
/** Hasta dónde llega el líquido, de 0 a 1. El cashback ya usable no tiene tope: ahí manda la cifra. */
const lleno = (v) => {
  const p = v.progreso ?? 1, n = parseFloat(String(v.titular).replace(/\./g, "").replace(",", ".")) || 0;
  if (!n && !p) return -0.15; // sin nada, queda un charco por debajo de la cifra
  if (p < 1) return v.meta ? p * 0.42 : 0.12 + p * 0.72;
  return 0.42 + 0.58 * Math.min(1, Math.log10(1 + n) / 2.1);
};

export default {
  id: "marea",
  nombre: "Marea",
  idea: "Tu saldo flota dentro y sube con cada compra",
  tipos: ["cashback", "saldo", "regalo"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "laguna",
  paletas: {
    laguna: { nombre: "Laguna", fondo: "#03101f", fondo2: "#0a4a8f", tinta: "#f7fcff", suave: "#a9c6dd", acento: "#18a5ee", acento2: "#c9f3ff" },
    granada: { nombre: "Granada", fondo: "#1a040f", fondo2: "#7d0f3a", tinta: "#fff6f4", suave: "#e2b2bb", acento: "#f2305f", acento2: "#ffd3c6" },
    ambar: { nombre: "Ámbar", fondo: "#190701", fondo2: "#8f3a04", tinta: "#fffaf0", suave: "#e3bd9b", acento: "#ee7a12", acento2: "#ffe3a6" },
  },

  fondo(v, k) {
    const { p } = k;
    return k.defs(
      k.radial("aire", [[0, k.mezcla(p.fondo, p.fondo2, 0.85)], [0.5, k.mezcla(p.fondo, p.fondo2, 0.35)], [1, p.fondo]], { cx: 235, cy: 190, r: 270, puntos: true }),
      k.lineal("techo", [[0, p.fondo, 0.7], [1, p.fondo, 0]], { x1: 0, y1: 0, x2: 0, y2: 110, puntos: true }),
    ) + k.lleno(k.url("aire")) + k.lleno(k.url("techo")) + k.cabecera({ fuente: "sansGruesa", tam: 14 });
  },

  frente(v, k) {
    const { p } = k, L = 184 - lleno(v) * 77, azar = k.azar("agua");
    // El agua tiene que aguantar una cifra blanca dentro: si el color de la tienda es claro, se oscurece.
    let agua = p.acento;
    while (k.contraste("#ffffff", agua) < 3.6) agua = k.oscurecer(agua, 0.06);
    // Dos olas: el borde de atrás de la superficie y el de delante. Entre las dos se ve el agua desde arriba.
    const delante = (x) => L + Math.sin(x / 47 + 0.6) * 3.4 + Math.sin(x / 21 + 2) * 1.3 - (x - 179) * 0.028;
    const detras = (x) => L - 13 + Math.sin(x / 58 + 3.3) * 2.6 + Math.sin(x / 26) * 1.1 - (x - 179) * 0.028;
    const xs = Array.from({ length: 82 }, (_, i) => -70 + i * 6.2);
    const ola = (f, dy = 0) => k.curva(xs.map((x) => [x, f(x) + dy]));
    const vuelta = (f) => `L${xs.slice().reverse().map((x) => `${k.n(x)} ${k.n(f(x))}`).join(" L")}`;
    const cuerpo = `${ola(delante)} L440 460 L-70 460 Z`;

    // Cáusticas: la red de luz del fondo de una piscina, los bordes entre celdas repartidas al azar.
    const semillas = Array.from({ length: 1024 }, azar);
    const celdas = (x, y) => {
      let a = 9, b = 9; const i = Math.floor(x), j = Math.floor(y);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const s = (((i + di) & 15) * 16 + ((j + dj) & 15)) * 2, d = Math.hypot(i + di + semillas[s] - x, j + dj + semillas[s + 1] - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return b - a;
    };
    const paso = 2.2, cols = 222, filas = 74, campo = new Float32Array(cols * filas);
    for (let f = 0; f < filas; f++) for (let i = 0; i < cols; i++) {
      const x = -70 + i * paso, h = f * paso, e = 15 + h * 0.16;
      campo[f * cols + i] = f % (filas - 1) && i % (cols - 1) ? -celdas((x + Math.sin(h / 9 + x / 19) * 7) / (e * 1.9), (h + Math.sin(x / 13 + h / 21) * 5) / e) : -9;
    }
    const red = (t) => {
      const sigue = new Map();
      for (let f = 0; f < filas - 1; f++) for (let i = 0; i < cols - 1; i++) {
        const c = [[i, f], [i + 1, f], [i + 1, f + 1], [i, f + 1]].map(([a, b]) => [a, b, campo[b * cols + a]]);
        const llave = [(f * cols + i) * 2, (f * cols + i + 1) * 2 + 1, ((f + 1) * cols + i) * 2, (f * cols + i) * 2 + 1];
        const cruces = c.flatMap((a, j) => {
          const b = c[(j + 1) % 4], u = (t - a[2]) / (b[2] - a[2]), x = -70 + (a[0] + (b[0] - a[0]) * u) * paso;
          return (a[2] >= t) === (b[2] >= t) ? [] : [{ k: llave[j], sale: a[2] >= t, x, y: delante(x) + 4 + (a[1] + (b[1] - a[1]) * u) * paso }];
        });
        cruces.forEach((q, j) => q.sale && sigue.set(q.k, [cruces[(j + 1) % cruces.length].k, `${+q.x.toFixed(1)} ${+q.y.toFixed(1)}`]));
      }
      let d = "";
      while (sigue.size) { let [k0] = sigue.keys(); const pts = []; for (let q = sigue.get(k0); q; q = sigue.get(k0)) { pts.push(q[1]); sigue.delete(k0); [k0] = q; } d += `M${pts.join("L")}Z`; }
      return d;
    };

    const rayos = [[34, 40], [96, 18], [128, 46], [206, 22], [246, 52], [322, 26], [372, 44], [-24, 30]].map(([x, w], i) => `<path d="M${x} ${k.n(L - 4)} h${w} l${14 + w * 0.7} 230 h${-w * 2.2} Z" fill="${k.url("rayo")}" opacity="${i % 2 ? 0.55 : 0.8}"/>`).join("");
    const burbuja = (x, y, r) => `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="${k.url("burbuja")}"/><circle cx="${k.n(x - r * 0.36)}" cy="${k.n(y - r * 0.4)}" r="${k.n(r * 0.2)}" fill="#ffffff" opacity="0.95"/>`;
    const burbujas = Array.from({ length: 30 }, (_, i) => { const lado = i % 2, y = L + 34 + azar() * (300 - L); return burbuja((lado ? 254 : 26) + azar() * 78, y, 0.9 + azar() ** 3 * 5); }).join("");

    // La cifra: seca por encima del agua; por debajo, en lonchas finas que se mueven con la ola.
    const x = 36, base = 163, f = "sansGruesa", corta = v.unidad && v.unidad.length <= 2;
    const uno = k.ancho(v.titular, { fuente: f, tam: 1, espaciado: -0.03 }) + (corta ? k.ancho(v.unidad, { fuente: f, tam: 0.5 }) + 0.08 : 0);
    const tam = Math.min(88, 284 / uno), w = k.ancho(v.titular, { fuente: f, tam, espaciado: -0.03 * tam }), alto = k.alto({ fuente: f, tam });
    const cifra = (color) => k.texto(v.titular, { x: x - 2, y: base, tam, fuente: f, color, espaciado: -0.03 * tam }) + (corta ? k.texto(v.unidad, { x: x + w + tam * 0.06, y: base - alto * 0.5, tam: tam * 0.5, fuente: f, color }) : "");
    const lonchas = Array.from({ length: Math.ceil((base + 16 - L + 8) / 1.4) }, (_, i) => {
      const y = L - 8 + i * 1.4;
      return `<g clip-path="${k.url(`l${i}`)}"><use href="#${k.id("mojada")}" x="${k.n(3.6 + Math.sin(y / 6.5) * 1.3 + Math.sin(y / 14 + 1) * 1.2)}"/></g>`;
    });
    return k.defs(
      k.lineal("hondo", [[0, k.mezcla(p.acento, p.acento2, 0.3)], [0.035, agua], [0.2, k.mezcla(agua, p.fondo2, 0.6)], [0.5, k.mezcla(p.fondo2, p.fondo, 0.25)], [1, k.mezcla(p.fondo2, p.fondo, 0.85)]], { x1: 0, y1: k.n(L), x2: 0, y2: 400, puntos: true }),
      k.lineal("piel", [[0, agua], [0.55, k.mezcla(agua, p.acento2, 0.42)], [1, k.mezcla(agua, p.acento2, 0.12)]], { x1: 0, y1: k.n(L - 14), x2: 0, y2: k.n(L + 4), puntos: true }),
      k.lineal("rayo", [[0, p.acento2, 0], [0.45, p.acento2, 0.42], [1, p.acento2, 0]], { x2: 1, y2: 0.06 }),
      k.lineal("filo", [[0, "#ffffff", 0.55], [0.2, "#ffffff", 1], [0.45, "#ffffff", 0.45], [0.7, "#ffffff", 1], [1, "#ffffff", 0.5]], { x1: 20, y1: 0, x2: 338, y2: 0, puntos: true }),
      k.radial("burbuja", [[0, "#ffffff", 0.02], [0.72, "#ffffff", 0.06], [0.92, p.acento2, 0.6], [1, "#ffffff", 0.75]]),
      k.lineal("baja", [[0, "#ffffff", 0.6], [0.35, "#ffffff", 0.28], [1, "#ffffff", 0]], { x1: 0, y1: k.n(L), x2: 0, y2: k.n(L + 160), puntos: true }),
      `<mask id="${k.id("red")}" maskUnits="userSpaceOnUse" x="-70" y="0" width="510" height="448"><rect x="-70" width="510" height="448" fill="${k.url("baja")}"/></mask>`,
      `<filter id="${k.id("suave")}" filterUnits="userSpaceOnUse" x="-60" y="${k.n(L)}" width="480" height="170"><feGaussianBlur stdDeviation="0.55"/></filter>`, k.recorte("agua", `<path d="${cuerpo}"/>`), k.recorte("seco", `<path d="${ola(delante)} L440 0 L-70 0 Z"/>`),
      `<g id="${k.id("mojada")}">${cifra(k.mezcla("#ffffff", p.acento2, 0.22))}</g>`,
      ...lonchas.map((_, i) => k.recorte(`l${i}`, `<rect x="-70" y="${k.n(L - 8 + i * 1.4)}" width="510" height="1.9"/>`)),
    )
      + `<path d="${ola(detras)} ${vuelta(delante)} Z" fill="${k.url("piel")}"/><path d="${ola(detras)}" fill="none" stroke="${p.acento2}" stroke-width="0.8" opacity="0.8"/>`
      + `<path d="${cuerpo}" fill="${k.url("hondo")}"/>`
      + `<g clip-path="${k.url("agua")}"><g mask="${k.url("red")}">${rayos}<g filter="${k.url("suave")}"><path d="${red(-0.1)}" fill="${p.acento2}" opacity="0.26"/><path d="${red(-0.05)}" fill="${p.acento2}" opacity="0.5"/></g></g>${burbujas}`
      + `${lonchas.join("")}</g>`
      + `<g clip-path="${k.url("seco")}">${cifra(p.tinta)}</g>`
      + `<path d="${ola(delante, 2.6)}" fill="none" stroke="${p.acento2}" stroke-width="4.5" opacity="0.32"/><path d="${ola(delante)}" fill="none" stroke="${k.url("filo")}" stroke-width="1.5"/>`
      + k.texto(v.etiqueta, { x, y: 68, tam: 9.5, fuente: "sansGruesa", color: k.mezcla(p.acento, p.acento2, 0.6), espaciado: 1.6, ancho: 150 })
      + k.texto(v.meta?.falta || v.detalle, { x, y: 85, tam: 12, fuente: "sans", color: p.tinta, ancho: 240 });
  },
};
