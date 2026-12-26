// FIESTA — el importe es la fiesta: cifras hinchadas como globos metalizados en mitad de una escena
// que cambia con la ocasión. Cumpleaños, globos y confeti; Navidad, noche de nieve (que se posa
// encima de cada cifra); gracias, flores; sorpresa, un estallido de estrellas. Gastada, la misma
// escena apagada.
// Donde se lee algo no cae confeti ni nieve.
const libre = (x, y) => !((y > 180 && y < 206 && x > 72 && x < 286) || (y > 52 && y < 76 && x > 100 && x < 258));

const ESCENAS = {
  cumple(k, c, al) {
    const globo = (x, y, r, i, g = 0) => {
      const [bx, by] = [x + r * 1.16 * Math.sin((-g * Math.PI) / 180), y + r * 1.16 * Math.cos((g * Math.PI) / 180)];
      return `<path d="${k.curva([[bx, by], [bx + 7, by + 45], [bx - 5, by + 100], [bx + 4, by + 170], [179 + (bx - 179) * 0.5, 460]])}" fill="none" stroke="${c.tinta}" stroke-opacity="0.45" stroke-width="0.8"/>`
        + `<g transform="translate(${x} ${y}) rotate(${g})"><path d="M0 ${r * 1.1}l-4.4 6.4q4.4 2.2 8.8 0z" fill="${k.oscurecer(c.globos[i], 0.3)}"/><path d="M0 ${r * 1.14}C${-r * 0.62} ${r * 0.98} ${-r} ${r * 0.42} ${-r} ${-r * 0.1}C${-r} ${-r * 0.7} ${-r * 0.55} ${-r * 1.08} 0 ${-r * 1.08}C${r * 0.55} ${-r * 1.08} ${r} ${-r * 0.7} ${r} ${-r * 0.1}C${r} ${r * 0.42} ${r * 0.62} ${r * 0.98} 0 ${r * 1.14}Z" fill="${k.url(`globo${i}`)}"/>`
        + `<ellipse cx="${-r * 0.42}" cy="${-r * 0.52}" rx="${r * 0.15}" ry="${r * 0.27}" transform="rotate(34 ${-r * 0.42} ${-r * 0.52})" fill="#ffffff" fill-opacity="0.8"/><path d="${k.arco(0, 0, r * 0.84, 112, 158)}" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="${k.n(r * 0.06)}" stroke-linecap="round"/></g>`;
    };
    let confeti = "";
    for (let i = 0; i < 74; i++) {
      const x = 20 + al() * 318, y = 50 + al() * 290, t = 0.7 + al() * 0.9, col = c.globos[i % 3], g = Math.round(al() * 180);
      if (!libre(x, y)) continue;
      confeti += i % 4 === 3 ? `<path d="M-6 0q3 -6 6 0t6 0" transform="translate(${k.n(x)} ${k.n(y)}) rotate(${g}) scale(${k.n(t * 0.8)})" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`
        : `<rect x="-3" y="-1.6" width="6" height="${k.n(1.4 + al() * 2.4)}" rx="0.6" transform="translate(${k.n(x)} ${k.n(y)}) rotate(${g}) scale(${k.n(t)})" fill="${k.mezcla(col, "#ffffff", al() * 0.4)}"/>`;
    }
    return globo(312, 206, 25, 2, 8) + globo(40, 218, 27, 1, -8) + globo(74, 276, 33, 0, -4) + globo(290, 282, 38, 1, 6) + globo(28, 316, 26, 2, -10) + globo(334, 322, 24, 0, 10) + globo(45, 96, 23, 2, -12) + globo(318, 78, 20, 0, 12) + confeti;
  },
  navidad(k, c, al) {
    const pino = (x, y, h, tono) => {
      let d = "", nieve = "";
      for (let i = 0; i < 4; i++) {
        const a = h * (0.2 + i * 0.13), y0 = y - h + i * h * 0.23, y1 = y0 + h * 0.36;
        d += `M${k.n(x)} ${k.n(y0)}C${k.n(x + a * 0.3)} ${k.n(y0 + h * 0.2)} ${k.n(x + a * 0.7)} ${k.n(y1 - h * 0.05)} ${k.n(x + a)} ${k.n(y1)}Q${k.n(x)} ${k.n(y1 + h * 0.06)} ${k.n(x - a)} ${k.n(y1)}C${k.n(x - a * 0.7)} ${k.n(y1 - h * 0.05)} ${k.n(x - a * 0.3)} ${k.n(y0 + h * 0.2)} ${k.n(x)} ${k.n(y0)}Z`;
        nieve += `M${k.n(x)} ${k.n(y0)}C${k.n(x - a * 0.3)} ${k.n(y0 + h * 0.2)} ${k.n(x - a * 0.7)} ${k.n(y1 - h * 0.05)} ${k.n(x - a)} ${k.n(y1)}Q${k.n(x - a * 0.5)} ${k.n(y1 - h * 0.05)} ${k.n(x - a * 0.36)} ${k.n(y1 - h * 0.1)}Q${k.n(x - a * 0.16)} ${k.n(y1 - h * 0.1)} ${k.n(x)} ${k.n(y0)}Z`;
      }
      return `<path d="${d}" fill="${tono}"/><path d="${nieve}" fill="${c.nieve}" fill-opacity="0.85"/>`;
    };
    let copos = "";
    for (let i = 0; i < 150; i++) { const r = 0.5 + al() ** 3 * 2.6, x = 16 + al() * 326, y = 48 + al() * 280, a = 0.35 + al() * 0.55; if (libre(x, y)) copos += `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="#ffffff" fill-opacity="${k.n(a)}"/>`; }
    return `<circle cx="292" cy="92" r="62" fill="${k.url("luna")}"/>`
      + `<path d="M0 232C60 204 120 214 180 222S300 196 358 214V448H0Z" fill="${k.url("loma2")}"/>`
      + pino(44, 268, 92, c.pino2) + pino(84, 262, 62, c.pino2) + pino(318, 262, 104, c.pino2) + pino(276, 256, 58, c.pino2)
      + `<path d="M0 262C50 250 96 274 170 268S290 240 358 262V448H0Z" fill="${k.url("loma1")}"/>`
      + pino(24, 316, 70, c.pino) + pino(338, 312, 62, c.pino) + copos;
  },
  gracias(k, c, al) {
    const hoja = (x, y, l, g, t) => `<g transform="translate(${x} ${y}) rotate(${g})"><path d="M0 0C${l * 0.4} ${-l * 0.35} ${l * 0.3} ${-l * 0.8} 0 ${-l}C${-l * 0.3} ${-l * 0.8} ${-l * 0.4} ${-l * 0.35} 0 0Z" fill="${t}"/><path d="M0 0C${l * 0.4} ${-l * 0.35} ${l * 0.3} ${-l * 0.8} 0 ${-l}Z" fill="#000000" fill-opacity="0.16"/></g>`;
    let hojas = "";
    for (let i = 0; i < 46; i++) { const izq = i % 2, x = izq ? 14 + al() * 92 : 252 + al() * 92, y = 226 + al() * 125; hojas += hoja(k.n(x), k.n(y), k.n(30 + al() * 26), Math.round((izq ? -30 : 30) + (al() - 0.5) * 110), al() > 0.5 ? c.hoja : k.oscurecer(c.hoja, 0.22)); }
    // Pétalos sueltos, arriba: el aire también es de las flores.
    let petalos = "";
    for (let i = 0; i < 26; i++) { const x = 20 + al() * 318, y = 54 + al() * 150, t = 3.4 + al() * 3.4, g = Math.round(al() * 360), col = c.globos[i % 3]; if (libre(x, y)) petalos += `<path d="M0 ${k.n(t)}C${k.n(-t * 0.9)} ${k.n(t * 0.2)} ${k.n(-t * 0.6)} ${k.n(-t)} 0 ${k.n(-t)}C${k.n(t * 0.6)} ${k.n(-t)} ${k.n(t * 0.9)} ${k.n(t * 0.2)} 0 ${k.n(t)}Z" transform="translate(${k.n(x)} ${k.n(y)}) rotate(${g})" fill="${col}"/>`; }
    return petalos + hojas + hoja(24, 232, 62, 14, c.hoja) + hoja(338, 228, 66, -16, c.hoja) + hoja(48, 214, 44, 30, k.oscurecer(c.hoja, 0.2)) + hoja(312, 208, 42, -34, k.oscurecer(c.hoja, 0.2))
      + c.flor(38, 300, 35, 0, 10) + c.flor(318, 306, 37, 1, 0) + c.flor(88, 338, 28, 1, 24) + c.flor(268, 344, 27, 2, 8) + c.flor(74, 244, 26, 2, 30) + c.flor(286, 250, 29, 0, 14) + c.flor(26, 236, 18, 1, 0) + c.flor(334, 222, 21, 2, 40) + c.flor(98, 286, 15, 0, 4) + c.flor(258, 212, 11, 1, 12);
  },
  sorpresa(k, c, al) {
    const cx = 179, cy = 124;
    const rayos = Array.from({ length: 24 }, (_, i) => `M${cx} ${cy}L${k.enCirculo(cx, cy, 460, i * 15 - 2.4).join(" ")}L${k.enCirculo(cx, cy, 460, i * 15 + 2.4).join(" ")}Z`).join("");
    let chispas = "", estrellas = "";
    for (let i = 0; i < 96; i++) {
      const g = i * 3.75 + al() * 3, r0 = 92 + al() * 40, largo = 18 + al() * 66, [a, b] = k.enCirculo(cx, cy, r0, g), [d, e] = k.enCirculo(cx, cy, r0 + largo, g), col = c.globos[i % 3];
      if (e < 47) continue;
      chispas += `<path d="M${a} ${b}L${d} ${e}" stroke="${col}" stroke-opacity="${k.n(0.35 + al() * 0.5)}" stroke-width="${k.n(0.8 + al() * 0.9)}" stroke-linecap="round"/><circle cx="${d}" cy="${e}" r="${k.n(1 + al() * 1.6)}" fill="${k.aclarar(col, 0.5)}"/>`;
    }
    for (const [x, y, r, g, i] of [[46, 88, 15, -14, 0], [316, 84, 12, 18, 2], [58, 224, 20, 12, 1], [304, 226, 23, -10, 0], [34, 296, 13, 20, 2], [90, 300, 9, 0, 0], [322, 306, 16, 14, 1], [268, 296, 8, -8, 2], [84, 62, 6, 0, 2], [276, 58, 6, 10, 1]]) {
      const forma = (f, dx = 0) => `<path d="${k.poligono(x + dx, y + dx, r, 5, { dentro: 0.52, giro: g })}" fill="${f}" stroke="${f}" stroke-width="${k.n(r * 0.3)}" stroke-linejoin="round"/>`;
      const caras = Array.from({ length: 5 }, (_, j) => `M${x} ${y}L${k.enCirculo(x, y, r, g + j * 72).join(" ")}L${k.enCirculo(x, y, r * 0.52, g + j * 72 + 36).join(" ")}Z`).join("");
      estrellas += forma(k.oscurecer(c.globos[i], 0.35), r * 0.07) + forma(c.globos[i]) + `<path d="${caras}" fill="#ffffff" fill-opacity="0.34"/>`;
    }
    return `<path d="${rayos}" fill="${k.url("rayos")}" mask="${k.url("bajoCabecera")}"/>` + chispas + estrellas;
  },
};

