// PASAPORTE — la página de visados de un pasaporte de verdad: papel con su filigrana, los
// recuadros impresos con lo que falta por probar y, encima, un sello de tinta por cada cosa
// probada, torcido y con la tinta comida, como los que pone un aduanero con prisa.
// La página de abajo es la de los datos: ahí va el código, dentro del rosetón.
export default {
  id: "pasaporte",
  nombre: "Pasaporte",
  idea: "Una página de visados: un tampón de tinta por cada cosa probada",
  tipos: ["coleccion"],
  necesita: ["piezas"],
  tono: "clara",
  paleta: "visado",
  paletas: {
    visado: { nombre: "Visado", fondo: "#eef0e4", fondo2: "#c3d3c4", tinta: "#1b2c5c", suave: "#45526d", acento: "#b2251f", acento2: "#1c6a4d" },
    lila: { nombre: "Lila", fondo: "#f4e9ee", fondo2: "#d9bccb", tinta: "#33205c", suave: "#574571", acento: "#bd2260", acento2: "#1f5f86" },
    arena: { nombre: "Arena", fondo: "#f5ecd8", fondo2: "#dcc494", tinta: "#3a2414", suave: "#5f492d", acento: "#a8391a", acento2: "#1b5c66" },
  },

  fondo(v, k) {
    const { p } = k, d2 = k.n, linea = k.mezcla(p.fondo, p.fondo2, 0.85);
    // Filigrana: ondas que se aprietan y se sueltan por toda la página, y un rosetón tras el código.
    const ondas = Array.from({ length: 58 }, (_, i) => k.curva(Array.from({ length: 19 }, (_, j) => { const x = j * 20; return [x, i * 8 - 6 + 9 * Math.sin(x / 47 + i * 0.21) + 4 * Math.sin(x / 19 - i * 0.13)]; }), 1)).join("");
    const roseton = Array.from({ length: 9 }, (_, i) => `${k.curva(Array.from({ length: 145 }, (_, j) => { const g = j * 2.5, a = (g * Math.PI) / 180; return k.enCirculo(178.5, 280.5, 104 + i * 0.9 + 11 * Math.sin(12 * a + i * 0.7), g); }), 1)}`).join("");
    const costura = Array.from({ length: 13 }, (_, i) => `M${8 + i * 28.5} 206h15`).join("");
    return k.defs(
      k.lineal("papel", [[0, k.aclarar(p.fondo, 0.35), 1], [0.38, p.fondo, 1], [0.455, k.mezcla(p.fondo, p.fondo2, 0.75), 1], [0.462, k.mezcla(p.fondo2, p.tinta, 0.28), 1], [0.47, k.mezcla(p.fondo, p.fondo2, 0.55), 1], [0.56, k.aclarar(p.fondo, 0.2), 1], [1, k.mezcla(p.fondo, p.fondo2, 0.35), 1]]),
    )
      + k.lleno(k.url("papel"))
      + `<path d="${ondas}" fill="none" stroke="${linea}" stroke-width="0.6" opacity="0.75"/>`
      + `<path d="${roseton}" fill="none" stroke="${k.mezcla(p.fondo2, p.acento, 0.35)}" stroke-width="0.45" opacity="0.8"/>`
      + `<path d="${costura}" stroke="${k.mezcla(p.fondo2, p.tinta, 0.5)}" stroke-width="1" opacity="0.65"/><path d="${costura}" transform="translate(0 -0.9)" stroke="#ffffff" stroke-width="0.6" opacity="0.8"/>`
      + k.cabecera({ fuente: "monoGruesa", tam: 13 });
  },

  frente(v, k) {
    const { p } = k, { total, dibujos, nombres } = v.piezas, d2 = k.n;
    const hechas = new Set(v.piezas.hechas || Array.from({ length: v.piezas.llenas }, (_, i) => i)), completa = hechas.size >= total;
    // Dos filas; con cuatro, una sola a saltos, que si no los tampones quedan enanos. Sin nombres
    // (otros tipos de tarjeta), solo el dibujo, centrado.
    const una = total <= 4, filas = una ? 1 : total > 12 ? 3 : 2, cols = Math.ceil(total / filas), an = 288 / cols, al = Math.min(134 / filas, an * 1.08 + 10);
    const S = Math.min(an * 1.08, una ? 84 : 144 / filas), R = S / 2;
    // Tintas que se leen en papel claro: el amarillo de una tienda, de tinta, no se vería.
    const tinta = (c) => { let t = c; while (k.contraste(t, p.fondo) < 4.9) t = k.oscurecer(t, 0.08); return t; }, roja = tinta(p.acento), otra = tinta(p.acento2);
    const letra = "estrecha", tintas = [p.tinta, roja, otra, roja, p.tinta, otra, roja];
    const az = k.azar("aduana");

    // El nombre siguiendo el borde de un tampón redondo.
    const enArco = (t, r, tam, color) => {
      const lista = Array.from(t), total_ = k.ancho(t, { fuente: letra, tam, espaciado: 0.6 });
      return lista.map((c, i) => { const x = k.ancho(lista.slice(0, i).join(""), { fuente: letra, tam, espaciado: 0.6 }) + (i ? 0.6 : 0) + k.ancho(c, { fuente: letra, tam }) / 2; return `<g transform="rotate(${d2(((x - total_ / 2) / r) * 57.3)})">${k.texto(c, { x: 0, y: -r, tam, fuente: letra, color, ancla: "medio" })}</g>`; }).join("");
    };
    const rotulo = (t, y, ancho, color) => {
      const una_ = k.tam(t, { fuente: letra, max: 10, ancho });
      if (una_ >= 9) return { cuerpo: k.texto(t, { x: 0, y, tam: una_, fuente: letra, color, ancla: "medio" }), alto: 0 };
      return { alto: 5, cuerpo: k.lineas(t, { fuente: letra, tam: 9, ancho, max: 2 }).map((l, i, todas) => k.texto(l, { x: 0, y: y + (i - (todas.length - 1)) * 8.6, tam: 9, fuente: letra, color, ancla: "medio", ancho })).join("") };
    };
    // Seis tampones distintos: cada aduana tiene el suyo.
    const marcos = [
      (r) => `<circle r="${d2(r)}" stroke-width="1.7"/><circle r="${d2(r * 0.9)}" stroke-width="0.6"/>`,
      (r) => `<rect x="${d2(-r)}" y="${d2(-r * 0.86)}" width="${d2(r * 2)}" height="${d2(r * 1.72)}" rx="4" stroke-width="1.7"/><rect x="${d2(-r + 3)}" y="${d2(-r * 0.86 + 3)}" width="${d2(r * 2 - 6)}" height="${d2(r * 1.72 - 6)}" rx="1.5" stroke-width="0.6"/>`,
      (r) => `<path d="${k.poligono(0, 0, r * 1.08, 6, { giro: 30 })}" stroke-width="1.7"/><path d="${k.poligono(0, 0, r * 0.97, 6, { giro: 30 })}" stroke-width="0.6"/>`,
      (r) => `<path d="${k.poligono(0, 0, r * 1.02, 22, { dentro: 0.93 })}" stroke-width="1.4"/><circle r="${d2(r * 0.86)}" stroke-width="0.6"/>`,
      (r) => `<path d="M${d2(-r)} ${d2(r * 0.86)}V${d2(-r * 0.1)}A${d2(r)} ${d2(r * 0.82)} 0 0 1 ${d2(r)} ${d2(-r * 0.1)}V${d2(r * 0.86)}Z" stroke-width="1.7"/><path d="M${d2(-r + 3)} ${d2(r * 0.86 - 3)}V${d2(-r * 0.1)}A${d2(r - 3)} ${d2(r * 0.82 - 3)} 0 0 1 ${d2(r - 3)} ${d2(-r * 0.1)}V${d2(r * 0.86 - 3)}Z" stroke-width="0.6"/>`,
      (r) => `<path d="${k.poligono(0, 0, r * 1.1, 8, { giro: 22.5 })}" stroke-width="1.7"/><path d="${k.poligono(0, 0, r * 0.99, 8, { giro: 22.5 })}" stroke-width="0.6"/>`,
    ];

    const casillas = [], tampones = [];
    for (let i = 0; i < total; i++) {
      const f = una ? 0 : Math.floor(i / cols), en = una ? total : Math.min(cols, total - f * cols);
      const x = 179 + ((i % cols) - (en - 1) / 2) * an, y = una ? 135 + (i % 2 ? 23 : -23) : 134.5 + (f - (filas - 1) / 2) * al;
      const nombre = String(nombres?.[i] || "").toUpperCase(), marca = dibujos?.[i] ?? null;
      const giro = (i % 2 ? 1 : -1) * (3 + az() * 11), dx = -3 + az() * 6, dy = -2 + az() * 4, r = R - 3, q = Math.min(an, una ? 74 : al) / 2 - 2.5;
      if (!hechas.has(i)) {
        casillas.push(`<g transform="translate(${d2(x)} ${d2(y)})"><rect x="${d2(-q)}" y="${d2(-q)}" width="${d2(q * 2)}" height="${d2(q * 2)}" rx="3" fill="${p.fondo}" fill-opacity="0.55" stroke="${p.suave}" stroke-width="0.8" stroke-dasharray="2.4 2.2"/>${k.marca({ cx: 0, cy: nombres ? -q * 0.24 : 0, lado: q * (nombres ? 1.2 : 1.6), color: p.suave, marca, opacidad: 0.34 })}${rotulo(nombre, q * 0.76, q * 2 - 5, p.suave).cuerpo}</g>`);
        continue;
      }
      const color = tintas[i % tintas.length], cual = i % marcos.length, redondo = cual === 0 || cual === 3;
      const cabe = redondo && nombre && k.ancho(nombre, { fuente: letra, tam: 9.5, espaciado: 0.6 }) / (r * 0.66) < 3.9;
      const pie = rotulo(nombre, r * 0.61, r * (cual === 2 ? 1.5 : cual === 5 ? 1.6 : 1.7), color);
      const dentro = cabe
        ? enArco(nombre, r * (cual === 3 ? 0.58 : 0.62), 9.5, color) + k.marca({ cx: 0, cy: r * 0.12, lado: r * 1.12, color, marca }) + `<path d="${k.arco(0, 0, r * 0.74, 148, 212)}" stroke="${color}" stroke-width="1.6" stroke-dasharray="0.1 4.2" stroke-linecap="round" fill="none"/>`
        : k.marca({ cx: 0, cy: nombres ? -r * 0.2 - pie.alto : 0, lado: r * (nombres ? 1.18 : 1.5) - pie.alto * 1.6, color, marca }) + pie.cuerpo;
      tampones.push(`<g transform="translate(${d2(x + dx)} ${d2(y + dy)}) rotate(${d2(giro)})"><g fill="none" stroke="${color}">${marcos[cual](r)}</g>${dentro}</g>`);
    }
    // La tinta no agarra igual en todas partes: calvas grandes suaves y motas pequeñas.
    const calvas = Array.from({ length: 16 }, () => `<circle cx="${d2(30 + az() * 300)}" cy="${d2(66 + az() * 140)}" r="${d2(12 + az() * 22)}" fill="${k.url("calva")}"/>`).join("");
    const motas = Array.from({ length: 420 }, () => `M${d2(30 + az() * 300)} ${d2(64 + az() * 142)}h${d2(0.3 + az() * 1.1)}`).join("");

    return k.defs(
      k.radial("calva", [[0, "#000000", 0.36], [1, "#000000", 0]]),
      k.mascara("tinta", `${k.lleno("#ffffff")}${calvas}<path d="${motas}" stroke="#000000" stroke-width="0.8" stroke-linecap="round" opacity="0.7"/>`),
    )
      + k.texto(v.detalle, { x: 36, y: 61, tam: 10, fuente: "mono", color: p.suave, ancho: 286 })
      + casillas.join("") + `<g mask="${k.url("tinta")}" opacity="${completa ? 0.5 : 0.94}">${tampones.join("")}</g>`
      + (completa ? `<g transform="translate(179 136) rotate(-7)"><rect x="-112" y="-27" width="224" height="54" rx="5" fill="${p.fondo}" fill-opacity="0.86"/><rect x="-112" y="-27" width="224" height="54" rx="5" fill="none" stroke="${roja}" stroke-width="2.6"/><rect x="-107.5" y="-22.5" width="215" height="45" rx="2.5" fill="none" stroke="${roja}" stroke-width="0.8"/>${k.texto("COMPLETO", { x: 0, y: 0, base: "centro", tam: 43, fuente: letra, color: roja, ancla: "medio", espaciado: 3, ancho: 200 })}</g>` : "");
  },
};
