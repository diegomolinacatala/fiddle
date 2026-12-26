// TROQUEL — una cartulina negra perforada con una luz detrás. Cada uso que queda es un agujero
// por el que pasa un haz; al gastarlo, el agujero se tapa y su haz se apaga. La cifra también
// está troquelada: aquí no hay nada impreso que cuente, todo lo que cuenta es luz.
export default {
  id: "troquel",
  nombre: "Troquel",
  idea: "Una cartulina perforada: cada uso que queda deja pasar la luz",
  tipos: ["bono"],
  necesita: ["titular", "piezas"],
  tono: "oscura",
  paleta: "ambar",
  paletas: {
    ambar: { nombre: "Ámbar", fondo: "#120d0a", fondo2: "#2a1c13", tinta: "#fff6ea", suave: "#c9b5a2", acento: "#ff9a3d", acento2: "#ffe6b8" },
    violeta: { nombre: "Violeta", fondo: "#0d0a1a", fondo2: "#211a40", tinta: "#f7f4ff", suave: "#b9b0d6", acento: "#9d7bff", acento2: "#ebe0ff" },
    hielo: { nombre: "Hielo", fondo: "#07110f", fondo2: "#0f2a26", tinta: "#f0fffa", suave: "#a3c4bb", acento: "#35dcb0", acento2: "#d9fff2" },
  },

  fondo(v, k) {
    const { p } = k, al = k.azar("cartulina");
    // La fibra de la cartulina: trazos cortos, casi horizontales.
    const fibra = (n) => Array.from({ length: n }, () => `M${k.n(al() * 358)} ${k.n(al() * 448)}l${k.n(2 + al() * 7)} ${k.n(-0.8 + al() * 1.6)}`).join("");
    // Lisa a propósito: con todo a oscuras, un degradado se ve a escalones y la luz ya la ponen los haces.
    return k.lleno(k.mezcla(p.fondo, p.fondo2, 0.22))
      + `<path d="${fibra(170)}" stroke="${k.aclarar(p.fondo2, 0.5)}" stroke-width="0.35" opacity="0.13"/><path d="${fibra(170)}" stroke="#000000" stroke-width="0.4" opacity="0.4"/>`
      + k.cabecera({ fuente: "ancha", tam: 11.5 });
  },

  frente(v, k) {
    const { p } = k, { llenas, total } = v.piezas, d2 = k.n, apagada = !llenas;
    // El foco está arriba, detrás de la cartulina: todos los haces salen de él.
    const L = [179, -190], haz = 1.72;
    const lejos = (x, y, s) => [L[0] + (x - L[0]) * s, L[1] + (y - L[1]) * s];

    // Una fila de agujeros de lado a lado (dos si son muchos): lo que queda es lo ancha que es la luz.
    const filas = total > 12 ? 2 : 1, cols = Math.ceil(total / filas), paso = Math.min(286 / cols, 40), r = Math.min(10.5, paso * 0.36, filas > 1 ? 8 : 99);
    const hoyos = Array.from({ length: total }, (_, i) => [36 + paso * (i % cols) + r + 1, (filas > 1 ? 171 : 183) + Math.floor(i / cols) * 22]);
    const haces = hoyos.slice(0, llenas).map(([x, y]) => [1.7, 1.4, 1.15, 0.92, 0.7, 0.48, 0.25].map((f) => {
      const [a, b] = lejos(x - r * f, y, haz), [c] = lejos(x + r * f, y, haz);
      return `<path d="M${d2(x - r * Math.min(1, f))} ${d2(y)}L${d2(a)} ${d2(b)}H${d2(c)}L${d2(x + r * Math.min(1, f))} ${d2(y)}Z" fill="${k.url("haz")}"/>`;
    }).join("")).join("");

    const letra = "ancha", altura = k.alto({ fuente: letra, tam: 1 });
    const tam = k.tam(v.titular, { fuente: letra, max: 90 / altura, ancho: 158 }), base = 107 + (altura * tam) / 2;
    const cifra = (color, dx = 0, dy = 0) => k.texto(v.titular, { x: 34 + dx, y: base + dy, tam, fuente: letra, color });
    const xt = 34 + k.ancho(v.titular, { fuente: letra, tam }) + 16, w = 322 - xt, alza = Math.min(82, base - altura * tam);
    // El haz de la cifra: la misma forma, cada vez más lejos del foco y más tenue.
    const estela = apagada ? "" : Array.from({ length: 30 }, (_, i) => { const s = 1 + (i + 1) * 0.011; return `<g transform="translate(${d2(L[0] * (1 - s))} ${d2(L[1] * (1 - s))}) scale(${s.toFixed(3)})" opacity="${d2(0.085 * (1 - i / 30))}">${cifra(p.acento)}</g>`; }).join("");

    // Quemada por la luz: casi blanca, con un resto del color del foco. La pared es el grueso del corte.
    const nucleo = k.mezcla(p.acento, "#ffffff", 0.9), pared = k.oscurecer(p.acento, 0.3);
    const abierto = `<circle r="${d2(r)}" fill="${pared}"/><circle cx="-0.3" cy="-1" r="${d2(r - 0.9)}" fill="${nucleo}"/>`;
    const tapado = `<circle r="${d2(r)}" fill="#000000" opacity="0.28"/><path d="${k.arco(0, 0, r, 100, 260)}" stroke="${k.aclarar(p.fondo2, 0.35)}" stroke-width="0.7" fill="none" opacity="0.7"/><path d="${k.arco(0, 0, r, -80, 80)}" stroke="#000000" stroke-width="0.9" fill="none" opacity="0.7"/>`;
    return k.defs(
      k.lineal("haz", [[0, p.acento, 0.16], [0.4, p.acento, 0.07], [1, p.acento, 0]], { x1: 0, y1: 180, x2: 0, y2: 440, puntos: true }),
      k.radial("halo", [[0, p.acento, 0.5], [0.4, p.acento, 0.18], [1, p.acento, 0]]),
      k.difuminar("suave", 7), k.difuminar("poco", 1.2),
      `<g id="${k.id("abierto")}">${abierto}</g>`, `<g id="${k.id("tapado")}">${tapado}</g>`,
    )
      + haces
      + (apagada ? cifra("#000000", 0, -0.8) + cifra(k.aclarar(p.fondo2, 0.4), 0, 0.9) + cifra(k.mezcla(p.fondo, p.fondo2, 0.45))
        : `<g filter="${k.url("suave")}" opacity="0.55">${cifra(p.acento)}</g><g filter="${k.url("poco")}">${estela}</g>${cifra(pared)}${cifra(nucleo, -0.8, -1.9)}`)
      + hoyos.slice(0, llenas).map(([x, y]) => `<circle cx="${d2(x)}" cy="${y}" r="${d2(r * 3)}" fill="${k.url("halo")}"/>`).join("")
      + hoyos.map(([x, y], i) => `<use xlink:href="#${k.id(i < llenas ? "abierto" : "tapado")}" x="${d2(x)}" y="${y}"/>`).join("")
      + k.texto(v.etiqueta, { x: xt, y: alza + 10, tam: 10, fuente: "mono", color: p.suave, espaciado: 1, ancho: w })
      + k.texto(v.unidad, { x: xt - 1, y: alza + 38, tam: 25, fuente: letra, color: p.tinta, ancho: w })
      + k.parrafo(v.detalle, { x: xt, y: alza + 57, tam: 10.5, fuente: "mono", color: p.suave, ancho: w, max: 3 });
  },
};
