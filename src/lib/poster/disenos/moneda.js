// MONEDA — una moneda acuñada con el dibujo de la tienda, grande, a la luz. La cifra al lado.
// El canto se dibuja estría a estría y el metal es un degradado cónico hecho con gajos:
// es lo que hace que parezca metal y no un círculo amarillo.
export default {
  id: "moneda",
  nombre: "Moneda",
  idea: "Una moneda acuñada con tu dibujo",
  tipos: ["cashback", "saldo", "puntos"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "bosque",
  paletas: {
    bosque: { nombre: "Bosque", fondo: "#07231b", fondo2: "#0f4735", tinta: "#fdf8e8", suave: "#b9cfc0", acento: "#e9bd5b", acento2: "#fff0bf" },
    noche: { nombre: "Noche", fondo: "#0b0c14", fondo2: "#23263c", tinta: "#ffffff", suave: "#b4b8cc", acento: "#cfd6e6", acento2: "#ffffff" },
    burdeos: { nombre: "Burdeos", fondo: "#2a0710", fondo2: "#5c1424", tinta: "#fff4ec", suave: "#e0b9b4", acento: "#e8a06a", acento2: "#ffe1c4" },
  },

  fondo(v, k) {
    const { p } = k, cx = 262, cy = 126, r = 88;
    // Metal: 96 gajos que van de claro a oscuro cuatro veces, como refleja un disco pulido.
    const brillo = (g) => (Math.cos((g * Math.PI) / 90 + 0.7) + 1) / 2;
    const metal = (r0, r1, luzMin, luzMax) => Array.from({ length: 96 }, (_, i) => {
      const g = i * 3.75, t = luzMin + (luzMax - luzMin) * brillo(g);
      const c = t > 0.5 ? k.mezcla(p.acento, p.acento2, (t - 0.5) * 2) : k.mezcla(k.oscurecer(p.acento, 0.62), p.acento, t * 2);
      return `<path d="${k.gajo(cx, cy, r0, r1, g - 0.4, g + 4.2)}" fill="${c}"/>`;
    }).join("");
    const estrias = Array.from({ length: 120 }, (_, i) => {
      const [x0, y0] = k.enCirculo(cx, cy, r - 5, i * 3), [x1, y1] = k.enCirculo(cx, cy, r - 0.5, i * 3);
      return `M${x0} ${y0} L${x1} ${y1}`;
    }).join(" ");
    const puntos = Array.from({ length: 48 }, (_, i) => { const [x, y] = k.enCirculo(cx, cy, r - 13, i * 7.5); return `<circle cx="${x}" cy="${y}" r="1.25" fill="${k.oscurecer(p.acento, 0.45)}"/><circle cx="${x - 0.4}" cy="${y - 0.5}" r="0.8" fill="${p.acento2}"/>`; }).join("");
    const sombraMarca = k.oscurecer(p.acento, 0.55);
    return k.defs(
      k.radial("luz", [[0, p.fondo2, 1], [0.55, k.mezcla(p.fondo2, p.fondo, 0.6), 1], [1, p.fondo, 1]], { cx: 250, cy: 120, r: 330, puntos: true }),
      k.radial("halo", [[0, p.acento, 0.5], [0.45, p.acento, 0.14], [1, p.acento, 0]], { cx, cy, r: 178, puntos: true }),
      k.radial("campo", [[0, p.acento2, 0.5], [0.6, p.acento, 0], [1, k.oscurecer(p.acento, 0.7), 0.5]], { cx: cx - 26, cy: cy - 34, r: 100, puntos: true }),
      k.lineal("destello", [[0, "#ffffff", 0], [0.5, "#ffffff", 0.55], [1, "#ffffff", 0]], { x1: 200, y1: 60, x2: 262, y2: 122, puntos: true }),
      k.sombra("cae", { dy: 12, r: 14, a: 0.55 }),
      k.recorte("disco", `<circle cx="${cx}" cy="${cy}" r="${r - 18}"/>`),
    )
      + k.lleno(k.url("luz")) + k.lleno(k.url("halo"))
      + `<g filter="${k.url("cae")}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${k.oscurecer(p.acento, 0.5)}"/></g>`
      + metal(0, r, 0.1, 0.95)
      + `<path d="${estrias}" stroke="${k.oscurecer(p.acento, 0.6)}" stroke-width="1.1" opacity="0.75"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${r - 6.5}" fill="none" stroke="${p.acento2}" stroke-width="1.6" opacity="0.9"/>`
      + metal(r - 18, r - 8, 0.95, 0.25) + puntos
      + `<circle cx="${cx}" cy="${cy}" r="${r - 18}" fill="${k.mezcla(p.acento, k.oscurecer(p.acento, 0.6), 0.28)}"/><circle cx="${cx}" cy="${cy}" r="${r - 18}" fill="${k.url("campo")}"/>`
      + `<circle cx="${cx}" cy="${cy}" r="${r - 18}" fill="none" stroke="${k.oscurecer(p.acento, 0.65)}" stroke-width="1.4"/>`
      // El dibujo en relieve: la misma forma tres veces (sombra, luz, metal).
      + k.marca({ cx: cx + 1.6, cy: cy + 2.2, lado: 104, color: sombraMarca }) + k.marca({ cx: cx - 1.2, cy: cy - 1.5, lado: 104, color: p.acento2 }) + k.marca({ cx, cy, lado: 104, color: k.mezcla(p.acento, p.acento2, 0.32) })
      + `<g clip-path="${k.url("disco")}"><path d="M170 150 L300 20 L322 42 L192 172 Z" fill="${k.url("destello")}" opacity="0.55"/><path d="M196 172 L322 46 L328 52 L202 178 Z" fill="#ffffff" opacity="0.16"/></g>`
      + k.cabecera({ fuente: "serif", tam: 18 });
  },

  frente(v, k) {
    const { p } = k, x = 36, ancho = 126;
    const tam = k.tam(v.titular, { fuente: "serif", max: 62, ancho: v.unidad ? ancho - 20 : ancho });
    const w = k.ancho(v.titular, { fuente: "serif", tam });
    return k.texto(v.etiqueta, { x, y: 78, tam: 9.5, fuente: "sansGruesa", color: p.acento, espaciado: 1.6, ancho })
      + k.texto(v.titular, { x: x - 1, y: 130, tam, fuente: "serif", color: p.tinta })
      + (v.unidad ? k.texto(v.unidad, { x: x + w + 4, y: 130, tam: Math.max(12, tam * 0.42), fuente: "serif", color: p.acento, ancho: 40 }) : "")
      + k.parrafo(v.meta?.falta || v.detalle, { x, y: 154, tam: 11.5, ancho: 126, max: 3, color: p.suave });
  },
};
