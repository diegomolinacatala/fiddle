// CARTA — una carta que asoma del sobre, sujeta con un sello de lacre que lleva el dibujo de la
// tienda y, debajo, algo de la ocasión: velas, pino, flores o estrellas. Sin activar, el sobre
// está cerrado; gastada, vacío y con el lacre partido. El lacre es un relieve calculado: la luz
// sale de su forma, no de un degradado redondo.
const PI2 = Math.PI * 2;
const suave = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
const unir = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const SOL = unir([-0.55, -0.62, 0.62]), MEDIO = unir([SOL[0], SOL[1], SOL[2] + 1]);

/** El lacre: gota irregular, canto redondo, reborde y el hueco plano que deja el cuño. */
function lacre(k, cx, cy, R, color) {
  const NT = 64, NR = 20;
  const borde = (a) => R * (1 + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 2.4) + 0.018 * Math.sin(9 * a));
  const alto = (q) => (q > 0.7 ? 6.2 * Math.sqrt(Math.max(0, 1 - ((q - 0.7) / 0.3) ** 2)) : 6.2 - 3.4 * suave((0.7 - q) / 0.13));
  const P = (i, j) => { const a = (i / NT) * PI2, q = (j / NR) ** 0.72, r = borde(a) * q; return [cx + r * Math.cos(a), cy + r * Math.sin(a), alto(q) + 0.45 * Math.sin(a * 4 + q * 9) * suave(q * 1.4 - 0.4)]; };
  const oscuro = k.oscurecer(color, 0.62), claro = k.aclarar(color, 0.42);
  let d = "";
  for (let i = 0; i < NT; i++) for (let j = 0; j < NR; j++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), e = P(i, j + 1);
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [e[0] - b[0], e[1] - b[1], e[2] - b[2]];
    let n = unir([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]);
    if (n[2] < 0) n = n.map((x) => -x);
    const luz = Math.max(0, n[0] * SOL[0] + n[1] * SOL[1] + n[2] * SOL[2]), brillo = Math.max(0, n[0] * MEDIO[0] + n[1] * MEDIO[1] + n[2] * MEDIO[2]);
    const v = 0.08 + 0.66 * luz;
    const t = k.mezcla(v < 0.5 ? k.mezcla(oscuro, color, v * 2) : k.mezcla(color, claro, (v - 0.5) * 1.8), "#ffffff", 0.6 * brillo ** 30);
    d += `<path d="M${[a, b, c, e].map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L")}Z" fill="${t}" stroke="${t}" stroke-width="0.4"/>`;
  }
  const silueta = `M${Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * PI2; return `${k.n(cx + borde(a) * Math.cos(a))} ${k.n(cy + borde(a) * Math.sin(a))}`; }).join("L")}Z`;
  return { dibujo: d, silueta };
}

