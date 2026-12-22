// ESFERA — la esfera de un reloj fino, tan grande que solo se ve su mitad de arriba, con el QR
// en el centro. Los días que quedan son los índices: aplicados y con relieve los que hay, y solo
// impresos los que ya se gastaron, como una reserva de marcha. Las agujas van a las diez y diez,
// que es como se fotografía un reloj, y no se ven cuando la cuota caduca.

const CX = 178.5, CY = 280.5, R = 226, ABRE = 42;
const activo = (v) => v.estado !== "caducada";
/** La paleta de la esfera: parada, la misma sin color. */
const colores = (v, k) => (activo(v) ? k.p : Object.fromEntries(Object.entries(k.p).map(([n, c]) => [n, /^#/.test(c) ? k.mezcla(k.tono(c, { s: 0.05 }), "#8a8d92", n === "fondo" || n === "fondo2" ? 0.22 : 0.1) : c])));

export default {
  id: "esfera",
  nombre: "Esfera",
  idea: "La esfera de un reloj: cada índice es un día que te queda",
  tipos: ["socio"],
  necesita: ["titular"],
  tono: "clara",
  paleta: "marfil",
  paletas: {
    marfil: { nombre: "Marfil", fondo: "#f5f0e4", fondo2: "#d9cfba", tinta: "#1c1a17", suave: "#5f574a", acento: "#1f3f8f", acento2: "#b98a3e" },
    salmon: { nombre: "Salmón", fondo: "#f3cdb6", fondo2: "#d79f82", tinta: "#26140d", suave: "#6b4030", acento: "#2b2f3a", acento2: "#8c3b2a" },
    glaciar: { nombre: "Glaciar", fondo: "#e3edf1", fondo2: "#b1c6cf", tinta: "#10202a", suave: "#43586a", acento: "#0d5c7a", acento2: "#c2683a" },
  },

  colores: (v, k) => { const { fondo, fondo2, tinta, suave } = colores(v, k); return { fondo, fondo2, tinta, suave }; },
  claveFondo: (v) => `${activo(v)}-${v.estado === "nueva"}`,

  fondo(v, k) {
    const p = colores(v, k), on = activo(v) && v.estado !== "nueva", al = k.azar("esfera");
    const gris = (t) => (t > 0.5 ? k.mezcla(p.fondo2, "#ffffff", Math.min(1, t * 2 - 1)) : k.mezcla(k.oscurecer(p.fondo2, 0.6), p.fondo2, Math.max(0, t * 2)));
    const giros = (cuantos, r0, r1, color) => Array.from({ length: cuantos }, (_, i) => { const g = -80 + (i * 160) / cuantos; return `<path d="${k.gajo(CX, CY, r0, r1, g, g + 160 / cuantos + 0.25)}" fill="${color(g)}"/>`; }).join("");
    // El cepillado en sol: la luz se abre en aspas desde el centro, y cada pasada del cepillo
    // queda un pelo más clara o más oscura que la de al lado.
    const aspa = (g, en, ancho) => Math.exp(-(((g - en) / ancho) ** 2));
    const sol = Array.from({ length: 300 }, (_, i) => {
      const g = i * 1.2 - 180, t = 0.95 * aspa(g, -28, 17) + 0.6 * aspa(g, 52, 13) + 0.5 * aspa(g, -96, 16) - 0.55 * aspa(g, 14, 15) - 0.5 * aspa(g, -62, 14) - 0.45 * aspa(g, 88, 18) + (al() - 0.5) * 0.13;
      return `<path d="${k.gajo(CX, CY, 0, R - 11, g, g + 1.3)}" fill="${t > 0 ? "#ffffff" : k.oscurecer(p.fondo2, 0.25)}" fill-opacity="${k.n(Math.min(0.75, Math.abs(t) * (t > 0 ? 0.8 : 0.62)))}"/>`;
    }).join("");
    const pulido = (giro, min, max) => (g) => gris(min + (max - min) * ((Math.cos(((g + giro) * Math.PI) / 38) + 1) / 2));
    // Aguja de pomme: el vástago fino, el aro hueco cerca de la punta y la punta. Azulada al fuego.
    const aguja = (g, largo, r) => {
      const e = (q, d) => { const [x, y] = k.enCirculo(CX, CY, q, g), a = (g * Math.PI) / 180; return `${k.n(x + Math.cos(a) * d)} ${k.n(y + Math.sin(a) * d)}`; }, aro = largo * 0.8;
      const [ax, ay] = k.enCirculo(CX, CY, aro, g), claro = k.mezcla(p.acento, "#ffffff", 0.4), oscuro = k.oscurecer(p.acento, 0.2);
      const mitad = (s, color) => `<path d="M${e(60, 0)}L${e(60, s * 2.6)}L${e(aro - r, s * 1.5)}L${e(aro - r, 0)}ZM${e(aro + r - 0.6, 0)}L${e(aro + r - 0.6, s * 1.9)}L${e(largo, 0)}Z" fill="${color}"/>`;
      return `<g filter="${k.url("aguja")}">${mitad(-1, claro)}${mitad(1, oscuro)}<circle cx="${ax}" cy="${ay}" r="${r}" fill="none" stroke="${oscuro}" stroke-width="2.6"/><circle cx="${ax - 0.4}" cy="${ay - 0.5}" r="${r}" fill="none" stroke="${claro}" stroke-width="1"/></g>`;
    };
    return k.defs(
      k.lineal("caja", [[0, k.mezcla(p.fondo, p.fondo2, 0.25)], [1, k.mezcla(p.fondo, p.fondo2, 0.62)]], { x1: 0, y1: 0, x2: 0, y2: 130, puntos: true }),
      k.radial("borde", [[0, k.oscurecer(p.fondo2, 0.6), 0], [0.93, k.oscurecer(p.fondo2, 0.6), 0], [1, k.oscurecer(p.fondo2, 0.6), 0.4]], { cx: CX, cy: CY + 4, r: R - 7, puntos: true }),
      k.radial("cae", [[0, k.oscurecer(p.fondo2, 0.7), 0], [0.93, k.oscurecer(p.fondo2, 0.7), 0.5], [0.965, k.oscurecer(p.fondo2, 0.7), 0.14], [1, k.oscurecer(p.fondo2, 0.7), 0]], { cx: CX, cy: CY - 1, r: R + 17, puntos: true }), k.sombra("aguja", { dx: 2, dy: 4, r: 2, color: k.oscurecer(p.fondo2, 0.8), a: 0.45 }),
    )
      + k.lleno(k.url("caja")) + k.lleno(k.url("cae")) + `<circle cx="${CX}" cy="${CY}" r="${R}" fill="${p.fondo2}"/>`
      + giros(160, R - 8, R, pulido(10, 0.35, 1.05)) + giros(160, R - 11.5, R - 7.8, pulido(48, 0.1, 0.8))
      + `<circle cx="${CX}" cy="${CY}" r="${R - 11}" fill="${p.fondo}"/>` + sol + `<circle cx="${CX}" cy="${CY}" r="${R - 11}" fill="${k.url("borde")}"/>`
      // Parado no hay agujas: a las seis y media quedan detrás del QR.
      + (on ? aguja(-61, 152, 6.5) + aguja(60, 200, 5.6) : "")
      + k.cabecera({ fuente: "serif", tam: 18, color: p.tinta });
  },

  frente(v, k) {
    const p = colores(v, k), n = v.piezas?.total ?? 0;
    // Con pocos usos (dos cortes al mes) la esfera cuenta los días: dos índices no hacen un reloj.
    const { llenas, total } = n >= 12 || (n && v.progreso == null) ? v.piezas : { llenas: Math.round((v.progreso ?? 0) * 30), total: 30 };
    const paso = Math.min(9, (ABRE * 2) / Math.max(1, total - 1)), desde = (-paso * (total - 1)) / 2;
    const en = (r, g) => k.enCirculo(CX, CY, r, g);
    // Un índice aplicado: su sombra, dos caras y el filo de arriba.
    const indices = Array.from({ length: total }, (_, i) => {
      const g = desde + paso * i, m = Math.min(0.9, paso * 0.19), largo = total < 12 || i % 6 === 0 || i === total - 1 ? 21 : 16;
      if (i >= llenas) { const [x0, y0] = en(208, g), [x1, y1] = en(208 - largo + 6, g); return `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="${p.suave}" stroke-width="0.9" stroke-opacity="0.6"/>`; }
      const cara = (a, b, color) => `<path d="M${en(209, a).join(" ")}L${en(209, b).join(" ")}L${en(209 - largo, b).join(" ")}L${en(209 - largo, a).join(" ")}Z" fill="${color}"/>`;
      return `<g transform="translate(1 1.6)" opacity="0.28">${cara(g - m, g + m, "#000")}</g>${cara(g - m, g, k.mezcla(p.acento, "#ffffff", 0.3))}${cara(g, g + m, k.oscurecer(p.acento, 0.3))}`;
    }).join("");
    const minutos = Array.from({ length: 61 }, (_, i) => { const g = -45 + i * 1.5; return `M${en(213.5, g).join(" ")}L${en(211, g).join(" ")}`; }).join("");
    const pista = `<path d="${minutos}" stroke="${p.suave}" stroke-width="0.5" stroke-opacity="0.7"/><path d="${k.arco(CX, CY, 182, -ABRE - 3, ABRE + 3)}${k.arco(CX, CY, 179.4, -ABRE - 3, ABRE + 3)}" fill="none" stroke="${p.suave}" stroke-width="0.5" stroke-opacity="0.7"/>`;
    // El triángulo que corre por la pista y marca hasta qué día llega la cuota.
    const gHoy = desde + paso * (llenas - 1), cursor = llenas > 0 ? `<path d="M${en(188.5, gHoy).join(" ")}L${en(178.5, gHoy - 1.75).join(" ")}L${en(178.5, gHoy + 1.75).join(" ")}Z" fill="${p.acento2}" stroke="${k.oscurecer(p.acento2, 0.3)}" stroke-width="0.4"/>` : "";
    const marca = [[1, 1.5, k.alfa("#000000", 0.28)], [-0.5, -0.6, k.mezcla(p.acento, "#ffffff", 0.55)], [0, 0, p.acento]].map(([dx, dy, color]) => k.marca({ cx: CX + dx, cy: 125 + dy, lado: 42, color })).join("");
    return pista + indices + cursor + marca
      + k.texto(v.unidad ? `${v.titular} ${v.unidad}` : v.titular, { x: CX, y: 165, tam: 31, fuente: "serif", color: p.tinta, ancla: "medio", ancho: 150 })
      + k.texto(v.meta?.falta && v.detalle.startsWith(v.meta.falta) ? "" : v.meta?.falta || (v.estado === "caducada" ? "Cuota por renovar" : v.estado === "nueva" ? "Se activa en la caja" : ""), { x: CX, y: 180, tam: 12, fuente: "sans", color: p.tinta, ancla: "medio", ancho: 150 })
      + k.texto(v.detalle, { x: CX, y: 196, tam: 10.5, color: p.suave, ancla: "medio", ancho: 180 });
  },
};
