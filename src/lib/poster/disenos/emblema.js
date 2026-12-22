// EMBLEMA — un escudo art déco estampado en papel grueso, como la caja de un buen chocolate.
// Los rayos son el camino hasta el nivel siguiente: los andados llevan lámina de metal y los
// que faltan están solo gofrados en el papel. La lámina la pone el nivel: el primero va en
// seco (papel sobre papel), que es como se estampa lo sobrio.

const LAMINAS = {
  bronce: ["#5a2c16", "#c07a4c", "#ffd9ba"],
  plata: ["#565d68", "#bcc4cf", "#ffffff"],
  oro: ["#6e4710", "#dcaa48", "#fff2c2"],
  platino: ["#5f7480", "#d3e2e8", "#ffffff"],
};
// Si el nivel se llama Bronce, Plata, Oro… manda el nombre; si no, el sitio que ocupa.
const POR_NOMBRE = [[/bronce|cobre/i, "bronce"], [/plata|silver/i, "plata"], [/\boro\b|gold/i, "oro"], [/platino|diamante|titanio/i, "platino"]];
const deNombre = (x) => POR_NOMBRE.find(([re]) => re.test(x))?.[1];
function material({ indice, total, nombre, nombres }) {
  const suyo = ({ 2: ["seco", "oro"], 3: ["seco", "plata", "oro"], 4: ["seco", "bronce", "plata", "oro"] }[total] || ["seco", "oro"])[indice] || "oro";
  return deNombre(nombre) || (nombres.some((x) => deNombre(x) === suyo) ? "platino" : suyo);
}
/** La lámina de ese nivel: [sombra, color, brillo]. En seco sale del propio papel. */
const laminaDe = (v, k) => LAMINAS[material(v.nivel)] || [k.oscurecer(k.p.fondo, 0.35), k.mezcla(k.p.fondo2, k.p.suave, 0.42), k.mezcla(k.p.fondo2, k.p.tinta, 0.78)];
/** Un brillo de 0 a 1 en ese tono: de la sombra al color y del color al brillo. */
const tonoDe = (k, [a, b, c], t) => (t < 0.5 ? k.mezcla(a, b, Math.max(0, t) * 2) : k.mezcla(b, c, Math.min(1, t) * 2 - 1));

const CX = 179, CY = 109, RAYOS = 27, PASO = 196 / RAYOS;
const rad = (g) => (g * Math.PI) / 180;
// Lo que mide cada rayo, del centro hacia los lados: un escalón arriba y dos alas.
const LARGOS = [57, 57, 57, 53, 54, 57, 62, 70, 82, 100, 127, 143, 137, 129];

