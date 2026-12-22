// FUEGO — el código es la etiqueta de una vela, y la racha es su llama: un ascua con humo al
// empezar, más alta cada semana y una bengala al completarla.
const CX = 178.5, BORDE = 204; // el centro del código y el borde de la vela, justo encima de él

export default {
  id: "fuego",
  nombre: "Fuego",
  idea: "Una vela que arde más cada semana que vienes",
  tipos: ["racha"],
  necesita: ["titular", "piezas"],
  tono: "oscura",
  paleta: "brasa",
  paletas: {
    brasa: { nombre: "Brasa", fondo: "#120807", fondo2: "#4a1c10", tinta: "#fff3e2", suave: "#d9b39c", acento: "#ff7a1f", acento2: "#ffd073" },
    gas: { nombre: "Azul de gas", fondo: "#050a1a", fondo2: "#12265e", tinta: "#f1f6ff", suave: "#a3b5dc", acento: "#3d7dff", acento2: "#9fe0ff" },
    boreal: { nombre: "Boreal", fondo: "#0e0718", fondo2: "#3c1a5c", tinta: "#fdf1ff", suave: "#c4a8d6", acento: "#e2459c", acento2: "#ffb08a" },
  },

  claveFondo: (v) => `${v.piezas.llenas}-${v.piezas.total}`,

  fondo(v, k) {
    const { p } = k, t = v.piezas.total ? v.piezas.llenas / v.piezas.total : 0;
    // La luz de la sala sale de la llama: sin ella, solo se adivina la vela.
    const luz = t ? 0.4 + 0.6 * t : 0.14, foco = BORDE - 30 - 50 * t;
    const lados = `A82.5 8 0 0 1 261 ${BORDE} V460 H96 Z`, umbra = k.oscurecer(k.mezcla(p.fondo2, p.acento, 0.3), 0.35);
    // Dos gotas que han caído por los lados: sin ellas es un cilindro, no una vela.
    const gota = (x, a, y) => `<path d="M${x - a - 3} ${BORDE + 2} C${x - a} ${BORDE + 9} ${x - a} ${y - 22} ${x - a} ${y - 9} C${x - a - 1.6} ${y - 3} ${x - a - 1} ${y + 5} ${x} ${y + 5} C${x + a + 1} ${y + 5} ${x + a + 1.6} ${y - 3} ${x + a} ${y - 9} C${x + a} ${y - 22} ${x + a} ${BORDE + 9} ${x + a + 3} ${BORDE + 2} Z" fill="${k.url("gota")}"/><ellipse cx="${x - a * 0.4}" cy="${y - 7}" rx="0.8" ry="5" fill="${k.aclarar(p.acento2, 0.5)}" opacity="${k.n(0.7 * luz)}"/>`;
    return k.defs(
      k.radial("sala", [[0, k.mezcla(p.fondo2, p.acento, 0.38), luz], [0.34, p.fondo2, 0.85 * luz], [0.7, p.fondo2, 0.25 * luz], [1, p.fondo2, 0]], { cx: CX, cy: foco, r: 130 + 220 * t, puntos: true }),
      k.lineal("cuerpo", [[0, umbra, 0.72], [0.1, umbra, 0.2], [0.3, umbra, 0], [0.75, umbra, 0], [0.92, umbra, 0.25], [1, umbra, 0.78]], { x1: 96, y1: 0, x2: 261, y2: 0, puntos: true }),
      k.lineal("fin", [[0, p.fondo, 0], [1, p.fondo, 1]], { x1: 0, y1: 262, x2: 0, y2: 346, puntos: true }),
      k.lineal("gota", [[0, k.mezcla(k.mezcla(p.fondo, p.fondo2, 0.7), p.acento2, 0.8 * luz), 1], [0.5, k.mezcla(k.mezcla(p.fondo, p.fondo2, 0.7), p.acento, 0.75 * luz), 1], [1, k.mezcla(k.mezcla(p.fondo, p.fondo2, 0.7), p.acento, 0.3 * luz), 1]], { x1: 0, y1: BORDE, x2: 0, y2: BORDE + 110, puntos: true }),
      // La cera deja pasar la luz: blanca arriba, del color de la llama al bajar y ya nada en el panel.
      k.lineal("cera", [[0, k.mezcla(p.acento2, "#ffffff", 0.25), 1], [0.12, k.mezcla(p.acento2, p.acento, 0.35), 1], [0.38, k.mezcla(p.acento, p.fondo2, 0.45), 1], [0.8, k.mezcla(p.fondo, p.fondo2, 0.5), 1], [1, k.mezcla(p.fondo, p.fondo2, 0.12), 1]], { x1: 0, y1: BORDE, x2: 0, y2: BORDE + 60 + 100 * t, puntos: true }),
      k.lineal("apagada", [[0, k.mezcla(p.fondo, p.fondo2, 0.7), 1], [1, k.mezcla(p.fondo, p.fondo2, 0.12), 1]], { x1: 0, y1: BORDE, x2: 0, y2: 345, puntos: true }),
      k.radial("charco", [[0, "#ffffff", 1], [0.3, p.acento2, 1], [1, k.mezcla(p.acento, p.fondo2, 0.35), 1]], { cx: CX, cy: BORDE, r: 80, puntos: true }),
      k.recorte("vela", `<path d="M96 ${BORDE} ${lados}"/>`),
    )
      + k.lleno(p.fondo) + k.lleno(k.url("sala"))
      + `<g clip-path="${k.url("vela")}">${k.lleno(k.url("apagada"))}<g opacity="${k.n(luz)}">${k.lleno(k.url("cera"))}</g>${k.lleno(k.url("cuerpo"))}${k.lleno(k.url("fin"))}</g>`
      + gota(102, 3.2, 252) + gota(255.6, 3, 288)
      + `<ellipse cx="${CX}" cy="${BORDE}" rx="82.5" ry="8" fill="${k.mezcla(p.fondo2, p.acento2, 0.75 * luz)}"/><ellipse cx="${CX}" cy="${BORDE + 0.6}" rx="78.5" ry="6.2" fill="${k.url("charco")}" opacity="${k.n(luz)}"/>`
      + k.cabecera({ fuente: "serif", tam: 18 });
  },

  frente(v, k) {
    const { p } = k, { llenas, total } = v.piezas, t = total ? llenas / total : 0, lleno = t >= 1;
    const pie = BORDE - 9, alto = 46 + 96 * t, ancho = 13 + 16 * t, ladeo = [5, -4, 6, -5][llenas % 4] * (0.5 + t / 2);
    // Media gota: sube deprisa, se afina despacio. La llama son diez, una dentro de otra, cada una
    // más clara: con dos o tres se ven los bordes y parece un dibujo, no luz.
    const gota = (W, y0, H) => {
      const lado = (s) => (W * s ** 0.58 * (1 - s) ** 1.22) / 0.33, eje = (y) => { const s = (pie - y) / alto; return CX + ladeo * Math.sin(s * 3.3) * s; };
      const pasos = [0, 0.02, 0.07, 0.15, 0.25, 0.37, 0.5, 0.63, 0.76, 0.88, 0.96, 1].map((s) => [y0 - s * H, lado(s)]);
      return `${k.curva(pasos.map(([y, l]) => [eje(y) - l, y]))} ${k.curva(pasos.map(([y, l]) => [eje(y) + l, y]).reverse()).replace("M", "L")} Z`;
    };
    const capas = Array.from({ length: 10 }, (_, i) => {
      const u = i / 9, color = u < 0.45 ? k.mezcla(p.acento, p.acento2, u / 0.45) : k.mezcla(p.acento2, "#ffffff", Math.min(0.9, (u - 0.45) / 0.4));
      return `<path d="${gota(ancho * (1 - 0.6 * u), pie - alto * 0.24 * u, alto * (1 - 0.48 * u))}" fill="${color}" opacity="${k.n(0.3 + 0.35 * u)}"/>`;
    }).join("");
    const calida = parseInt(p.acento.slice(1, 3), 16) > parseInt(p.acento.slice(5, 7), 16);
    const y = (s) => pie - alto * s;
    const llama = t ? `<circle cx="${CX}" cy="${y(0.45)}" r="${k.n(alto * 0.95)}" fill="${k.url("halo")}"/>
      <g filter="${k.url("suave")}"><g mask="${k.url("base")}">${capas}</g><path d="${gota(ancho * 0.8, pie + 1, alto * 0.7)}" fill="${k.url("azul")}"/></g>` : "";
    // Sin racha queda el ascua y un hilo de humo.
    const humo = t ? "" : [0, 1, 2, 3, 4].map((i) => `<path d="${k.curva(Array.from({ length: 9 }, (_, j) => [CX + 2 + Math.sin(j * 0.95 + i * 0.16) * (1 + j * 1.5) + (i - 2) * j * 0.28, 186 - j * 14]))}" fill="none" stroke="${k.url("humo")}" stroke-width="1.1"/>`).join("");
    const tamDe = (txt) => k.tam(txt, { fuente: "serif", max: 104, ancho: 88 });
    // Las chispas no pisan ni las cifras ni los textos: la que cae encima se queda corta.
    const r = k.azar("bengala"), libre = 94 - Math.max(...[v.titular, String(total)].map((x) => k.ancho(x, { fuente: "serif", tam: tamDe(x) }))) / 2;
    const tapa = (x, y) => y < 54 || Math.abs(x - CX) > (y > 156 ? 46 : y < 72 && x < CX ? 48 : libre);
    const chispas = !lleno ? "" : Array.from({ length: 150 }, () => {
      const g = r() * 360, l0 = 14 + r() * 20, [x0, y0] = k.enCirculo(CX, 138, l0, g);
      let l = l0 + 12 + r() * r() * 84, x1, y1;
      do { [x1, y1] = k.enCirculo(CX, 138, l, g); y1 = k.n(Math.min(BORDE - 3, y1 + (l / 34) ** 2 * 0.7)); l -= 7; } while (l > l0 + 8 && tapa(x1, y1));
      const rama = l > 40 && r() > 0.4 ? [-38, 30].map((d) => { const [a, b] = k.enCirculo(x1, y1, 1.6 + r() * 2.6, g + d); return `M${x1} ${y1} L${a} ${b}`; }).join(" ") : "";
      return `<path d="M${x0} ${y0} L${x1} ${y1} ${rama}" stroke="${r() > 0.45 ? p.acento2 : k.aclarar(p.acento2, 0.55)}" stroke-width="${k.n(0.28 + r() * 0.55)}" opacity="${k.n(0.35 + r() * 0.6)}"/><circle cx="${x1}" cy="${y1}" r="${k.n(0.4 + r() * r() * 0.9)}" fill="${k.aclarar(p.acento2, 0.75)}"/>`;
    }).join("");
    const defs = k.defs(
      k.radial("halo", [[0, p.acento, 0.6], [0.35, p.acento, 0.24], [1, p.acento, 0]]),
      k.lineal("transparencia", [[0, "#ffffff", 0.05], [0.12, "#ffffff", 0.35], [0.34, "#ffffff", 0.95], [0.8, "#ffffff", 1], [1, "#ffffff", 0.55]], { x1: 0, y1: pie, x2: 0, y2: pie - alto, puntos: true }),
      k.mascara("base", k.lleno(k.url("transparencia"))),
      k.lineal("azul", [[0, calida ? "#5b86ff" : p.acento, 0.6], [0.09, calida ? "#5b86ff" : p.acento, 0.34], [0.26, p.acento, 0]], { y1: 1, y2: 0 }),
      k.lineal("humo", [[0, p.suave, 0], [0.6, p.suave, 0.3], [1, p.suave, 0.5]], { x1: 0, y1: 74, x2: 0, y2: 186, puntos: true }),
      k.difuminar("suave", 1.3),
    );
    const mecha = `<path d="M${CX} ${BORDE + 1} C${CX - 0.6} ${BORDE - 7} ${CX + 0.4} ${BORDE - 12} ${CX + 2.4} ${BORDE - 17}" fill="none" stroke="${k.oscurecer(p.fondo2, 0.7)}" stroke-width="2.4" stroke-linecap="round"/><circle cx="${CX + 2.3}" cy="${BORDE - 17}" r="1.7" fill="${t ? p.acento2 : p.acento}"/>${t ? "" : `<circle cx="${CX + 2.3}" cy="${BORDE - 17}" r="9" fill="${k.url("halo")}"/>`}`;
    const cifra = (txt, x, color) => k.texto(txt, { x, y: 151, tam: tamDe(txt), fuente: "serif", color, ancla: "medio" });
    return defs + `<g fill="none" stroke-linecap="round">${chispas}</g>` + llama + humo + mecha
      + k.texto(v.etiqueta, { x: 80, y: 66, tam: 9.5, fuente: "sansGruesa", color: p.acento2, espaciado: 1.4, ancla: "medio", ancho: 92 })
      + cifra(v.titular, 80, p.tinta) + cifra(String(total), 277, lleno ? p.tinta : k.mezcla(p.fondo2, p.tinta, 0.42))
      + k.texto(v.unidad || "", { x: 80, y: 171, tam: 11.5, color: p.suave, ancla: "medio", ancho: 92 })
      + k.parrafo(v.detalle, { x: 277, y: 171, tam: 11.5, color: p.suave, ancla: "medio", ancho: 92, max: 2 });
  },
};
