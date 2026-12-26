// VAQUERO — chapas esmaltadas prendidas en la tela de unos vaqueros. El código va metido en el
// bolsillo, con su pespunte y sus remaches. Lo que falta está marcado con jaboncillo, como hace un
// sastre. La tela es sarga de verdad: hilo en diagonal y las irregularidades del algodón.
export default {
  id: "vaquero",
  nombre: "Vaquero",
  idea: "Chapas esmaltadas en unos vaqueros, con el código en el bolsillo",
  tipos: ["sellos"],
  necesita: ["cartillas"],
  tono: "oscura",
  paleta: "indigo",
  paletas: {
    indigo: { nombre: "Índigo", fondo: "#223a66", fondo2: "#101c36", tinta: "#fffaf0", suave: "#c7d4ec", acento: "#f0a23a", acento2: "#e23d3d" },
    negro: { nombre: "Negro", fondo: "#2a2b30", fondo2: "#121215", tinta: "#ffffff", suave: "#c5c6cd", acento: "#f1f1f1", acento2: "#ff4f7b" },
    oliva: { nombre: "Oliva", fondo: "#46512f", fondo2: "#202714", tinta: "#fffbea", suave: "#d3dab9", acento: "#f3c562", acento2: "#ff7043" },
  },

  fondo(v, k) {
    const { p } = k, hilo = p.acento, B = "M63 207H294V380L178.5 446L63 380Z", dentro = "M70 216H287V376L178.5 438L70 376Z";
    // El pespunte: cada puntada con su sombra y su luz.
    const puntada = (d, w = 1.9) => `<g fill="none" stroke-linecap="round" stroke-dasharray="4.4 3.1"><path d="${d}" stroke="#000" stroke-width="${w + 0.9}" opacity="0.5" transform="translate(0.5 1)"/><path d="${d}" stroke="${hilo}" stroke-width="${w}"/><path d="${d}" stroke="#ffffff" stroke-width="${w * 0.35}" opacity="0.55" transform="translate(-0.2 -0.45)"/></g>`;
    const remache = (x, y) => `<circle cx="${x + 0.8}" cy="${y + 1.6}" r="6.4" fill="#000" opacity="0.45"/><circle cx="${x}" cy="${y}" r="6" fill="${k.url("cobre")}"/><circle cx="${x}" cy="${y}" r="3.5" fill="none" stroke="#5b2a10" stroke-width="0.8" opacity="0.8"/><circle cx="${x}" cy="${y}" r="1.7" fill="#7a3a17"/><circle cx="${x - 1.9}" cy="${y - 2.3}" r="1" fill="#fff" opacity="0.8"/>`;
    const costura = "M-10 40Q180 58 370 40";
    return k.defs(
      `<pattern id="${k.id("sarga")}" width="2.3" height="2.3" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="2.3" height="2.3" fill="#000000" fill-opacity="0.16"/><rect width="1.2" height="2.3" fill="#ffffff" fill-opacity="0.13"/></pattern>`,
      // El algodón: unos hilos más claros que otros, muy finos. Con más fuerza parece pelo, y el PNG pesa el doble.
      `<filter id="${k.id("algodon")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.32 0.012" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  2.2 0 0 0 -0.95"/></filter>`,
      k.radial("lavado", [[0, k.aclarar(p.fondo, 0.42), 0.62], [0.6, k.aclarar(p.fondo, 0.2), 0.2], [1, p.fondo2, 0.75]], { cx: 165, cy: 130, r: 290, puntos: true }),
      k.radial("cobre", [[0, "#ffd9b0", 1], [0.45, "#c9793f", 1], [1, "#6d3414", 1]], { cx: 0.35, cy: 0.3, r: 0.75 }),
      k.lineal("bolsa", [[0, k.aclarar(p.fondo, 0.42), 0.6], [0.3, k.aclarar(p.fondo, 0.2), 0.45], [1, p.fondo2, 0.5]]), k.sombra("bolsillo", { dx: 2, dy: 5, r: 5, a: 0.55 }), k.difuminar("roce", 2.2),
    )
      + k.lleno(p.fondo) + k.lleno(k.url("lavado"))
      + `<path d="${costura}" fill="none" stroke="#000" stroke-width="5" opacity="0.28" transform="translate(0 3)" filter="${k.url("roce")}"/><path d="${costura}" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.2" transform="translate(0 -4)" filter="${k.url("roce")}"/>`
      + `<g filter="${k.url("bolsillo")}"><path d="${B}" fill="${p.fondo}" stroke="${p.fondo}" stroke-width="5" stroke-linejoin="round"/></g><path d="${B}" fill="${k.url("bolsa")}"/>`
      + `<path d="M63 208H294" stroke="#ffffff" stroke-width="3" opacity="0.38" filter="${k.url("roce")}"/><path d="${dentro}" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.14" filter="${k.url("roce")}"/>`
      + k.lleno(k.url("sarga")) + `<rect width="358" height="448" filter="${k.url("algodon")}" opacity="0.15"/>`
      + puntada("M68 213.5H289V377L178.5 440L68 377Z") + puntada("M74.5 220H282.5V373L178.5 432.5L74.5 373Z", 1.6) + puntada("M75 300Q92 330 100 372", 1.6) + puntada("M282 300Q265 330 257 372", 1.6)
      + remache(68.5, 213.5) + remache(288.5, 213.5)
      + k.cabecera({ fuente: "redonda", tam: 15.5, colorMarca: hilo });
  },

  frente(v, k) {
    const { p } = k, filas = v.cartillas, varias = filas.length > 1;
    const esmaltes = [p.acento2, "#f6ead2", k.tono(p.acento2, { giro: 172, s: 0.62, l: 0.3 }), k.contraste(p.acento, "#ffffff") > 1.3 ? p.acento : "#f2b32e", k.tono(p.fondo, { s: 0.45, l: 0.13 })];
    // Los contornos de las chapas, de radio 1.
    const onda = (n, a) => { const q = Array.from({ length: n * 6 }, (_, i) => k.enCirculo(0, 0, 100 * (1 - a + a * Math.cos((i / 6) * 2 * Math.PI)), (i * 60) / n)); return `M${q.map((x) => x.join(" ")).join("L")}Z`; };
    const formas = [
      "M-98 0a98 98 0 1 1 196 0a98 98 0 1 1 -196 0Z",
      "M-42 -92H42Q54 -92 60 -82L98 -10Q103 0 98 10L60 82Q54 92 42 92H-42Q-54 92 -60 82L-98 10Q-103 0 -98 -10L-60 -82Q-54 -92 -42 -92Z",
      onda(12, 0.045),
      "M-88 -74Q-88 -90 -72 -90H72Q88 -90 88 -74V74Q88 90 72 90H-72Q-88 90 -88 74Z",
      "M0 -100Q44 -78 88 -80Q94 26 58 66Q34 90 0 102Q-34 90 -58 66Q-94 26 -88 -80Q-44 -78 0 -100Z",
    ];
    const chapa = (x, y, lado, i, marca, ultima) => {
      const e = (lado * 0.5) / 100, f = formas[ultima ? 2 : i % 5], c = ultima ? "#1b1b20" : esmaltes[(i * 2 + (varias ? 1 : 0)) % 5], clara = k.luz(c) > 0.45, metal = clara ? "#8a5a17" : "#ffe9b0", giro = [-7, 4, -3, 8, -5, 3, 6][i % 7];
      return `<g transform="translate(${x} ${y}) rotate(${giro}) scale(${k.n(e * 100) / 100})"><path d="${f}" fill="#000" opacity="0.5" transform="translate(9 15)" filter="${k.url("cae")}"/><path d="${f}" fill="${k.url("oro")}"/><path d="${f}" fill="none" stroke="#5a390c" stroke-width="2.5" opacity="0.7"/>`
        + `<g transform="scale(0.865)"><path d="${f}" fill="${c}"/><path d="${f}" fill="${k.url("esmalte")}"/><path d="${f}" fill="none" stroke="#3a2406" stroke-width="4.5" opacity="0.6"/></g>`
        + k.dibujo({ cx: 2.5, cy: 4, ancho: 116, alto: 112, color: clara ? "#ffffff" : k.oscurecer(c, 0.6), marca, opacidad: 0.75 }) + k.dibujo({ cx: 0, cy: 0, ancho: 116, alto: 112, color: ultima ? "#ffcf4a" : metal, marca })
        + `<path d="M-70 -20Q-62 -68 -8 -74Q40 -78 58 -52Q10 -62 -22 -44Q-52 -28 -58 6Q-72 0 -70 -20Z" fill="#ffffff" opacity="${clara ? 0.7 : 0.4}"/></g>`;
    };
    const tiza = (x, y, lado, j, ultimo) => {
      const r = lado * 0.41;
      return `<circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="none" stroke="${ultimo ? p.acento : "#ffffff"}" stroke-width="1.5" stroke-dasharray="5 3.2" stroke-linecap="round" opacity="${ultimo ? 0.95 : 0.62}"/>`
        + (lado < 18 ? "" : k.texto(String(j + 1), { x, y, base: "centro", tam: Math.min(20, r * 0.86), fuente: "redonda", color: ultimo ? p.acento : "#ffffff", ancla: "medio", opacidad: ultimo ? 1 : 0.7 }));
    };
    const fila = (c, caja, maxFilas, desde = 0) => {
      const { lado, puntos } = k.rejilla(c.total, { ...caja, hueco: c.total > 24 ? 3 : varias ? 4 : 8, maxFilas });
      return puntos.map((q, j) => (j < c.llenas ? chapa(q.x, q.y, lado, j + desde, c.marca, j === c.total - 1) : tiza(q.x, q.y, lado, j, j === c.total - 1))).join("");
    };
    const defs = k.defs(k.lineal("oro", [[0, "#fff3c9", 1], [0.3, "#e2ac48", 1], [0.5, "#fff0bd", 1], [0.72, "#b87a22", 1], [1, "#f0c564", 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }), k.lineal("esmalte", [[0, "#ffffff", 0.26], [0.5, "#ffffff", 0], [1, "#000000", 0.28]], { x1: 0.2, y1: 0, x2: 0.7, y2: 1 }), k.difuminar("cae", 7));
    if (!varias) return defs + k.texto(v.detalle, { x: 36, y: 69, tam: 17.5, fuente: "redonda", color: p.tinta, ancho: 286 }) + fila(filas[0], { x0: 36, y0: 78, x1: 322, y1: 201 }, filas[0].total > 30 ? 5 : 4);
    const alto = 150 / filas.length, tres = filas.length === 3;
    return defs + filas.map((c, i) => {
      const y = 53 + alto * i, tam = tres ? 13 : 16.5, dice = c.completa ? `¡${c.premio}!` : c.guardados ? `${c.guardados} gratis` : `faltan ${c.faltan}`;
      return k.texto(c.nombre, { x: 36, y: y + (tres ? 10 : 14), tam, fuente: "redonda", color: p.tinta, ancho: 150 }) + k.texto(dice, { x: 322, y: y + (tres ? 10 : 14), tam: tam * 0.86, fuente: "redonda", color: c.completa || c.guardados ? p.acento : p.suave, ancla: "fin", ancho: 130 })
        + fila(c, { x0: 34, y0: y + (tres ? 13.5 : 19), x1: 324, y1: y + alto - (tres ? 0 : 3) }, 1, i * 3);
    }).join("");
  },
};
