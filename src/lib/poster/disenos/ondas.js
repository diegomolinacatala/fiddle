// ONDAS — un mar de noche grabado línea a línea, como un billete: el relieve es solo el grosor del
// trazo. Con poco camino hecho está en calma; según avanza, se levanta. Con el premio, sale la luna.
const HORIZONTE = 128;

export default {
  id: "ondas",
  nombre: "Ondas",
  idea: "Un mar de líneas que se levanta con tu progreso",
  tipos: ["puntos", "saldo", "cashback", "niveles", "bono", "socio", "racha", "coleccion"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "marea",
  paletas: {
    marea: { nombre: "Marea", fondo: "#04111f", fondo2: "#0b3350", tinta: "#f2fbff", suave: "#9fc0d1", acento: "#35c4d7", acento2: "#d8fff4" },
    ocaso: { nombre: "Ocaso", fondo: "#160a1f", fondo2: "#47204f", tinta: "#fff3ee", suave: "#d0abc0", acento: "#ff6f61", acento2: "#ffd9a0" },
    grafito: { nombre: "Grafito", fondo: "#0d0e10", fondo2: "#2b2e33", tinta: "#ffffff", suave: "#b0b5bc", acento: "#aeb6c0", acento2: "#ffffff" },
  },

  // Ocho alturas de mar: bastan para notar el avance y el fondo se guarda igual.
  claveFondo: (v) => `${marea(v)}-${v.estado === "premio"}`,

  fondo(v, k) {
    const { p, n } = k, fuerza = marea(v) / 8, luna = v.estado === "premio", LINEAS = 56, plata = k.luz(p.acento2) < 0.6 ? k.aclarar(p.acento2, 0.6) : p.acento2;
    const ola = (x, z) => 0.7 * (Math.exp(Math.sin(x * 0.017 + z * 1.5 + 0.6)) - 1.15) + 0.38 * Math.sin(x * 0.034 - z * 1.9 + 1.4) + 0.1 * Math.sin(x * 0.071 + z * 3.1);
    // Las últimas diez quedarían bajo el panel: no se dibujan.
    const lineas = Array.from({ length: LINEAS - 10 }, (_, i) => {
      const t = (i + 0.6) / LINEAS, cerca = t ** 1.75, y0 = HORIZONTE + 340 * cerca, escala = 0.22 + 1.5 * cerca, alto = (1.2 + 30 * fuerza * (0.12 + t * 1.15)) * (1 - 0.35 * t);
      const xs = Array.from({ length: 65 }, (_, j) => 10 + j * 5.3), h = (x) => y0 - alto * ola((x - 178) / escala + 900, z);
      const z = i * 0.19;
      const pts = xs.map((x) => [x, h(x)]);
      // Grabado: la línea engorda en la cara que mira a la luz y se queda en un hilo al otro lado.
      const grosor = xs.map((x) => { const cuesta = (h(x + 1.5) - h(x - 1.5)) / 3; return (0.35 + 1.5 * cerca ** 0.6) * Math.max(0.22, Math.min(1.9, 0.62 + cuesta * 1.5)); });
      const color = t < 0.4 ? k.mezcla(p.acento2, p.acento, t / 0.4) : k.mezcla(p.acento, p.fondo2, Math.min(1, (t - 0.4) / 0.42));
      const trazo = `${k.curva(pts.map(([x, y], j) => [x, y - grosor[j] / 2]))} ${k.curva(pts.map(([x, y], j) => [x, y + grosor[j] / 2]).reverse()).replace("M", "L")} Z`;
      return `<path d="${k.curva(pts)} V470 H10 Z" fill="${k.mezcla(p.fondo2, p.fondo, Math.min(1, 0.35 + t * 0.9))}"/>`
        + `<path d="${trazo}" fill="${color}"/>${luna ? `<path d="${trazo}" fill="${k.url("estela")}" opacity="${n(1 - t * 0.85)}"/>` : ""}`;
    }).join("");
    return k.defs(
      k.radial("cielo", [[0, k.mezcla(p.fondo2, p.acento, 0.35), 1], [0.45, p.fondo2, 0.8], [1, p.fondo2, 0]], { cx: 179, cy: HORIZONTE + 6, r: 210, puntos: true }),
      k.lineal("estela", [[0, plata, 0], [0.5, plata, 1], [1, plata, 0]], { x1: 218, y1: 0, x2: 338, y2: 0, puntos: true }),
      k.radial("halo", [[0, k.mezcla(p.acento, p.acento2, 0.45), 0.5], [0.4, p.acento, 0.2], [1, p.acento, 0]], { cx: 278, cy: HORIZONTE - 11, r: 110, puntos: true }),
      k.lineal("hondo", [[0, p.fondo, 0], [1, p.fondo, 0.85]], { x1: 0, y1: 240, x2: 0, y2: 350, puntos: true }),
    )
      + k.lleno(p.fondo) + k.lleno(k.url("cielo"))
      + (luna ? `${k.lleno(k.url("halo"))}<circle cx="278" cy="${HORIZONTE - 11}" r="29" fill="${plata}"/>` : "")
      + lineas + k.lleno(k.url("hondo"))
      + k.cabecera({ fuente: "mono", tam: 14 });
  },

  frente(v, k) {
    const { p } = k, tam = k.tam(v.titular, { fuente: "mono", max: 58, ancho: 172 }), xu = 34 + k.ancho(v.titular, { fuente: "mono", tam }) + 9;
    // Una unidad larga detrás de una cifra larga no cabe: ya la dice la etiqueta.
    const cabe = v.unidad && xu + k.ancho(v.unidad, { fuente: "mono", tam: 14 }) < 232;
    return k.texto(v.etiqueta, { x: 36, y: 61, tam: 9.5, fuente: "mono", color: p.acento, espaciado: 1.4, ancho: 150 })
      + k.texto(v.titular, { x: 34, y: 110, tam, fuente: "mono", color: p.tinta })
      + (cabe ? k.texto(v.unidad, { x: xu, y: 110, tam: 14, fuente: "mono", color: p.suave }) : "")
      + k.parrafo(v.meta?.falta || v.detalle, { x: 322, y: 61, tam: 9.5, fuente: "mono", color: p.suave, ancla: "fin", ancho: 272 - k.ancho(v.etiqueta, { fuente: "mono", tam: 9.5, espaciado: 1.4 }), max: 2 });
  },
};

/** Lo levantado que está el mar, de 0 a 8. */
function marea(v) { return v.progreso == null ? 5 : Math.round(Math.max(0, Math.min(1, v.progreso)) * 8); }
