// ÁLBUM — la página de un álbum de cromos. Los que ya tienes son cromos brillantes, pegados
// a mano y un poco torcidos; los que faltan, un hueco con su número. El último pegado aún
// tiene la esquina levantada. Con la página llena, todos salen en dorado.
export default {
  id: "album",
  nombre: "Álbum",
  idea: "Una página de cromos brillantes, con hueco para los que faltan",
  tipos: ["coleccion"],
  necesita: ["titular", "piezas"],
  tono: "clara",
  paleta: "sol",
  paletas: {
    sol: { nombre: "Sol", fondo: "#ffd23a", fondo2: "#f9a51f", tinta: "#20124a", suave: "#5b3a12", acento: "#d81e58", acento2: "#3156e8" },
    cielo: { nombre: "Cielo", fondo: "#93d8ff", fondo2: "#52b4f4", tinta: "#0f1d4f", suave: "#1d416f", acento: "#d62d20", acento2: "#ffd23f" },
    chicle: { nombre: "Chicle", fondo: "#ffbad6", fondo2: "#ff8ab9", tinta: "#390f45", suave: "#6d1a4e", acento: "#5a2ce0", acento2: "#00a890" },
  },

  fondo(v, k) {
    const { p } = k, d2 = k.n;
    // Franjas a la carrera y la trama de puntos de una imprenta barata.
    const franja = (x, w) => `M${x} 448L${x + 150} 0H${x + 150 + w}L${x + w} 448Z`;
    const trama = Array.from({ length: 19 }, (_, f) => Array.from({ length: 37 }, (_, c) => { const r = 3.4 * Math.min(1, (f + 1) / 13); return `<circle cx="${d2(c * 10 + (f % 2) * 5)}" cy="${d2(230 + f * 9)}" r="${d2(r)}"/>`; }).join("")).join("");
    // Con la página casi blanca de una tienda, el color lo ponen las franjas: si no, no parece un álbum.
    const palido = k.luz(p.fondo) > 0.8, f1 = palido ? k.mezcla(p.fondo, p.acento, 0.17) : k.mezcla(p.fondo, p.fondo2, 0.55), f2 = palido ? k.mezcla(p.fondo, p.acento, 0.32) : p.fondo2;
    return k.lleno(p.fondo)
      + `<path d="${franja(-60, 96)}${franja(66, 22)}${franja(196, 150)}" fill="${f1}"/>`
      + `<g fill="${f2}" opacity="0.75">${trama}</g>`
      + k.cabecera({ fuente: "estrechaCursiva", tam: 19, mayusculas: true });
  },

  frente(v, k) {
    const { p } = k, { total, dibujos, nombres } = v.piezas, d2 = k.n, letra = "estrechaCursiva";
    const orden = v.piezas.hechas || Array.from({ length: v.piezas.llenas }, (_, i) => i), hechas = new Set(orden), completa = hechas.size >= total, ultima = completa ? -1 : orden.at(-1);
    const cols = total <= 4 ? 2 : total <= 6 ? 3 : total <= 12 ? 4 : Math.ceil(total / 4), filas = Math.ceil(total / cols), x0 = 114, an = 210 / cols, al = 150 / filas, h = al - 5, w = Math.min(an - 4.5, h);

    // El papel metalizado: un arcoíris que cambia con la luz, facetas y rayos desde el centro.
    const az = k.azar("cromo"), dorado = ["#fff6c4", "#f6cf5e", "#d8992a", "#fff0ad", "#eebb45", "#c9851e", "#ffe48a"];
    const tonos = completa ? dorado : [0, 55, 110, 170, 225, 285, 340].map((g) => k.tono("#ff6fae", { s: 1, l: 0.73, giro: g }));
    const lado = 9.5, facetas = Array.from({ length: Math.ceil(h / lado) * Math.ceil(w / lado) }, (_, i) => {
      const n = Math.ceil(w / lado), x = -w / 2 + (i % n) * lado, y = -h / 2 + Math.floor(i / n) * lado;
      return `<path d="M${d2(x)} ${d2(y)}h${lado}l${-lado} ${lado}Z" fill="#ffffff" opacity="${d2(az() * 0.42)}"/><path d="M${d2(x + lado)} ${d2(y)}v${lado}h${-lado}Z" fill="${az() > 0.5 ? "#ffffff" : p.tinta}" opacity="${d2(az() * 0.13)}"/>`;
    }).join("");
    const rayos = Array.from({ length: 12 }, (_, i) => `<path d="${k.gajo(0, -h * 0.08, 0.1, h, i * 30, i * 30 + 13)}" fill="#ffffff" opacity="0.3"/>`).join("");

    const rotulos = Array.from({ length: total }, (_, i) => { const t = String(nombres?.[i] || "").toUpperCase(), tam = k.tam(t, { fuente: letra, max: 10.5, ancho: w - 5.5 }); return tam >= 8.8 ? { lineas: [t], tam } : { lineas: k.lineas(t, { fuente: letra, tam: 9, ancho: w - 5, max: 2 }), tam: 9 }; });
    const tira = (i) => (nombres ? rotulos[i].lineas.length * 9 + 3.5 : 2);
    const nombre = (i, color) => rotulos[i].lineas.map((l, j, t) => k.texto(l, { x: 0, y: h / 2 - tira(i) / 2 - 1.5 + (j - (t.length - 1) / 2) * 9, base: "centro", tam: rotulos[i].tam, fuente: letra, color, ancla: "medio", ancho: w - 5 })).join("");
    const cara = (b) => `x="${d2(-w / 2 + b)}" y="${d2(-h / 2 + b)}" width="${d2(w - 2 * b)}" height="${d2(h - 2 * b)}"`;
    const esquina = Math.min(15, w * 0.3), sin = `M${d2(-w / 2 - 1)} ${d2(-h / 2 - 1)}H${d2(w / 2 - esquina)}L${d2(w / 2)} ${d2(-h / 2 + esquina)}L${d2(w / 2 + 1)} ${d2(h / 2 + 1)}H${d2(-w / 2 - 1)}Z`;

    const cromo = (i) => {
      const marca = dibujos?.[i] ?? null, dy = -tira(i) / 2, m = Math.min(w, h - tira(i)) * 1.16, en = (x, y, color) => k.marca({ cx: x, cy: dy + y, lado: m, color, marca });
      const cuerpo = `<rect ${cara(0)} rx="2.6" fill="#ffffff"/><use xlink:href="#${k.id("papel")}"${i % 2 ? ' transform="scale(-1 1)"' : ""}/>`
        + Array.from({ length: 8 }, (_, a) => k.enCirculo(0, 0, 1.5, a * 45)).map(([x, y]) => en(x, y, "#ffffff")).join("") + en(0, 0, p.tinta)
        + (nombres ? `<rect x="${d2(-w / 2 + 2.2)}" y="${d2(h / 2 - 0.7 - tira(i))}" width="${d2(w - 4.4)}" height="${d2(tira(i) - 1.5)}" fill="${p.tinta}"/>${nombre(i, "#ffffff")}` : "");
      if (i !== ultima) return `<rect ${cara(0)} rx="2.6" fill="${p.tinta}" opacity="0.3" transform="translate(1.2 2.2)"/>${cuerpo}`;
      return `<path d="${sin}" fill="${p.tinta}" opacity="0.3" transform="translate(1.6 2.8)"/><g clip-path="${k.url("pegado")}">${cuerpo}<path d="M${d2(w / 2 - esquina - 3)} ${d2(-h / 2)}L${d2(w / 2)} ${d2(-h / 2 + esquina + 3)}L${d2(w / 2 - esquina * 1.35)} ${d2(-h / 2 + esquina * 1.35)}Z" fill="${p.tinta}" opacity="0.28"/></g><path d="M${d2(w / 2 - esquina)} ${d2(-h / 2)}L${d2(w / 2)} ${d2(-h / 2 + esquina)}L${d2(w / 2 - esquina * 1.05)} ${d2(-h / 2 + esquina * 1.05)}Z" fill="${k.url("vuelta")}"/>`;
    };
    const hueco = (i) => `<rect ${cara(1)} rx="2.6" fill="${p.tinta}" fill-opacity="0.09" stroke="${p.tinta}" stroke-width="1" stroke-dasharray="3 2.4" stroke-opacity="0.6"/>`
      + k.texto(String(i + 1), { x: 0, y: -tira(i) / 2, base: "centro", tam: Math.min(34, (h - tira(i)) * 0.8), fuente: letra, color: p.tinta, ancla: "medio", opacidad: 0.32 }) + nombre(i, p.tinta);
    const cuerpo = Array.from({ length: total }, (_, i) => {
      const f = Math.floor(i / cols), en = Math.min(cols, total - f * cols), x = x0 + an * (i % cols + 0.5 + (cols - en) / 2), y = 52 + al * (f + 0.5);
      return `<g transform="translate(${d2(x)} ${d2(y)}) rotate(${hechas.has(i) ? d2((i % 2 ? 1 : -1) * (0.8 + az() * 2.4)) : 0})">${hechas.has(i) ? cromo(i) : hueco(i)}</g>`;
    }).join("");

    const altura = k.alto({ fuente: letra, tam: 1 }), tam = k.tam(v.titular, { fuente: letra, max: 78 / altura, ancho: 74 }), base = 60 + altura * tam;
    const chapa = completa ? "COMPLETO" : String(v.unidad || "").toUpperCase();
    return k.defs(
      k.lineal("brillo", tonos.map((c, i) => [i / 6, c, 1]), { x1: 0, y1: 0, x2: 1, y2: 1 }),
      k.lineal("reflejo", [[0.3, "#ffffff", 0], [0.42, "#ffffff", 0.75], [0.5, "#ffffff", 0.2], [0.56, "#ffffff", 0.55], [0.62, "#ffffff", 0]], { x1: 0, y1: 0, x2: 1, y2: 0.8 }),
      k.lineal("vuelta", [[0, "#b9bccb", 1], [0.45, "#ffffff", 1], [1, "#dfe1ea", 1]], { x1: 0, y1: 1, x2: 1, y2: 0 }),
      k.recorte("cara", `<rect ${cara(2.2)} rx="1.2"/>`), k.recorte("pegado", `<path d="${sin}"/>`),
      `<g id="${k.id("papel")}" clip-path="${k.url("cara")}"><rect ${cara(0)} fill="${k.url("brillo")}"/>${rayos}${facetas}<rect ${cara(0)} fill="${k.url("reflejo")}"/></g>`,
    )
      + k.texto(v.titular, { x: 34, y: base, tam, fuente: letra, color: p.tinta })
      + (!chapa ? "" : `<path d="M41 ${d2(base + 8)}H112L107 ${d2(base + 27)}H36Z" fill="${p.acento}"/>` + k.texto(chapa, { x: 74, y: base + 17.5, base: "centro", tam: 17, fuente: letra, color: k.contraste("#ffffff", p.acento) >= 4 ? "#ffffff" : p.tinta, ancla: "medio", ancho: 60 }))
      + k.parrafo(v.detalle, { x: 36, y: base + (chapa ? 41 : 20), tam: 10, fuente: "estrecha", color: p.suave, ancho: 74, max: 3, alto: 1.15 })
      + cuerpo;
  },
};
