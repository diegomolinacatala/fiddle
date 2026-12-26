// GEMA — una piedra tallada, de cerca, con la luz que deja caer sobre la mesa.
// La piedra no está dibujada a ojo: es un poliedro de verdad (los planos de una talla
// brillante) y cada haz de luz se sigue por dentro, cara a cara, con el índice de refracción
// de la piedra. Como las caras son planas, cada trozo que se ve sale de UN solo color: por eso
// caben las facetas exactas en unos cientos de polígonos. El rojo, el verde y el azul se
// siguen por separado, y de ahí salen solos los destellos de color.

const RAD = Math.PI / 180;
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mas = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unidad = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

// ------------------------------------------------------------------ la talla
// Cada cara es un plano { n, c }: dentro de la piedra, n·p <= c. Radio 1, mesa hacia z.
function talla({ lados, mesa, corona, pabellon, medias = true }) {
  const g = 0.025, paso = 360 / lados, alto = g + (1 - mesa) * Math.tan(corona * RAD);
  const caras = [{ n: [0, 0, 1], c: alto }];
  const anillo = (cuantas, desde, grados, radio, z, arriba = 1) => {
    const s = Math.sin(grados * RAD), k = Math.cos(grados * RAD);
    for (let i = 0; i < cuantas; i++) { const a = (desde + (360 / cuantas) * i) * RAD; caras.push({ n: [s * Math.cos(a), s * Math.sin(a), k * arriba], c: s * radio + k * arriba * z }); }
  };
  anillo(lados, 0, corona, 1, g);
  anillo(lados, paso / 2, corona * 0.62, mesa * Math.cos((paso / 2) * RAD), alto);
  if (medias) anillo(lados * 2, paso / 4, corona + 6.5, Math.cos((paso / 4) * RAD), g);
  anillo(lados * 4, paso / 8, 90, Math.cos((paso / 8) * RAD), 0);
  anillo(lados, 0, pabellon, 1, -g, -1);
  if (medias) anillo(lados * 2, paso / 4, pabellon + 1.6, Math.cos((paso / 4) * RAD), -g, -1);
  return caras;
}

