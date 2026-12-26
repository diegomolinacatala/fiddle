// METAL — una tarjeta de metal macizo, enorme y ladeada, que se sale por la derecha. El saldo
// va grabado en ella. Lo que hace que parezca metal cepillado: el brillo cae en bandas a lo
// ancho del cepillado, hay cientos de rayas finas y el canto se ve grueso.
const GIRO = -8;
// En el sistema de la tarjeta (girado): su esquina, su tamaño y dónde empieza lo escrito.
const CARA = { x: 21, y: 73, w: 420, h: 216, r: 17 }, X = 45;
const girado = (cuerpo) => `<g transform="rotate(${GIRO} 179 127)">${cuerpo}</g>`;

// Con un acento claro y apagado el metal es claro y lo grabado sale oscuro; con uno oscuro o
// de color vivo, es metal anodizado: se baja hasta que lo grabado en claro se lea siempre.
const viveza = (c) => { const rgb = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return Math.max(...rgb) - Math.min(...rgb); };
function metalDe(k) {
  const claro = k.luz(k.p.acento) > 0.4 && viveza(k.p.acento) < 92;
  let base = k.p.acento;
  while (!claro && k.luz(base) > 0.075) base = k.oscurecer(base, 0.08);
  return {
    claro, base,
    luz: (t) => (t >= 0 ? k.mezcla(base, claro ? "#ffffff" : k.aclarar(k.p.acento, 0.35), t) : k.oscurecer(base, -t)),
    tinta: claro ? k.mezcla(k.p.fondo, "#000000", 0.25) : k.mezcla(k.aclarar(k.p.acento, 0.84), "#ffffff", 0.4),
    labio: claro ? "#ffffff" : "#000000",
  };
}

