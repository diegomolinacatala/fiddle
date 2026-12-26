// LAZO — un regalo envuelto, visto desde arriba: papel con un dibujo para cada ocasión, cinta de
// raso y una lazada grande de la que cuelga la etiqueta con el importe. La lazada es una
// superficie de verdad (en tres dimensiones) hecha de cientos de cuadritos con su luz: por eso
// el raso brilla donde toca. Gastada, la lazada está deshecha.
const KX = 179, KY = 99, INCLINA = 0.62;
const COS = Math.cos(INCLINA), SEN = Math.sin(INCLINA);
const PI = Math.PI;

const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unir = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const OJO = [0, SEN, COS], SOL = unir([-0.5, -0.55, 0.72]), MEDIO = unir([SOL[0] + OJO[0], SOL[1] + OJO[1], SOL[2] + OJO[2]]);
const enPlano = ([x, y, z]) => [KX + x, KY + y * COS - z * SEN];
const suave = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

// Trozos de raso. P(t, s): t a lo largo de la cinta (0 a 1), s a lo ancho (-1 a 1).
const lazada = (dir, largo, alto, sube) => (t, s) => {
  const a = PI * t, abre = Math.sin(a), w = 7 + 21 * abre ** 0.8;
  const x0 = largo * abre, y0 = s * w + 3 * Math.sin(a * 2);
  const pliegues = (1 - abre * 0.86) * 3.2 * Math.cos(s * 7.4 + 0.6) + abre * 1.5 * Math.cos(s * 4 + t * 5);
  const z = 3 + 9 * t + alto * suave(t * 1.15) * abre + pliegues - s * s * 5 * abre;
  return [dir * (x0 * Math.cos(sube) + y0 * Math.sin(sube)), -x0 * Math.sin(sube) + y0 * Math.cos(sube), z];
};
const cola = (dir, puntos, ancho, desde = 6) => (t, s) => {
  // El corte en pico del final: por el centro acaba antes que por los bordes.
  const q = t * (1 - 0.075 * (1 - Math.abs(s))), n = puntos.length - 1, i = Math.min(n - 1, Math.floor(q * n)), f = q * n - i;
  const P = (j) => puntos[Math.max(0, Math.min(n, j))];
  const c = (h) => 0.5 * (2 * P(i)[h] + (P(i + 1)[h] - P(i - 1)[h]) * f + (2 * P(i - 1)[h] - 5 * P(i)[h] + 4 * P(i + 1)[h] - P(i + 2)[h]) * f * f + (3 * P(i)[h] - P(i - 1)[h] - 3 * P(i + 1)[h] + P(i + 2)[h]) * f ** 3);
  const d = (h) => 0.5 * ((P(i + 1)[h] - P(i - 1)[h]) + 2 * (2 * P(i - 1)[h] - 5 * P(i)[h] + 4 * P(i + 1)[h] - P(i + 2)[h]) * f + 3 * (3 * P(i)[h] - P(i - 1)[h] - 3 * P(i + 1)[h] + P(i + 2)[h]) * f * f);
  const l = Math.hypot(d(0), d(1)) || 1, w = (desde + (ancho - desde) * suave(q * 5)) * s;
  return [dir * (c(0) - (d(1) / l) * w), c(1) + (d(0) / l) * w, c(2) + (1 - suave(q * 4)) * (desde < 10 ? 2 : 0.6) * Math.cos(s * 7) + 7 * Math.sin(q * 8.5 + 0.6) + 3.4 * s * Math.sin(q * 7) - 2 * s * s];
};
const nudo = (t, s) => { const u = (t - 0.5) * 2.9; return [s * (12 + 2 * Math.abs(u)), 15 * Math.sin(u), 13 + 11 * Math.cos(u) + 1.5 * Math.cos(s * 8 + 0.8) - s * s * 4]; };

