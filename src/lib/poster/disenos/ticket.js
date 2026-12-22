// TICKET — un taco de tickets de feria plegado en zigzag. Delante, el siguiente que se
// arranca, con la cuenta impresa a lo grande; detrás asoma el canto de cada uno de los que
// quedan: el taco adelgaza con el uso y se nota sin leer la cifra. Los gastados están por el
// suelo, tono sobre tono, detrás del código.
// Dos tintas y ya: el papel es el acento y la tinta es el fondo, como un cartel impreso.
export default {
  id: "ticket",
  nombre: "Ticket",
  idea: "Un taco de tickets de feria que adelgaza al usarlo",
  tipos: ["bono"],
  necesita: ["titular", "piezas"],
  tono: "oscura",
  paleta: "feria",
  paletas: {
    feria: { nombre: "Feria", fondo: "#a3231a", fondo2: "#6f120e", tinta: "#fff4e2", suave: "#ffcfb8", acento: "#ffc94d", acento2: "#fff0c2" },
    cine: { nombre: "Cine", fondo: "#1b2a78", fondo2: "#0f1850", tinta: "#ffffff", suave: "#c3cdf7", acento: "#ff9fb2", acento2: "#ffe1e6" },
    verbena: { nombre: "Verbena", fondo: "#0d4a40", fondo2: "#06302a", tinta: "#fdf9ea", suave: "#b5d6ca", acento: "#f3ead2", acento2: "#ffffff" },
  },

  fondo(v, k) {
    const { p } = k;
    return k.defs(k.radial("luz", [[0, p.fondo, 1], [0.35, p.fondo, 1], [1, p.fondo2, 1]], { cx: 110, cy: 60, r: 450, puntos: true }))
      + k.lleno(k.url("luz")) + k.cabecera({ fuente: "estrecha", tam: 18, mayusculas: true, espaciado: 0.5 });
  },

  frente(v, k) {
    const { p } = k, { llenas, total } = v.piezas, vacio = !llenas, letra = "estrecha", d2 = k.n;
    const cx = k.CENTRO, W = 284, H = 100, stub = 68, r = 8;
    const papel = p.acento, tinta = k.contraste(p.fondo, papel) >= 4.5 ? p.fondo : k.oscurecer(p.fondo, 0.45);

    // La sombra del papel es papel con tinta, no negro: sobre un amarillo, el negro ensucia.
    const sombra = k.oscurecer(k.mezcla(papel, tinta, 0.6), 0.3), apagado = k.oscurecer(p.fondo, 0.4);

    // Los que asoman detrás: cada uno un poco más lejos, y con más tickets, más prietos.
    const detras = Math.max(0, llenas - 1), subida = Math.min(47, detras * 8.6);
    const lejos = (i) => (detras ? subida * (1 - (1 - i / detras) ** 1.12) : 0);
    const y0 = 127 + subida / 2 - H / 2, y1 = y0 + H, x0 = cx - W / 2, x1 = cx + W / 2, cy = (y0 + y1) / 2;

    // Un ticket: esquinas mordidas y el canto de arriba perforado (por ahí iba unido al de detrás).
    const n = 56, q0 = (W - 2 * r) / n;
    const forma = (a, b, t, s, abajo) => {
      const R = r * s, q = (b - a - 2 * R) / n, diente = `h${d2(q * 0.3)}a${d2(q * 0.2)} ${d2(q * 0.24)} 0 0 0 ${d2(q * 0.4)} 0h${d2(q * 0.3)}`;
      return `M${d2(a)} ${d2(t + R)}A${d2(R)} ${d2(R)} 0 0 0 ${d2(a + R)} ${d2(t)}${diente.repeat(n)}L${d2(b - R)} ${d2(t)}A${d2(R)} ${d2(R)} 0 0 0 ${d2(b)} ${d2(t + R)}${abajo}Z`;
    };
    // El canto de abajo está ARRANCADO: dientes desiguales, no un corte limpio.
    const al = k.azar("rasgado");
    let roto = `L${x1} ${d2(y1 - r)}A${r} ${r} 0 0 0 ${x1 - r} ${d2(y1)}`;
    for (let i = 0; i < n; i++) { const x = x1 - r - i * q0; roto += `L${d2(x - q0 * 0.25)} ${d2(y1 + 0.5 + al() * 1.3)}L${d2(x - q0 * 0.55)} ${d2(y1 - 1.2 - al() * 0.8)}L${d2(x - q0)} ${d2(y1 + al() * 0.5)}`; }
    roto += `A${r} ${r} 0 0 0 ${x0} ${d2(y1 - r)}`;
    const delante = forma(x0, x1, y0, 1, roto);
    const marco = `M${x0 + 13} ${y0 + 5}H${x1 - 13}A8 8 0 0 0 ${x1 - 5} ${y0 + 13}V${y1 - 13}A8 8 0 0 0 ${x1 - 13} ${y1 - 5}H${x0 + 13}A8 8 0 0 0 ${x0 + 5} ${y1 - 13}V${y0 + 13}A8 8 0 0 0 ${x0 + 13} ${y0 + 5}Z`;

    // Lo impreso. Vale igual sobre el papel que sobre el hueco que deja el taco gastado.
    const altura = k.alto({ fuente: letra, tam: 1 });
    const tam = k.tam(v.titular, { fuente: letra, max: 73 / altura, ancho: 92 }), wn = k.ancho(v.titular, { fuente: letra, tam });
    const xa = x0 + 19, xb = xa + wn + 11, xc = x1 - stub, w = xc - 12 - xb;
    const unidad = String(v.unidad || "").toUpperCase(), tu = k.tam(unidad, { fuente: letra, max: 34 / altura, ancho: w });
    // Una frase larga va en dos líneas: encogida a una no se leería.
    const larga = k.lineas(v.detalle, { fuente: letra, tam: 12, ancho: w, max: 9 }).length > 1, sube = larga ? 6 : 0;
    const pie = larga ? k.lineas(v.detalle, { fuente: letra, tam: 10.5, ancho: w, max: 2 }) : [v.detalle];
    const impreso = (dy, color) => `<g transform="translate(0 ${dy})"><path d="${marco}" fill="none" stroke="${color}" stroke-width="1.3"/>`
      + k.texto(v.titular, { x: xa, y: cy, base: "centro", tam, fuente: letra, color })
      + k.texto(v.etiqueta, { x: xb, y: unidad ? cy - 27.5 - sube / 3 : cy - 12, tam: 11.5, fuente: letra, color, espaciado: 1.2, ancho: w })
      + k.texto(unidad, { x: xb - 1, y: cy - 2 - sube, base: "centro", tam: tu, fuente: letra, color })
      + (unidad ? `<rect x="${d2(xb)}" y="${d2(cy + 20.5 - sube)}" width="${d2(w)}" height="1.3" fill="${color}"/>` : "")
      + pie.map((l, i) => k.texto(l, { x: xb, y: cy + (!unidad ? 5 + i * 12 : larga ? 27 + i * 11.5 : 36), tam: larga ? 10.5 : 12, fuente: letra, color, ancho: w })).join("")
      + k.marca({ cx: xc + stub / 2 - 3, cy: vacio ? cy : cy - 8, lado: 54, color })
      + (vacio ? "" : k.texto("VALE POR 1", { x: xc + stub / 2 - 3, y: cy + 36, tam: 10.5, fuente: letra, color, ancla: "medio", espaciado: 0.5, ancho: stub - 16 })) + "</g>";
    const linea = (color) => `<path d="M${xc - 3} ${y0 + 10}V${y1 - 9}" stroke="${color}" stroke-width="1.8" stroke-dasharray="0.1 5" stroke-linecap="round"/>`;

    // Los gastados, por el suelo: papel del color del fondo, para que cuenten sin estorbar. Caen a
    // los dos lados del código y no llegan al panel, donde solo serían una mancha.
    const suelto = k.azar(`suelo${total}`), usados = v.estado === "nueva" ? 0 : total - llenas;
    const boleto = "M-42 -19H42V-5a5 5 0 0 0 0 10V19H-42V5a5 5 0 0 0 0 -10Z";
    const suelo = Array.from({ length: usados }, (_, i) => {
      const lado = i % 2 ? 1 : -1, x = cx + lado * (92 + suelto() * 44), y = 236 + ((i * 0.618 + 0.12) % 1) * 84 + suelto() * 6, g = lado * (12 + suelto() * 52) * (i % 3 ? 1 : -1);
      return `<g transform="translate(${d2(x)} ${d2(y)}) rotate(${d2(g)})"><path d="${boleto}" transform="translate(1.5 4)" fill="${apagado}" opacity="0.5"/><path d="${boleto}" fill="${k.mezcla(p.fondo, p.tinta, 0.07 + suelto() * 0.06)}"/>`
        + `<path d="M-37 -14.5H37M-37 14.5H37M20 -14.5V14.5" stroke="${apagado}" stroke-width="1.1" opacity="0.65" fill="none"/>${k.marca({ cx: -9, cy: 0, lado: 30, color: apagado, opacidad: 0.7 })}</g>`;
    }).join("");
    if (vacio) return suelo + `<path d="${forma(x0, x1, y0, 1, roto)}" fill="${p.fondo2}" opacity="0.55"/><path d="${forma(x0, x1, y0, 1, roto)}" fill="none" stroke="${papel}" stroke-width="1" stroke-dasharray="4 3" opacity="0.8"/>${impreso(0, papel)}${linea(papel)}`;

    // De atrás adelante: una cara a la luz y la siguiente en sombra, que es lo que hace el zigzag.
    const cantos = Array.from({ length: detras }, (_, j) => {
      const i = detras - j, s = 1 - lejos(i) * 0.0011, a = cx - (W / 2) * s, b = cx + (W / 2) * s, t = y0 - lejos(i), paso = lejos(i) - lejos(i - 1);
      return `<path d="${forma(a, b, t, s, `L${d2(b)} ${d2(y1 - 16)}H${d2(a)}`)}" fill="${i % 2 ? k.mezcla(papel, sombra, 0.24) : k.aclarar(papel, 0.14)}"/>`
        + (paso > 3 ? `<path d="M${d2(a + 13)} ${d2(t + 4)}H${d2(b - 13)}" stroke="${tinta}" stroke-width="0.9" opacity="0.6"/>` : "")
        + `<rect x="${d2(a + 5)}" y="${d2(t + paso * 0.4)}" width="${d2(b - a - 10)}" height="${d2(paso * 0.6 + 7)}" fill="${k.url("hueco")}"/>`;
    }).join("");
    const az = k.azar("fibra");
    const fibras = Array.from({ length: 170 }, () => { const x = x0 + 5 + az() * (W - 12), y = y0 + 4 + az() * (H - 9), g = az() * 6.28, l = 1 + az() * 3; return `M${d2(x)} ${d2(y)}l${d2(Math.cos(g) * l)} ${d2(Math.sin(g) * l)}`; }).join("");

    return k.defs(
      k.sombra("cae", { dx: 5, dy: 13, r: 9, a: 0.5, color: k.oscurecer(p.fondo2, 0.55) }),
      k.lineal("hueco", [[0, sombra, 0], [0.55, sombra, 0.4], [1, sombra, 0.55]]),
      k.lineal("comba", [[0, "#ffffff", 0.42], [0.09, "#ffffff", 0.1], [0.5, "#ffffff", 0], [0.51, sombra, 0], [1, sombra, 0.12]], { x1: x0, y1: y0, x2: x0 + 26, y2: y1, puntos: true }),
    )
      + suelo + `<g filter="${k.url("cae")}">${cantos}<path d="${delante}" fill="${papel}"/></g>`
      + `<path d="${fibras}" stroke="${tinta}" stroke-width="0.4" opacity="0.17"/><path d="${delante}" fill="${k.url("comba")}"/>`
      + impreso(0.7, k.aclarar(papel, 0.45)) + impreso(0, tinta) + linea(k.aclarar(papel, 0.5)).replace("<path", '<path transform="translate(.6 .8)"') + linea(tinta);
  },
};