// ------------------------------------------------------------------ la luz
/** Recorta un polígono [[u,v]…] por el semiplano a + b·u + c·v >= 0. */
function recorta(poli, [a, b, c]) {
  const sale = [];
  for (let i = 0; i < poli.length; i++) {
    const p = poli[i], q = poli[(i + 1) % poli.length], dp = a + b * p[0] + c * p[1], dq = a + b * q[0] + c * q[1];
    if (dp >= 0) sale.push(p);
    if (dp >= 0 !== dq >= 0) { const t = dp / (dp - dq); sale.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return sale;
}
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;
function refracta(d, n, eta) {
  const cos = -punto(d, n), k = 1 - eta * eta * (1 - cos * cos);
  return k < 0 ? null : mas([d[0] * eta, d[1] * eta, d[2] * eta], n, eta * cos - Math.sqrt(k));
}

/**
 * Sigue un haz ancho por la piedra. El haz es un polígono en su propio plano (u, v) y, en cada
 * tramo, P(u,v) = O + u·U + v·V: qué cara toca primero se decide cortando por rectas.
 * Llama a `sale({ poli, O, U, V, dir, camino, cara })` con cada trozo cuando abandona la piedra.
 */
function sigue(caras, { d, U, V, O, indice, rebotes = 5, minimo = 0.00012 }, sale) {
  const t = (c, O_, U_, V_, dir) => { const q = punto(c.n, dir); return [(c.c - punto(c.n, O_)) / q, -punto(c.n, U_) / q, -punto(c.n, V_) / q]; };
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const avanza = (tf, O_, U_, V_, dir) => [mas(O_, dir, tf[0]), mas(U_, dir, tf[1]), mas(V_, dir, tf[2])];
  const dentro = (poli, O_, U_, V_, dir, camino, quedan, primera) => {
    const salidas = caras.filter((c) => punto(c.n, dir) > 1e-6).map((c) => ({ c, t: t(c, O_, U_, V_, dir) }));
    for (const s of salidas) {
      let trozo = poli;
      for (const o of salidas) { if (o !== s) trozo = recorta(trozo, resta(o.t, s.t)); if (trozo.length < 3) break; }
      if (trozo.length < 3 || area(trozo) < minimo) continue;
      const [O2, U2, V2] = avanza(s.t, O_, U_, V_, dir), largo = camino + s.t[0] + s.t[1] * trozo[0][0] + s.t[2] * trozo[0][1];
      const fuera = refracta(dir, [-s.c.n[0], -s.c.n[1], -s.c.n[2]], indice);
      const cos = punto(dir, s.c.n);
      // Se queda dentro si la cara la refleja entera; si no, sale casi toda.
      if (fuera && (cos > 0.62 || !quedan || primera === false)) sale({ poli: trozo, O: O2, U: U2, V: V2, dir: fuera, camino: largo, fuerza: 1 });
      else if (fuera) sale({ poli: trozo, O: O2, U: U2, V: V2, dir: fuera, camino: largo, fuerza: 0.8 });
      else if (quedan) dentro(trozo, O2, U2, V2, mas(dir, s.c.n, -2 * cos), largo, quedan - 1, false);
      else sale({ poli: trozo, O: O2, U: U2, V: V2, dir, camino: largo, fuerza: 0.25 });
    }
  };
  const entradas = caras.filter((c) => punto(c.n, d) < -1e-6).map((c) => ({ c, t: t(c, O, U, V, d) }));
  const fondo = caras.filter((c) => punto(c.n, d) > 1e-6).map((c) => t(c, O, U, V, d));
  for (const e of entradas) {
    let trozo = [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]];
    for (const o of entradas) if (o !== e) trozo = recorta(trozo, resta(e.t, o.t));
    for (const f of fondo) trozo = trozo.length < 3 ? trozo : recorta(trozo, resta(f, e.t));
    if (trozo.length < 3 || area(trozo) < minimo) continue;
    const [O2, U2, V2] = avanza(e.t, O, U, V, d);
    sale({ cara: e.c, poli: trozo });
    dentro(trozo, O2, U2, V2, refracta(d, e.c.n, 1 / indice), 0, rebotes, true);
  }
}

// Cada material, una piedra: `tinte` es lo que deja pasar por cada unidad de camino (rojo,
// verde, azul) y `fuego`, cuánto separa los colores. La de empezar lleva una talla más sencilla.
const BRILLANTE = { lados: 8, mesa: 0.56, corona: 34.5, pabellon: 41 };
const PIEDRAS = {
  grafito: { tinte: [0.62, 0.52, 0.48], ior: 1.9, fuego: 0.012, luz: 2, claro: "#cbb9af", talla: { lados: 8, mesa: 0.6, corona: 32, pabellon: 43, medias: false } },
  bronce: { tinte: [1, 0.5, 0.26], ior: 2.1, fuego: 0.016, luz: 2.1, claro: "#f0a878", talla: { ...BRILLANTE, medias: false } },
  plata: { tinte: [0.95, 0.97, 1], ior: 2.42, fuego: 0.026, luz: 1.7, claro: "#dfe6f2", talla: BRILLANTE },
  oro: { tinte: [1, 0.7, 0.2], ior: 2.3, fuego: 0.015, luz: 2.3, claro: "#f6cf6a", talla: BRILLANTE },
  platino: { tinte: [0.93, 0.98, 1], ior: 2.5, fuego: 0.05, luz: 2.1, claro: "#e8f4ff", talla: { ...BRILLANTE, lados: 9 } },
};
// Si el nivel se llama Bronce, Plata, Oro… manda el nombre; si no, el sitio que ocupa.
const POR_NOMBRE = [[/bronce|cobre/i, "bronce"], [/plata|silver/i, "plata"], [/\boro\b|gold/i, "oro"], [/platino|diamante|titanio/i, "platino"]];
const deNombre = (x) => POR_NOMBRE.find(([re]) => re.test(x))?.[1];
function material({ indice, total, nombre, nombres }) {
  const suyo = ({ 2: ["grafito", "oro"], 3: ["grafito", "plata", "oro"], 4: ["grafito", "bronce", "plata", "oro"] }[total] || ["grafito", "oro"])[indice] || "oro";
  return deNombre(nombre) || (nombres.some((x) => deNombre(x) === suyo) ? "platino" : suyo);
}

/** Lo que rodea a la piedra: un estudio a oscuras con ventanas de luz, visto desde dentro. */
function estudio(d) {
  const foco = (x, y, z, ancho) => { const q = Math.max(0, punto(d, unidad([x, y, z]))); return q ** ancho; };
  const alto = Math.max(0, d[2]);
  return 0.05 + 0.2 * alto + 1.5 * foco(-0.7, 0.75, 0.75, 9) + 1.25 * foco(0.9, 0.35, 0.6, 12) + 0.8 * foco(-0.2, -0.95, 0.55, 14) + 0.75 * foco(-1, -0.1, 0.25, 10) - 0.55 * foco(0, -0.1, 1, 14);
}

export default {
  id: "gema",
  nombre: "Gema",
  idea: "Una piedra tallada que cambia con cada nivel",
  tipos: ["niveles"],
  necesita: ["nivel", "titular"],
  tono: "oscura",
  paleta: "noche",
  paletas: {
    noche: { nombre: "Noche", fondo: "#090a10", fondo2: "#262a3a", tinta: "#ffffff", suave: "#b3b8c9", acento: "#dfe6f5", acento2: "#ffffff" },
    ciruela: { nombre: "Ciruela", fondo: "#160711", fondo2: "#4a1a3a", tinta: "#fff6f2", suave: "#d3b3c4", acento: "#f0c9dc", acento2: "#ffffff" },
    laguna: { nombre: "Laguna", fondo: "#04141a", fondo2: "#124450", tinta: "#f4fffd", suave: "#a5c6c9", acento: "#bfe9e6", acento2: "#ffffff" },
  },

  claveFondo: (v) => material(v.nivel),

  fondo(v, k) {
    const { p } = k, cx = 245, cy = 125, R = 77, M = PIEDRAS[material(v.nivel)], caras = talla(M.talla);
    // La cámara, un poco ladeada: de frente la talla es un dibujo plano.
    const giro = 14 * RAD, cae = 24 * RAD;
    const U = [Math.cos(giro), Math.sin(giro), 0], W = [Math.sin(giro) * Math.sin(cae), -Math.cos(giro) * Math.sin(cae), Math.cos(cae)];
    const V = cruz(W, U), haz = { d: mas([0, 0, 0], W, -1), U, V, O: mas([0, 0, 0], W, 3) };
    const enCamara = (x) => [punto(x, U), punto(x, V), punto(x, W)];
    const traza = (puntos) => `M${puntos.map(([a, b]) => `${k.n(cx + a * R)} ${k.n(cy - b * R)}`).join("L")}Z`;
    const canal = (i, x) => `#${[0, 1, 2].map((j) => (j === i ? Math.round(255 * Math.max(0, Math.min(1, x))) : 0).toString(16).padStart(2, "0")).join("")}`;
    const juntar = (pinta) => `<g style="isolation:isolate">${[0, 1, 2].map((i) => `<g stroke-width="0.35" style="mix-blend-mode:screen">${pinta(i)}</g>`).join("")}</g>`;

    const cuerpo = juntar((i) => {
      let s = "";
      sigue(caras, { ...haz, indice: M.ior + (i - 1) * M.fuego }, (x) => {
        if (x.cara) return;
        const c = canal(i, 1 - Math.exp(-M.luz * estudio(enCamara(x.dir)) * M.tinte[i] ** (x.camino * 0.5) * x.fuerza));
        s += `<path d="${traza(x.poli)}" fill="${c}" stroke="${c}"/>`;
      });
      return s;
    });
    // Lo que refleja por fuera cada cara de arriba, y sus aristas.
    let piel = "", aristas = "", silueta = "";
    sigue(caras, { ...haz, indice: 2, rebotes: 0 }, (x) => {
      if (!x.cara) return;
      const cos = -punto(haz.d, x.cara.n), r = estudio(enCamara(mas(haz.d, x.cara.n, 2 * cos))), t = traza(x.poli);
      silueta += t;
      if (cos < 0.2) return;
      piel += `<path d="${t}" fill="#ffffff" fill-opacity="${k.n(Math.min(0.75, (0.1 + 0.6 * (1 - cos) ** 3) * r))}"/>`;
      aristas += t;
    });
    // La luz que la atraviesa y cae en la mesa: el mismo cálculo, mirando desde la lámpara y con
    // ocho colores en vez de tres (con tres se ven tres manchas, no un arco iris). Con la talla
    // sencilla: la buena la rompe en cien motas que parecen suciedad.
    const lampara = unidad([0.2, 1, 0.35]), lejos = 1.9, dl = mas(mas(mas([0, 0, 0], U, -lampara[0]), V, -lampara[1]), W, -lampara[2]);
    const Ul = unidad(cruz([0.3, 0.1, 1], dl)), Vl = cruz(dl, Ul), sencilla = talla({ ...BRILLANTE, mesa: 0.6, corona: 32, pabellon: 43, medias: false });
    const mesa = Array.from({ length: 8 }, (_, i) => {
      const tono = k.tono("#ff0000", { giro: i * 36, s: 0.88, l: 0.5 });
      let s = "";
      sigue(sencilla, { d: dl, U: Ul, V: Vl, O: mas([0, 0, 0], dl, -3), indice: 1.86 + i * 0.011, rebotes: 3, minimo: 0.002 }, (x) => {
        if (x.cara || punto(x.dir, W) > -0.25) return;
        const sombra = x.poli.map(([a, b]) => { const P = mas(mas(x.O, x.U, a), x.V, b), q = mas(P, x.dir, (-lejos - punto(P, W)) / punto(x.dir, W)); return [punto(q, U), punto(q, V)]; });
        // Solo la que cae alrededor del QR: por arriba se metería entre las letras.
        const donde = sombra.reduce((t, q) => t + q[1], 0) / sombra.length;
        if (donde > -0.75 || donde < -2.4) return;
        s += `<path d="${traza(sombra)}" fill-opacity="${k.n(Math.min(1, (area(x.poli) / Math.max(0.0001, area(sombra))) * 0.3))}"/>`;
      });
      return `<g fill="${tono}" style="mix-blend-mode:screen">${s}</g>`;
    }).join("");
    return k.defs(
      k.radial("luz", [[0, p.fondo2], [0.6, k.mezcla(p.fondo2, p.fondo, 0.7)], [1, p.fondo]], { cx: 250, cy: 110, r: 330, puntos: true }),
      k.radial("halo", [[0, M.claro, 0.34], [0.5, M.claro, 0.1], [1, M.claro, 0]], { cx, cy: cy + 14, r: 170, puntos: true }),
      k.difuminar("vaho", 0.9), k.difuminar("cae", 9),
      // El arco iris se apaga donde va el texto.
      k.radial("hueco", [[0, "#000"], [0.72, "#000"], [1, "#000", 0]], { cx: 84, cy: 170, r: 78, puntos: true }), k.mascara("libre", k.lleno("#fff") + k.lleno(k.url("hueco"))),
    )
      + k.lleno(k.url("luz")) + k.lleno(k.url("halo"))
      + `<ellipse cx="${cx + 4}" cy="${cy + 26}" rx="70" ry="62" fill="#000" opacity="0.6" filter="${k.url("cae")}"/>`
      + `<g style="mix-blend-mode:screen" mask="${k.url("libre")}"><g style="isolation:isolate" filter="${k.url("vaho")}">${mesa}</g></g>`
      + `<path d="${silueta}" fill="#000"/>${cuerpo}${piel}<path d="${aristas}" fill="none" stroke="#fff" stroke-width="0.4" stroke-opacity="0.35"/>`
      + k.cabecera({ fuente: "serif", tam: 18 });
  },

  frente(v, k) {
    const { p } = k, x = 36, ancho = 126, claro = PIEDRAS[material(v.nivel)].claro, { indice, total, nombres } = v.nivel;
    const etiqueta = v.etiqueta ? v.etiqueta[0] + v.etiqueta.slice(1).toLowerCase() : "";
    // La escalera de niveles: una piedra pequeña por nivel, y el camino andado hasta la siguiente.
    const y = 153, paso = Math.min(56, (ancho - 14) / (total - 1)), x0 = x + 6, en = x0 + paso * (indice + (indice < total - 1 ? v.progreso ?? 0 : 0));
    const rombo = (cx, r, dentro) => `<path d="M${cx} ${y - r} L${cx + r} ${y} L${cx} ${y + r} L${cx - r} ${y} Z" ${dentro}/>`;
    const escalera = `<path d="M${x0} ${y} H${x0 + paso * (total - 1)}" stroke="${p.suave}" stroke-width="1" opacity="0.4"/><path d="M${x0} ${y} H${k.n(en)}" stroke="${claro}" stroke-width="1.6"/>`
      + nombres.map((n, i) => { const c = PIEDRAS[material({ indice: i, total, nombre: n, nombres })].claro, cx = x0 + paso * i; return i <= indice ? rombo(cx, i === indice ? 6 : 4.4, `fill="${c}"`) : rombo(cx, 4.4, `fill="${p.fondo}" stroke="${c}" stroke-width="1.1"`); }).join("");
    // Dos líneas parejas: sin esto quedaba «mes» solo en la segunda.
    let justo = 60; while (justo < 112 && k.lineas(v.detalle, { tam: 11.5, ancho: justo, max: 9 }).length > 2) justo += 4;
    return k.texto(etiqueta, { x, y: 82, tam: 17, fuente: "serifCursiva", color: claro, ancho })
      + k.texto(v.titular, { x: x - 2, y: 131, tam: 60, fuente: "serif", color: p.tinta, ancho: 120 })
      + escalera
      + k.parrafo(v.detalle, { x, y: 178, tam: 11.5, ancho: justo, max: 2, color: p.suave });
  },
};
