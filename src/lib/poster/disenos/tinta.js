// TINTA — papel de algodón, una tinta y una línea. La cifra va impresa a presión, enorme; la
// línea es el camino hecho. Todo lo demás es papel.
export default {
  id: "tinta",
  nombre: "Tinta",
  idea: "Papel bueno, una sola tinta y tu cifra en grande",
  tipos: ["puntos", "cashback", "saldo", "niveles", "regalo", "bono", "socio", "racha", "coleccion"],
  necesita: ["titular"],
  tono: "clara",
  paleta: "burdeos",
  paletas: {
    burdeos: { nombre: "Burdeos", fondo: "#f4efe6", fondo2: "#e6ddcd", tinta: "#4b0f1c", suave: "#7c5257", acento: "#7a1428", acento2: "#b3475a" },
    marino: { nombre: "Azul noche", fondo: "#eef0ef", fondo2: "#dadfe0", tinta: "#101f3f", suave: "#515d77", acento: "#173068", acento2: "#4f6fb0" },
    musgo: { nombre: "Musgo", fondo: "#f0efe2", fondo2: "#dedcc6", tinta: "#1c2d1d", suave: "#586650", acento: "#2c4a2b", acento2: "#6f8f5d" },
  },

  // Con el premio en la mano, la tarjeta se da la vuelta: el papel pasa a ser la tinta.
  claveFondo: (v) => v.estado === "premio",
  colores(v, k) {
    const c = tintas(v, k);
    return { fondo: c.papel, tinta: c.tinta, suave: c.suave };
  },

  fondo(v, k) {
    const { papel, tinta, luz, sombra } = tintas(v, k), r = k.azar("algodon"), { QR, n } = k;
    // Fibras de algodón: trazos cortos, claros y oscuros, casi invisibles.
    const fibras = (cuantas) => Array.from({ length: cuantas }, () => {
      const x = 14 + r() * 330, y = r() * 448, g = r() * 6.28, l = 1.2 + r() * 4.2, c = (r() - 0.5) * 4;
      return `M${n(x)} ${n(y)} q${n(Math.cos(g) * l * 0.5 - Math.sin(g) * c)} ${n(Math.sin(g) * l * 0.5 + Math.cos(g) * c)} ${n(Math.cos(g) * l)} ${n(Math.sin(g) * l)}`;
    }).join(" "), oscuro = v.estado === "premio";
    // El código va en un rehundido, como una estampa pegada en su hueco.
    const caja = (d, extra) => `<rect x="${QR.x0 - 7 + d}" y="${QR.y0 - 7 + d}" width="${QR.x1 - QR.x0 + 14}" height="${QR.y1 - QR.y0 + 14}" rx="15" ${extra}/>`;
    return k.defs(
      k.radial("aire", [[0, luz, 0.55], [1, luz, 0]], { cx: 90, cy: 40, r: 330, puntos: true }),
      k.lineal("hueco", [[0, sombra, 0.16], [0.12, sombra, 0.05], [1, luz, 0.16]], {}),
      k.difuminar("b", 1.1),
    )
      + k.lleno(papel) + k.lleno(k.url("aire"))
      + `<g fill="none" stroke-width="0.45" stroke-linecap="round"><path d="${fibras(480)}" stroke="${sombra}" opacity="${oscuro ? 0.12 : 0.075}"/><path d="${fibras(520)}" stroke="${luz}" opacity="${oscuro ? 0.25 : 0.45}"/></g>`
      + `<g filter="${k.url("b")}">${caja(1.1, `fill="none" stroke="${luz}" stroke-width="1.6"`)}${caja(-0.7, `fill="none" stroke="${sombra}" stroke-width="1.4" opacity="0.4"`)}</g>${caja(0, `fill="${k.url("hueco")}"`)}`
      + k.cabecera({ fuente: "serifCursiva", tam: 19, color: tinta });
  },

  frente(v, k) {
    const c = tintas(v, k), { CENTRO, ESCENA, n } = k, ancho = ESCENA.x1 - ESCENA.x0, fuente = "serifCursiva", y = 159, yl = 184;
    const unidad = v.unidad || "", corta = Array.from(unidad).length <= 2;
    // Una coma o una letra que baja no pueden pisar la línea: esas cifras van algo más pequeñas.
    const max = /[,;gjpqyçQ]/.test(v.titular) ? 120 : 138, fijo = corta ? 0 : k.ancho(unidad, { fuente, tam: 22 }) + 9;
    const tam = k.tam(v.titular, { fuente, max, ancho: ancho - 6 - (corta && unidad ? 42 : fijo) }), tu = corta ? tam * 0.38 : 22;
    const w = k.ancho(v.titular, { fuente, tam }), wu = !unidad ? 0 : corta ? k.ancho(unidad, { fuente, tam: tu }) + 7 : fijo, x = CENTRO - (w + wu) / 2;
    const cifra = (dx, dy, color, extra = "") => k.texto(v.titular, { x: x + dx, y: y + dy, tam, fuente, color, extra });
    const vacia = v.estado === "nueva", acabada = v.estado === "gastada" || v.estado === "caducada", em = 1000 / tam;
    // Impresa a presión: el canto de arriba hace sombra y el de abajo coge luz. Sin estrenar, la
    // cifra es solo su contorno; gastada, la tinta se ha secado.
    const impresa = vacia
      ? cifra(0.7, 0.9, "none", `stroke="${c.luz}" stroke-width="${n(1.2 * em)}"`) + cifra(0, 0, "none", `stroke="${c.tinta}" stroke-width="${n(1.15 * em)}"`)
      : cifra(0.9, 1.1, c.luz) + cifra(-0.6, -0.7, c.sombra, 'opacity="0.55"') + cifra(0, 0, acabada ? c.suave : c.tinta);
    const parte = v.progreso == null ? 1 : Math.max(0, Math.min(1, v.progreso));
    const linea = `<path d="M${ESCENA.x0} ${yl + 0.8} H${ESCENA.x1}" stroke="${c.luz}" stroke-width="0.8"/><path d="M${ESCENA.x0} ${yl} H${ESCENA.x1}" stroke="${c.tinta}" stroke-width="0.7"${acabada ? ' stroke-dasharray="3 4"' : ""}/>`
      + (parte > 0 && !acabada ? `<path d="M${ESCENA.x0} ${yl} H${n(ESCENA.x0 + ancho * parte)}" stroke="${c.tinta}" stroke-width="2.6"/>` : "");
    const rotulo = { tam: 9, fuente: "sansGruesa", espaciado: 1.8 }, libre = ancho - k.ancho(v.etiqueta, rotulo) - 16;
    return impresa + (unidad ? k.texto(unidad, { x: x + w + (corta ? 7 : 9), y, tam: tu, fuente, color: acabada ? c.suave : c.tinta }) : "")
      + linea + k.texto(v.etiqueta, { x: ESCENA.x0, y: 199, ...rotulo, color: c.tinta })
      + k.texto(v.meta?.falta || v.detalle || "", { x: ESCENA.x1, y: 199, tam: 14.5, fuente, color: c.tinta, ancla: "fin", ancho: libre });
  },
};

/** Los dos papeles posibles: claro con tinta, o el revés cuando hay premio. */
function tintas(v, k) {
  // Un papel blanco del todo no puede coger luz en los cantos: se queda en blanco roto.
  const { p } = k, papel = k.luz(p.fondo) > 0.96 ? "#fbf9f4" : p.fondo;
  let tinta = p.acento;
  while (k.contraste(tinta, papel) < 6) tinta = k.oscurecer(tinta, 0.1);
  if (v.estado !== "premio") return { papel, tinta, suave: p.suave, luz: "#fffefc", sombra: k.oscurecer(p.suave, 0.3) };
  return { papel: tinta, tinta: papel, suave: k.mezcla(papel, tinta, 0.18), luz: k.aclarar(tinta, 0.2), sombra: k.oscurecer(tinta, 0.75) };
}
