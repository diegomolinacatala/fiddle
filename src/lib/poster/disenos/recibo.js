// RECIBO — un tique que sale de su ranura y cuyo código de barras es el tuyo. Impreso como imprime
// una caja: una sola tinta, letra de ancho fijo y la cifra a doble altura, que es como sale el total.
const PAPEL = { x0: 56, x1: 302, y: 57 }, COL = { x0: 73, x1: 285 };
const TAMPONES = { gastada: "GASTADA", caducada: "CADUCADA", premio: "PREMIO" };

export default {
  id: "recibo",
  nombre: "Recibo",
  idea: "Un tique recién impreso con tu saldo como total",
  tipos: ["cashback", "saldo", "puntos"],
  necesita: ["titular"],
  tono: "clara",
  paleta: "mostaza",
  paletas: {
    mostaza: { nombre: "Mostaza", fondo: "#fbc83f", fondo2: "#e5a313", tinta: "#1d1710", suave: "#523c02", acento: "#d6331b", acento2: "#f7e3a1" },
    cielo: { nombre: "Cielo", fondo: "#a9cdf1", fondo2: "#7aa9dc", tinta: "#0f1a2c", suave: "#28405f", acento: "#1f49d1", acento2: "#dbeafb" },
    rosa: { nombre: "Rosa", fondo: "#f6b3ae", fondo2: "#e08a86", tinta: "#2a0f14", suave: "#5f2029", acento: "#b3123f", acento2: "#fde3df" },
  },

  fondo(v, k) {
    const { p } = k, { x0, x1, y } = PAPEL, blanco = "#fffdf8";
    // El papel no es un rectángulo: sale recto de la ranura, se abre un poco y ondula.
    const lado = (x, s) => Array.from({ length: 18 }, (_, i) => { const yy = y + i * 24; return [x + s * (i * 0.34) + Math.sin(i * 0.8) * 0.7, yy]; });
    const izq = lado(x0, -1), der = lado(x1, 1);
    const papel = `${k.curva(izq)} L${der.slice().reverse().map((q) => q.map(k.n).join(" ")).join(" L")} Z`;
    const dibujos = [];
    for (let f = 0; f < 11; f++) for (let c = 0; c < 9; c++) dibujos.push(k.marca({ cx: 47 + c * 33 + (f % 2) * 16.5, cy: 212 + f * 24, lado: 18, color: p.acento }));
    return k.defs(
      k.radial("mate", [[0, k.mezcla(p.fondo, "#ffffff", 0.22)], [0.55, p.fondo], [1, k.mezcla(p.fondo, p.fondo2, 0.6)]], { cx: 150, cy: 60, r: 430, puntos: true }),
      k.lineal("curva", [[0, "#8d8577"], [0.035, "#d3cdc1"], [0.09, "#f6f3ec"], [0.17, blanco], [0.34, blanco], [0.46, "#f1ede4"], [0.56, blanco], [0.8, "#f7f4ed"], [1, "#efebe1"]], { x1: 0, y1: y, x2: 0, y2: 448, puntos: true }),
      k.lineal("cantos", [[0, "#5d5340", 0.2], [0.05, "#5d5340", 0.03], [0.5, "#5d5340", 0], [0.95, "#5d5340", 0.03], [1, "#5d5340", 0.16]], { x1: x0 - 5, y1: 0, x2: x1 + 5, y2: 0, puntos: true }),
      k.lineal("ranura", [[0, "#0c0a07"], [1, "#3a3429"]]),
      k.lineal("tapa", [[0, "#000000", 0.62], [0.35, "#000000", 0.22], [1, "#000000", 0]], { x1: 0, y1: y, x2: 0, y2: y + 17, puntos: true }),
      k.lineal("aparece", [[0, "#ffffff", 0], [1, "#ffffff", 0.2]], { x1: 0, y1: 200, x2: 0, y2: 250, puntos: true }),
      k.mascara("preimpreso", `<rect width="358" height="448" fill="${k.url("aparece")}"/>`),
      // Bajo el panel hay letras de Wallet: ahí la sombra casi desaparece.
      k.lineal("seva", [[0, "#ffffff", 1], [0.55, "#ffffff", 1], [0.85, "#ffffff", 0.3], [1, "#ffffff", 0.2]], { x1: 0, y1: 60, x2: 0, y2: 420, puntos: true }), k.mascara("arriba", `<rect width="358" height="470" fill="${k.url("seva")}"/>`),
      k.difuminar("lejos", 9), k.difuminar("cerca", 2.2), k.recorte("hoja", `<path d="${papel}"/>`), k.recorte("sale", `<rect y="${y}" width="358" height="400"/>`),
    )
      + k.lleno(k.url("mate"))
      // La placa de la ranura, hundida en la tarjeta.
      + `<rect x="${x0 - 17}" y="${y - 7.5}" width="${x1 - x0 + 34}" height="15" rx="7.5" fill="${k.mezcla(p.fondo, p.fondo2, 0.75)}"/><rect x="${x0 - 17}" y="${y - 6.3}" width="${x1 - x0 + 34}" height="15" rx="7.5" fill="#ffffff" opacity="0.5"/><rect x="${x0 - 17}" y="${y - 7}" width="${x1 - x0 + 34}" height="14.6" rx="7.3" fill="${k.mezcla(p.fondo, p.fondo2, 0.35)}"/>`
      + `<rect x="${x0 - 9}" y="${y - 3.2}" width="${x1 - x0 + 18}" height="6.4" rx="3.2" fill="${k.url("ranura")}"/>`
      // La sombra se separa del papel según baja: por eso parece que se despega de la tarjeta.
      + `<g clip-path="${k.url("sale")}"><path d="M${x0 + 6} ${y} L${x0 - 8} 470 L${x1 + 20} 470 L${x1 - 2} ${y} Z" fill="${k.oscurecer(p.fondo2, 0.55)}" mask="${k.url("arriba")}" opacity="0.5" filter="${k.url("lejos")}"/><path d="${papel}" transform="translate(1.5 2.5)" fill="${k.oscurecer(p.fondo2, 0.6)}" opacity="0.45" filter="${k.url("cerca")}"/></g>`
      + `<path d="${papel}" fill="${k.url("curva")}"/>`
      + `<g clip-path="${k.url("hoja")}"><g mask="${k.url("preimpreso")}">${dibujos.join("")}</g><rect width="358" height="448" fill="${k.url("cantos")}"/><rect y="${y}" width="358" height="17" fill="${k.url("tapa")}"/></g>`
      + `<path d="M${x0 - 8} ${y - 3.2} H${x1 + 8}" stroke="#000000" stroke-width="0.8" opacity="0.5"/><path d="M${x0 - 6} ${y + 3.6} H${x0 + 0.5} M${x1 - 0.5} ${y + 3.6} H${x1 + 6}" stroke="#ffffff" stroke-width="0.8" opacity="0.5"/>`
      + k.cabecera({ fuente: "monoGruesa", tam: 13 });
  },

  frente(v, k) {
    const { p } = k, { x0, x1 } = COL, ancho = x1 - x0, tinta = k.mezcla(p.tinta, "#15131a", 0.7);
    const raya = (y, letra, tam = 9) => { const w = k.ancho(letra, { fuente: "mono", tam }), n = Math.floor(ancho / w); return k.texto(letra.repeat(n), { x: x0, y, tam: (tam * ancho) / (w * n), fuente: "mono", color: tinta }); };
    const corta = v.unidad && v.unidad.length <= 2, cifra = corta ? `${v.titular} ${v.unidad}` : v.titular;
    // Doble altura: la misma letra estirada hacia arriba, como hace la impresora con el total. Una
    // cifra corta sale también más ancha, y a su izquierda queda sitio para decir qué es.
    const base = 146, tam = k.tam(cifra, { fuente: "monoGruesa", max: 65, ancho }), ALTA = Math.min(1.55, 48 / k.alto({ fuente: "monoGruesa", tam }));
    const w = k.ancho(cifra, { fuente: "monoGruesa", tam }), hueco = ancho - w;
    const total = `<g transform="translate(0 ${base}) scale(1 ${ALTA}) translate(0 ${-base})">${k.texto(cifra, { x: x1 + 1, y: base, tam, fuente: "monoGruesa", color: tinta, ancla: "fin" })}</g>`;
    const falta = v.progreso != null && v.progreso < 1, linea = (v.meta?.falta || v.detalle).toUpperCase();
    const casillas = 24, paso = ancho / casillas, hechas = Math.round((v.progreso ?? 0) * casillas);
    const tampon = TAMPONES[v.estado], rojo = k.oscurecer(p.acento, 0.28);
    return k.texto(v.etiqueta, { x: x0, y: 83, tam: 11.5, fuente: "monoGruesa", color: tinta, espaciado: 0.6, ancho: 150 })
      // El tampón de caucho va en la esquina, donde el dibujo: encima de la cifra no la dejaba leer.
      + (tampon
        ? `<g transform="rotate(-7 244 78)" opacity="0.9"><rect x="${244 - 44}" y="65" width="88" height="26" rx="3.5" fill="none" stroke="${rojo}" stroke-width="2.4"/><rect x="${244 - 40.5}" y="68.5" width="81" height="19" rx="1.5" fill="none" stroke="${rojo}" stroke-width="0.8"/>${k.texto(tampon, { x: 244, y: 78, base: "centro", tam: 15.5, fuente: "estrecha", color: rojo, ancla: "medio", espaciado: 1.8, ancho: 74 })}</g>`
        : k.marca({ cx: x1 - 9, cy: 78.5, lado: 21, color: tinta }))
      + raya(94, "-") + total
      + (hueco > 50 ? k.texto(v.unidad && !corta && !v.etiqueta.toLowerCase().includes(v.unidad.toLowerCase()) ? v.unidad.toUpperCase() : "TOTAL", { x: x0, y: base, tam: 14, fuente: "monoGruesa", color: tinta, ancho: hueco - 10 }) : "")
      + raya(167, "=")
      + (falta
        ? k.texto(linea, { x: x0, y: 182, tam: 11, fuente: "monoGruesa", color: tinta, ancho })
          + Array.from({ length: casillas }, (_, i) => `<rect x="${k.n(x0 + i * paso + 0.7)}" y="188.5" width="${k.n(paso - 1.4)}" height="9" fill="${i < hechas ? tinta : "none"}" stroke="${tinta}" stroke-width="0.9"/>`).join("")
        : `<rect x="${x0}" y="173.5" width="${ancho}" height="24" fill="${k.contraste("#ffffff", p.acento) > 4.5 ? p.acento : tinta}"/>` + k.texto(linea, { x: 179, y: 185.5, base: "centro", tam: 11, fuente: "monoGruesa", color: "#fffdf8", ancla: "medio", ancho: ancho - 14 }));
  },
};