// Los colores de la escena; gastada, todo se acerca al fondo.
function coloresDe(v, k) {
  const { p } = k, fin = v.estado === "gastada", ap = (c) => (fin ? k.mezcla(c, k.mezcla(p.fondo, p.fondo2, 0.5), 0.62) : c);
  const globos = [p.acento, p.acento2, k.mezcla(p.acento, "#ffffff", 0.62)].map(ap), hoja = ap(k.mezcla("#2f7d4f", p.fondo, 0.22));
  const flor = (x, y, r, i, g) => {
    const col = globos[i], n = i === 2 ? 12 : i === 1 ? 8 : 6, ancho = i === 2 ? 0.17 : i === 1 ? 0.3 : 0.44;
    const capa = (e, giro, t) => Array.from({ length: n }, (_, j) => `<path d="M0 0C${-r * ancho * 1.3 * e} ${-r * 0.34 * e} ${-r * ancho * 1.15 * e} ${-r * e} 0 ${-r * e}C${r * ancho * 1.15 * e} ${-r * e} ${r * ancho * 1.3 * e} ${-r * 0.34 * e} 0 0Z" transform="rotate(${k.n(giro + (360 / n) * j)})" fill="${j % 2 ? t : k.oscurecer(t, 0.09)}"/>`).join("");
    return `<g transform="translate(${x} ${y}) rotate(${g})"><circle r="${r * 0.96}" cy="3" fill="#000000" fill-opacity="0.16"/>${capa(1, 0, k.oscurecer(col, 0.1))}${capa(0.74, 180 / n, k.aclarar(col, 0.22))}<circle r="${r * 0.24}" fill="${k.oscurecer(ap("#e8a52e"), 0.28)}"/><circle r="${r * 0.21}" cy="-0.8" fill="${ap("#f7c948")}"/></g>`;
  };
  return { globos, hoja, flor, tinta: p.tinta, nieve: ap("#ffffff"), pino: ap(k.oscurecer(k.mezcla("#0f4a3c", p.fondo, 0.5), 0.4)), pino2: ap(k.oscurecer(k.mezcla("#17614e", p.fondo, 0.6), 0.2)) };
}

