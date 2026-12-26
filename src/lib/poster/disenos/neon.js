// NEÓN — el letrero de la tienda, encendido en una pared de azulejos. Encendido es estar al
// corriente; en pausa, o sin haber empezado, el mismo letrero apagado: el tubo de cristal y la pared a oscuras.
// El dibujo de una tienda es una mancha y un neón es una raya, así que el tubo es su
// CONTORNO: se desenfoca la silueta y se deja solo la franja de en medio. Sale un trazo de
// grosor igual y esquinas redondas con cualquier dibujo, como el cristal doblado al fuego.

const CX = 179, CY = 101, LADO = 156;
const activo = (v) => v.estado === "activa" || v.estado === "premio";

export default {
  id: "neon",
  nombre: "Neón",
  idea: "Tu letrero en neón, encendido mientras eres socio",
  tipos: ["socio"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "cereza",
  paletas: {
    cereza: { nombre: "Cereza", fondo: "#12080f", fondo2: "#3a1a30", tinta: "#fff3f6", suave: "#dcb4c4", acento: "#ff3d6e", acento2: "#ffb35c" },
    ambar: { nombre: "Ámbar", fondo: "#08110f", fondo2: "#1c3a35", tinta: "#fff8ea", suave: "#c2cdbf", acento: "#ff9a2e", acento2: "#6ff0d2" },
    hielo: { nombre: "Hielo", fondo: "#070b18", fondo2: "#1b2a4d", tinta: "#f3f8ff", suave: "#b3c3e2", acento: "#45c8ff", acento2: "#ff7ad9" },
  },

  claveFondo: (v) => (activo(v) ? "on" : "off"),

  fondo(v, k) {
    const { p } = k, on = activo(v), al = k.azar("azulejo"), w = 46, h = 23, junta = 1.3;
    // Cada azulejo recibe la luz que le toca por su distancia al letrero, y sus cantos, según
    // miren hacia él o no. Uno por uno: es lo que hace que la pared parezca de verdad.
    const base = k.mezcla(p.fondo, p.fondo2, on ? 0.42 : 0.3);
    let muro = "";
    for (let f = 0; f < 20; f++) for (let c = -1; c < 9; c++) {
      const x = 2 + c * (w + junta) + (f % 2 ? w / 2 : 0), y = -6 + f * (h + junta), mx = x + w / 2, my = y + h / 2;
      if (x > 358 || x + w < 0) continue;
      const dx = CX - mx, dy = CY + 6 - my, d = Math.hypot(dx, dy) || 1, cae = on ? 1 / (1 + (d / 78) ** 2.1) : 0.05;
      const cara = k.mezcla(k.mezcla(base, al() < 0.5 ? p.fondo : p.fondo2, al() * 0.16), p.acento, Math.min(0.62, cae * 0.6));
      const canto = (nx, ny) => { const l = Math.max(0, (nx * dx + ny * dy) / d); return on ? k.mezcla(k.oscurecer(cara, 0.35), k.mezcla(p.acento, "#ffffff", 0.35), Math.min(0.9, l * cae * 1.5)) : k.mezcla(k.oscurecer(cara, 0.35), p.suave, ny < 0 ? 0.16 : 0.02); };
      const R = (a, b, ww, hh, color, extra = "") => `<rect x="${k.n(a)}" y="${k.n(b)}" width="${k.n(ww)}" height="${k.n(hh)}" fill="${color}"${extra}/>`;
      muro += R(x, y, w, h, cara, ' rx="1.4"') + R(x + 1, y, w - 2, 1.1, canto(0, -1)) + R(x + 1, y + h - 1.1, w - 2, 1.1, canto(0, 1)) + R(x, y + 1, 1.1, h - 2, canto(-1, 0)) + R(x + w - 1.1, y + 1, 1.1, h - 2, canto(1, 0));
      // El vidriado es liso: cada pieza se aclara hacia el lado del letrero.
      if (on && cae > 0.04) muro += R(x, y, w, h, k.url(`g${Math.round(((Math.atan2(dy, dx) / Math.PI) * 4 + 8) % 8) % 8}`), ` rx="1.4" fill-opacity="${k.n(Math.min(1, cae * 1.1))}"`);
    }
    const vidriado = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, c = Math.cos(a) / 2, s = Math.sin(a) / 2; return k.lineal(`g${i}`, [[0, "#000", 0.22], [0.5, "#000", 0], [0.72, "#fff", 0.05], [1, "#fff", 0.3]], { x1: k.n(0.5 - c), y1: k.n(0.5 - s), x2: k.n(0.5 + c), y2: k.n(0.5 + s) }); }).join("");
    return k.defs(
      vidriado,
      k.radial("noche", [[0, p.fondo, 0], [0.5, p.fondo, on ? 0.1 : 0.2], [1, p.fondo, on ? 0.82 : 0.7]], { cx: CX, cy: 120, r: 330, puntos: true }),
      k.lineal("arriba", [[0, p.fondo, 0.78], [1, p.fondo, 0]], { x1: 0, y1: 0, x2: 0, y2: 62, puntos: true }),
      k.radial("nube", [[0, p.acento, 0.42], [0.5, p.acento, 0.13], [1, p.acento, 0]], { cx: CX, cy: CY, r: 170, puntos: true }),
    )
      + k.lleno(k.oscurecer(p.fondo, 0.45)) + muro + (on ? k.lleno(k.url("nube")) : "") + k.lleno(k.url("noche")) + k.lleno(k.url("arriba"))
      + k.cabecera({ fuente: "redonda", tam: 16 });
  },

  frente(v, k) {
    const { p } = k, on = activo(v), parte = on ? Math.max(0, Math.min(1, v.progreso ?? 1)) : 0;
    // La silueta desenfocada una sola vez; de ella salen el tubo (la franja de en medio), su alma y
    // lo que se derrama. Todo en un filtro: cinco por separado tardaban el triple.
    const m = LADO / 2 + 38, claro = k.mezcla(p.acento, "#ffffff", 0.82);
    const franja = (tabla, sale) => `<feComponentTransfer in="s" result="${sale}"><feFuncA type="table" tableValues="${tabla}"/></feComponentTransfer>`;
    const tinte = (de, color, a = 1) => `<feFlood flood-color="${color}" flood-opacity="${a}"/><feComposite in2="${de}" operator="in" result="c${de}"/>`;
    const halo = (n, r) => `<feGaussianBlur in="t" stdDeviation="${r}" result="${n}"/>`;
    const junta = (...l) => `<feMerge>${l.map((x) => `<feMergeNode in="c${x}"/>`).join("")}</feMerge>`;
    const filtro = `<filter id="${k.id("tubo")}" filterUnits="userSpaceOnUse" x="${CX - m}" y="0" width="${m * 2}" height="${CY + m}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="1.9" result="s"/>${franja("0 0 0.4 1 1 1 1 0.4 0 0", "t")}${franja("0 0 0 0 0.9 0.9 0 0 0 0", "n")}${on
      ? halo("h3", 15) + halo("h2", 6) + halo("h1", 2.2) + tinte("h3", p.acento) + tinte("h2", p.acento, 0.9) + tinte("h1", p.acento) + tinte("t", k.mezcla(p.acento, "#ffffff", 0.25)) + tinte("n", claro) + junta("h3", "h2", "h1", "t", "n")
      : `<feGaussianBlur in="t" stdDeviation="2.4"/><feOffset dx="3" dy="5" result="h1"/>` + tinte("h1", "#000000", 0.75) + tinte("t", k.mezcla(p.fondo2, p.suave, 0.5), 0.9) + tinte("n", p.tinta, 0.45) + junta("h1", "t", "n")}</filter>`;
    const letrero = `<g filter="${k.url("tubo")}">${k.marca({ cx: CX, cy: CY, lado: LADO, color: "#fff" })}</g>`;
    // El tubo de los días: se va apagando de derecha a izquierda.
    const y = 164, x0 = 72, x1 = 286, fin = x0 + (x1 - x0) * parte, raya = (a, b, color, ancho, extra = "") => `<path d="M${k.n(a)} ${y}H${k.n(b)}" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round"${extra}/>`;
    const dias = raya(x0 + 2, x1 + 2, "#000", 5, ' stroke-opacity="0.45" transform="translate(0 4)"') + raya(x0, x1, k.mezcla(p.fondo2, p.suave, 0.35), 4)
      + (parte > 0 ? `<g filter="${k.url("luz")}">${raya(x0, fin, p.acento2, 6)}</g>` + raya(x0, fin, p.acento2, 4.4) + raya(x0, fin, k.mezcla(p.acento2, "#ffffff", 0.8), 1.8) : "")
      + [x0 - 7, x1 + 1].map((x) => `<rect x="${x}" y="${y - 3.6}" width="6" height="7.2" rx="1.6" fill="#0a0a0d" stroke="${k.mezcla(p.fondo2, p.suave, 0.3)}" stroke-width="0.6"/>`).join("");
    // Una raya no tiene alto: su filtro necesita la caja en puntos. Y detrás de las letras, sombra.
    return k.defs(filtro, `<filter id="${k.id("luz")}" filterUnits="userSpaceOnUse" x="20" y="130" width="318" height="70"><feGaussianBlur stdDeviation="5"/></filter>`, k.radial("sombraTexto", [[0, p.fondo, 0.78], [0.55, p.fondo, 0.55], [1, p.fondo, 0]]))
      + `<ellipse cx="${CX}" cy="190" rx="158" ry="31" fill="${k.url("sombraTexto")}"/>` + letrero + dias
      + k.texto(v.unidad ? `${v.titular} ${v.unidad}` : v.meta?.falta || v.titular, { x: CX, y: 180, tam: 14.5, fuente: "redonda", color: p.tinta, ancla: "medio", ancho: 270 })
      + k.texto(v.detalle, { x: CX, y: 193.5, tam: 11, color: k.mezcla(p.suave, p.tinta, 0.45), ancla: "medio", ancho: 280 });
  },
};
