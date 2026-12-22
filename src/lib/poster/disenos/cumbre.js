// CUMBRE — el sol sube la cresta contigo. La montaña es un relieve de verdad: se calcula su
// altura, se ilumina desde el sol y se imprime en pocas tintas planas, como un cartel de viajes.
const CIMA = 279;
// La cresta que se sube, de la falda a la cima, y su caída al otro lado (fuera del arte también:
// la banda enseña los lados).
const CRESTA = [[-90, 258], [-40, 241], [0, 224], [34, 212], [58, 205], [82, 200], [104, 187], [124, 183], [146, 172], [164, 168], [184, 151], [203, 146], [222, 127], [238, 122], [254, 104], [268, 95], [CIMA, 82], [288, 92], [299, 96], [311, 113], [327, 122], [343, 140], [366, 152], [392, 174], [450, 199]];
const enLinea = (lista, x) => {
  const i = Math.max(1, lista.findIndex((q) => q[0] >= x)), [a, b] = [lista[i - 1], lista[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
/** Ruido suave con semilla, entre 0 y 1. */
const ruido = (azar) => {
  const t = Array.from({ length: 1024 }, azar), s = (v) => v * v * (3 - 2 * v);
  const en = (x, y) => t[((x & 31) * 32 + (y & 31)) & 1023];
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = s(x - i), w = s(y - j);
    return (en(i, j) * (1 - u) + en(i + 1, j) * u) * (1 - w) + (en(i, j + 1) * (1 - u) + en(i + 1, j + 1) * u) * w;
  };
};
/** Cuánto de TODO el camino lleva: `progreso` solo cuenta hasta el siguiente premio. */
const camino = (v) => {
  const siguiente = v.marcas?.find((m) => !m.hecho), hecha = v.marcas?.filter((m) => m.hecho).at(-1)?.parte ?? 0;
  if (v.estado === "premio" && !siguiente) return 1;
  return Math.max(hecha, Math.min(1, (v.progreso ?? 0) * (siguiente?.parte ?? 1)));
};

// La rejilla del relieve: cuánta luz recibe cada punto de la ladera, visto de frente.
const REJA = { paso: 1.6, X0: -64, Y0: 60, cols: 304, filas: 184, FONDO: 356 };
/** Altura con espolones que bajan desde la cima, y su luz. No depende de nadie: se calcula una vez. */
function relieve(cresta, n, fino) {
  const { paso, X0, Y0, cols, filas, FONDO } = REJA;
  const altura = (x, z) => {
    const xr = CIMA + (x - CIMA) / (1 + z * 0.9), q = xr / 17 + (n(xr / 30, z * 3) - 0.5) * 1.6 + (n(xr / 11, z * 9) - 0.5) * 0.7;
    const loma = (a, b) => 1 - Math.abs(2 * n(a, b) - 1);
    const espolon = loma(q * 0.62, z * 1.6) * 62 + loma(q * 1.5 + 9 + z * 2, z * 5 + 2) * 26 + loma(q * 3.4 + 3 - z * 5, z * 15) * 11 + n(q * 5, z * 34) * 6 + fino(x / 3, z * 60) * 2;
    return (FONDO - cresta(xr)) * Math.max(0, 1 - z) ** 1.15 + espolon * Math.min(1, z * 5) * (1 - z * 0.6);
  };
  const luz = new Float32Array(cols * filas).fill(-1);
  for (let i = 0; i < cols; i++) {
    const x = X0 + i * paso;
    let hasta = filas;
    for (let z = 1; z >= 0; z -= 0.006) {
      const h = altura(x, z), y = FONDO - h;
      const fila = Math.max(0, Math.ceil((y - Y0) / paso));
      if (fila >= hasta) continue;
      const dx = (altura(x + 1.5, z) - altura(x - 1.5, z)) / 3, dz = (altura(x, z + 0.012) - h) / 3.2;
      const s = (dx * 0.8 - dz * 0.12 + 0.34) / Math.hypot(dx, dz, 1);
      for (let f = fila; f < hasta; f++) luz[f * cols + i] = s;
      hasta = fila;
    }
    for (let f = 0; f < hasta; f++) luz[f * cols + i] = luz[Math.min(filas - 1, hasta) * cols + i];
  }
  return luz;
}
let RELIEVE = null;

export default {
  id: "cumbre",
  nombre: "Cumbre",
  idea: "El sol sube la montaña contigo hasta el premio",
  tipos: ["puntos", "niveles", "racha"],
  necesita: ["titular", "progreso"],
  tono: "oscura",
  paleta: "alba",
  paletas: {
    alba: { nombre: "Alba", fondo: "#141533", fondo2: "#3d3168", tinta: "#fff6ec", suave: "#c9bfdc", acento: "#f2805a", acento2: "#ffd9a0" },
    glaciar: { nombre: "Glaciar", fondo: "#06202c", fondo2: "#1b4f63", tinta: "#f4fbfb", suave: "#a9cbd2", acento: "#7cc7c9", acento2: "#fdf3c8" },
    canon: { nombre: "Cañón", fondo: "#2a0f1c", fondo2: "#6b2430", tinta: "#fff3e4", suave: "#e3b9a8", acento: "#ea7a3c", acento2: "#ffd27d" },
  },

  // La luz del cielo cambia con lo subido, en cinco pasos: de noche cerrada a pleno sol.
  claveFondo: (v) => Math.round(camino(v) * 4),

  fondo(v, k) {
    const { p } = k, dia = Math.round(camino(v) * 4) / 4, azar = k.azar("cielo");
    const sierra = (y, alto, paso, semilla) => {
      const n = ruido(k.azar(semilla));
      const linea = Array.from({ length: Math.ceil(420 / paso) }, (_, i) => { const x = -30 + i * paso; return `${k.n(x)} ${k.n(y - alto * (n(x / 46, 1) * 0.75 + n(x / 13, 5) * 0.25 + n(x / 5, 9) * 0.06))}`; });
      return `M-30 460 L${linea.join(" L")} L400 460 Z`;
    };
    const horizonte = k.mezcla(p.fondo2, p.acento, 0.3 + dia * 0.5);
    const estrellas = Array.from({ length: 70 }, () => { const x = k.n(20 + azar() * 318), y = k.n(4 + azar() ** 1.3 * 150), r = k.n(0.3 + azar() ** 3 * 0.8); return `<circle cx="${x}" cy="${y}" r="${r}" fill="${p.tinta}" opacity="${k.n((0.25 + azar() * 0.6) * (1 - dia) * (1 - y / 190))}"/>`; })
      // Una estrella pegada al nombre o a la cifra parece un punto de más.
      .filter((e) => { const [x, y] = e.match(/[\d.]+/g).map(Number); return !(x < 215 && ((y > 10 && y < 44) || (y > 58 && y < 152))); }).join("");
    return k.defs(k.lineal("cielo", [[0, p.fondo], [0.16, k.mezcla(p.fondo, p.fondo2, 0.25 + dia * 0.15)], [0.33, k.mezcla(p.fondo, p.fondo2, 0.75 + dia * 0.15)], [0.4, k.mezcla(p.fondo2, p.acento, 0.1 + dia * 0.25)], [0.48, horizonte], [1, horizonte]]))
      + k.lleno(k.url("cielo")) + (dia < 0.8 ? estrellas : "")
      + `<path d="${sierra(199, 46, 3, "lejos")}" fill="${k.mezcla(horizonte, p.fondo2, 0.4)}"/>`
      + `<path d="${sierra(212, 44, 2.5, "medio")}" fill="${k.mezcla(horizonte, p.fondo2, 0.8)}"/>`
      + `<path d="${sierra(224, 36, 2, "cerca")}" fill="${k.mezcla(p.fondo2, p.fondo, 0.3)}"/>`
      + k.cabecera({ fuente: "serif", tam: 18 });
  },

  frente(v, k) {
    const { p } = k, parte = camino(v), premio = parte >= 1;
    const n = ruido(k.azar("relieve")), fino = ruido(k.azar("fino"));
    const cresta = (x) => enLinea(CRESTA, x) + (n(x / 5, 3) - 0.5) * 5 + (fino(x / 1.7, 8) - 0.5) * 1.8;

    const { paso, X0, Y0, cols, filas } = REJA;
    const luz = (RELIEVE ||= relieve(cresta, n, fino));
    // Lo bajo queda en sombra: el sol da primero arriba.
    const valor = (i, f) => luz[f * cols + i] - Math.max(0, (Y0 + f * paso - cresta(X0 + i * paso)) / 150) * (0.62 - parte * 0.2);
    const campo = new Float32Array(cols * filas);
    for (let f = 0; f < filas; f++) for (let i = 0; i < cols; i++) campo[f * cols + i] = f % (filas - 1) && i % (cols - 1) ? valor(i, f) : -9; // el marco, a oscuras: así todo contorno se cierra
    /** El contorno de todo lo que recibe más luz que `t`: el borde se corta celda a celda y se encadena. */
    const tinta = (t) => {
      const sigue = new Map();
      for (let f = 0; f < filas - 1; f++) for (let i = 0; i < cols - 1; i++) {
        const c = [[i, f], [i + 1, f], [i + 1, f + 1], [i, f + 1]].map(([a, b]) => [a, b, campo[b * cols + a]]);
        const llave = [(f * cols + i) * 2, (f * cols + i + 1) * 2 + 1, ((f + 1) * cols + i) * 2, (f * cols + i) * 2 + 1];
        const cruces = c.flatMap((a, j) => {
          const b = c[(j + 1) % 4], u = (t - a[2]) / (b[2] - a[2]);
          return (a[2] >= t) === (b[2] >= t) ? [] : [{ k: llave[j], sale: a[2] >= t, x: X0 + (a[0] + (b[0] - a[0]) * u) * paso, y: Y0 + (a[1] + (b[1] - a[1]) * u) * paso }];
        });
        cruces.forEach((q, j) => q.sale && sigue.set(q.k, [cruces[(j + 1) % cruces.length].k, `${+q.x.toFixed(1)} ${+q.y.toFixed(1)}`]));
      }
      let d = "";
      while (sigue.size) {
        let [k0] = sigue.keys(); const puntos = [];
        for (let q = sigue.get(k0); q; q = sigue.get(k0)) { puntos.push(q[1]); sigue.delete(k0); [k0] = q; }
        d += `M${puntos.join("L")}Z`;
      }
      return d;
    };

    const borde = Array.from({ length: 480 }, (_, i) => -64 + i).map((x) => [x, k.n(cresta(x))]);
    const silueta = `M-64 460 L${borde.map((q) => q.join(" ")).join(" L")} L416 460 Z`;
    const xDe = (t) => 34 + (CIMA - 34) * t, sx = xDe(parte), sy = cresta(sx) - (premio ? 5 : 4), r = premio ? 25 : 15 + parte * 6;
    const fuerza = 0.35 + parte * 0.65;
    const halos = [96, 74, 55, 40, 28].map((m, i) => `<circle cx="${k.n(sx)}" cy="${k.n(sy)}" r="${k.n(r + m * (0.6 + parte * 0.6))}" fill="${k.mezcla(p.acento, p.acento2, i / 5)}" opacity="${k.n((0.08 + i * 0.026) * fuerza)}"/>`).join("");
    const oscuro = k.mezcla(p.fondo, p.fondo2, 0.25);
    const banderas = (v.marcas || [{ parte: 1, hecho: premio }]).map((m) => {
      const x = k.n(xDe(m.parte)), y = k.n(cresta(xDe(m.parte)) + 1), fin = m.parte >= 1, a = fin ? 21 : 16, b = fin ? 12 : 9.5;
      const tela = premio && fin ? p.fondo : p.tinta; // en la cima, contra el sol
      const paño = `M${x} ${y - a} l${b} ${b * 0.36} l${-b} ${b * 0.4} Z`;
      return `<path d="M${x} ${y} V${y - a - 1.5}" stroke="${tela}" stroke-width="1.1" stroke-linecap="round"/>` + (m.hecho ? `<path d="${paño}" fill="${tela}" stroke="${tela}" stroke-width="1" stroke-linejoin="round"/>` : `<path d="${paño}" fill="none" stroke="${tela}" stroke-width="1" stroke-linejoin="round"/>`);
    }).join("");
    const subido = borde.filter(([x]) => x >= 20 && x <= sx).map((q) => q.join(" ")).join(" L");

    const azar = k.azar("pinos");
    const pino = (x, y, h) => {
      const ramas = 7; let izq = "", der = "";
      for (let i = 1; i <= ramas; i++) { const w = h * 0.24 * (i / ramas) * (0.85 + azar() * 0.3), yy = y - h + (h * 0.92 * i) / ramas; der += ` L${k.n(x + w)} ${k.n(yy + h * 0.03)} L${k.n(x + w * 0.42)} ${k.n(yy)}`; izq = ` L${k.n(x - w * 0.42)} ${k.n(yy)} L${k.n(x - w)} ${k.n(yy + h * 0.03)}${izq}`; }
      return `M${k.n(x)} ${k.n(y - h)}${der} V${k.n(y + 12)} H${k.n(x - h * 0.03)}${izq} Z`;
    };
    const bosque = (y, curva, h, cada) => { let d = `M-10 460 L-10 ${y} Q179 ${y + curva} 368 ${y} L368 460 Z`; for (let x = 8; x < 352; x += cada * (0.6 + azar() * 0.8)) { const u = Math.abs(x - 179) / 179; d += ` ${pino(x, y + curva * 0.5 * (1 - u * u) + 4, h * (0.55 + azar() * 0.6) * (0.6 + u * 0.5))}`; } return d; };

    const x = 36, tam = k.tam(v.titular, { fuente: "serif", max: 64, ancho: 124 }), w = k.ancho(v.titular, { fuente: "serif", tam });
    // Lo que falta va en una línea; si el sol está subiendo justo a su lado, se estrecha y le deja sitio.
    const falta = v.meta?.falta || v.detalle, tapa = !premio && sy - r < (k.ancho(falta, { tam: 11.5 }) > 150 ? 162 : 147);
    return k.defs(
      k.recorte("monte", `<path d="${silueta}"/>`),
      // Arriba manda el campo de Wallet: el resplandor se apaga antes de llegar a sus letras.
      k.lineal("techo", [[0, "#ffffff", 0], [0.3, "#ffffff", 0.12], [1, "#ffffff", 1]], { x1: 0, y1: 6, x2: 0, y2: 92, puntos: true }),
      `<mask id="${k.id("sube")}" maskUnits="userSpaceOnUse" x="-64" y="0" width="486" height="448"><rect x="-64" width="486" height="448" fill="${k.url("techo")}"/></mask>`,
      // Un degradado y no una tinta: en una mancha lisa tan grande, el PNG de 256 colores deja marcas.
      k.lineal("suelo", [[0, k.oscurecer(p.fondo, 0.38)], [1, k.oscurecer(p.fondo, 0.1)]], { x1: 0, y1: 290, x2: 0, y2: 448, puntos: true }),
      k.lineal("bruma", [[0, k.mezcla(p.fondo2, p.acento, 0.35 * fuerza), 0], [0.5, k.mezcla(p.fondo2, p.acento, 0.35 * fuerza), 0.55], [1, p.fondo, 0.9]], { x1: 0, y1: 190, x2: 0, y2: 340, puntos: true }),
    )
      + `<g mask="${k.url("sube")}">${halos}</g><circle cx="${k.n(sx)}" cy="${k.n(sy)}" r="${k.n(r)}" fill="${k.mezcla(p.acento, p.acento2, 0.55 + parte * 0.45)}"/>`
      + `<path d="${silueta}" fill="${oscuro}"/>`
      + `<g clip-path="${k.url("monte")}">`
      + `<path d="${tinta(-0.12)}" fill="${k.mezcla(p.fondo, p.fondo2, 0.75)}"/>`
      + `<path d="${tinta(0.1)}" fill="${k.mezcla(p.fondo2, p.acento, 0.2 + parte * 0.15)}"/>`
      + `<path d="${tinta(0.3)}" fill="${k.mezcla(p.fondo2, p.acento, 0.55 + parte * 0.3)}"/>`
      + `<path d="${tinta(0.52)}" fill="${k.mezcla(p.acento, p.acento2, 0.35 + parte * 0.6)}"/>`
      + `<rect x="-64" y="190" width="480" height="260" fill="${k.url("bruma")}"/></g>`
      + (parte > 0.01 ? `<path d="M${subido}" fill="none" stroke="${p.acento2}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>` : "")
      + banderas
      + `<path d="${bosque(300, 40, 46, 13)}" fill="${k.mezcla(p.fondo, p.fondo2, 0.35)}"/>`
      + `<path d="${bosque(330, 40, 58, 16)}" fill="${k.url("suelo")}"/>`
      + k.texto(v.etiqueta, { x, y: 69, tam: 9.5, fuente: "sansGruesa", color: p.suave, espaciado: 1.6, ancho: 134 })
      + k.texto(v.titular, { x: x - 1, y: 124, tam, fuente: "serif", color: p.tinta })
      + (v.unidad ? k.texto(v.unidad, { x: x + w + 5, y: 124, tam: Math.max(12, tam * 0.36), fuente: "serif", color: k.mezcla(p.suave, p.tinta, 0.5), ancho: 46 }) : "")
      + k.parrafo(falta, { x, y: 143, tam: 11.5, ancho: tapa ? Math.min(150, Math.max(92, sx - r - 42)) : 150, max: tapa ? 3 : 2, color: p.tinta });
  },
};