// Lo que va cogido bajo el lacre. Todo nace en (0, 0), el centro del lacre, y sube.
const RAMOS = {
  cumple: (k, p) => [[-34, 84, p.acento], [-7, 96, p.acento2], [17, 80, p.acento]].map(([g, h, c]) => {
    const rayas = Array.from({ length: 9 }, (_, i) => `M-4 ${-h + 9 + i * 10}l8 -5v4.6l-8 5z`).join("");
    return `<g transform="rotate(${g})"><rect x="-4" y="${-h}" width="8" height="${h}" rx="1.5" fill="${k.aclarar(c, 0.86)}"/><path d="${rayas}" fill="${c}"/><rect x="-4" y="${-h}" width="2.2" height="${h}" fill="#ffffff" fill-opacity="0.45"/><rect x="2" y="${-h}" width="2" height="${h}" fill="#000000" fill-opacity="0.13"/>`
      + `<path d="M0 ${-h}v-4" stroke="#4a3528" stroke-width="1.1"/><path d="M0 ${-h - 21}C5 ${-h - 13} 5.4 ${-h - 4} 0 ${-h - 2.4}C-5.4 ${-h - 4} -4.4 ${-h - 12} 0 ${-h - 21}Z" fill="#f59a23"/><path d="M0.3 ${-h - 13}C3 ${-h - 9} 2.8 ${-h - 4} 0 ${-h - 3.2}C-2.8 ${-h - 4} -2.2 ${-h - 9} 0.3 ${-h - 13}Z" fill="#fff0b0"/></g>`;
  }).join(""),
  navidad: (k, p) => {
    const verde = k.mezcla("#2c5a43", p.tinta, 0.12), al = k.azar("pino");
    const rama = (g, h, lado) => {
      let agujas = "", luces = "";
      for (let y = 14; y < h; y += 1.7) for (const s of [-1, 1]) {
        const largo = (15 - (y / h) * 7) * (0.8 + al() * 0.35), x = 5 * Math.sin((y / h) * 1.6) * lado, a = (0.62 + al() * 0.3) * s, d = `M${k.n(x)} ${k.n(-y)}l${k.n(Math.sin(a) * largo)} ${k.n(-Math.cos(a) * largo)}`;
        if (al() > 0.34) agujas += d; else luces += d;
      }
      return `<g transform="rotate(${g})"><path d="M0 0Q0 ${-h / 2} ${k.n(5 * lado)} ${-h}" stroke="#6b4a34" stroke-width="1.8" fill="none"/><path d="${agujas}" stroke="${verde}" stroke-width="1.25" stroke-linecap="round"/><path d="${luces}" stroke="${k.aclarar(verde, 0.32)}" stroke-width="1.1" stroke-linecap="round"/></g>`;
    };
    const baya = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k.oscurecer(p.acento, 0.12)}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#ffffff" fill-opacity="0.75"/>`;
    return rama(-38, 92, -1) + rama(24, 78, 1) + rama(-6, 104, -1) + baya(-20, -38, 5) + baya(-10, -45, 4.4) + baya(4, -37, 4.8);
  },
  gracias: (k, p) => {
    const verde = k.mezcla("#5f7a55", p.tinta, 0.15), petalo = k.mezcla(p.acento, "#ffffff", 0.52);
    const flor = (x, y, r, g) => `<g transform="translate(${x} ${y}) rotate(${g})">${[0, 72, 144, 216, 288].map((a) => `<path d="M0 0C${-r * 0.62} ${-r * 0.4} ${-r * 0.6} ${-r * 1.05} 0 ${-r}C${r * 0.6} ${-r * 1.05} ${r * 0.62} ${-r * 0.4} 0 0Z" transform="rotate(${a})" fill="${a % 144 ? petalo : k.aclarar(petalo, 0.3)}"/><path d="M0 ${-r * 0.2}V${-r * 0.62}M${r * 0.1} ${-r * 0.2}L${r * 0.22} ${-r * 0.52}M${-r * 0.1} ${-r * 0.2}L${-r * 0.22} ${-r * 0.52}" transform="rotate(${a})" stroke="${k.mezcla(petalo, p.acento, 0.6)}" stroke-width="0.7" stroke-linecap="round"/>`).join("")}<circle r="${r * 0.25}" fill="#c98a2b"/><circle cx="-0.4" cy="-0.5" r="${r * 0.18}" fill="#f3c969"/></g>`;
    const hoja = (x, y, l, g) => `<g transform="translate(${x} ${y}) rotate(${g})"><path d="M0 0C${l * 0.36} ${-l * 0.35} ${l * 0.28} ${-l * 0.8} 0 ${-l}C${-l * 0.28} ${-l * 0.8} ${-l * 0.36} ${-l * 0.35} 0 0Z" fill="${verde}"/><path d="M0 0V${-l * 0.86}" stroke="${k.aclarar(verde, 0.4)}" stroke-width="0.7"/></g>`;
    return `<path d="M0 0C-8 -34 -26 -58 -40 -82M0 0C-2 -40 2 -64 -4 -98M0 0C6 -30 18 -48 27 -72M-20 -44C-30 -50 -44 -50 -54 -48" fill="none" stroke="${verde}" stroke-width="1.5" stroke-linecap="round"/>`
      + hoja(-10, -30, 25, -72) + hoja(-2, -52, 23, 46) + hoja(11, -40, 21, 78) + hoja(-27, -60, 17, 18)
      + flor(-41, -84, 14, 10) + flor(-3, -98, 15, 40) + flor(27, -73, 13, 20) + flor(-55, -48, 9.5, 60) + flor(-20, -66, 8, 0) + flor(9, -66, 8.5, 30);
  },
  sorpresa: (k, p) => {
    const oro = k.mezcla(p.acento2, "#d9a63c", 0.55);
    const estrella = (x, y, r, g) => `<path d="${k.poligono(x, y, r, 5, { dentro: 0.46, giro: g })}" fill="${oro}" stroke="${oro}" stroke-width="1.6" stroke-linejoin="round"/><path d="${k.poligono(x, y, r, 5, { dentro: 0.46, giro: g })}" fill="${k.url("oro")}"/>`;
    return `<path d="M0 0C-10 -30 -30 -44 -46 -50M0 0C-6 -40 -24 -66 -32 -88M0 0C0 -40 6 -70 0 -100M0 0C6 -28 20 -46 30 -74M0 0C-4 -30 -12 -50 -14 -62" fill="none" stroke="${k.oscurecer(oro, 0.25)}" stroke-width="1.1" stroke-linecap="round"/>`
      + estrella(-48, -51, 9, 12) + estrella(-33, -90, 13, -14) + estrella(0, -102, 9.5, 8) + estrella(31, -76, 12, 20) + estrella(-14, -64, 7, 0);
  },
};

