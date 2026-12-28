import { defsPelota, pelota, falta } from "../padel";

// MARCADOR — el marcador luminoso de la pista, de noche, bajo los focos. A uno del premio dice lo que diría un
// árbitro: PUNTO DE ORO. Las luces son puntos de verdad en una rejilla, encendidos y apagados.
const LETRA = {
  A: "01110100011000111111100011000110001", D: "11110100011000110001100011000111110", E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000",
  G: "01110100011000010111100011000101110", I: "01110001000010000100001000010001110", J: "00111000100001000010000101001001100", L: "10000100001000010000100001000011111", N: "10001110011010110011100011000110001",
  O: "01110100011000110001100011000101110", P: "11110100011000111110100001000010000", R: "11110100011000111110101001001010001", T: "11111001000010000100001000010000100", U: "10001100011000110001100011000101110",
  0: "01110100011001110101110011000101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100010001000100011111", 3: "11111000100010000010000011000101110", 4: "00010001100101010010111110001000010",
  5: "11111100001111000001000011000101110", 6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100",
  "¡": "00100000000010000100001000010000100", "!": "00100001000010000100001000000000100", "/": "00001000010001000100010001000010000", " ": "0".repeat(35),
};

export default {
  id: "marcador",
  nombre: "Marcador",
  idea: "El marcador luminoso de la pista; a uno del premio, punto de oro",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas"],
  tono: "oscura",
  paleta: "nocturno",
  paletas: {
    nocturno: { nombre: "Nocturno", fondo: "#0a1a44", fondo2: "#1c4fc0", tinta: "#ffffff", suave: "#b2c6f5", acento: "#dcff3a", acento2: "#ff9d2e" },
    club: { nombre: "Club", fondo: "#06291f", fondo2: "#118060", tinta: "#f6fff9", suave: "#acd9c6", acento: "#ffd23f", acento2: "#ff7a45" },
    rojo: { nombre: "Rojo", fondo: "#1d0a12", fondo2: "#8f1c3d", tinta: "#fff5f6", suave: "#e6b3c1", acento: "#ff5a48", acento2: "#ffc145" },
  },

  claveFondo: (v) => v.cartillas.length > 1,

  fondo(v, k) {
    const { p } = k, haz = (x, a, b) => `<path d="M${x} 26L${a} 448H${b}Z" fill="${k.url("haz")}" opacity="0.5"/>`;
    const foco = (x) => `<circle cx="${x}" cy="30" r="46" fill="${k.url("foco")}"/>`;
    const malla = Array.from({ length: 60 }, (_, i) => `M${10 + i * 5.8} 300V360`).join("") + Array.from({ length: 10 }, (_, i) => `M20 ${300 + i * 6}H338`).join("");
    return k.defs(
      k.lineal("cielo", [[0, k.oscurecer(p.fondo, 0.45), 1], [0.55, p.fondo, 1], [0.66, k.mezcla(p.fondo, p.fondo2, 0.55), 1], [1, p.fondo, 1]]),
      k.lineal("haz", [[0, "#ffffff", 0.34], [0.7, "#ffffff", 0.02], [1, "#ffffff", 0]]), k.radial("foco", [[0, "#ffffff", 0.95], [0.2, k.aclarar(p.fondo2, 0.7), 0.5], [1, p.fondo2, 0]]),
      k.lineal("marco", [[0, "#5b6270", 1], [0.1, "#2b2f39", 1], [1, "#101218", 1]]), k.sombra("cae", { dy: 8, r: 8, a: 0.6 }),
      k.lineal("suelo", [[0, p.fondo2, 1], [1, p.fondo, 1]], { x1: 0, y1: 318, x2: 0, y2: 440, puntos: true }),
    ) + k.lleno(k.url("cielo")) + haz(40, -60, 190) + haz(318, 168, 418)
      + `<path d="M0 330H358V448H0Z" fill="${k.url("suelo")}"/><path d="M0 330H358" stroke="#fff" stroke-width="1.200" opacity="0.5"/>`
      + `<path d="${malla}" stroke="#fff" stroke-width="0.600" opacity="0.28"/><rect x="14" y="296" width="330" height="5" fill="#fff" opacity="0.92"/>`
      // Los postes que lo sujetan y el marco.
      + [70, 282].map((x) => `<rect x="${x}" y="190" width="7" height="142" fill="#161922"/><rect x="${x + 1}" y="190" width="1.500" height="142" fill="#fff" opacity="0.25"/>`).join("")
      + `<g filter="${k.url("cae")}"><rect x="28" y="50" width="302" height="147" rx="9" fill="${k.url("marco")}"/></g><rect x="33" y="55" width="292" height="137" rx="5" fill="#05060a"/>`
      + k.cabecera({ dibujo: v.cartillas.length > 1 ? null : "pala", fuente: "estrecha", tam: 18, mayusculas: true, espaciado: 0.4, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, filas = v.cartillas, PASO = 3.5, C0 = 38.5, F0 = 60.5, COLS = 81, FILAS = 37, luces = [];
    // Escribe en la rejilla: columna, fila y cuántas luces por punto de letra.
    const mide = (t, e = 1) => Array.from(t).length * 6 * e - e;
    const escribe = (t, col, fila, color, e = 1) => Array.from(t).forEach((ch, n) => Array.from(LETRA[ch] || LETRA[" "]).forEach((b, i) => { if (b === "1") for (let a = 0; a < e; a++) for (let d = 0; d < e; d++) luces.push([col + (n * 6 + (i % 5)) * e + a, fila + Math.floor(i / 5) * e + d, color]); }));
    const defs = [...defsPelota(k), k.difuminar("resplandor", 3), `<pattern id="${k.id("apagadas")}" x="${C0 - PASO / 2}" y="${F0 - PASO / 2}" width="${PASO}" height="${PASO}" patternUnits="userSpaceOnUse"><circle cx="${PASO / 2}" cy="${PASO / 2}" r="1.150" fill="#ffffff" fill-opacity="0.075"/></pattern>`];
    let encima = "";
    if (filas.length === 1) {
      const [c] = filas, a = String(c.llenas), b = String(c.total), e = a.length + b.length > 3 ? 2 : 3, w = mide(a, e), wb = mide(b, e);
      const dice = c.completa ? "¡PARTIDO!" : c.faltan === 1 ? "PUNTO DE ORO" : c.faltan < 100 ? `TE FALTAN ${c.faltan}` : "";
      const fa = e === 3 ? 0 : 3, junto = w + wb + 11, x = Math.floor((COLS - junto) / 2);
      escribe(a, x, fa, p.acento, e); escribe(b, x + junto - wb, fa, "#ffffff", e);
      // La raya entre las dos cifras.
      for (let i = 0; i < 5; i++) luces.push([x + w + 3 + i, 10, p.acento2]);
      escribe(dice, Math.floor((COLS - mide(dice)) / 2), 28, c.completa || c.faltan === 1 ? "#ffc72e" : p.acento2);
      // Una pelota por punto, a los lados de las cifras.
      const n = Math.min(24, c.total), llenas = v.piezas.llenas, izq = Math.ceil(n / 2), col = n > 16 ? 3 : n > 8 ? 2 : 1, x0 = C0 + (x - 2) * PASO, ancho = Math.min(62, x0 - 36);
      const lado = (cuantas, desde, xa) => k.rejilla(cuantas, { x0: xa, x1: xa + ancho, y0: 60, y1: 137, hueco: 4, maxFilas: 4 }).puntos.map((q, j, l) => ({ ...q, j: j + desde, l: l.length }));
      const r = Math.min(...[izq, n - izq].filter(Boolean).map((m) => k.rejilla(m, { x0: 0, x1: ancho, y0: 0, y1: 77, hueco: 4, maxFilas: 4 }).lado)) / 2 * (col > 2 ? 0.95 : 0.92);
      encima = [...lado(izq, 0, 36), ...(n > izq ? lado(n - izq, izq, 322 - ancho) : [])].map((q) => (q.j === n - 1
        ? `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r)}" fill="${q.j < llenas ? "#ffc72e" : "none"}" stroke="#ffc72e" stroke-width="1.500"/>${k.dibujo({ cx: q.x, cy: q.y, ancho: r * 1.15, alto: r * 1.15, color: q.j < llenas ? "#1a1200" : "#ffc72e", marca: c.marca })}`
        : q.j < llenas ? pelota(k, { x: q.x, y: q.y, r, giro: (q.j * 47 + 10) % 180 }) : `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r * 0.9)}" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.200"/>`)).join("");
    } else {
      const dos = filas.length === 2, alto = FILAS / filas.length;
      encima = filas.map((c, i) => {
        const e = dos ? 2 : 1, cuenta = `${c.llenas}/${c.total}`, fila = Math.floor(alto * i + (alto - 7 * e) / 2), y = F0 + (alto * i + alto / 2 - 0.5) * PASO, cabe = 118;
        escribe(cuenta, COLS - mide(cuenta, e), fila, c.completa ? "#ffc72e" : p.acento, e);
        return k.dibujo({ cx: 53, cy: y, ancho: dos ? 27 : 23, alto: dos ? 27 : 23, color: c.completa ? "#ffc72e" : "#ffffff", marca: c.marca }) + k.texto(c.nombre.toUpperCase(), { x: 74, y: y - 1, tam: dos ? 21 : 18, fuente: "estrecha", color: "#ffffff", ancho: cabe }) + k.texto(falta(c), { x: 74, y: y + (dos ? 14 : 12), tam: dos ? 13 : 11.5, fuente: "estrecha", color: c.completa || c.guardados ? "#ffc72e" : p.suave, ancho: cabe })
          + (i ? `<path d="M36 ${k.n(F0 + (alto * i - 0.5) * PASO)}H322" stroke="#fff" stroke-width="0.800" opacity="0.2"/>` : "");
      }).join("");
    }
    const colores = [...new Set(luces.map((l) => l[2]))], bola = (r) => (l) => `M${k.n(C0 + l[0] * PASO - r)} ${k.n(F0 + l[1] * PASO)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    const encendidas = colores.map((c) => { const suyas = luces.filter((l) => l[2] === c); return `<path d="${suyas.map(bola(1.7)).join("")}" fill="${c}" opacity="0.7" filter="${k.url("resplandor")}"/><path d="${suyas.map(bola(1.55)).join("")}" fill="${c}"/><path d="${suyas.map(bola(0.6)).join("")}" fill="#ffffff" opacity="0.75"/>`; }).join("");
    return k.defs(...defs) + `<rect x="${C0 - PASO / 2}" y="${F0 - PASO / 2}" width="${COLS * PASO}" height="${FILAS * PASO}" fill="${k.url("apagadas")}"/>` + encendidas + encima;
  },
};
