// VIDRIO — tu dibujo, soplado en vidrio y en grande, y dentro un líquido que sube con cada punto.
// La silueta se come por dentro (feMorphology) para sacar la pared del vidrio, y el líquido va
// recortado por esa cavidad. Los dibujos finos o huecos (unas tijeras, un peine, unas letras) no tienen
// dónde guardar líquido: van en un FRASCO, con el dibujo en blanco delante. Con dos o tres cartillas, un
// vidrio por cartilla, cada uno con lo suyo. El reflejo de la mesa es la versión barata (sin
// filtros): entero, cada tarjeta costaba más de dos segundos de CPU.

// Las marcas con vaho: el vaho no es de vidrio ni se llena. Hasta dónde llega, en su lienzo de 512.
const VAHO = { taza: 188, tazon: 180 };

// Las que van en el frasco, y los iconos que sube la tienda: no se sabe si son macizos.
const EN_FRASCO = new Set(["tijeras", "peine", "poste", "pesa", "shaker", "bote", "texto"]);
const enFrasco = (nombre) => EN_FRASCO.has(nombre) || nombre.startsWith("propia:");
const FRASCO = { nombre: "frasco", x0: 104, x1: 408, y0: 52, y1: 462, techo: 190, cuerpo: "M202 116H310V146C310 172 408 170 408 244V404Q408 462 350 462H162Q104 462 104 404V244C104 170 202 172 202 146Z", tapon: [178, 52, 156, 52, 16] };

