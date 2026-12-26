// POP — el juguete de silicona de reventar burbujas: cada punto hunde una, y en el fondo sale tu
// dibujo. Las que quedan están en relieve, pidiendo que las aprietes. Una burbuja y su hueco son la
// misma forma con la luz del revés: arriba a la izquierda brilla lo que sale y se oscurece lo que entra.
export default {
  id: "pop",
  nombre: "Pop",
  idea: "Un juguete de burbujas: cada punto hunde una",
  tipos: ["sellos"],
  necesita: ["cartillas"],
  tono: "clara",
  paleta: "arcoiris",
  paletas: {
    arcoiris: { nombre: "Arcoíris", fondo: "#ff9aa8", fondo2: "#b9a2ff", tinta: "#2b0f3d", suave: "#4d2a5e", acento: "#ff8d9f", acento2: "#4a1a78" },
    oceano: { nombre: "Océano", fondo: "#8fe0ea", fondo2: "#8db4ff", tinta: "#0b2147", suave: "#23406f", acento: "#7fe3d6", acento2: "#123a86" },
    helado: { nombre: "Helado", fondo: "#ffc3dc", fondo2: "#ffd99c", tinta: "#4a1230", suave: "#74344f", acento: "#ffb0d2", acento2: "#a3215f" },
  },
  // Las bandas de color de la silicona, de arriba abajo.
  bandas(k, cuantas) {
    const { p } = k;
    // Con los colores de una tienda el fondo es casi blanco y la silicona salía gris: las bandas, de su color.
    if (k.luz(p.fondo) > 0.72) return Array.from({ length: cuantas }, (_, i) => k.mezcla(k.tono(p.acento, { giro: (i - 2) * 7, l: 0.6 }), "#ffffff", [0.62, 0.44, 0.56, 0.36, 0.52, 0.4, 0.58][i % 7]));
    if (p.acento === "#ff8d9f") return ["#ff9aa8", "#ffb27d", "#ffdf73", "#a5e58f", "#86d3f7", "#a9b1ff", "#d3a6ff"].slice(0, cuantas);
    return Array.from({ length: cuantas }, (_, i) => { const t = Math.abs(((i / (cuantas - 1)) * 2) - 1); return i % 2 ? k.mezcla(p.fondo, "#ffffff", 0.28 * t) : k.mezcla(p.fondo2, p.fondo, t * 0.6); });
  },

  fondo(v, k) {
    const { p } = k, franjas = this.bandas(k, 7), alto = 448 / 7;
    const ola = (y) => k.curva(Array.from({ length: 13 }, (_, i) => [-10 + i * 32, y + Math.sin(i * 0.9 + y) * 7]));
    return k.defs(k.lineal("brillo", [[0, "#ffffff", 0.4], [0.35, "#ffffff", 0.05], [1, "#000000", 0.07]], { x1: 0, y1: 0, x2: 1, y2: 1 }), k.difuminar("canal", 1.5))
      + k.lleno(franjas[0]) + franjas.slice(1).map((c, i) => `<path d="${ola((i + 1) * alto)}V460H-10Z" fill="${c}"/><g fill="none" filter="${k.url("canal")}"><path d="${ola((i + 1) * alto)}" stroke="${k.oscurecer(c, 0.5)}" stroke-width="2.4" opacity="0.3"/><path d="${ola((i + 1) * alto + 2.4)}" stroke="#ffffff" stroke-width="2" opacity="0.65"/></g>`).join("")
      + k.lleno(k.url("brillo")) + k.cabecera({ fuente: "redonda", tam: 16, colorMarca: k.luz(p.fondo) > 0.72 ? k.tono(p.acento, { l: 0.25 }) : p.acento2 });
  },

  frente(v, k) {
    const { p } = k, filas = v.cartillas, varias = filas.length > 1, n = k.n;
    const color = (y) => this.bandas(k, 7)[Math.max(0, Math.min(6, Math.floor(y / 64)))];
    const dibujo = k.luz(p.fondo) > 0.72 ? k.tono(p.acento, { l: 0.25 }) : p.acento2;
    // Más saturado, para las sombras. Un gris se queda gris: no tiene tono y salía rojo.
    const hondo = (c, s) => (k.tono(c, { s: 0 }) === c ? c : k.tono(c, { s }));
    const usados = new Map(), defs = [k.difuminar("blando", 2.2)];
    // Un color por fila de burbujas: la banda en la que cae.
    const tinte = (c) => {
      if (usados.has(c)) return usados.get(c);
      const id = `b${usados.size}`; usados.set(c, id);
      defs.push(
        k.radial(`${id}s`, [[0, k.aclarar(c, 0.78), 1], [0.25, k.aclarar(c, 0.32), 1], [0.68, c, 1], [1, k.oscurecer(hondo(c, 0.75), 0.3), 1]], { cx: 0.36, cy: 0.3, r: 0.74 }),
        k.radial(`${id}h`, [[0, k.aclarar(c, 0.36), 1], [0.45, c, 1], [0.8, k.oscurecer(hondo(c, 0.7), 0.24), 1], [1, k.oscurecer(hondo(c, 0.7), 0.46), 1]], { cx: 0.62, cy: 0.68, r: 0.76 }),
      );
      return id;
    };
    const burbuja = (x, y, lado, c, hundida, ultima) => {
      const r = lado * 0.46, col = ultima ? "#ffd23f" : color(y), id = tinte(col), osc = k.oscurecer(hondo(col, 0.7), 0.55);
      const aro = `<circle cx="${x}" cy="${y}" r="${n(r * 1.05)}" fill="${osc}" opacity="0.28"/><path d="${k.arco(x, y, r * 1.05, 95, 220)}" fill="none" stroke="#ffffff" stroke-width="${n(r * 0.07)}" opacity="0.75" stroke-linecap="round"/>`;
      if (!hundida) return `<ellipse cx="${n(x + r * 0.12)}" cy="${n(y + r * 0.26)}" rx="${n(r)}" ry="${n(r * 0.98)}" fill="${osc}" opacity="0.5" filter="${k.url("blando")}"/>${aro}<circle cx="${x}" cy="${y}" r="${n(r * 0.97)}" fill="${k.url(`${id}s`)}"/><ellipse cx="${n(x - r * 0.33)}" cy="${n(y - r * 0.44)}" rx="${n(r * 0.3)}" ry="${n(r * 0.17)}" transform="rotate(-32 ${n(x - r * 0.33)} ${n(y - r * 0.44)})" fill="#ffffff" opacity="0.95"/><path d="${k.arco(x, y, r * 0.8, 105, 165)}" fill="none" stroke="#ffffff" stroke-width="${n(r * 0.06)}" stroke-linecap="round" opacity="0.45"/>`;
      return `${aro}<circle cx="${x}" cy="${y}" r="${n(r * 0.97)}" fill="${k.url(`${id}h`)}"/><path d="${k.arco(x, y, r * 0.86, 285, 25)}" fill="none" stroke="${osc}" stroke-width="${n(r * 0.13)}" stroke-linecap="round" opacity="0.38"/><path d="${k.arco(x, y, r * 0.87, 110, 190)}" fill="none" stroke="#ffffff" stroke-width="${n(r * 0.09)}" stroke-linecap="round" opacity="0.8"/>`
        + k.dibujo({ cx: x + r * 0.03, cy: y + r * 0.05, ancho: r * 1.12, alto: r * 1.06, color: "#ffffff", marca: c.marca, opacidad: 0.7 }) + k.dibujo({ cx: x, cy: y, ancho: r * 1.12, alto: r * 1.06, color: dibujo, marca: c.marca });
    };
    const fila = (c, caja, maxFilas) => {
      const { lado, puntos } = k.rejilla(c.total, { ...caja, hueco: c.total > 24 ? 2.5 : varias ? 3.5 : 7, maxFilas });
      return puntos.map((q, j) => burbuja(q.x, q.y, lado, c, j < c.llenas, j === c.total - 1)).join("");
    };
    let cuerpo;
    if (!varias) cuerpo = k.texto(v.detalle, { x: 36, y: 69, tam: 17.5, fuente: "redonda", color: p.tinta, ancho: 286 }) + fila(filas[0], { x0: 36, y0: 79, x1: 322, y1: 203 }, filas[0].total > 30 ? 5 : 4);
    else {
      const alto = 151 / filas.length, tres = filas.length === 3;
      cuerpo = filas.map((c, i) => {
        const y = 53 + alto * i, tam = tres ? 13.5 : 17, dice = c.completa ? `¡${c.premio}!` : c.guardados ? `${c.guardados} gratis` : `faltan ${c.faltan}`;
        return k.texto(c.nombre, { x: 36, y: y + (tres ? 10 : 14), tam, fuente: "redonda", color: p.tinta, ancho: 150 }) + k.texto(dice, { x: 322, y: y + (tres ? 10 : 14), tam: tam * 0.86, fuente: "redonda", color: p.suave, ancla: "fin", ancho: 130 })
          + fila(c, { x0: 34, y0: y + (tres ? 13.5 : 19), x1: 324, y1: y + alto - (tres ? 0 : 3) }, 1);
      }).join("");
    }
    return k.defs(...defs) + cuerpo;
  },
};
