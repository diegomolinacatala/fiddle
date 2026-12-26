// BANDEJA — una caja de bombones vista desde arriba. Cada uso es un bombón con tu dibujo
// en relieve; el que ya te has comido deja su cápsula de papel vacía y cuatro migas. Todo el
// mundo ha mirado alguna vez cuántos quedan en la caja: no hay nada que explicar.
export default {
  id: "bandeja",
  nombre: "Bombones",
  idea: "Una caja de bombones con tu dibujo: los usados dejan el hueco",
  tipos: ["bono"],
  necesita: ["titular", "piezas"],
  tono: "clara",
  paleta: "rosa",
  paletas: {
    rosa: { nombre: "Rosa", fondo: "#f5d3cb", fondo2: "#e9b3a8", tinta: "#3b1510", suave: "#75392e", acento: "#5e2b1b", acento2: "#c08a45" },
    pistacho: { nombre: "Pistacho", fondo: "#dbe3c4", fondo2: "#bccb9a", tinta: "#232d14", suave: "#425127", acento: "#5a3320", acento2: "#a98436" },
    azafran: { nombre: "Azafrán", fondo: "#f6c878", fondo2: "#e5a746", tinta: "#33130a", suave: "#6a3410", acento: "#7c1f1a", acento2: "#fff1d2" },
  },

  fondo(v, k) {
    const { p } = k;
    // La tapa, dejada al lado: enmarca el código con su filete de oro. Oro de verdad: con los colores
    // de una tienda, `acento2` puede salir verde.
    const oro = k.luz(p.acento2) > 0.8 ? p.acento2 : "#bd8a3c";
    return k.defs(
      k.radial("luz", [[0, k.aclarar(p.fondo, 0.4), 1], [0.5, p.fondo, 1], [1, k.mezcla(p.fondo, p.fondo2, 0.7), 1]], { cx: 70, cy: 30, r: 470, puntos: true }),
      k.lineal("tapa", [[0, k.aclarar(p.fondo, 0.22), 1], [1, k.mezcla(p.fondo, p.fondo2, 0.55), 1]], { x1: 0, y1: 0, x2: 1, y2: 1 }),
      k.lineal("oro", [[0, k.oscurecer(oro, 0.18), 1], [0.35, k.aclarar(oro, 0.45), 1], [0.6, oro, 1], [1, k.oscurecer(oro, 0.25), 1]], { x1: 40, y1: 220, x2: 320, y2: 440, puntos: true }),
      k.sombra("cae", { dx: 5, dy: 8, r: 8, a: 0.32, color: k.oscurecer(p.fondo2, 0.6) }),
    )
      + k.lleno(k.url("luz"))
      + `<rect x="37" y="226" width="284" height="240" rx="7" fill="${k.url("tapa")}" filter="${k.url("cae")}"/>`
      + `<rect x="37.5" y="226.5" width="283" height="239" rx="6.5" fill="none" stroke="#ffffff" stroke-width="0.8" opacity="0.55"/>`
      + `<rect x="46" y="235" width="266" height="240" rx="2.5" fill="none" stroke="${k.url("oro")}" stroke-width="1.4"/><rect x="49.5" y="238.5" width="259" height="240" rx="1" fill="none" stroke="${k.url("oro")}" stroke-width="0.5"/>`
      + k.cabecera({ fuente: "serif", tam: 19 });
  },

  frente(v, k) {
    const { p } = k, { llenas, total } = v.piezas, d2 = k.n;
    // La caja se ajusta a lo que lleva: la rejilla que da los bombones más grandes y, a igual
    // tamaño, la más ancha, que es la que llena la tarjeta.
    let m = null;
    for (let filas = 1; filas <= 4; filas++) { const cols = Math.ceil(total / filas), c = Math.min(274 / cols, 99 / filas, 56); if (!m || c > m.c * 1.08) m = { filas, cols, c }; }
    // Acaba en y 202: más abajo, la banda la corta y en el póster se pega al código.
    const { filas, cols, c } = m, cx = Math.min(274 / cols, c * 1.11), w = cols * cx + 10, h = filas * c + 10, x0 = 179 - w / 2, y0 = 144.5 - h / 2, R = c / 2 - 0.6, r = R * 0.8;
    const centros = Array.from({ length: total }, (_, i) => { const f = Math.floor(i / cols), en = Math.min(cols, total - f * cols); return [179 + (i % cols - (en - 1) / 2) * cx, y0 + 5 + (f + 0.5) * c]; });

    const papel = k.aclarar(p.fondo, 0.3), choco = p.acento, claro = k.mezcla(choco, "#ffffff", 0.3), hondo = k.oscurecer(choco, 0.5);
    const pliegues = 44, cresta = (g, f) => k.enCirculo(0, 0, R * f, g);
    // La cápsula, pliegue a pliegue: el borde abierto a la luz y la pared que baja hasta el fondo.
    const capsula = Array.from({ length: pliegues }, (_, i) => {
      const paso = 360 / pliegues, g = i * paso, en = (x, f) => cresta(g + x * paso, f);
      return `<path d="M${en(0, 0.97)}L${en(0.5, 1.02)}L${en(0.5, 0.56)}L${en(0, 0.56)}Z" fill="${k.mezcla(papel, "#ffffff", 0.45)}"/><path d="M${en(0.5, 1.02)}L${en(1, 0.97)}L${en(1, 0.56)}L${en(0.5, 0.56)}Z" fill="${k.mezcla(papel, hondo, 0.22)}"/>`;
    }).join("");
    const lado = r * 1.5;
    const defs = k.defs(
      k.sombra("caja", { dx: 5, dy: 9, r: 8, a: 0.42, color: k.oscurecer(p.fondo2, 0.7) }),
      k.lineal("pared", [[0, hondo, 0.58], [0.45, hondo, 0.3], [1, hondo, 0.08]], { x1: 0.12, y1: 0.08, x2: 0.85, y2: 0.92 }),
      k.radial("cuenco", [[0, k.mezcla(papel, hondo, 0.16), 1], [0.65, k.mezcla(papel, hondo, 0.26), 1], [1, k.mezcla(papel, hondo, 0.5), 1]], { cx: 0.62, cy: 0.66, r: 0.68 }),
      k.radial("domo", [[0, claro, 1], [0.4, choco, 1], [0.8, k.oscurecer(choco, 0.28), 1], [1, hondo, 1]], { cx: 0.36, cy: 0.3, r: 0.78 }),
      `<g id="${k.id("capsula")}">${capsula}<circle r="${d2(R * 0.84)}" fill="${k.url("pared")}"/><circle r="${d2(R * 0.57)}" fill="${k.url("cuenco")}"/></g>`,
      `<g id="${k.id("bombon")}"><circle cx="${d2(r * 0.1)}" cy="${d2(r * 0.16)}" r="${d2(r * 1.03)}" fill="${hondo}" opacity="0.45"/><circle r="${d2(r)}" fill="${k.url("domo")}"/><circle r="${d2(r * 0.93)}" fill="none" stroke="${claro}" stroke-width="${d2(r * 0.035)}" opacity="0.45"/>`
        + k.marca({ cx: r * 0.035, cy: r * 0.05, lado, color: hondo }) + k.marca({ cx: -r * 0.03, cy: -r * 0.035, lado, color: k.mezcla(choco, "#ffffff", 0.55) }) + k.marca({ cx: 0, cy: 0, lado, color: k.mezcla(choco, "#ffffff", k.luz(choco) < 0.03 ? 0.27 : 0.16) })
        + `<path d="${k.arco(0, 0, r * 0.82, -68, 0)}" fill="none" stroke="#ffffff" stroke-width="${d2(r * 0.13)}" stroke-linecap="round" opacity="0.4"/><circle cx="${d2(-r * 0.78)}" cy="${d2(-r * 0.12)}" r="${d2(r * 0.055)}" fill="#ffffff" opacity="0.4"/></g>`,
    );
    const al = k.azar("migas"), usar = (x, cx, cy, g = 0) => `<use xlink:href="#${k.id(x)}" transform="translate(${d2(cx)} ${d2(cy)}) rotate(${d2(g)})"/>`;
    const dentro = centros.map(([cx, cy], i) => {
      const giro = -7 + al() * 14, migas = Array.from({ length: 5 }, () => [al() * 360, al() * R * 0.42, 0.5 + al() * 0.9]);
      if (i < llenas) return usar("capsula", cx, cy, giro * 3) + usar("bombon", cx, cy, giro);
      return usar("capsula", cx, cy, giro * 3) + (v.estado === "nueva" ? "" : migas.map(([g, d, s]) => { const [x, y] = k.enCirculo(cx, cy, d, g); return `<circle cx="${x}" cy="${y}" r="${d2(s * c / 50)}" fill="${choco}"/>`; }).join(""));
    }).join("");

    // La cifra, como en la carta de una pastelería; el detalle, al otro lado y en dos líneas si no cabe.
    const cursiva = "serifCursiva", tam = 38, xu = 36 + k.ancho(v.titular, { fuente: cursiva, tam }) + 8, tu = k.tam(v.unidad || "", { fuente: cursiva, max: 27, ancho: 130 });
    const libre = 322 - xu - k.ancho(v.unidad || "", { fuente: cursiva, tam: tu }) - 14, notas = k.lineas(v.detalle, { tam: 10.5, ancho: libre, max: 3 }), tn = notas.length > 2 ? 9.5 : 10.5;
    return defs
      + k.texto(v.titular, { x: 36, y: 80, tam, fuente: cursiva, color: p.tinta }) + k.texto(v.unidad, { x: xu, y: 80, tam: tu, fuente: cursiva, color: p.tinta })
      + notas.map((l, i) => k.texto(l, { x: 322, y: 80 - (notas.length - 1 - i) * tn * 1.18, tam: tn, color: p.suave, ancla: "fin" })).join("")
      + `<g filter="${k.url("caja")}"><rect x="${d2(x0 - 3)}" y="${d2(y0 - 3)}" width="${d2(w + 6)}" height="${d2(h + 6)}" rx="6" fill="${k.mezcla(choco, "#ffffff", 0.12)}"/></g>`
      + `<rect x="${d2(x0)}" y="${d2(y0)}" width="${d2(w)}" height="${d2(h)}" rx="3.5" fill="${k.oscurecer(choco, 0.45)}"/><path d="M${d2(x0 + 1)} ${d2(y0 + h - 2)}V${d2(y0 + 1)}H${d2(x0 + w - 2)}" fill="none" stroke="${k.oscurecer(choco, 0.75)}" stroke-width="2.5" opacity="0.6"/>`
      + dentro;
  },
};