const momento = (v) => (v.estado === "nueva" ? "cerrado" : v.estado === "gastada" ? "vacio" : "lleno");

export default {
  id: "carta",
  nombre: "Carta",
  idea: "Una carta que asoma del sobre, con lacre",
  tipos: ["regalo"],
  necesita: ["titular"],
  tono: "clara",
  paleta: "rosa",
  paletas: {
    rosa: { nombre: "Rosa", fondo: "#f4e2d8", fondo2: "#e6bfb0", tinta: "#3c1518", suave: "#6b3733", acento: "#a3202c", acento2: "#c98a4b" },
    salvia: { nombre: "Salvia", fondo: "#e8ecdf", fondo2: "#bccbb0", tinta: "#17291f", suave: "#3b5140", acento: "#2b5c46", acento2: "#c79344" },
    cielo: { nombre: "Cielo", fondo: "#e5ebf2", fondo2: "#b9cadf", tinta: "#14233f", suave: "#374b6e", acento: "#2c4a86", acento2: "#d2914f" },
  },
  claveFondo: (v) => `${v.ocasion || "sorpresa"}:${momento(v)}`,

  // El papel no es liso: las etiquetas de Wallet se oscurecen hasta leerse sobre su parte más honda.
  colores(v, k) {
    let suave = k.p.suave;
    for (let i = 0; i < 12 && k.contraste(suave, k.oscurecer(k.p.fondo2, 0.06)) < 5.4; i++) suave = k.mezcla(suave, k.mezcla(k.p.tinta, "#000000", 0.3), 0.2);
    return { suave };
  },

  fondo(v, k) {
    const { p } = k, como = momento(v), sobre = k.mezcla(p.fondo, p.fondo2, 0.22), ramo = RAMOS[v.ocasion] || RAMOS.sorpresa;
    const cerrado = como === "cerrado", sx = cerrado ? 179 : 281, sy = cerrado ? 172 : 161, R = cerrado ? 33 : 31;
// Un dibujo con colores propios también queda en relieve: va en negro y el filtro le da el tono.
    const tinta = (id, c) => `<filter id="${k.id(id)}" color-interpolation-filters="sRGB"><feColorMatrix values="${[1, 3, 5].map((i) => `0 0 0 0 ${k.n(parseInt(c.slice(i, i + 2), 16) / 255)}`).join(" ")} -0.12 -0.4 -0.05 1 0"/></filter>`;
    const relieve = (x, y, lado) => [["luz", 0.9, 1.1, 0.75], ["hondo", -0.8, -0.9, 1], ["lacre", 0, 0, 1]].map(([id, dx, dy, a]) => `<g filter="${k.url(id)}" opacity="${a}">${k.marca({ cx: x + dx, cy: y + dy, lado, color: "#000000" })}</g>`).join("");
    // El sobre: el bolsillo con su corte en pico y, por delante, la solapa de abajo.
    const bolsillo = "M-10 140L166 205Q179 210 192 205L368 140V460H-10Z", abajo = "M-10 372L162 236Q179 224 196 236L368 372V460H-10Z", solapa = "M-10 -10H368V52C300 128 262 158 193 173Q179 177 165 173C96 158 58 128 -10 52Z";
    let forro = "";
    for (let y = 56, f = 0; y < 215; y += 13, f++) for (let x = 14 + (f % 2) * 8; x < 352; x += 16) forro += `<circle cx="${x}" cy="${y}" r="1.5"/>`;
    const trozos = como === "vacio"
      ? [[-1, -7, 3], [1, 7, -2]].map(([lado, dx, dy]) => { const raja = (y) => sx + 3 * Math.sin(y * 0.55) + 2 * Math.sin(y * 1.3); return { dx, dy, giro: lado * 7, ...lacre(k, sx, sy, R, p.acento), id: lado < 0 ? "izq" : "der", lado, raja }; })
      : [{ dx: 0, dy: 0, giro: 0, ...lacre(k, sx, sy, R, p.acento) }];
    const mitad = (t) => `M${Array.from({ length: 41 }, (_, i) => { const y = sy - 40 + i * 2; return `${k.n(t.raja(y))} ${y}`; }).join("L")}L${sx + t.lado * 60} ${sy + 40}L${sx + t.lado * 60} ${sy - 40}Z`;
    const sello = trozos.map((t) => `<g transform="translate(${t.dx} ${t.dy}) rotate(${t.giro} ${sx} ${sy})"><path d="${t.silueta}" fill="#000000" fill-opacity="0.42" transform="translate(2 5)" filter="${k.url("corta")}"${t.raja ? ` clip-path="${k.url(t.id)}"` : ""}/><g${t.raja ? ` clip-path="${k.url(t.id)}"` : ""}><g filter="${k.url("funde")}">${t.dibujo}</g>${relieve(sx, sy, R * 1.32)}</g></g>`).join("");
    const papel = (d, id, sombra) => `<path d="${d}" fill="#000000" fill-opacity="${sombra}" transform="translate(0 -3)" filter="${k.url("larga")}"/><path d="${d}" fill="${k.url(id)}"/><path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.1"/>`;
    return k.defs(
      k.lineal("forro", [[0, p.fondo2], [0.1, p.fondo2], [0.5, k.oscurecer(p.fondo2, 0.13)], [1, k.oscurecer(p.fondo2, 0.2)]]),
      k.lineal("bols", [[0, k.aclarar(sobre, 0.12)], [1, k.oscurecer(sobre, 0.07)]], { x1: 0, y1: 140, x2: 60, y2: 380, puntos: true }),
      k.lineal("abaj", [[0, k.aclarar(sobre, 0.4)], [0.5, k.aclarar(sobre, 0.12)], [1, sobre]], { x1: 0, y1: 230, x2: 0, y2: 448, puntos: true }),
      k.lineal("solapa", [[0, k.aclarar(sobre, 0.2)], [0.25, k.aclarar(sobre, 0.2)], [1, k.oscurecer(sobre, 0.05)]], { x1: 0, y1: 0, x2: 0, y2: 176, puntos: true }),
      k.lineal("oro", [[0, "#ffffff", 0.65], [0.5, "#ffffff", 0], [1, "#000000", 0.22]], { x1: 0, y1: 0, x2: 1, y2: 1 }),
      k.sombra("ramo", { dx: 2.5, dy: 4, r: 2.2, a: 0.32 }), k.difuminar("funde", 0.45), tinta("luz", k.aclarar(p.acento, 0.5)), tinta("hondo", k.oscurecer(p.acento, 0.65)), tinta("lacre", k.oscurecer(p.acento, 0.24)), k.difuminar("corta", 2.6), k.difuminar("larga", 6),
      ...(como === "vacio" ? trozos.map((t) => k.recorte(t.id, `<path d="${mitad(t)}"/>`)) : []),
    )
      + (cerrado
        ? k.lleno(k.url("bols")) + papel(bolsillo, "bols", 0.1) + papel(abajo, "abaj", 0.2) + `<path d="${solapa}" fill="#000000" fill-opacity="0.34" transform="translate(0 6)" filter="${k.url("larga")}"/><path d="${solapa}" fill="${k.url("solapa")}"/><path d="${solapa}" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.1"/>`
        : k.lleno(k.url("forro")) + `<g fill="${p.acento}" fill-opacity="0.2">${forro}</g>`
          + (como === "lleno" ? `<rect x="42" y="59" width="274" height="190" rx="3" fill="#000000" fill-opacity="0.38" transform="translate(0 4)" filter="${k.url("larga")}"/><rect x="42" y="57" width="274" height="190" rx="3" fill="#fffdf8"/><rect x="47.5" y="62.5" width="263" height="190" rx="1" fill="none" stroke="${p.acento}" stroke-opacity="0.55" stroke-width="0.8"/>` : "")
          + papel(bolsillo, "bols", 0.42) + papel(abajo, "abaj", 0.24)
          + (como === "lleno" ? `<g transform="translate(${sx} ${sy})" filter="${k.url("ramo")}">${ramo(k, p)}</g>` : ""))
      + sello
      + k.cabecera({ fuente: "serif", tam: 18, colorMarca: k.contraste(p.acento, p.fondo2) > 3 ? p.acento : p.tinta });
  },

  frente(v, k) {
    const { p } = k, como = momento(v), centro = como !== "lleno", f = "serifCursiva";
    // Con la carta fuera se escribe en ella, a la izquierda del lacre; en el sobre, centrado.
    const x = centro ? (como === "vacio" ? 60 : 179) : 60, medio = como === "cerrado", ancho = como === "vacio" ? 172 : 150;
    const u = v.unidad ? 0.62 : 0, mide = (t) => k.ancho(v.titular, { fuente: f, tam: t }) + (u ? t * 0.12 + k.ancho(v.unidad, { fuente: f, tam: t * u }) : 0);
    const tam = Math.min(medio ? 56 : 66, (medio ? 150 : ancho) / mide(1)), x0 = medio ? x - mide(tam) / 2 : x - 1, base = medio ? 112 : 136;
    const tinta = como === "vacio" ? p.suave : p.tinta;
    const trazo = medio ? { color: "none", extra: `stroke="${p.tinta}" stroke-width="${k.n(1000 / tam)}"` } : { color: tinta };
    return k.texto(v.etiqueta, { x: medio ? x : x + 1, y: medio ? 64 : 79, tam: 9, fuente: "sansGruesa", color: como !== "vacio" && k.contraste(p.acento, p.fondo) > 5 ? p.acento : p.tinta, espaciado: 2, ancla: medio ? "medio" : "inicio" })
      + k.texto(v.titular, { x: x0, y: base, tam, fuente: f, ...trazo })
      + (u ? k.texto(v.unidad, { x: x0 + k.ancho(v.titular, { fuente: f, tam }) + tam * 0.12, y: base, tam: tam * u, fuente: f, ...trazo }) : "")
      + k.texto(v.detalle, { x, y: medio ? 131 : 157, tam: medio ? 15 : 17, ancho: medio ? 200 : 184, fuente: f, color: p.tinta, ancla: medio ? "medio" : "inicio" });
  },
};