function raso(k, P, nt, ns, { color, sombra = () => 1 }) {
  const oscuro = k.mezcla(k.oscurecer(color, 0.72), k.p.fondo, 0.15), claro = k.aclarar(color, 0.62), piezas = [];
  const malla = Array.from({ length: nt + 1 }, (_, i) => Array.from({ length: ns + 1 }, (_, j) => P(i / nt, (j / ns) * 2 - 1)));
  for (let i = 0; i < nt; i++) for (let j = 0; j < ns; j++) {
    const a = malla[i][j], b = malla[i + 1][j], c = malla[i + 1][j + 1], d = malla[i][j + 1];
    let n = unir(cruz(resta(c, a), resta(d, b)));
    const dentro = punto(n, OJO) < 0;
    if (dentro) n = n.map((x) => -x);
    const luz = Math.max(0, punto(n, SOL)), brillo = Math.max(0, punto(n, MEDIO)), o = sombra((i + 0.5) / nt, (j + 0.5) / ns);
    // Raso: mucha diferencia entre luz y sombra, y un brillo ancho más otro fino.
    const v = (0.05 + 0.5 * luz ** 1.5 + 0.34 * brillo ** 11) * o;
    let t = v < 0.5 ? k.mezcla(oscuro, color, v * 2) : k.mezcla(color, claro, Math.min(1, (v - 0.5) * 1.7));
    t = k.mezcla(t, "#ffffff", 0.5 * brillo ** 46 * o);
    piezas.push([punto([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], OJO), [a, b, c, d].map(enPlano), t]);
  }
  return piezas;
}
const pintar = (piezas) => piezas.sort((a, b) => a[0] - b[0]).map(([, q, c]) => `<path d="M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z" fill="${c}" stroke="${c}" stroke-width="0.5"/>`).join("");
const silueta = (P, nt = 26) => {
  const lado = (s) => Array.from({ length: nt + 1 }, (_, i) => enPlano(P(i / nt, s)));
  return `M${[...lado(-1), ...lado(1).reverse()].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
};

// El papel de cada ocasión: piezas sueltas repartidas a mano alzada sobre una rejilla.
const PAPEL = {
  cumple: (k, x, y, g, i) => (i % 3 === 0 ? `<circle cx="${x}" cy="${y}" r="3" fill="${k.p.acento2}" fill-opacity="0.55"/>` : i % 3 === 1
    ? `<path d="M-6 0q3 -6 6 0t6 0" transform="translate(${x} ${y}) rotate(${g})" fill="none" stroke="${k.p.suave}" stroke-opacity="0.4" stroke-width="1.8" stroke-linecap="round"/>`
    : `<path d="M-4 0h8" transform="translate(${x} ${y}) rotate(${g})" stroke="${k.p.suave}" stroke-opacity="0.36" stroke-width="2.6" stroke-linecap="round"/>`),
  navidad: (k, x, y, g, i) => (i % 2 ? `<path d="${k.poligono(x, y, 3.4, 4, { dentro: 0.32 })}" fill="${k.p.acento2}" fill-opacity="0.6"/>`
    : `<path d="${[0, 60, 120].map((r) => { const [a, b] = k.enCirculo(0, 0, 9, r); return `M${a} ${b}L${-a} ${-b}`; }).join("")}${[0, 60, 120, 180, 240, 300].map((r) => { const [a, b] = k.enCirculo(0, 0, 5.4, r), [c, d] = k.enCirculo(a, b, 3.2, r + 48), [e, f] = k.enCirculo(a, b, 3.2, r - 48); return `M${a} ${b}L${c} ${d}M${a} ${b}L${e} ${f}`; }).join("")}" transform="translate(${x} ${y}) rotate(${g * 0.2})" stroke="${k.p.suave}" stroke-opacity="0.42" stroke-width="1.1" stroke-linecap="round" fill="none"/>`),
  gracias: (k, x, y, g, i) => (i % 3 === 2 ? `<path d="M0 8Q1 0 0 -8M0 4q5 -1 6 -5q-5 0 -6 5M0 0q-5 -1 -6 -5q5 0 6 5M0 -4q4 -1 5 -4q-4 0 -5 4" transform="translate(${x} ${y}) rotate(${g})" fill="${k.p.suave}" fill-opacity="0.3" stroke="${k.p.suave}" stroke-opacity="0.4" stroke-width="0.8"/>`
    : `<g transform="translate(${x} ${y}) rotate(${g})">${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-4.4" rx="2.7" ry="3.8" transform="rotate(${r})" fill="${k.p.suave}" fill-opacity="0.36"/>`).join("")}<circle r="1.7" fill="${k.p.acento2}" fill-opacity="0.85"/></g>`),
};

export default {
  id: "lazo",
  nombre: "Lazo",
  idea: "Un regalo envuelto con su lazada de raso",
  tipos: ["regalo"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "noche",
  paletas: {
    noche: { nombre: "Noche", fondo: "#0f1a38", fondo2: "#1d2f5e", tinta: "#ffffff", suave: "#b9c4e2", acento: "#d8303f", acento2: "#f2c46d" },
    pino: { nombre: "Pino", fondo: "#0b2c22", fondo2: "#17503d", tinta: "#fffdf4", suave: "#b9d3c4", acento: "#e0b45c", acento2: "#f3e3b4" },
    ciruela: { nombre: "Ciruela", fondo: "#35102f", fondo2: "#612352", tinta: "#fff7fb", suave: "#e2bcd3", acento: "#f08da6", acento2: "#ffd49a" },
  },
  claveFondo: (v) => `${v.ocasion || "sorpresa"}:${v.estado === "gastada" ? "abierto" : "atado"}`,

  fondo(v, k) {
    const { p } = k, abierto = v.estado === "gastada", ocasion = v.ocasion || "sorpresa", al = k.azar(ocasion);
    let papel = "", i = 0;
    if (PAPEL[ocasion]) {
      for (let y = 58, fila = 0; y < 460; y += 25, fila++) for (let x = 8 + (fila % 2) * 15; x < 356; x += 30) papel += PAPEL[ocasion](k, k.n(x + (al() - 0.5) * 7), k.n(y + (al() - 0.5) * 7), Math.round(al() * 180), i++);
    } else {
      let ancha = "", fina = "";
      for (let x = -460; x < 370; x += 26) { ancha += `M${x} 460L${x + 460} 0h11L${x + 11} 460Z`; fina += `M${x + 17.5} 460L${x + 477.5} 0h1.6L${x + 19.1} 460Z`; }
      papel = `<g mask="${k.url("sinCabecera")}"><path d="${ancha}" fill="${p.fondo2}" fill-opacity="0.9"/><path d="${fina}" fill="${p.acento2}" fill-opacity="0.4"/></g>`;
    }
    const color = abierto ? k.mezcla(p.acento, p.fondo2, 0.3) : p.acento;
    const larga = [[4, 4, 9], [34, 34, 7], [70, 70, 4], [90, 116, 5], [98, 168, 3], [109, 222, 6], [101, 276, 3]];
    const colas = abierto
      ? [cola(-1, [[-14, -24, 6], [30, -30, 6], [74, -10, 5], [102, 42, 4], [98, 106, 5], [114, 172, 3], [103, 244, 5]], 17, 14), cola(1, [[-36, 34, 5], [4, 22, 8], [50, 0, 6], [92, 14, 5], [113, 66, 4], [108, 124, 5], [101, 176, 5], [114, 240, 3]], 17, 14)]
      : [cola(-1, larga, 16), cola(1, larga.map(([x, y, z], j) => [x + (j > 3 ? 7 : 0), y * 0.93, z]), 16)];
    const lazos = abierto ? [] : [lazada(-1, 118, 31, 0.13), lazada(1, 113, 33, 0.09)];
    const sombras = [...colas, ...lazos].map((P) => silueta(P)).join("");
    const banda = (y, h, tinta) => `<rect x="0" y="${y}" width="358" height="${h}" fill="${tinta}"/>`;
    return k.defs(
      k.radial("luz", [[0, p.fondo2, 0.95], [0.5, p.fondo2, 0.4], [1, p.fondo2, 0]], { cx: 120, cy: 90, r: 300, puntos: true }),
      k.lineal("cinta", [[0, k.oscurecer(color, 0.45)], [0.12, k.oscurecer(color, 0.12)], [0.36, k.aclarar(color, 0.3)], [0.52, color], [0.8, k.oscurecer(color, 0.28)], [1, k.oscurecer(color, 0.55)]]),
      k.radial("bajo", [[0, "#000000", 0.6], [0.6, "#000000", 0.28], [1, "#000000", 0]], { cx: KX, cy: KY, r: 120, puntos: true }),
      k.difuminar("vago", 6), k.difuminar("funde", 0.5),
      // El papel empieza bajo la cabecera: ahí se lee el nombre y el campo de Wallet.
      k.lineal("empieza", [[0, "#000000"], [0.09, "#000000"], [0.17, "#ffffff"], [1, "#ffffff"]]), k.mascara("sinCabecera", k.lleno(k.url("empieza"))),
    )
      + k.lleno(p.fondo) + k.lleno(k.url("luz")) + papel
      + (abierto ? "" : banda(KY - 24, 52, "#000000").replace("/>", ' fill-opacity="0.28"/>') + banda(KY - 21, 42, k.url("cinta")) + banda(KY - 18.6, 0.8, k.aclarar(color, 0.5)).replace("/>", ' fill-opacity="0.6"/>') + banda(KY + 17.8, 0.8, k.aclarar(color, 0.5)).replace("/>", ' fill-opacity="0.35"/>') + `<rect x="0" y="${KY - 21}" width="358" height="42" fill="${k.url("bajo")}"/>`)
      + `<path d="${sombras}" fill="#000000" fill-opacity="0.55" transform="translate(4 9)" filter="${k.url("vago")}"/>`
      // Medio punto de difuminado: funde los cuadritos y el raso queda liso.
      + `<g filter="${k.url("funde")}">` + colas.map((P) => pintar(raso(k, P, 64, 20, { color, sombra: (t) => 0.62 + 0.38 * suave(t * 4) }))).join("")
      + lazos.map((P) => pintar(raso(k, P, 84, 24, { color, sombra: (t) => 0.5 + 0.5 * Math.sin(PI * t) ** 0.7 }))).join("")
      + (abierto ? "" : pintar(raso(k, nudo, 18, 20, { color }))) + "</g>"
      + k.cabecera({ fuente: "sans", tam: 14 });
  },

  frente(v, k) {
    const { p } = k, papel = "#fbf6ea", tinta = k.mezcla(p.fondo, "#000000", 0.35), c = k.CENTRO, off = v.estado === "gastada", nueva = v.estado === "nueva";
    const caja = `M${c - 24} 116h48l22 12h42a6 6 0 0 1 6 6v56a6 6 0 0 1 -6 6h-176a6 6 0 0 1 -6 -6v-56a6 6 0 0 1 6 -6h42z`;
    const u = v.unidad ? 0.62 : 0, mide = (t) => k.ancho(v.titular, { fuente: "sans", tam: t }) + (u ? t * 0.14 + k.ancho(v.unidad, { fuente: "sans", tam: t * u }) : 0);
    const tam = Math.min(38, 160 / mide(1)), x0 = c - mide(tam) / 2;
    const trazo = nueva ? { color: "none", extra: `stroke="${tinta}" stroke-width="${k.n(2048 / tam)}"` } : { color: tinta };
    return k.defs(k.sombra("cae", { dx: 2, dy: 5, r: 4, a: 0.45 }))
      + `<g transform="rotate(-2.5 ${c} 127)"><g filter="${k.url("cae")}"><path d="${caja}" fill="${papel}"/></g>`
      + `<circle cx="${c}" cy="124" r="3.6" fill="${k.oscurecer(p.fondo, 0.3)}"/><circle cx="${c}" cy="124" r="4.6" fill="none" stroke="${p.acento2}" stroke-width="1.8"/>`
      + k.texto(v.etiqueta, { x: c, y: 141, tam: 9, fuente: "sansGruesa", color: tinta, ancla: "medio", espaciado: 2 })
      + k.texto(v.titular, { x: x0, y: 174, tam, fuente: "sans", ...trazo })
      + (u ? k.texto(v.unidad, { x: x0 + k.ancho(v.titular, { fuente: "sans", tam }) + tam * 0.14, y: 174, tam: tam * u, fuente: "sans", ...trazo }) : "")
      + k.texto(v.detalle, { x: c, y: 189.5, tam: 11, fuente: "sans", color: tinta, ancla: "medio", ancho: 170 })
      + `</g><path d="M${c - 1.4} 123C${c - 7} 115 ${c - 5} 108 ${c - 3} 104M${c + 1.4} 123C${c + 5} 114 ${c + 7} 109 ${c + 4} 104" fill="none" stroke="${p.acento2}" stroke-width="1.4" stroke-linecap="round"/>`;
  },
};