export default {
  id: "vidrio",
  nombre: "Vidrio",
  idea: "Tu dibujo en vidrio soplado, que se va llenando",
  tipos: ["sellos"],
  necesita: ["cartillas"],
  tono: "oscura",
  paleta: "miel",
  paletas: {
    miel: { nombre: "Miel", fondo: "#1a0b05", fondo2: "#5e2a0e", tinta: "#fff6e8", suave: "#e6c4a0", acento: "#ff8a0f", acento2: "#ffd76b" },
    menta: { nombre: "Menta", fondo: "#021c1c", fondo2: "#07504a", tinta: "#f1fffb", suave: "#a6d6cc", acento: "#0fcf9b", acento2: "#c4ffd9" },
    cereza: { nombre: "Cereza", fondo: "#1b0412", fondo2: "#5f0d37", tinta: "#fff2f6", suave: "#eab0c7", acento: "#ff1f5a", acento2: "#ffb09c" },
  },

  fondo(v, k) {
    const { p } = k, S = 204, uno = v.cartillas.length === 1, cx = uno ? 222 : 179, r = uno ? 92 : 150;
    return k.defs(
      k.radial("luz", [[0, k.mezcla(p.fondo2, p.acento, 0.2), 1], [0.5, p.fondo2, 1], [1, p.fondo, 1]], { cx, cy: 120, r: 280, puntos: true }),
      // El disco de luz de detrás, como en un bodegón de estudio.
      k.lineal("sol", [[0, k.mezcla(p.acento, p.acento2, 0.2), 0.7], [0.5, p.acento, 0.26], [1, p.acento, 0]], { x1: 0, y1: 122 - r, x2: 0, y2: S, puntos: true }),
      k.lineal("mesa", [[0, k.mezcla(p.fondo2, p.acento, 0.12), 1], [0.3, k.mezcla(p.fondo, p.fondo2, 0.42), 1], [1, p.fondo, 1]], { x1: 0, y1: S, x2: 0, y2: 448, puntos: true }),
      k.lineal("canto", [[0, p.acento2, 0], [uno ? 0.64 : 0.5, p.acento2, 0.9], [1, p.acento2, 0.1]], { x1: 20, y1: 0, x2: 338, y2: 0, puntos: true }),
      k.recorte("pared", `<rect width="358" height="${S}"/>`),
    ) + k.lleno(k.url("luz")) + `<g clip-path="${k.url("pared")}"><circle cx="${cx}" cy="${uno ? 128 : 214}" r="${r}" fill="${k.url("sol")}"/></g>`
      + `<rect y="${S}" width="358" height="${448 - S}" fill="${k.url("mesa")}"/><rect y="${S - 0.4}" width="358" height="0.9" fill="${k.url("canto")}"/>`
      + k.cabecera({ fuente: "sansGruesa", tam: 14.5 });
  },

  frente(v, k) {
    const { p } = k, filas = v.cartillas, n = filas.length, uno = n === 1, S = 205;
    const liquidos = [p.acento, k.tono(p.acento, { giro: 165, l: 0.48, s: 0.8 }), k.tono(p.acento, { giro: 255, l: 0.58, s: 0.8 })];
    const luces = [p.acento2, k.aclarar(liquidos[1], 0.6), k.aclarar(liquidos[2], 0.6)];
    const defs = [k.difuminar("poco", 1.6), k.difuminar("vaho", 2.6)];

    const pieza = (c, i) => {
      const ancho = uno ? 176 : n === 2 ? 122 : 88, alto = uno ? 146 : n === 2 ? 104 : 90, cx = uno ? 232 : 36 + (286 / n) * (i + 0.5);
      const suya = k.caja({ cx, cy: 0, ancho, alto, marca: c.marca }), frasco = enFrasco(suya.nombre), tinta = frasco ? FRASCO : null;
      const t0 = frasco ? k.caja({ cx, cy: 0, ancho, alto, tinta }) : suya, cy = S - (t0.y1 - t0.y0) / 2, t = k.caja({ cx, cy, ancho, alto, marca: c.marca, tinta });
      const corte = VAHO[t.nombre], de512 = (y) => t.cy - t.lado / 2 + y * (t.lado / 512), y0 = frasco ? de512(FRASCO.techo) : corte ? t.cy - t.lado / 2 + (corte + 12) * (t.lado / 512) : t.y0, h = t.y1 - y0, w = t.x1 - t.x0, L = liquidos[i], C = luces[i], id = (x) => `${x}${i}`;
      const pared = Math.max(1.6, h * 0.026), parte = c.total ? c.llenas / c.total : 0, nivel = t.y1 - pared - (h - pared * 2.2) * parte;
      const marca = (color) => (frasco ? `<g transform="translate(${k.n(t.cx - t.lado / 2)} ${k.n(t.cy - t.lado / 2)}) scale(${+(t.lado / 512).toFixed(5)})"><path d="${FRASCO.cuerpo}" fill="${color}"/></g>` : k.dibujo({ cx, cy, ancho, alto, color, marca: c.marca }));
      const solo = (color) => (corte ? `<g clip-path="${k.url(id("cuerpo"))}">${marca(color)}</g>` : marca(color));
      defs.push(
        k.recorte(id("cuerpo"), `<rect x="0" y="${y0 - h * 0.05}" width="358" height="300"/>`), k.recorte(id("arriba"), `<rect x="0" y="0" width="358" height="${y0 - h * 0.05}"/>`),
        k.mascara(id("entera"), solo("#ffffff")),
        `<filter id="${k.id(id("come"))}" x="-5%" y="-5%" width="110%" height="110%"><feMorphology operator="erode" radius="${k.n(pared)}"/><feGaussianBlur stdDeviation="0.3"/></filter>`,
        // La cavidad: la silueta, adelgazada lo que mide la pared.
        k.mascara(id("dentro"), `<g filter="${k.url(id("come"))}">${solo("#ffffff")}</g>`),
        // La luz en los cantos del vidrio.
        `<filter id="${k.id(id("vidrio"))}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${k.n(pared * 1.2)}" result="b"/><feSpecularLighting in="b" surfaceScale="${k.n(pared * 3.4)}" specularConstant="1.25" specularExponent="24" lighting-color="#ffffff" result="s"><feDistantLight azimuth="236" elevation="42"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="brillo"/>
          <feComposite in="SourceAlpha" in2="b" operator="arithmetic" k2="1" k3="-1" result="borde"/><feFlood flood-color="#ffffff"/><feComposite in2="borde" operator="in" result="aro"/><feMerge><feMergeNode in="aro"/><feMergeNode in="brillo"/></feMerge></filter>`,
        k.lineal(id("jugo"), [[0, k.mezcla(L, C, 0.25), 1], [0.3, L, 1], [1, k.oscurecer(L, 0.55), 1]], { x1: 0, y1: nivel, x2: 0, y2: t.y1 + 2, puntos: true }),
        k.radial(id("nucleo"), [[0, C, 0.6], [1, C, 0]], { cx: cx - w * 0.14, cy: nivel + (t.y1 - nivel) * 0.3, r: Math.max(12, h * 0.42), puntos: true }),
        k.lineal(id("cristal"), [[0, "#ffffff", 0.3], [0.5, "#ffffff", 0.08], [1, "#ffffff", 0.22]], { x1: t.x0, y1: t.y0, x2: t.x1, y2: t.y1, puntos: true }),
        k.lineal(id("apaga"), [[0, "#fff", 0.55], [0.5, "#fff", 0.1], [1, "#fff", 0]], { x1: 0, y1: S, x2: 0, y2: S + h * 0.85, puntos: true }),
        k.mascara(id("espejo"), `<rect x="0" y="${S}" width="358" height="${448 - S}" fill="${k.url(id("apaga"))}"/>`),
        k.radial(id("cae"), [[0, C, 0.75], [0.35, L, 0.5], [1, L, 0]]),
      );
      // La superficie, con su ola, y burbujas que suben.
      const amp = uno ? 2 : 1.2, ola = (dy, a) => k.curva(Array.from({ length: 13 }, (_, j) => [t.x0 - 6 + ((w + 12) * j) / 12, nivel + dy + Math.sin(j * 1.25 + i * 2 + dy) * a]));
      const lleno = (dy, relleno, o = 1) => `<path d="${ola(dy, amp)}V${t.y1 + 8}H${t.x0 - 8}Z" fill="${relleno}"${o < 1 ? ` opacity="${o}"` : ""}/>`;
      const az = k.azar(`burbuja${i}`), burbujas = Array.from({ length: uno ? 24 : 11 }, () => { const x = t.x0 + az() * w, y = nivel + 5 + az() * Math.max(0, t.y1 - nivel - 8), r = 0.6 + az() * az() * (uno ? 3.6 : 2.2); return `<circle cx="${k.n(x)}" cy="${k.n(y)}" r="${k.n(r)}" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-width="0.5" stroke-opacity="0.7"/><circle cx="${k.n(x - r * 0.35)}" cy="${k.n(y - r * 0.35)}" r="${k.n(r * 0.28)}" fill="#ffffff"/>`; }).join("");
      const liquido = !parte ? "" : `<g mask="${k.url(id("dentro"))}">${lleno(-amp * 1.6, C, 0.45)}${lleno(0, k.url(id("jugo")))}${lleno(0, k.url(id("nucleo")))}${burbujas}<path d="${ola(0, amp)}" fill="none" stroke="#ffffff" stroke-width="1.3" opacity="0.85"/></g>`;
      const vaho = corte && parte ? `<g clip-path="${k.url(id("arriba"))}"><g filter="${k.url("vaho")}" opacity="0.75">${marca("#ffffff")}</g></g>` : "";
      const reflejo = `<g mask="${k.url(id("espejo"))}"><g transform="matrix(1 0 0 -1 0 ${2 * S})"><g mask="${k.url(id("entera"))}"><rect x="${t.x0 - 4}" y="${t.y0 - 4}" width="${w + 8}" height="${t.y1 - t.y0 + 8}" fill="#ffffff" opacity="0.28"/>${parte ? lleno(0, k.url(id("jugo"))) : ""}</g></g></g>`;
      // La luz que atraviesa el líquido y cae en la mesa.
      const luz = !parte ? "" : `<ellipse cx="${k.n(cx + 6)}" cy="${S + (uno ? 24 : 14)}" rx="${k.n(w * 0.8)}" ry="${uno ? 46 : 26}" fill="${k.url(id("cae"))}" opacity="${k.n(0.35 + parte * 0.6)}"/>`;
      return luz + reflejo + `<ellipse cx="${cx}" cy="${S + 0.8}" rx="${k.n(w * 0.4)}" ry="2.6" fill="#000" opacity="0.5" filter="${k.url("poco")}"/>` + vaho
        + `<g mask="${k.url(id("entera"))}"><rect x="${t.x0 - 4}" y="${t.y0 - 4}" width="${w + 8}" height="${t.y1 - t.y0 + 8}" fill="${k.url(id("cristal"))}"/></g>${liquido}<g filter="${k.url(id("vidrio"))}">${solo("#ffffff")}</g>` + (frasco ? etiqueta(c, t, de512) : "")
        + (uno ? "" : k.texto(`${c.llenas}/${c.total}`, { x: cx, y: 73, tam: n === 2 ? 27 : 22, fuente: "sansGruesa", color: p.tinta, ancla: "medio" })
          + k.texto(c.completa ? `¡${c.premio}!` : c.guardados ? `${c.nombre} · ${c.guardados} gratis` : c.nombre, { x: cx, y: 88, tam: 11.5, fuente: "sansGruesa", color: c.completa || c.guardados ? luces[0] : p.suave, ancla: "medio", ancho: 286 / n - 8 }));
    };
    // El tapón y, delante del líquido, el dibujo pintado en el vidrio.
    const etiqueta = (c, t, de512) => {
      const e = t.lado / 512, [x, y, w, h, r] = FRASCO.tapon, X = t.cx + (x - 256) * e, Y = de512(y), en = { ancho: 214 * e, alto: 190 * e, marca: c.marca }, cy = de512(330);
      return `<rect x="${k.n(X)}" y="${k.n(Y)}" width="${k.n(w * e)}" height="${k.n(h * e)}" rx="${k.n(r * e)}" fill="${k.mezcla(p.acento2, p.fondo2, 0.25)}"/><rect x="${k.n(X + w * e * 0.1)}" y="${k.n(Y + h * e * 0.16)}" width="${k.n(w * e * 0.5)}" height="${k.n(h * e * 0.2)}" rx="${k.n(h * e * 0.1)}" fill="#ffffff" opacity="0.6"/><rect x="${k.n(X)}" y="${k.n(Y + h * e * 0.68)}" width="${k.n(w * e)}" height="${k.n(h * e * 0.32)}" rx="${k.n(r * e * 0.6)}" fill="#000000" opacity="0.22"/>`
        + k.dibujo({ cx: t.cx + 0.8, cy: cy + 1.4, ...en, color: p.fondo, opacidad: 0.5 }) + k.dibujo({ cx: t.cx, cy, ...en, color: "#ffffff" });
    };
    const cuerpo = filas.map(pieza).join("");
    let letras = "";
    if (uno) {
      const [c] = filas, x = 36, cifra = String(c.llenas);
      letras = k.texto(cifra, { x: x - 3, y: 118, tam: k.tam(cifra, { fuente: "sansGruesa", max: 82, ancho: 92 }), fuente: "sansGruesa", color: p.tinta })
        + k.texto(`de ${c.total}`, { x, y: 140, tam: 17, fuente: "sansGruesa", color: p.acento2 })
        + k.parrafo(v.detalle, { x, y: 161, tam: 12, ancho: 90, max: 3, color: p.suave, alto: 1.28 });
    }
    return k.defs(...defs) + cuerpo + letras;
  },
};
