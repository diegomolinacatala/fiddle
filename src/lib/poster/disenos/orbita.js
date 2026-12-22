// ÓRBITA — tu código es el planeta y los premios giran a su alrededor. Lo que llevas es el arco
// encendido de la órbita; un premio conseguido está a plena luz y uno pendiente, en eclipse.
const CX = 178.5, CY = 281, ORBITA = 205, PLANETA = 106, ABRE = 44;
/** Cuánto de TODO el camino lleva: `progreso` solo cuenta hasta el siguiente premio. */
const camino = (v) => {
  const siguiente = v.marcas?.find((m) => !m.hecho), hecha = v.marcas?.filter((m) => m.hecho).at(-1)?.parte ?? 0;
  if (v.estado === "premio" && !siguiente) return 1;
  return Math.max(hecha, Math.min(1, (v.progreso ?? 0) * (siguiente?.parte ?? 1)));
};
const grados = (parte) => -ABRE + parte * ABRE * 2;

export default {
  id: "orbita",
  nombre: "Órbita",
  idea: "Tus premios giran alrededor de tu código",
  tipos: ["puntos", "racha", "niveles"],
  necesita: ["titular", "progreso"],
  tono: "oscura",
  paleta: "vacio",
  paletas: {
    vacio: { nombre: "Vacío", fondo: "#05070f", fondo2: "#1b3a6b", tinta: "#f6f8ff", suave: "#a3b1cf", acento: "#ffa24c", acento2: "#ffe9c4" },
    marte: { nombre: "Marte", fondo: "#0f0605", fondo2: "#7a2a17", tinta: "#fff5ee", suave: "#d3aa9a", acento: "#ff7a45", acento2: "#ffdcc0" },
    aurora: { nombre: "Aurora", fondo: "#040c0d", fondo2: "#0f5a57", tinta: "#f1fffb", suave: "#9cc4bd", acento: "#7cf0b0", acento2: "#e9ffd9" },
  },

  // Cuánta luz asoma por detrás del planeta: poca al empezar, toda con el premio.
  claveFondo: (v) => Math.round(camino(v) * 3),

  fondo(v, k) {
    const { p } = k, luz = Math.round(camino(v) * 3) / 3, azar = k.azar("nubes"), r = PLANETA;
    const claro = k.mezcla(p.fondo2, p.acento2, 0.6), nube = k.mezcla(p.fondo2, p.acento2, 0.45);
    const estrellas = Array.from({ length: 170 }, () => {
      const x = azar() * 358, y = azar() * 440, m = azar() ** 5, a = 0.22 + azar() * 0.55;
      // Ninguna detrás de las letras: una estrella sobre la «o» parece una tilde.
      const letras = (x < 215 && y > 10 && y < 44) || (x > 70 && x < 290 && y > 90 && y < 172);
      return Math.hypot(x - CX, y - CY) < r + 4 || letras ? "" : `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(0.28 + m * 0.9)}" fill="${m > 0.35 ? p.acento2 : p.tinta}" opacity="${k.n(a)}"/>`;
    }).join("");
    // Franjas de nubes: paralelos de una esfera inclinada, con el borde un poco revuelto.
    const giro = -0.42, paralelo = (lat, s) => Array.from({ length: 25 }, (_, j) => {
      const lon = -Math.PI / 2 + (Math.PI * j) / 24, f = lat + Math.sin(j * 0.7 + s) * 0.011 + Math.sin(j * 1.9 + s * 3) * 0.004;
      return [CX + r * 1.004 * Math.cos(f) * Math.sin(lon), CY - r * 1.004 * (Math.sin(f) * Math.cos(giro) - Math.cos(f) * Math.cos(lon) * Math.sin(giro))];
    });
    let franjas = "";
    for (let lat = -1.1; lat < 1.3;) {
      const alto = 0.03 + azar() * 0.13, s = azar() * 9, tinta = azar();
      franjas += `<path d="${k.curva(paralelo(lat, s))} L${paralelo(lat + alto, s + 1).reverse().map((q) => q.map(k.n).join(" ")).join(" L")} Z" fill="${tinta < 0.45 ? k.mezcla(p.fondo2, p.fondo, 0.6) : tinta < 0.8 ? nube : p.acento2}" opacity="${k.n(tinta < 0.8 ? 0.35 + azar() * 0.4 : 0.55)}"/>`;
      lat += alto + 0.02 + azar() * 0.09;
    }
    const sombra = CY + r * 0.55;
    return k.defs(
      k.radial("cielo", [[0, k.mezcla(p.fondo, p.fondo2, 0.55)], [0.45, k.mezcla(p.fondo, p.fondo2, 0.22)], [1, p.fondo]], { cx: CX, cy: CY - 80, r: 300, puntos: true }),
      k.radial("aire", [[0, claro, 0], [0.655, claro, 0], [0.667, claro, 0.95], [0.7, k.mezcla(claro, p.fondo2, 0.4), 0.55], [0.8, p.fondo2, 0.3], [1, p.fondo2, 0]], { cx: CX, cy: CY, r: r * 1.5, puntos: true }),
      // La luz viene de detrás y de arriba: el día es una media luna y el resto, noche.
      k.radial("noche", [[0, p.fondo, 0.97], [0.66 - luz * 0.06, p.fondo, 0.94], [0.8 - luz * 0.05, p.fondo, 0.6], [0.94 - luz * 0.04, p.fondo, 0.08], [1, p.fondo, 0]], { cx: CX, cy: sombra, r: r * 1.55, puntos: true }),
      k.radial("canto", [[0, "#ffffff", 0], [0.9, claro, 0], [0.975, claro, 0.6], [1, "#ffffff", 1]], { cx: CX, cy: CY, r, puntos: true }),
      k.lineal("alba", [[0, "#ffffff", 1], [0.2 + luz * 0.15, "#ffffff", 0.5], [0.5 + luz * 0.3, "#ffffff", 0.12], [1, "#ffffff", 0]], { x1: 0, y1: CY - r, x2: 0, y2: CY + r, puntos: true }),
      k.mascara("dia", `<rect width="358" height="448" fill="${k.url("alba")}"/>`),
      k.recorte("esfera", `<circle cx="${CX}" cy="${CY}" r="${r}"/>`),
      k.radial("destello", [[0, "#ffffff", 1], [0.1, p.acento2, 0.8], [0.35, p.acento, 0.3], [1, p.acento, 0]]),
      k.lineal("tierra", [[0, p.fondo, 0], [1, p.fondo, 0.85]], { x1: 0, y1: 330, x2: 0, y2: 420, puntos: true }),
    )
      + k.lleno(k.url("cielo")) + estrellas
      + `<g mask="${k.url("dia")}"><circle cx="${CX}" cy="${CY}" r="${r * 1.5}" fill="${k.url("aire")}"/></g>`
      + `<g clip-path="${k.url("esfera")}"><circle cx="${CX}" cy="${CY}" r="${r}" fill="${k.mezcla(p.fondo2, p.acento2, 0.12)}"/>${franjas}<circle cx="${CX}" cy="${CY}" r="${r}" fill="${k.url("noche")}"/></g>`
      + `<g mask="${k.url("dia")}"><circle cx="${CX}" cy="${CY}" r="${r}" fill="${k.url("canto")}"/></g>`
      + `<ellipse cx="${CX}" cy="${CY - r}" rx="${k.n(60 + luz * 90)}" ry="${k.n(2.5 + luz * 4)}" fill="${k.url("destello")}"/><circle cx="${CX}" cy="${CY - r + 1}" r="${k.n(9 + luz * 24)}" fill="${k.url("destello")}" opacity="${k.n(0.55 + luz * 0.4)}"/>`
      + `<rect y="330" width="358" height="118" fill="${k.url("tierra")}"/>`
      + k.cabecera({ fuente: "ancha", tam: 11.5 });
  },

  frente(v, k) {
    const { p } = k, parte = camino(v), g = grados(parte), R = ORBITA;
    // La pista: una corona graduada, grado a grado, como la esfera de un instrumento.
    const muesca = (cada, r0, r1) => { let d = ""; for (let a = -80; a <= 80; a += cada) { const [x0, y0] = k.enCirculo(CX, CY, r0, a), [x1, y1] = k.enCirculo(CX, CY, r1, a); d += `M${x0} ${y0}L${x1} ${y1}`; } return d; };
    const aro = (r, a, grueso = 0.6) => `<circle cx="${CX}" cy="${CY}" r="${r}" fill="none" stroke="${p.tinta}" stroke-width="${grueso}" opacity="${a}"/>`;
    const trozos = Math.max(1, Math.round((g + ABRE) / 1.6));
    const estela = Array.from({ length: trozos }, (_, i) => {
      const t = (i + 1) / trozos, a = -ABRE + ((g + ABRE) * i) / trozos, b = -ABRE + ((g + ABRE) * (i + 1)) / trozos;
      return `<path d="${k.arco(CX, CY, R, a, b + 0.25)}" fill="none" stroke="${k.mezcla(p.acento, p.acento2, t * t)}" stroke-width="3.4" opacity="${k.n(0.3 + 0.7 * t)}"/>`;
    }).join("");
    const [hx, hy] = k.enCirculo(CX, CY, R, g);
    const lunas = (v.marcas || [{ parte: 1, hecho: parte >= 1 }]).map((m, i, todas) => {
      const [x, y] = k.enCirculo(CX, CY, R, grados(m.parte)), r = 7 + (i / Math.max(1, todas.length - 1)) * 4.5;
      return `<circle cx="${x}" cy="${y}" r="${k.n(r + 3.2)}" fill="${k.mezcla(p.fondo, p.fondo2, 0.3)}"/>`
        + (m.hecho
          ? `<circle cx="${x}" cy="${y}" r="${k.n(r * 2.6)}" fill="${k.url("brilla")}" opacity="0.7"/><circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${k.url("llena")}"/>`
          : `<circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${k.url("eclipse")}"/><circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="none" stroke="${k.url("filo")}" stroke-width="1.3"/>`);
    }).join("");
    const tam = k.tam(v.titular, { fuente: "ancha", max: 50, ancho: 172 });
    const falta = v.meta?.falta || v.detalle;
    return k.defs(
      k.radial("brilla", [[0, p.acento2, 0.9], [0.35, p.acento, 0.4], [1, p.acento, 0]]),
      k.radial("llena", [[0, "#ffffff"], [0.45, p.acento2], [0.85, p.acento], [1, k.oscurecer(p.acento, 0.35)]], { cx: 0.42, cy: 0.3, r: 0.72 }),
      k.radial("eclipse", [[0, k.mezcla(p.fondo, p.fondo2, 0.35)], [0.7, k.mezcla(p.fondo, p.fondo2, 0.45)], [1, k.mezcla(p.fondo2, p.acento2, 0.25)]], { cx: 0.5, cy: 0.75, r: 0.75 }),
      k.lineal("filo", [[0, "#ffffff", 1], [0.4, p.acento2, 0.6], [1, p.acento2, 0.18]]),
    )
      + aro(R + 27, 0.1) + aro(R + 58, 0.06) + aro(R + 6.5, 0.28) + aro(R - 6.5, 0.28)
      + `<path d="${muesca(1, R - 6.5, R - 4)}" stroke="${p.tinta}" stroke-width="0.5" opacity="0.4"/><path d="${muesca(5, R + 3, R + 6.5)}" stroke="${p.tinta}" stroke-width="0.8" opacity="0.6"/>`
      + estela + lunas
      + (parte < 1 ? `<circle cx="${hx}" cy="${hy}" r="13" fill="${k.url("brilla")}"/><circle cx="${hx}" cy="${hy}" r="3.6" fill="#ffffff"/>` : "")
      + k.texto(v.etiqueta, { x: CX, y: 103, tam: 9, fuente: "mono", color: p.suave, espaciado: 2, ancla: "medio", ancho: 130 })
      + k.texto(v.titular, { x: CX, y: 147, tam, fuente: "ancha", color: p.tinta, ancla: "medio" })
      + k.texto(falta, { x: CX, y: 164, tam: 11, fuente: "sans", color: p.tinta, ancla: "medio", ancho: 190 });
  },
};
