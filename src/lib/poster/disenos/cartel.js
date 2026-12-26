// CARTEL — la cifra, enorme, y su eco: el mismo contorno repetido hacia fuera, línea a línea,
// como los carteles olímpicos de los sesenta. Cuanto más llevas, más lejos llega el eco.
const RENGLON = 75;
/** Cuánto de TODO el camino lleva: `progreso` solo cuenta hasta el siguiente premio. */
const camino = (v) => {
  const siguiente = v.marcas?.find((m) => !m.hecho), hecha = v.marcas?.filter((m) => m.hecho).at(-1)?.parte ?? 0;
  if (v.estado === "premio" && !siguiente) return 1;
  return Math.max(hecha, Math.min(1, (v.progreso ?? 1) * (siguiente?.parte ?? 1)));
};

export default {
  id: "cartel",
  nombre: "Cartel",
  idea: "Una cifra enorme cuyo eco crece contigo",
  tipos: ["puntos", "cashback", "saldo", "bono", "racha", "regalo"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "fuego",
  paletas: {
    fuego: { nombre: "Fuego", fondo: "#c4260f", fondo2: "#8f1606", tinta: "#fff3e2", suave: "#ffe2d3", acento: "#ffb59a", acento2: "#ffe14d" },
    cobalto: { nombre: "Cobalto", fondo: "#1b2ec4", fondo2: "#111c86", tinta: "#ffffff", suave: "#c9d0ff", acento: "#ff9ed0", acento2: "#ffe14d" },
    tinta: { nombre: "Tinta", fondo: "#101012", fondo2: "#26262b", tinta: "#f6f6f2", suave: "#b9b9bd", acento: "#e4ff3c", acento2: "#ffffff" },
  },

  fondo(v, k) {
    const { p } = k;
    return k.lleno(p.fondo) + k.cabecera({ fuente: "estrecha", tam: 17, mayusculas: true, espaciado: 0.4 });
  },

  frente(v, k) {
    const { p } = k, parte = camino(v), premio = v.estado === "premio";
    const f = "estrechaCursiva", corta = v.unidad && v.unidad.length <= 2, palabra = v.unidad && !corta && !v.etiqueta.toLowerCase().includes(v.unidad.toLowerCase()) ? v.unidad : null;
    // La cifra llena el ancho; una de una o dos letras, el alto.
    const parteUnidad = corta ? 0.42 : palabra ? 0.2 : 0;
    const uno = k.ancho(v.titular, { fuente: f, tam: 1 }) + (parteUnidad ? k.ancho(v.unidad, { fuente: f, tam: parteUnidad }) + 0.04 : 0);
    const baja = /[,;]/.test(v.titular) ? 0.17 : 0; // la coma cuelga: que no llegue al código
    const tam = Math.min(158, 286 / uno, 112 / (0.7 + baja)), alto = k.alto({ fuente: f, tam }), ancho = uno * tam;
    const base = 88 + (112 + alto - baja * tam) / 2, x = 179 - ancho / 2 - 2;
    const w = k.ancho(v.titular, { fuente: f, tam });
    // La cifra y su unidad, cada una a su tamaño (el trazo del eco se mide con él).
    const trozos = [{ t: v.titular, x, y: base, tam }];
    if (corta) trozos.push({ t: v.unidad, x: x + w + tam * 0.05, y: base - alto + k.alto({ fuente: f, tam: tam * parteUnidad }), tam: tam * parteUnidad });
    if (palabra) trozos.push({ t: palabra, x: x + w + tam * 0.04, y: base, tam: tam * parteUnidad });
    const cifra = (color) => trozos.map(({ t, ...o }) => k.texto(t, { ...o, fuente: f, color })).join("");
    const contorno = (color, grueso) => trozos.map((o, i) => `<use href="#${k.id(`t${i}`)}" stroke="${color}" stroke-width="${k.n((grueso * 1000) / o.tam)}"/>`).join("");
    // El eco: de fuera adentro, cada línea y luego su hueco. Al alejarse, adelgaza y se apaga.
    const lineas = Math.round(4 + parte * 19), paso = 7.4;
    const eco = Array.from({ length: lineas }, (_, j) => {
      const i = lineas - 1 - j, t = i / lineas, d = 4.5 + i * paso, grueso = 4.4 - 3.2 * t;
      const c = k.mezcla(premio && i % 2 ? p.acento2 : p.acento, p.fondo, 0.05 + 0.62 * t);
      return contorno(c, (d + grueso) * 2) + contorno(p.fondo, d * 2);
    }).join("");
    const falta = v.meta?.falta || v.detalle;
    return k.defs(
      ...trozos.map(({ t, ...o }, i) => `<g id="${k.id(`t${i}`)}">${k.texto(t, { ...o, fuente: f, color: p.fondo })}</g>`),
      k.recorte("bloque", `<rect x="-100" y="${RENGLON}" width="560" height="380"/>`),
    )
      + `<g clip-path="${k.url("bloque")}" stroke-linejoin="round">${eco}</g>` + cifra(premio ? p.acento2 : p.tinta)
      + k.texto(v.etiqueta, { x: 36, y: 64, tam: 12.5, fuente: "estrecha", color: p.tinta, espaciado: 0.7, ancho: 120 })
      + k.texto(falta.toUpperCase(), { x: 322, y: 64, tam: 12.5, fuente: "estrecha", color: p.tinta, espaciado: 0.7, ancla: "fin", ancho: 178 });
  },
};