export default {
  id: "emblema",
  nombre: "Emblema",
  idea: "Un escudo déco estampado: los rayos se doran al avanzar",
  tipos: ["niveles"],
  necesita: ["nivel", "titular"],
  tono: "oscura",
  paleta: "jade",
  paletas: {
    jade: { nombre: "Jade", fondo: "#06251f", fondo2: "#12463b", tinta: "#fbf6e6", suave: "#b3cbbf", acento: "#dcaa48", acento2: "#fff2c2" },
    marino: { nombre: "Marino", fondo: "#0a1530", fondo2: "#1d305c", tinta: "#f8f6ee", suave: "#b2bdd6", acento: "#dcaa48", acento2: "#fff2c2" },
    caoba: { nombre: "Caoba", fondo: "#2a0d0c", fondo2: "#56211c", tinta: "#fff4e8", suave: "#ddb9ac", acento: "#dcaa48", acento2: "#fff2c2" },
  },

  claveFondo: (v) => material(v.nivel),

  fondo(v, k) {
    const { p } = k, lamina = laminaDe(v, k), al = k.azar("papel");
    // Los mismos rayos, gofrados en el papel de lado a lado de la tarjeta.
    const lejos = (g) => k.enCirculo(CX, CY, 460, g);
    const rayos = Array.from({ length: 45 }, (_, i) => {
      const g = i * 8, [a, b] = lejos(g - 2.6), [c, d] = lejos(g), [e, f] = lejos(g + 2.6), luz = Math.cos(rad(g - 45));
      return `<path d="M${CX} ${CY}L${a} ${b}L${c} ${d}Z" fill="${luz > 0 ? "#fff" : "#000"}" fill-opacity="${k.n(0.012 + Math.abs(luz) * 0.026)}"/><path d="M${CX} ${CY}L${c} ${d}L${e} ${f}Z" fill="${luz > 0 ? "#000" : "#fff"}" fill-opacity="${k.n(0.02 + Math.abs(luz) * 0.05)}"/>`;
    }).join("");
    const fibras = Array.from({ length: 260 }, () => `M${k.n(al() * 358)} ${k.n(al() * 448)}l${k.n(al() * 5 - 2.5)} ${k.n(al() * 5 - 2.5)}`);
    // El marco del QR, con las esquinas en escalón.
    const marco = (d, e) => { const x0 = k.QR.x0 - d, x1 = k.QR.x1 + d, y0 = k.QR.y0 - d + 1, y1 = k.QR.y1 + d; return `M${x0 + e} ${y0}H${x1 - e}V${y0 + e}H${x1}V${y1}H${x0}V${y0 + e}H${x0 + e}Z`; };
    return k.defs(
      k.radial("papel", [[0, p.fondo2], [0.45, k.mezcla(p.fondo2, p.fondo, 0.55)], [1, p.fondo]], { cx: CX, cy: CY, r: 300, puntos: true }),
      k.lineal("oro", [[0, lamina[1]], [0.3, lamina[2]], [0.55, lamina[1]], [1, tonoDe(k, lamina, 0.3)]], { x1: 90, y1: 200, x2: 270, y2: 360, puntos: true }),
    )
      + k.lleno(k.url("papel")) + rayos
      + `<path d="${fibras.slice(0, 130).join("")}" stroke="#fff" stroke-width="0.5" stroke-opacity="0.06"/><path d="${fibras.slice(130).join("")}" stroke="#000" stroke-width="0.5" stroke-opacity="0.14"/>`
      + `<path d="${marco(9.5, 8)}" fill="none" stroke="#000" stroke-width="1.6" stroke-opacity="0.35" transform="translate(0.8 1)"/><path d="${marco(9.5, 8)}" fill="none" stroke="${k.url("oro")}" stroke-width="1.6"/><path d="${marco(5.8, 6)}" fill="none" stroke="${k.url("oro")}" stroke-width="0.6"/>`
      + k.cabecera({ fuente: "estrecha", tam: 17, mayusculas: true, espaciado: 1.4 });
  },

  frente(v, k) {
    const { p } = k, lamina = laminaDe(v, k), { indice, total } = v.nivel, andado = v.progreso ?? 1;
    const poli = (...pts) => `M${pts.map(([x, y]) => `${x} ${y}`).join("L")}Z`;
    // Cada rayo son dos planos a dos aguas: uno mira a la luz y el otro no.
    const rayos = Array.from({ length: RAYOS }, (_, i) => {
      const lejos = LARGOS[Math.abs(i - 13)], g = (i - 13) * PASO, en = (r, d) => k.enCirculo(CX, CY, r, g + d), m = PASO * 0.4;
      const izq = poli(en(41, -m), en(lejos, -m), en(lejos + 2, 0), en(41, 0)), der = poli(en(41, 0), en(lejos + 2, 0), en(lejos, m), en(41, m));
      if ((i + 0.5) / RAYOS > andado) return `<path d="${izq}" fill="${k.mezcla(p.fondo, p.fondo2, 0.8)}"/><path d="${der}" fill="${k.oscurecer(p.fondo, 0.3)}"/><path d="${poli(en(41, -m), en(lejos, -m), en(lejos + 2, 0), en(lejos, m), en(41, m))}" fill="none" stroke="${k.mezcla(p.fondo2, p.suave, 0.3)}" stroke-width="0.5"/>`;
      const vira = (Math.cos(rad(g * 3.4 + 40)) + 1) / 2, claro = tonoDe(k, lamina, 0.55 + vira * 0.43), oscuro = tonoDe(k, lamina, 0.2 + vira * 0.28), mira = g > -45;
      return `<path d="${izq}" fill="${mira ? claro : oscuro}"/><path d="${der}" fill="${mira ? oscuro : claro}"/>`;
    }).join("");
    const aro = (r, w) => Array.from({ length: 72 }, (_, i) => `<path d="${k.gajo(CX, CY, r - w, r, i * 5 - 0.3, i * 5 + 5.4)}" fill="${tonoDe(k, lamina, 0.32 + 0.6 * ((Math.cos(rad(i * 15 + 60)) + 1) / 2))}"/>`).join("");
    const marca = [[1.1, 1.4, lamina[0]], [-0.8, -0.9, lamina[2]], [0, 0, tonoDe(k, lamina, 0.6)]].map(([dx, dy, color]) => k.marca({ cx: CX + dx, cy: CY + dy, lado: 58, color })).join("");
    const nombre = v.titular.toUpperCase(), y = 172, tam = k.tam(nombre, { fuente: "estrecha", max: 25, ancho: 210, espaciado: 5 }), ancho = k.ancho(nombre, { fuente: "estrecha", tam, espaciado: 5 });
    // A los lados del nombre, una raya por nivel: con lámina las ganadas.
    const medio = y - k.alto({ fuente: "estrecha", tam }) / 2, hueco = CX - ancho / 2 - 12;
    const rayas = Array.from({ length: total }, (_, i) => {
      const yy = medio + (total - 1) * 2.6 - i * 5.2, largo = Math.max(10, (hueco - 36) * (1 - i * 0.2)), c = i <= indice ? tonoDe(k, lamina, 0.62) : k.mezcla(p.fondo2, p.suave, 0.28);
      return `<path d="M${k.n(hueco)} ${k.n(yy)}h${k.n(-largo)}M${k.n(358 - hueco)} ${k.n(yy)}h${k.n(largo)}" stroke="${c}" stroke-width="${i <= indice ? 1.8 : 0.8}"/>`;
    }).join("");
    return k.defs(k.sombra("cae", { dy: 2, r: 2.2, a: 0.5 }))
      + `<g filter="${k.url("cae")}">${rayos}</g>`
      + `<circle cx="${CX}" cy="${CY}" r="38" fill="${p.fondo}"/>` + aro(38, 4) + aro(31.8, 1) + marca + rayas
      + k.texto(nombre, { x: CX, y, tam, fuente: "estrecha", color: p.tinta, ancla: "medio", espaciado: 5 })
      + k.texto(v.detalle, { x: CX, y: 189.5, tam: 11.5, color: p.suave, ancla: "medio", ancho: 280 });
  },
};
