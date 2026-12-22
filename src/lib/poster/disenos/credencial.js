// CREDENCIAL — el carnet negro de un club. Donde iría la foto hay un holograma con tu dibujo.
// Un holograma no es un degradado de colores: en una red de difracción (un CD, el sello de una
// tarjeta) el color cambia al alejarse del centro y solo se enciende en unos pocos rayos, los
// que miran a la luz. Eso es lo que se pinta: arcoíris en anillos, vistos por rendijas. En pausa
// se queda sin luz: la misma lámina, gris.

const PLACA = { x: 214, y: 56, w: 108, h: 144 };
const CX = PLACA.x + PLACA.w / 2, CY = 124;
const activo = (v) => v.estado !== "caducada";
/** Los colores del arcoíris, en paradas de un degradado que se repite `vueltas` veces. */
const arcoiris = (k, vueltas, desde, luz) => Array.from({ length: vueltas * 6 + 1 }, (_, i) => [i / (vueltas * 6), k.tono("#ff0000", { giro: desde + i * 60, s: 0.95, l: luz })]);

export default {
  id: "credencial",
  nombre: "Credencial",
  idea: "Un carnet negro con tu dibujo en holograma",
  tipos: ["socio"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "negro",
  paletas: {
    negro: { nombre: "Negro", fondo: "#0a0a0c", fondo2: "#1d1e23", tinta: "#ffffff", suave: "#a9acb6", acento: "#cfd4e2", acento2: "#ffffff" },
    abeto: { nombre: "Abeto", fondo: "#06120f", fondo2: "#12302a", tinta: "#f6fbf8", suave: "#a3bab2", acento: "#c4dcd3", acento2: "#ffffff" },
    cacao: { nombre: "Cacao", fondo: "#120a08", fondo2: "#33201a", tinta: "#fdf6f0", suave: "#bfa99f", acento: "#e2cdbf", acento2: "#ffffff" },
  },

  claveFondo: (v) => (activo(v) ? "on" : "off"),

  fondo(v, k) {
    const { p } = k, on = activo(v), { x, y, w, h } = PLACA;
    // La guilloche del fondo: una roseta de espirógrafo, brillo sobre mate, centrada en el holograma.
    const roseta = (r, onda, petalos, giro) => `${k.curva(Array.from({ length: 145 }, (_, i) => { const a = i * 2.5; return k.enCirculo(CX, CY, r + onda * Math.sin(((a * petalos + giro) * Math.PI) / 180), a); }))}`;
    const guilloche = Array.from({ length: 34 }, (_, i) => roseta(84 + i * 7.5, 5.4 + i * 0.12, 18, (i % 2) * 180 + i * 9)).join("");
    // Las rendijas: gajos desde el centro, con más o menos luz según a dónde miran.
    const rendijas = (focos) => Array.from({ length: 120 }, (_, i) => {
      const g = i * 3, luz = Math.min(1, focos.reduce((s, [en, ancho, fuerza]) => { const d = Math.abs(((g - en + 540) % 360) - 180); return s + fuerza * Math.exp(-((d / ancho) ** 2)); }, 0));
      return luz < 0.02 ? "" : `<path d="${k.gajo(CX, CY, 0, 130, g - 0.2, g + 3.3)}" fill="#fff" fill-opacity="${k.n(luz)}"/>`;
    }).join("");
    const surcos = Array.from({ length: 60 }, (_, i) => `<circle cx="${CX}" cy="${CY}" r="${2 + i * 2.2}"/>`).join("");
    const capa = (red, luz, extra = "") => `<g mask="${k.url(luz)}" style="mix-blend-mode:screen"${extra}>${k.lleno(k.url(red))}</g>`;
    const marca = (dx, dy, lado, color) => k.marca({ cx: CX + dx, cy: CY + dy, lado, color });
    const brillo = on
      ? capa("redA", "luzA") + capa("redB", "luzB")
      : "";
    return k.defs(
      k.radial("mate", [[0, p.fondo2], [0.6, k.mezcla(p.fondo2, p.fondo, 0.72)], [1, p.fondo]], { cx: 250, cy: 90, r: 360, puntos: true }),
      k.lineal("acero", on ? [[0, "#23262f"], [0.4, "#4b505e"], [0.6, "#2a2d37"], [1, "#14161c"]] : [[0, "#3a3c42"], [0.45, "#6a6d75"], [0.6, "#4a4c53"], [1, "#2c2e33"]], { x1: x, y1: y, x2: x + w, y2: y + h, puntos: true }),
      k.radial("redA", arcoiris(k, 2, 200, 0.6), { cx: CX, cy: CY, r: 118, puntos: true }),
      k.radial("redB", arcoiris(k, 3, 40, 0.62), { cx: CX, cy: CY, r: 100, puntos: true }),
      k.radial("redC", arcoiris(k, 1, 150, 0.78), { cx: CX - 10, cy: CY - 14, r: 60, puntos: true }),
      k.mascara("luzA", rendijas([[38, 17, 0.95], [218, 20, 0.95], [118, 9, 0.5], [298, 11, 0.6]])),
      k.mascara("luzB", rendijas([[76, 8, 0.7], [170, 12, 0.8], [256, 8, 0.7], [345, 12, 0.75]])),
      k.mascara("dibujo", marca(0, 0, 118, "#fff")),
      k.recorte("placa", `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>`),
      k.lineal("reflejo", [[0, "#fff", 0], [0.45, "#fff", 0], [0.5, "#fff", on ? 0.34 : 0.16], [0.62, "#fff", 0.05], [0.63, "#fff", 0], [1, "#fff", 0]], { x1: x - 20, y1: y, x2: x + w, y2: y + h, puntos: true }),
      k.sombra("cae", { dy: 6, r: 9, a: 0.6 }),
    )
      + k.lleno(k.url("mate"))
      + `<path d="${guilloche}" fill="none" stroke="${p.tinta}" stroke-width="0.55" stroke-opacity="0.075"/>`
      + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#000" filter="${k.url("cae")}"/>`
      + `<g clip-path="${k.url("placa")}" style="isolation:isolate"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${k.url("acero")}"/>${brillo}`
      + `<g fill="none" stroke="#000" stroke-width="0.8" stroke-opacity="0.22">${surcos}</g>`
      + marca(1.4, 1.8, 118, "#0b0c10") + `<g mask="${k.url("dibujo")}">${k.lleno(on ? "#e9edf5" : "#8a8d95")}${on ? k.lleno(k.url("redC"), 'opacity="0.75"') : ""}</g>`
      + `${k.lleno(k.url("reflejo"))}</g><rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="8.5" fill="none" stroke="#fff" stroke-width="1" stroke-opacity="${on ? 0.5 : 0.25}"/>`
      + k.cabecera({ fuente: "sansGruesa", tam: 14 });
  },

  frente(v, k) {
    const { p } = k, x = 36, ancho = 162, on = activo(v), { llenas, total } = v.piezas || { llenas: 0, total: 0 };
    // Un punto por día (o por lo que le quede este mes). Más de doce, en dos filas.
    const cols = total > 12 ? Math.ceil(total / 2) : 12, paso = (ancho - 4) / (cols - 1);
    const puntos = Array.from({ length: total }, (_, i) => {
      const cx = k.n(x + 2.6 + (i % cols) * paso), cy = (total > 12 ? 153 : 156) + Math.floor(i / cols) * 11;
      return i < llenas ? `<circle cx="${cx}" cy="${cy}" r="2.9" fill="${k.tono("#ff0000", { giro: 165 + (i / Math.max(12, total)) * 130, s: 0.85, l: 0.8 })}"/>` : `<circle cx="${cx}" cy="${cy}" r="2.3" fill="none" stroke="${p.suave}" stroke-width="0.8" stroke-opacity="0.55"/>`;
    }).join("");
    // Dos líneas parejas, que no quede una palabra suelta en la segunda.
    let justo = 90; while (justo < ancho && k.lineas(v.detalle, { tam: 11, ancho: justo, max: 9 }).length > 2) justo += 4;
    const espaciado = v.unidad ? -0.8 : -1.6, tam = k.tam(v.titular, { fuente: "sansGruesa", max: 44, ancho: v.unidad ? 104 : ancho, espaciado }), fin = x + k.ancho(v.titular, { fuente: "sansGruesa", tam, espaciado }) + 4;
    const linea = v.meta?.falta || (v.estado === "caducada" ? "Cuota por renovar" : v.estado === "nueva" ? "Se activa en la caja" : "");
    return k.texto(v.etiqueta, { x, y: 74, tam: 9.5, fuente: "sansGruesa", color: p.suave, espaciado: 2.4, ancho })
      + k.texto(v.titular, { x: x - 2, y: 111, tam, fuente: "sansGruesa", color: on ? p.tinta : p.suave, espaciado })
      + (v.unidad ? k.texto(v.unidad, { x: fin, y: 111, tam: 15, fuente: "sans", color: p.tinta, ancho: x + ancho - fin }) : "")
      + k.texto(linea, { x, y: 133, tam: 13, fuente: "sans", color: p.tinta, ancho }) + puntos
      + k.parrafo(v.detalle, { x, y: total > 12 ? 185 : total ? 180 : 156, tam: 11, ancho: k.ancho(v.detalle, { tam: 11 }) <= ancho ? ancho : justo, max: 2, color: p.suave });
  },
};
