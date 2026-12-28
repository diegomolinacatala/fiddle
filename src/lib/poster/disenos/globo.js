import { defsPelota, defsPala, pala, pelota } from "../padel";

// GLOBO — un cartel de los de antes: el atardecer en la costa y un globo que cruza el cielo. La pelota avanza un
// trozo por partido y donde cae está el premio. El sol es otra pelota.
const punto = (t) => { const x = 58 + 254 * t; return [x, 181 - 100 * (1 - ((x - 196) / 138) ** 2) + (t > 0.55 ? (t - 0.55) * 22 : 0)]; };

export default {
  id: "globo",
  nombre: "Globo",
  idea: "Un cartel antiguo: el globo cruza el atardecer y cae en el premio",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas", "piezas", "titular"],
  tono: "clara",
  paleta: "costa",
  paletas: {
    costa: { nombre: "Costa", fondo: "#fbe3b8", fondo2: "#f58a4b", tinta: "#13294f", suave: "#3f527a", acento: "#e4502f", acento2: "#1f63b8" },
    azahar: { nombre: "Azahar", fondo: "#f6f0d2", fondo2: "#9bcf9a", tinta: "#143a2c", suave: "#42644f", acento: "#f07a1c", acento2: "#1b7a5c" },
    chicle: { nombre: "Chicle", fondo: "#ffe0de", fondo2: "#ff8fae", tinta: "#3c1246", suave: "#6d4175", acento: "#e23a78", acento2: "#5a3bb0" },
  },

  fondo(v, k) {
    const { p } = k, sol = [238, 150], cielo = [0, 0.16, 0.34, 0.55, 0.8].map((t) => k.mezcla(p.fondo, p.fondo2, t));
    const aros = [176, 142, 110, 82].map((r, i) => `<circle cx="${sol[0]}" cy="${sol[1]}" r="${r}" fill="${cielo[i + 1]}"/>`).join("");
    const rayasMar = Array.from({ length: 11 }, (_, i) => `<path d="M${sol[0] - 48 + i * 3 + (i % 3) * 6} ${224 + i * 7.5}H${sol[0] + 48 - i * 2.4 + (i % 2) * 9}" stroke="${p.fondo}" stroke-width="2.600" stroke-linecap="round" opacity="${k.n(0.85 - i * 0.05)}"/>`).join("");
    const palmera = (x, y, e, g) => `<g transform="translate(${x} ${y}) scale(${e}) rotate(${g})" fill="${p.tinta}"><path d="M-4 0C-3 -40 2 -80 12 -112L18 -110C10 -78 6 -40 7 0Z"/>${[-165, -140, -105, -70, -38, -12, 18].map((r) => `<path transform="translate(15 -112) rotate(${r})" d="M0 0C18 -13 42 -12 58 6C42 0 36 0 30 4C24 -1 16 0 0 0Z"/>`).join("")}</g>`;
    return k.defs(`<filter id="${k.id("grano")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.1  0 0 0 0 0  1.5 0 0 0 -0.7"/></filter>`, k.recorte("sobremar", `<rect width="358" height="214"/>`))
      + k.lleno(cielo[0]) + `<g clip-path="${k.url("sobremar")}">${aros}<circle cx="${sol[0]}" cy="${sol[1]}" r="57" fill="${p.acento}"/><path d="M${sol[0] - 42} ${sol[1] - 39}C${sol[0] - 12} ${sol[1] - 18} ${sol[0] - 12} ${sol[1] + 24} ${sol[0] - 40} ${sol[1] + 41}M${sol[0] + 42} ${sol[1] - 39}C${sol[0] + 12} ${sol[1] - 18} ${sol[0] + 12} ${sol[1] + 24} ${sol[0] + 40} ${sol[1] + 41}" fill="none" stroke="${p.fondo}" stroke-width="4"/></g>`
      // El mar y, delante, la pista con su red.
      + `<rect y="213" width="358" height="130" fill="${p.acento2}"/>${rayasMar}`
      + `<path d="M0 302H358V448H0Z" fill="${p.fondo}"/><path d="M0 302H358V308H0Z" fill="${p.acento}"/>`
      + `<g stroke="${p.tinta}" stroke-width="1" opacity="0.55">${Array.from({ length: 33 }, (_, i) => `<path d="M${14 + i * 10.5} 262V302"/>`).join("")}${Array.from({ length: 5 }, (_, i) => `<path d="M0 ${267 + i * 8}H358"/>`).join("")}</g><rect y="257" width="358" height="6" fill="#fff"/><rect y="263" width="358" height="1" fill="${p.tinta}" opacity="0.4"/>`
      + palmera(296, 304, 0.72, 5)
      + `<rect width="358" height="448" filter="${k.url("grano")}" opacity="0.2"/>`
      + k.cabecera({ dibujo: "pala", fuente: "estrecha", tam: 19, mayusculas: true, espaciado: 0.6, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, [c] = v.cartillas, { llenas, total } = v.piezas, en = llenas / total;
    const paso = (t0, t1) => Array.from({ length: 41 }, (_, i) => punto(t0 + ((t1 - t0) * i) / 40)).map(([x, y], i) => `${i ? "L" : "M"}${k.n(x)} ${k.n(y)}`).join("");
    const [bx, by] = punto(en), [fx, fy] = punto(1), listo = llenas >= total, r = 13;
    const botes = Array.from({ length: total - 1 }, (_, i) => { const [x, y] = punto((i + 1) / total); return i + 1 <= llenas ? `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${total > 14 ? 2.6 : 4.2}" fill="${p.tinta}"/>` : `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${total > 14 ? 2.4 : 4}" fill="${p.fondo}" stroke="${p.tinta}" stroke-width="1.500"/>`; }).join("");
    return k.defs(...defsPelota(k), ...defsPala(k, { cara: p.acento2, canto: p.tinta }))
      + `<path d="${paso(0, 1)}" fill="none" stroke="${p.tinta}" stroke-width="1.600" stroke-dasharray="1 5" stroke-linecap="round"/>${en ? `<path d="${paso(0, en)}" fill="none" stroke="${p.tinta}" stroke-width="2.800" stroke-linecap="round"/>` : ""}${botes}`
      + pala(k, { x: 51, y: 212, escala: 0.29, giro: 28, acento: p.acento })
      + `<circle cx="${k.n(fx - 5)}" cy="${k.n(fy - 4)}" r="19" fill="${listo ? p.acento : p.fondo}" stroke="${p.tinta}" stroke-width="2"/>` + k.dibujo({ cx: fx - 5, cy: fy - 4, ancho: 22, alto: 22, color: listo ? "#ffffff" : p.tinta, marca: c.marca })
      + (listo ? "" : `<circle cx="${k.n(bx + 1.5)}" cy="${k.n(by + 2.5)}" r="${r}" fill="${p.tinta}" opacity="0.28"/>${pelota(k, { x: bx, y: by, r, giro: 20 + en * 220 })}`)
      + k.texto(v.titular, { x: 35, y: 110, tam: k.tam(v.titular, { fuente: "estrechaCursiva", max: 72, ancho: 62 }), fuente: "estrechaCursiva", color: p.tinta })
      + k.texto(v.unidad, { x: 37, y: 129, tam: 17, fuente: "estrechaCursiva", color: p.acento })
      + k.texto(v.detalle, { x: 322, y: 63, tam: 14.5, fuente: "estrecha", color: p.tinta, ancla: "fin", ancho: 190 });
  },
};
