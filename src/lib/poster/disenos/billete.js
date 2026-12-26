// BILLETE — la tarjeta impresa como un billete: papel, dos tintas que se funden (la impresión en
// iris), encajes de guilloche calculados y la cifra grabada a línea. A los lados del código, dos
// medallones con el dibujo de la tienda, tramado como un retrato.
const CX = 179, CY = 127;

// Un encaje: varias curvas que se cruzan entre dos límites. `f(t)` da el centro y el ancho de la
// trenza en cada ángulo; las fases repartidas son las que tejen.
function encaje(k, { cx, cy, r, amp, ondas, fases, ax = 1, ay = 1, lobulos = 0, hondo = 0, pasos = 300 }) {
  let d = "";
  for (let i = 0; i < fases; i++) {
    const fase = (i / fases) * Math.PI * 2;
    for (let j = 0; j <= pasos; j++) {
      const a = (j / pasos) * Math.PI * 2, base = r + hondo * Math.cos(lobulos * a);
      const q = base + amp * Math.sin(ondas * a + fase);
      d += `${j ? "L" : "M"}${(cx + q * ax * Math.cos(a)).toFixed(1)} ${(cy + q * ay * Math.sin(a)).toFixed(1)}`;
    }
  }
  return d;
}

export default {
  id: "billete",
  nombre: "Billete",
  idea: "El billete de tu tienda, con grabado fino",
  tipos: ["saldo", "cashback"],
  necesita: ["titular"],
  tono: "clara",
  paleta: "musgo",
  paletas: {
    musgo: { nombre: "Musgo", fondo: "#eff0e1", fondo2: "#d9e2cb", tinta: "#12291f", suave: "#46594c", acento: "#1f6249", acento2: "#b9672f" },
    indigo: { nombre: "Índigo", fondo: "#f1f0ec", fondo2: "#d8dcec", tinta: "#151a38", suave: "#4b5170", acento: "#2e3f94", acento2: "#c0416b" },
    granate: { nombre: "Granate", fondo: "#f7eee0", fondo2: "#f0d9c4", tinta: "#33100f", suave: "#6f4a40", acento: "#992f2c", acento2: "#1f7276" },
  },

  // El papel no es liso: las etiquetas de Wallet se oscurecen hasta leerse sobre su parte más honda.
  colores(v, k) {
    let suave = k.p.suave;
    for (let i = 0; i < 12 && k.contraste(suave, k.p.fondo2) < 5.4; i++) suave = k.mezcla(suave, k.mezcla(k.p.tinta, "#000000", 0.3), 0.2);
    return { suave };
  },

  fondo(v, k) {
    const { p } = k;
    // El fondo de seguridad: líneas que ondulan todas a la vez y hacen aguas.
    let ondas = "";
    for (let y = -14; y < 466; y += 4.3) {
      for (let x = 12; x <= 348; x += 8) ondas += `${x > 12 ? "L" : "M"}${x} ${(y + 6 * Math.sin(x * 0.031 + y * 0.017) + 3.2 * Math.sin(x * 0.066 - y * 0.031)).toFixed(1)}`;
    }
    const linea = (d, tinta, grosor, a) => `<path d="${d}" fill="none" stroke="${tinta}" stroke-width="${grosor}" stroke-opacity="${a}" stroke-linejoin="round"/>`;
    const medallones = [64, 293.5].map((cx) => {
      const cy = 281;
      return `<circle cx="${cx}" cy="${cy}" r="44" fill="${p.fondo}"/>`
        + linea(encaje(k, { cx, cy, r: 36, amp: 6.5, ondas: 18, fases: 6, pasos: 260 }), k.url("iris"), 0.5, 1)
        + linea(encaje(k, { cx, cy, r: 28.5, amp: 2.2, ondas: 30, fases: 2, pasos: 260 }), k.url("iris"), 0.5, 1)
        + `<circle cx="${cx}" cy="${cy}" r="25.5" fill="${p.fondo}" stroke="${p.acento}" stroke-width="0.9"/>`;
    }).join("");
    let trama = "";
    for (let y = 255; y < 308; y += 1.55) trama += `M30 ${k.n(y)}H100M260 ${k.n(y)}H328`;
    return k.defs(
      k.lineal("papel", [[0, p.fondo], [0.5, k.mezcla(p.fondo, p.fondo2, 0.5)], [1, p.fondo2]]),
      k.lineal("iris", [[0, p.acento], [0.32, p.acento], [0.5, p.acento2], [0.68, p.acento], [1, p.acento]], { x1: 20, y1: 0, x2: 338, y2: 0, puntos: true }),
      k.mascara("retratos", [64, 293.5].map((cx) => k.marca({ cx, cy: 281, lado: 54, color: "#ffffff" })).join("")),
    )
      + k.lleno(k.url("papel"))
      + linea(ondas, k.url("iris"), 0.5, 0.32)
      + linea(encaje(k, { cx: CX, cy: CY, r: 128, amp: 22, ondas: 26, fases: 8, ax: 1.22, ay: 0.56, lobulos: 12, hondo: 5, pasos: 420 }), k.url("iris"), 0.45, 0.75)
      + linea(encaje(k, { cx: CX, cy: CY, r: 92, amp: 15, ondas: 22, fases: 6, ax: 1.22, ay: 0.56, lobulos: 12, hondo: 4, pasos: 420 }), k.url("iris"), 0.4, 0.5)
      + medallones
      + `<g mask="${k.url("retratos")}"><path d="${trama}" stroke="${p.acento}" stroke-width="1.05"/></g>`
      + k.cabecera({ fuente: "serif", tam: 18, colorMarca: k.contraste(p.acento, p.fondo) > 3 ? p.acento : p.tinta });
  },

  frente(v, k) {
    const { p } = k, vacia = v.estado === "nueva";
    const corta = (v.unidad || "").length <= 2, u = corta ? 0.5 : 0.26;
    const mide = (t) => k.ancho(v.titular, { fuente: "serif", tam: t }) + (v.unidad ? t * 0.08 + k.ancho(v.unidad, { fuente: "serif", tam: t * u }) : 0);
    const tam = Math.min(106, 272 / mide(1)), alto = k.alto({ fuente: "serif", tam }), base = CY - 2 + alto / 2;
    const x0 = CX - mide(tam) / 2, xU = x0 + k.ancho(v.titular, { fuente: "serif", tam }) + tam * 0.08;
    // La letra entera, movida (dx, dy) y con el trazo que toque (en unidades de la fuente).
    const letra = (color, { dx = 0, dy = 0, trazo = null, grosor = 0 } = {}) => {
      const t = (texto, x, y, cuerpo) => k.texto(texto, { x: x + dx, y: y + dy, tam: cuerpo, fuente: "serif", color, extra: trazo ? `stroke="${trazo}" stroke-width="${k.n((grosor * 1000) / cuerpo)}" stroke-linejoin="round"` : "" });
      return t(v.titular, x0, base, tam) + (v.unidad ? t(v.unidad, xU, corta ? base - alto + k.alto({ fuente: "serif", tam: tam * u }) : base, tam * u) : "");
    };
    let raya = "", hueco = "";
    for (let i = 0; i < 130; i++) raya += `M${k.n(-60 + i * 3.1)} 210L${k.n(60 + i * 3.1)} 50`;
    // El tramado de dentro: líneas claras cada vez más gruesas hacia abajo, como un buril.
    for (let y = base - alto * 0.62; y < base + 14; y += 2.1) { const g = Math.min(1.15, 0.12 + ((y - base + alto * 0.62) / alto) * 1.1); hueco += `<path d="M20 ${k.n(y)}H338" stroke="${p.fondo}" stroke-width="${k.n(g)}"/>`; }
    // Lo pequeño lleva papel alrededor: encima del encaje no se leería.
    const leer = (t, o) => k.texto(t, { ...o, color: p.fondo, extra: `stroke="${p.fondo}" stroke-width="${k.n((9 * (o.fuente === "serif" ? 1000 : 2048)) / o.tam)}" stroke-linejoin="round"` }) + k.texto(t, o);
    return k.defs(k.mascara("sombra", letra("#ffffff", { dx: 3.4, dy: 3 })), k.mascara("cuerpo", letra("#ffffff")))
      + letra(p.fondo, { trazo: p.fondo, grosor: 9 })
      + (vacia ? "" : `<path d="${raya}" stroke="${p.acento}" stroke-width="0.85" mask="${k.url("sombra")}"/>` + letra(p.fondo, { trazo: p.fondo, grosor: 2.6 }))
      + (vacia ? letra(p.fondo, { trazo: p.tinta, grosor: 1.2 }) : letra(p.tinta) + `<g mask="${k.url("cuerpo")}" opacity="0.85">${hueco}</g>`)
      + leer(v.etiqueta, { x: CX, y: 68, tam: 9.5, fuente: "sansGruesa", color: p.tinta, ancla: "medio", espaciado: 2.4 })
      + leer(v.meta?.falta || v.detalle, { x: CX, y: 197, tam: k.tam(v.meta?.falta || v.detalle, { fuente: "serif", max: 14.5, ancho: 260 }), fuente: "serif", color: p.tinta, ancla: "medio" });
  },
};
