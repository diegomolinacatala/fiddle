// BLOQUES — una escalera de colores planos: un peldaño por semana, y una pelota con el dibujo
// de la tienda que sube botando hasta arriba.

// Dónde cae cada peldaño y dónde se posa la pelota (0 = aún en el suelo).
const escalera = ({ piezas: { total } }) => {
  const x0 = 100, w = (338 - x0) / Math.max(1, total), dx = 34, dy = 20, r = 18, x = (i) => x0 + i * w, y = (i) => (total > 1 ? 200 - (92 * i) / (total - 1) : 150);
  return { x, y, dx, dy, r, bola: (i) => (i ? [x(i - 1) + w / 2 - dx / 2, y(i - 1) - dy / 2 - r] : [44, 179]) };
};

export default {
  id: "bloques",
  nombre: "Bloques",
  idea: "Una pelota que sube un peldaño cada semana",
  tipos: ["racha"],
  necesita: ["titular", "piezas"],
  tono: "clara",
  paleta: "patio",
  paletas: {
    patio: { nombre: "Patio", fondo: "#f6ead8", fondo2: "#ecd3b4", tinta: "#1d1a3a", suave: "#5a5470", acento: "#ff5a36", acento2: "#2f3fd0" },
    piscina: { nombre: "Piscina", fondo: "#d9f0ee", fondo2: "#b3dedb", tinta: "#0c2f3d", suave: "#3b5f6b", acento: "#0f8fa8", acento2: "#ff6a4d" },
    chicle: { nombre: "Chicle", fondo: "#ffe1e6", fondo2: "#ffc2cd", tinta: "#4a0b32", suave: "#7f3f64", acento: "#e8306f", acento2: "#ffb400" },
  },

  fondo: (v, k) => k.lleno(k.p.fondo) + k.cabecera({ fuente: "ancha", tam: 12 }),

  // Escalera, pelota y sol van juntos en el frente: en la banda el fondo se amplía y el frente
  // no, y la pelota acabaría flotando fuera de su peldaño.
  frente(v, k) {
    const { p, n } = k, { llenas, total } = v.piezas, lleno = total > 0 && llenas >= total;
    const e = escalera(v), { dx, dy, r } = e, [bx, by] = e.bola(llenas);
    // Tres caras, tres tonos y ninguna sombra: la huella clara, la contrahuella oscura y el costado.
    const tonos = (hecho) => (hecho ? [k.aclarar(p.acento, 0.55), k.mezcla(p.acento, p.tinta, 0.38), p.acento] : [k.aclarar(p.fondo2, 0.5), k.mezcla(p.fondo2, p.tinta, 0.14), p.fondo2]);
    const pasos = Array.from({ length: total }, (_, i) => {
      const [huella, contra, lado] = tonos(i < llenas), x = e.x(i), x2 = i === total - 1 ? 480 : e.x(i + 1), y = e.y(i), antes = i ? e.y(i - 1) : 470;
      return `<path d="M${n(x)} ${n(y)} l${-dx} ${-dy} V${n(antes - dy)} l${dx} ${dy} Z" fill="${contra}"/>`
        + `<path d="M${n(x)} ${n(y)} l${-dx} ${-dy} H${n(x2 - dx)} l${dx} ${dy} Z" fill="${huella}"/>`
        + `<path d="M${n(x)} ${n(y)} H${n(x2 + 0.4)} V470 H${n(x)} Z" fill="${lado}"/>`;
    }).join("");
    // Arriba del todo, sale el sol.
    const rayos = Array.from({ length: 14 }, (_, i) => {
      const [a, b] = k.enCirculo(bx, by, 480, i * (360 / 14)), [c, d] = k.enCirculo(bx, by, 480, (i + 0.5) * (360 / 14));
      return `M${n(bx)} ${n(by)} L${a} ${b} L${c} ${d} Z`;
    }).join(" ");
    // El camino que ha hecho: un bote por peldaño.
    const botes = Array.from({ length: llenas }, (_, i) => {
      const [xa, ya] = e.bola(i), [xb, yb] = e.bola(i + 1), alto = Math.min(26, 10 + (xb - xa) * 0.3);
      return `M${n(xa)} ${n(ya)} Q${n((xa + xb) / 2 - 2)} ${n(Math.min(ya, yb) - alto)} ${n(xb)} ${n(yb)}`;
    }).join(" ");
    const tam = k.tam(v.titular, { fuente: "ancha", max: 80, ancho: 128 }), xt = 34 + k.ancho(v.titular, { fuente: "ancha", tam }) + 12;
    // La frase se parte antes de tocar la pelota o el último peldaño.
    const tope = (alto) => Math.max(66, Math.min(322, by - r < alto ? bx - r - 34 : 322, alto > 90 ? e.x(total - 1) - dx - 8 : 322) - xt);
    const sombra = llenas ? tonos(true)[1] : tonos(false)[1], dibujo = k.contraste("#ffffff", p.acento2) < 2.8 ? p.tinta : "#ffffff";
    return k.defs(k.lineal("niebla", [[0, p.fondo, 0], [1, p.fondo, 1]], { x1: 0, y1: 215, x2: 0, y2: 338, puntos: true }))
      + (lleno ? `<path d="${rayos}" fill="${k.mezcla(p.fondo, p.fondo2, 0.55)}"/>${k.cabecera({ fuente: "ancha", tam: 12 })}` : "") + pasos
      + `<rect y="215" width="${k.ANCHO}" height="${k.ALTO - 215}" fill="${k.url("niebla")}"/>`
      + (llenas ? `<path d="${botes}" fill="none" stroke="${p.tinta}" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="0.1 5"/>` : "")
      + `<ellipse cx="${n(bx + 3)}" cy="${n(by + r)}" rx="${n(r * 0.86)}" ry="${n(r * 0.26)}" fill="${sombra}"/>`
      + `<circle cx="${n(bx)}" cy="${n(by)}" r="${r}" fill="${p.acento2}"/>` + k.marca({ cx: bx, cy: by, lado: r * 1.25, color: dibujo })
      + k.texto(v.titular, { x: 32, y: 120, tam, fuente: "ancha", color: p.tinta })
      + k.texto(v.unidad || "", { x: xt, y: 76, tam: 14, fuente: "ancha", color: p.tinta, ancho: tope(80) })
      + k.parrafo(v.detalle, { x: xt, y: v.unidad ? 92 : 78, tam: 11.5, color: p.suave, ancho: tope(112), max: 3 });
  },
};