export default {
  id: "fiesta",
  nombre: "Fiesta",
  idea: "Cifras como globos en una fiesta",
  tipos: ["regalo"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "uva",
  paletas: {
    uva: { nombre: "Uva", fondo: "#3d1380", fondo2: "#a3268f", tinta: "#ffffff", suave: "#e6d2f6", acento: "#ffc53a", acento2: "#ff5f87" },
    mar: { nombre: "Mar", fondo: "#0a2a78", fondo2: "#1462c4", tinta: "#ffffff", suave: "#cfe0fb", acento: "#ff6f5e", acento2: "#ffd24a" },
    menta: { nombre: "Menta", fondo: "#04443f", fondo2: "#0c7a69", tinta: "#ffffff", suave: "#c9eae0", acento: "#ff9fc0", acento2: "#ffb340" },
  },
  claveFondo: (v) => `${v.ocasion || "sorpresa"}:${v.estado === "gastada" ? "fin" : "si"}`,

  fondo(v, k) {
    const { p } = k, c = coloresDe(v, k), ocasion = ESCENAS[v.ocasion] ? v.ocasion : "sorpresa";
    const bajoNieve = k.mezcla(p.fondo2, p.fondo, 0.45);
    return k.defs(
      k.lineal("cielo", [[0, p.fondo], [0.14, p.fondo], [0.62, k.mezcla(p.fondo, p.fondo2, v.estado === "gastada" ? 0.45 : 1)], [1, p.fondo]]),
      ...c.globos.map((g, i) => k.radial(`globo${i}`, [[0, k.aclarar(g, 0.5)], [0.35, g], [0.8, k.oscurecer(g, 0.2)], [1, k.oscurecer(g, 0.4)]], { cx: 0.4, cy: 0.36, r: 0.72, fx: 0.32, fy: 0.26 })),
      k.radial("luna", [[0, "#ffffff", 0.5], [0.28, "#ffffff", 0.2], [1, "#ffffff", 0]]),
      k.lineal("loma1", [[0, c.nieve], [0.12, k.mezcla(c.nieve, bajoNieve, 0.35)], [0.42, bajoNieve], [1, p.fondo]]),
      k.lineal("loma2", [[0, k.mezcla(c.nieve, bajoNieve, 0.5)], [0.3, bajoNieve], [1, p.fondo]]),
      k.lineal("empieza", [[0, "#000000"], [0.1, "#000000"], [0.2, "#ffffff"], [1, "#ffffff"]]), k.mascara("bajoCabecera", k.lleno(k.url("empieza"))),
      k.radial("rayos", [[0, p.acento, 0.5], [0.55, p.acento, 0.16], [1, p.acento, 0]], { cx: 179, cy: 124, r: 270, puntos: true }),
    )
      + k.lleno(k.url("cielo")) + ESCENAS[ocasion](k, c, k.azar(ocasion))
      + k.cabecera({ fuente: "redonda", tam: 16 });
  },

  frente(v, k) {
    const { p } = k, c = coloresDe(v, k), f = "redonda", cx = k.CENTRO, apagada = v.estado === "nueva" || v.estado === "gastada";
    const u = v.unidad ? 0.66 : 0, junta = 0.05;
    const mide = (t) => k.ancho(v.titular, { fuente: f, tam: t, espaciado: t * junta }) + (u ? t * 0.16 + k.ancho(v.unidad, { fuente: f, tam: t * u }) : 0);
    const tam = Math.min(108, 262 / mide(1)), alto = k.alto({ fuente: f, tam }), base = 124 + alto / 2, x0 = cx - mide(tam) / 2;
    // Hinchada: la letra engordada con su propio trazo; `gordo`, en puntos.
    const letras = (color, gordo, dy = 0, trazo = color) => {
      const t = (s, x, cuerpo, g, esp) => k.texto(s, { x, y: base + dy, tam: cuerpo, fuente: f, color, espaciado: esp, extra: g ? `stroke="${trazo}" stroke-width="${k.n((g * 1000) / cuerpo)}" stroke-linejoin="round"` : "" });
      return t(v.titular, x0, tam, gordo, tam * junta) + (u ? t(v.unidad, x0 + k.ancho(v.titular, { fuente: f, tam, espaciado: tam * junta }) + tam * 0.16, tam * u, gordo * 0.34, 0) : "");
    };
    const g = tam * 0.085, col = p.acento;
    // La luz se difumina un poco: calculada sobre 8 bits deja cercos como huellas.
    const luces = `<filter id="${k.id("inflar")}" x="-10%" y="-30%" width="120%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${k.n(tam * 0.04)}" result="b"/>`
      + `<feDiffuseLighting in="b" surfaceScale="26" diffuseConstant="1.25" lighting-color="#ffffff" result="d0"><feDistantLight azimuth="240" elevation="58"/></feDiffuseLighting><feGaussianBlur in="d0" stdDeviation="0.9" result="d"/>`
      + `<feSpecularLighting in="b" surfaceScale="26" specularConstant="1.1" specularExponent="26" lighting-color="#ffffff" result="s0"><feDistantLight azimuth="240" elevation="52"/></feSpecularLighting><feGaussianBlur in="s0" stdDeviation="0.8" result="s"/>`
      + `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="0.92" k2="0.16" k3="0" k4="0" result="m"/><feComposite in="m" in2="s" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0" result="l"/><feComposite in="l" in2="SourceAlpha" operator="in"/></filter>`;
    const cifra = apagada
      ? `<g opacity="0.95">${letras(k.mezcla(p.fondo, p.fondo2, 0.55), g, 0, p.tinta)}${letras(k.mezcla(p.fondo, p.fondo2, 0.55), g * 0.55)}</g>`
      : `<g filter="${k.url("cae")}">${letras(k.oscurecer(col, 0.45), g + 2.4, 1.6)}</g><g filter="${k.url("inflar")}">${letras(col, g)}</g>`;
    // La nieve se queda en lo que mira hacia arriba: la cifra menos ella misma, más abajo.
    const nieve = v.ocasion === "navidad" && !apagada
      ? k.mascara("posada", `${letras("#ffffff", g + 2, -2.6)}${letras("#000000", g + 3, tam * 0.066)}`)
        // Redondea los picos: difumina y vuelve a cortar.
        + `<filter id="${k.id("cuaja")}" x="-5%" y="-10%" width="110%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.1"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 7 -2.6"/></filter>` : "";
    return k.defs(luces, k.sombra("cae", { dy: 7, r: 6, a: 0.45, color: k.oscurecer(p.fondo, 0.6) }), nieve)
      + cifra
      + (nieve ? [[1.7, k.mezcla("#ffffff", p.fondo2, 0.38)], [0, "#ffffff"]].map(([dy, tinta]) => `<g transform="translate(0 ${dy})" filter="${k.url("cuaja")}"><rect x="0" y="50" width="358" height="150" fill="${tinta}" mask="${k.url("posada")}"/></g>`).join("") : "")
      + k.texto(v.etiqueta, { x: cx, y: 68, tam: 10, fuente: "sansGruesa", color: p.tinta, ancla: "medio", espaciado: 2.2 })
      + k.texto(v.detalle, { x: cx, y: 197, tam: 16, fuente: f, color: p.tinta, ancla: "medio", ancho: 200 });
  },
};
