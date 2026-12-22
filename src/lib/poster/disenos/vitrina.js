// VITRINA — hornacinas en una pared, como las de una casa del Mediterráneo: una por cada cosa
// de la colección. Al probarla se enciende su luz y la pieza aparece; las demás esperan a
// oscuras, con la silueta apenas insinuada. Lo que cuenta es la luz que sale de la pared.
export default {
  id: "vitrina",
  nombre: "Vitrina",
  idea: "Hornacinas en una pared: cada cosa probada enciende la suya",
  tipos: ["coleccion"],
  necesita: ["piezas"],
  tono: "oscura",
  paleta: "terracota",
  paletas: {
    terracota: { nombre: "Terracota", fondo: "#471810", fondo2: "#8a3a26", tinta: "#fff4e6", suave: "#f0c8b0", acento: "#f5934d", acento2: "#ffe0ad" },
    medianoche: { nombre: "Medianoche", fondo: "#101a38", fondo2: "#2b3f7a", tinta: "#f5f7ff", suave: "#b7c4ea", acento: "#eda64f", acento2: "#ffeac2" },
    salvia: { nombre: "Salvia", fondo: "#172a22", fondo2: "#3f6151", tinta: "#f9f8ee", suave: "#cfe0d5", acento: "#e5907a", acento2: "#ffe2d2" },
  },

  fondo(v, k) {
    const { p } = k, claro = k.aclarar(p.fondo2, 0.25), hondo = k.oscurecer(p.fondo, 0.45);
    // Debajo de las hornacinas, las puertas de la alacena: su moldura enmarca el código.
    const puerta = (x, w) => `<rect x="${x}" y="222" width="${w}" height="260" fill="none" stroke="${hondo}" stroke-width="1.6"/><rect x="${x + 1.3}" y="223.3" width="${w - 2.6}" height="260" fill="none" stroke="${claro}" stroke-width="0.7" opacity="0.5"/>`
      + `<rect x="${x + 11}" y="233" width="${w - 22}" height="260" fill="${hondo}" fill-opacity="0.3" stroke="${hondo}" stroke-width="1"/><path d="M${x + w - 11.6} 234V500M${x + 12} 233.9H${x + w - 11}" stroke="none"/><rect x="${x + 12.2}" y="234.2" width="${w - 24.4}" height="260" fill="none" stroke="${claro}" stroke-width="0.6" opacity="0.35"/>`;
    return k.defs(k.radial("luz", [[0, p.fondo2, 1], [0.55, k.mezcla(p.fondo, p.fondo2, 0.45), 1], [1, p.fondo, 1]], { cx: 179, cy: 110, r: 340, puntos: true }))
      + k.lleno(k.url("luz")) + puerta(28, 148) + puerta(182, 148) + k.cabecera({ fuente: "serif", tam: 19 });
  },

  frente(v, k) {
    // La bombilla es del color del acento pero cálida: con los colores de una tienda, `acento2` puede
    // salir verde, y una luz verde afea lo que alumbra.
    const { p } = k, lampara = k.mezcla(p.acento, "#fff2d8", 0.72), { total, dibujos, nombres } = v.piezas, d2 = k.n;
    const hechas = new Set(v.piezas.hechas || Array.from({ length: v.piezas.llenas }, (_, i) => i)), completa = hechas.size >= total;
    const filas = total <= 5 ? 1 : total <= 12 ? 2 : 3, cols = Math.ceil(total / filas), an = 290 / cols, al = 130 / filas;
    const letra = "serif", tamN = 11, anchoN = an - 5;
    const rotulos = Array.from({ length: total }, (_, i) => { const t = nombres?.[i] || ""; return k.tam(t, { fuente: letra, max: tamN, ancho: anchoN }) >= 9.4 ? [t] : k.lineas(t, { fuente: letra, tam: 10, ancho: anchoN, max: 2 }); });
    const lineas = nombres ? Math.max(...rotulos.map((r) => r.length)) : 0, h = al - 5 - lineas * 10.5, w = Math.min(an - 9, h * 1.18);

    // Un arco apoyado en y=0. El del fondo es más pequeño: entre los dos se ve el grueso del muro.
    const arco = (a, alto, base = 0, x = 0) => `M${d2(x - a / 2)} ${d2(base)}V${d2(base - alto + a / 2)}A${d2(a / 2)} ${d2(a / 2)} 0 0 1 ${d2(x + a / 2)} ${d2(base - alto + a / 2)}V${d2(base)}Z`;
    const g = Math.min(5, w * 0.1), wi = w - 2 * g, piso = -g * 0.75, hi = h - g * 1.75, lado = Math.min(wi * 1.05, hi * 0.95), cy = piso - Math.min(hi * 0.45, lado * 0.52);
    const nicho = (luz) => {
      const muro = luz ? k.url("muro") : k.oscurecer(p.fondo, 0.55), grueso = luz ? k.url("grueso") : k.mezcla(p.fondo, p.fondo2, 0.25);
      return `<path d="${arco(w, h)}" fill="${grueso}"/><path d="M${d2(-w / 2)} 0H${d2(w / 2)}L${d2(wi / 2)} ${d2(piso)}H${d2(-wi / 2)}Z" fill="${luz ? k.mezcla(p.acento, lampara, 0.75) : k.mezcla(p.fondo, p.fondo2, 0.55)}"/>`
        + `<path d="${arco(wi, hi, piso)}" fill="${muro}"/>`
        + `<path d="${arco(w, h)}" fill="none" stroke="${luz ? lampara : k.aclarar(p.fondo2, 0.12)}" stroke-width="0.8" opacity="${luz ? 0.9 : 0.55}"/>`;
    };
    const pieza = (i, luz) => {
      const marca = dibujos?.[i] ?? null, en = (dx, dy, color, opacidad = 1) => k.marca({ cx: dx, cy: cy + dy, lado, color, marca, opacidad });
      if (!luz) return en(0, 0, k.aclarar(p.fondo2, 0.1), 0.75);
      const canto = k.mezcla(k.oscurecer(p.acento, 0.55), p.fondo, 0.3);
      return en(3.4, 4.6, k.oscurecer(p.fondo, 0.2), 0.32) + [1.8, 1.35, 0.9, 0.45].map((s) => en(s * 0.75, s, canto)).join("") + en(0, 0, k.mezcla(p.tinta, lampara, 0.12));
    };
    const donde = (i) => { const f = Math.floor(i / cols), en = Math.min(cols, total - f * cols); return [179 + ((i % cols) - (en - 1) / 2) * an, 71 + f * al + h]; };
    // Lo que alumbra la pared va debajo de TODAS: una luz no se mete en la hornacina de al lado.
    const halos = [...hechas].filter((i) => i < total).map((i) => { const [x, y] = donde(i); return `<ellipse cx="${d2(x)}" cy="${d2(y - h * 0.5)}" rx="${d2(w * 0.95)}" ry="${d2(h * 0.85)}" fill="${k.url("halo")}"/>`; }).join("");
    const cuerpo = Array.from({ length: total }, (_, i) => {
      const [x, y] = donde(i), luz = hechas.has(i);
      return `<g transform="translate(${d2(x)} ${d2(y)})"><use xlink:href="#${k.id(luz ? "encendido" : "apagado")}"/>${pieza(i, luz)}</g>`
        + rotulos[i].map((l, j) => k.texto(l, { x, y: y + 11 + j * 10, tam: rotulos[i].length > 1 ? 10 : tamN, fuente: letra, color: luz ? p.tinta : p.suave, ancla: "medio", ancho: anchoN })).join("");
    }).join("");

    return k.defs(
      k.radial("muro", [[0, k.aclarar(lampara, 0.45), 1], [0.35, lampara, 1], [0.72, p.acento, 1], [1, k.mezcla(p.acento, p.fondo, 0.4), 1]], { cx: 0.5, cy: 0.02, r: 1.05 }),
      k.lineal("grueso", [[0, lampara, 1], [0.4, p.acento, 1], [1, k.mezcla(p.acento, p.fondo, 0.55), 1]]),
      k.radial("halo", [[0, p.acento, 0.55], [0.6, p.acento, 0.16], [1, p.acento, 0]]),
      `<g id="${k.id("encendido")}">${nicho(true)}</g>`, `<g id="${k.id("apagado")}">${nicho(false)}</g>`,
    )
      + k.texto(v.detalle, { x: 179, y: 62, tam: 14, fuente: "serifCursiva", color: completa ? lampara : p.tinta, ancla: "medio", ancho: 280 }) + halos + cuerpo;
  },
};