export default {
  id: "metal",
  nombre: "Metal",
  idea: "Tu saldo grabado en una tarjeta de metal",
  tipos: ["saldo", "cashback"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "titanio",
  paletas: {
    titanio: { nombre: "Titanio", fondo: "#0c0d10", fondo2: "#30343d", tinta: "#ffffff", suave: "#b3b8c2", acento: "#c3c7cd", acento2: "#e2b765" },
    grafito: { nombre: "Grafito", fondo: "#17120e", fondo2: "#5a4636", tinta: "#fff8ef", suave: "#cdbfb0", acento: "#4a4c53", acento2: "#d8dce3" },
    cobre: { nombre: "Cobre", fondo: "#1c0c09", fondo2: "#5d2a1d", tinta: "#fff3ea", suave: "#dcb8a6", acento: "#e3b094", acento2: "#f5e3cf" },
  },

  fondo(v, k) {
    const { p } = k, m = metalDe(k), { x, y, w, h, r } = CARA, al = k.azar("cepillo");
    // El cepillado: rayas finas de largos distintos, en ocho grupos de luz.
    const grupos = Array.from({ length: 8 }, () => "");
    for (let i = 0; i < 620; i++) {
      const largo = 40 + al() ** 2 * 330, x0 = x - 30 + al() * (w - largo * 0.4), yy = y + al() * h;
      grupos[Math.floor(al() * 8)] += `M${k.n(x0)} ${k.n(yy)}h${k.n(largo)}`;
    }
    const cepillo = grupos.map((d, i) => `<path d="${d}" stroke="${i % 2 ? "#ffffff" : "#000000"}" stroke-width="${0.3 + (i >> 1) * 0.12}" stroke-opacity="${(m.claro ? [0.2, 0.34, 0.13, 0.22, 0.09, 0.16, 0.06, 0.1] : [0.34, 0.16, 0.24, 0.1, 0.16, 0.07, 0.1, 0.05])[i]}"/>`).join("");
    const bandas = m.claro
      ? [[0, -0.12], [0.09, 0.3], [0.2, 0.02], [0.34, 0.34], [0.5, 0], [0.6, -0.2], [0.7, 0.55], [0.755, 0.9], [0.82, 0.05], [1, -0.4]]
      : [[0, -0.2], [0.09, 0.1], [0.2, -0.12], [0.34, 0.12], [0.5, -0.05], [0.6, -0.32], [0.7, 0.55], [0.755, 0.95], [0.82, 0.05], [1, -0.5]];
    const caja = (dx, dy, extra) => `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="${h}" rx="${r}" ${extra}/>`;
    // El dibujo va en negro y un filtro le da la tinta: así los que traen sus colores (la pizza)
    // también quedan grabados, con lo claro menos hondo.
    const tinta = (id, c) => `<filter id="${k.id(id)}" color-interpolation-filters="sRGB"><feColorMatrix values="${[1, 3, 5].map((i) => `0 0 0 0 ${k.n(parseInt(c.slice(i, i + 2), 16) / 255)}`).join(" ")} -0.12 -0.4 -0.05 1 0"/></filter>`;
    const huella = (id, dx, dy, a) => `<g filter="${k.url(id)}" opacity="${a}">${k.marca({ cx: 288 + dx, cy: 143 + dy, lado: 126, color: "#000000" })}</g>`;
    const grabada = huella("labio", 0.9, 1.1, m.claro ? 0.85 : 0.5) + huella("hondo", -0.7, -0.8, 0.7) + huella("cuno", 0, 0, 1);
    return k.defs(
      k.radial("foco", [[0, p.fondo2, 1], [0.5, k.mezcla(p.fondo2, p.fondo, 0.5), 1], [1, p.fondo, 1]], { cx: 215, cy: 150, r: 300, puntos: true }),
      k.lineal("metal", bandas.map(([d, t]) => [d, m.luz(t)]), { x1: x, y1: 0, x2: x + w, y2: 0, puntos: true }),
      k.lineal("caida", [[0, "#ffffff", 0.16], [0.35, "#ffffff", 0], [0.6, "#000000", 0], [1, "#000000", 0.38]], { x1: 0, y1: y, x2: 30, y2: y + h, puntos: true }),
      k.lineal("canto", [[0, m.luz(-0.5)], [0.3, m.luz(m.claro ? 0.3 : 0.5)], [0.5, m.luz(-0.35)], [0.72, m.luz(0.9)], [1, m.luz(-0.7)]], { x1: x, y1: 0, x2: x + w, y2: 0, puntos: true }),
      k.lineal("bisel", [[0, "#ffffff", 0.95], [0.4, "#ffffff", 0.35], [0.55, "#000000", 0.1], [1, "#000000", 0.45]], { x1: 60, y1: y, x2: 90, y2: y + h, puntos: true }),
      k.lineal("barrido", [[0, "#ffffff", 0], [0.5, "#ffffff", m.claro ? 0.6 : 0.24], [1, "#ffffff", 0]], { x1: 214, y1: 0, x2: 262, y2: 14, puntos: true }),
      k.difuminar("vago", 15),
      tinta("labio", m.claro ? "#ffffff" : m.luz(0.6)), tinta("hondo", m.luz(-0.75)), tinta("cuno", m.luz(m.claro ? -0.38 : -0.42)),
      k.recorte("cara", caja(0, 0, "")),
    )
      + k.lleno(k.url("foco"))
      + girado(
        caja(4, 26, `fill="#000000" opacity="0.75" filter="${k.url("vago")}"`)
        // El canto: la misma pieza unos puntos más abajo. Es lo que da el peso.
        + caja(1.2, 7.5, `fill="${m.luz(-0.86)}"`) + caja(0.9, 6, `fill="${k.url("canto")}"`)
        + caja(0, 0, `fill="${k.url("metal")}"`)
        + `<g clip-path="${k.url("cara")}">${cepillo}${caja(0, 0, `fill="${k.url("caida")}"`)}<path d="M236 60 L286 60 L236 300 L186 300 Z" fill="${k.url("barrido")}"/></g>`
        + caja(0.7, 0.7, `fill="none" stroke="${k.url("bisel")}" stroke-width="1.5"`).replace(`width="${w}"`, `width="${w - 1.4}"`)
        + grabada,
      )
      + k.cabecera({ fuente: "ancha", tam: 11.5 });
  },

  frente(v, k) {
    const { p } = k, m = metalDe(k), oro = k.mezcla(p.acento2, "#e6c583", viveza(p.acento2) > 60 ? 0.8 : 0.1);
    const vacia = v.estado === "nueva";
    // El chip, con sus contactos: seis patillas y el centro.
    const cx = X, cy = 83, cw = 35, ch = 26;
    const chip = `<rect x="${cx}" y="${cy + 0.9}" width="${cw}" height="${ch}" rx="6" fill="${m.labio}" opacity="0.6"/><rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="6" fill="${k.url("chip")}"/>`
      + `<path d="M${cx} ${cy + 8.7}h11a3.5 3.5 0 0 1 3.5 -3.5V${cy} M${cx} ${cy + 17.3}h11a3.5 3.5 0 0 0 3.5 3.5V${cy + ch} M${cx + cw} ${cy + 8.7}h-11a3.5 3.5 0 0 0 -3.5 -3.5V${cy} M${cx + cw} ${cy + 17.3}h-11a3.5 3.5 0 0 1 -3.5 3.5V${cy + ch} M${cx + 11} ${cy + 8.7}v8.6 M${cx + cw - 11} ${cy + 8.7}v8.6" fill="none" stroke="${k.oscurecer(oro, 0.62)}" stroke-width="0.9"/>`
      + `<rect x="${cx + 0.4}" y="${cy + 0.4}" width="${cw - 0.8}" height="${ch - 0.8}" rx="5.6" fill="none" stroke="${k.aclarar(oro, 0.7)}" stroke-width="0.8" opacity="0.8"/>`;
    const ondas = [5, 9.5, 14].map((r) => k.arco(cx + cw + 6, cy + ch / 2, r, 55, 125)).join(" ");
    // Lo grabado: el labio de luz (o de sombra) asoma por debajo de cada letra.
    const grabar = (t, o) => k.texto(t, { ...o, x: o.x + (m.claro ? 0.5 : -0.4), y: o.y + (m.claro ? 0.9 : -0.8), color: m.labio, opacidad: m.claro ? 0.9 : 0.6 }) + k.texto(t, o);
    const ancho = 186, u = v.unidad ? 0.5 : 0;
    const tam = k.tam(v.titular, { fuente: "ancha", max: 50, ancho: ancho - (u ? 30 : 0) }), wT = k.ancho(v.titular, { fuente: "ancha", tam });
    const cifra = { x: X - 2, y: 160, tam, fuente: "ancha", color: m.tinta };
    return k.defs(k.lineal("chip", [[0, k.aclarar(oro, 0.55)], [0.45, oro], [0.7, k.oscurecer(oro, 0.18)], [1, k.aclarar(oro, 0.25)]], { x1: 0, y1: 0, x2: 1, y2: 1 }))
      + girado(
        chip + `<path d="${ondas}" fill="none" stroke="${m.tinta}" stroke-width="1.7" stroke-linecap="round" opacity="0.8"/>`
        // Sin saldo todavía, la cifra está solo marcada: el contorno, por grabar.
        + (vacia ? k.texto(v.titular, { ...cifra, color: "none", extra: `stroke="${m.tinta}" stroke-width="${k.n(1200 / tam)}"` }) : grabar(v.titular, cifra))
        + (v.unidad ? grabar(v.unidad, { x: X + wT + 5, y: 160, tam: Math.max(14, tam * u), fuente: "ancha", color: m.tinta, ancho: 34 }) : "")
        + k.texto(v.meta?.falta || v.detalle, { x: X, y: 179, tam: 11, fuente: "sans", color: m.tinta, ancho: 190 }),
      );
  },
};
