// CADENA — eslabones de acero macizo que se enganchan uno a uno. Los que faltan son solo su
// plano; con el último, la cadena entera se vuelve de oro.
export default {
  id: "cadena",
  nombre: "Cadena",
  idea: "Eslabones de acero que se enganchan uno a uno",
  tipos: ["racha"],
  necesita: ["titular", "piezas"],
  tono: "oscura",
  paleta: "senal",
  paletas: {
    senal: { nombre: "Señal", fondo: "#c4260f", fondo2: "#8f1504", tinta: "#ffffff", suave: "#ffe3da", acento: "#cfd8df", acento2: "#ffc53a" },
    asfalto: { nombre: "Asfalto", fondo: "#17191d", fondo2: "#2c3037", tinta: "#ffffff", suave: "#b9c0c9", acento: "#c3ccd4", acento2: "#f2b544" },
    cobalto: { nombre: "Cobalto", fondo: "#1a35c4", fondo2: "#0c1c80", tinta: "#ffffff", suave: "#cfd8ff", acento: "#d6dcec", acento2: "#ffd45c" },
  },

  fondo(v, k) {
    const { p } = k;
    // Un eslabón enorme, tono sobre tono, abraza el código y se engancha con otro bajo el panel.
    const grande = (cy) => `<rect x="62" y="${cy - 118}" width="233" height="236" rx="104" fill="none" stroke="${p.fondo2}" stroke-width="34"/>`;
    return k.defs(k.lineal("baja", [[0, p.fondo2, 0], [1, p.fondo2, 1]], { x1: 0, y1: 250, x2: 0, y2: 352, puntos: true }))
      + k.lleno(p.fondo) + `<g opacity="0.42">${grande(338)}</g>` + k.lleno(k.url("baja"))
      + k.cabecera({ fuente: "estrechaCursiva", tam: 19, mayusculas: true, espaciado: 0.3 });
  },

  frente(v, k) {
    const { p } = k, { llenas } = v.piezas, total = Math.max(1, v.piezas.total), lleno = llenas >= total;
    // De lado a lado de la tarjeta: cuantas menos semanas, más gordos los eslabones.
    const x0 = 34, largo = 290, cy = 157, grueso = Math.min(18, 12 + 24 / total) * Math.min(1, 7.5 / total + 0.05);
    const paso = (largo - 2 * grueso) / total, L = paso + 2 * grueso, H = Math.min(65, Math.max(paso * 1.02, grueso * 3.7));
    const { n } = k, [rojo, verde, azul] = [1, 3, 5].map((i) => parseInt(p.acento2.slice(i, i + 2), 16));
    // El premio es de oro también con los colores de la tienda, que pueden no traer ninguno.
    const base = !lleno ? p.acento : rojo > verde + 25 && rojo > azul + 60 ? p.acento2 : "#f2b944";
    // Un acero casi blanco no deja sitio al reflejo y parece plástico: se baja.
    const metal = k.oscurecer(base, k.luz(base) > 0.55 && !lleno ? 0.3 : 0.04);
    const negro = k.oscurecer(k.mezcla(metal, p.fondo, 0.25), 0.88);
    const x = (i) => x0 + i * paso, tubo2 = (H - grueso) / 2;
    const eslabon = `x="${n(grueso / 2)}" y="${n(-tubo2)}" width="${n(L - grueso)}" height="${n(H - grueso)}" rx="${n(tubo2)}"`;
    const contorno = (d) => { const r = H / 2 - d; return `M${n(H / 2)} ${n(-r)} H${n(L - H / 2)} A${n(r)} ${n(r)} 0 0 1 ${n(L - H / 2)} ${n(r)} H${n(H / 2)} A${n(r)} ${n(r)} 0 0 1 ${n(H / 2)} ${n(-r)} Z`; };
    const aro = `${contorno(0)} ${contorno(grueso)}`;
    const en = (i, dentro) => `<g transform="translate(${n(x(i))} ${cy})">${dentro}</g>`;
    // Tubo pulido: el mismo contorno, cada vez más fino y más arriba (la luz). De fuera adentro:
    // el canto, el color del fondo reflejado en la panza, el horizonte oscuro y, de golpe, el cielo.
    const claves = [
      [1, 0, negro], [0.94, 0.01, k.mezcla(k.oscurecer(metal, 0.35), p.fondo, 0.5)], [0.85, 0, k.mezcla(metal, p.fondo, 0.28)],
      [0.75, -0.03, k.oscurecer(metal, 0.45)], [0.66, -0.05, k.oscurecer(metal, 0.74)], [0.61, -0.06, k.oscurecer(metal, 0.32)], [0.48, -0.09, metal], [0.32, -0.125, k.aclarar(metal, 0.4)], [0.19, -0.15, k.aclarar(metal, 0.85)], [0.08, -0.17, "#fdfdfd"],
    ];
    const pulido = Array.from({ length: 24 }, (_, j) => {
      const w = 1 - (0.92 * j) / 23, b = Math.max(1, claves.findIndex((c) => c[0] <= w + 1e-6)), [w0, s0, c0] = claves[b - 1], [w1, s1, c1] = claves[b], t = (w0 - w) / (w0 - w1), sube = s0 + (s1 - s0) * t;
      return `<rect ${eslabon} stroke="${k.mezcla(c0, c1, t)}" stroke-width="${n(grueso * w)}" transform="translate(${n(grueso * sube * 0.5)} ${n(grueso * sube)})"/>`;
    }).join("");
    const macizo = `<g fill="none">${pulido}</g>`;
    const plano = (i) => `<path d="${aro}" fill="${p.fondo}" fill-rule="evenodd" stroke="${i === llenas ? p.tinta : k.mezcla(p.fondo, p.tinta, 0.55)}" stroke-width="1"/>`;
    const pieza = (i) => (i < llenas ? macizo : plano(i)), todos = Array.from({ length: total }, (_, i) => i);
    // Dónde se cruza un eslabón con el siguiente: arriba pasa por encima y abajo por debajo, así
    // están enganchados. El de encima deja su sombra en el de debajo.
    const cx = grueso, dy = Math.sqrt(Math.max(1, grueso * (2 * H - 3 * grueso))) / 2;
    const sombra = (i, arriba) => `<g clip-path="${k.url("aro")}"><circle cx="${n(arriba ? cx : cx + paso)}" cy="${n((arriba ? -dy : dy) + grueso * 0.12)}" r="${n(Math.min(grueso * 1.25, dy * 1.12))}" fill="${k.url("contacto")}"/></g>`;
    const brillo = ([a, b, r]) => `<circle cx="${n(a)}" cy="${n(b)}" r="${r * 0.6}" fill="${k.url("chispa")}"/><path d="${k.poligono(a, b, r, 4, { dentro: 0.09 })}" fill="#fdfdfd"/>`;
    const tam = 98, w = k.ancho(v.titular, { fuente: "estrechaCursiva", tam });
    return k.defs(
      `<clipPath id="${k.id("aro")}"><path d="${aro}" clip-rule="evenodd"/></clipPath>`,
      k.recorte("cruce", `<rect x="${n(paso - 3)}" y="${n(-H)}" width="${n(2 * grueso + 6)}" height="${n(H)}"/>`),
      k.radial("contacto", [[0, negro, 1], [0.55, negro, 0.75], [1, negro, 0]]),
      k.radial("chispa", [[0, "#ffffff", 0.9], [1, "#ffffff", 0]]),
      k.difuminar("b", 5),
    )
      + k.texto(v.titular, { x: 33, y: 122, tam, fuente: "estrechaCursiva", color: p.tinta })
      + k.texto(v.unidad || "", { x: 33 + w + 12, y: 74, tam: 25, fuente: "estrechaCursiva", color: p.tinta })
      + k.parrafo(v.detalle, { x: 33 + w + 11, y: 92, tam: 12, color: p.suave, ancho: 150, max: 2 })
      + `<g transform="rotate(-6 179 ${cy})">`
      + (llenas ? `<g filter="${k.url("b")}" opacity="0.55" transform="translate(5 11)" fill="none" stroke="#000000" stroke-width="${n(grueso)}">${todos.slice(0, llenas).map((i) => en(i, `<rect ${eslabon}/>`)).join("")}</g>` : "")
      + todos.map((i) => (i && i < llenas ? en(i - 1, sombra(i - 1, false)) : "") + en(i, pieza(i))).join("")
      // `opacity` junta el eslabón en una capa antes de recortarlo: sin eso se ve la costura.
      + todos.slice(0, -1).map((i) => (i + 1 < llenas ? en(i + 1, sombra(i + 1, true)) : "") + en(i, `<g clip-path="${k.url("cruce")}" opacity="0.999">${pieza(i)}</g>`)).join("")
      + (lleno ? [[x0 + grueso, cy - H * 0.3, 15], [x(Math.floor(total / 2)) + L * 0.55, cy - H / 2 + grueso * 0.35, 11], [x0 + largo - grueso * 0.55, cy - H * 0.2, 18]].map(brillo).join("") : "")
      + `</g>`;
  },
};
