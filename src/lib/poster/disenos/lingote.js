// LINGOTE — la tarjeta entera es una placa de metal, y el metal es el nivel.
// El nombre va troquelado a golpe y relleno de esmalte del color de la tienda; al lado, un
// contraste (el sello pequeño de los joyeros) por cada nivel ganado. El metal cepillado son
// rayas finísimas a lo ancho y bandas de luz a lo alto, que es como refleja de verdad.

// Cada metal: `base` es su color medio, y de `sombra` a `luz` va su reflejo.
const METALES = {
  grafito: { sombra: "#1b1d21", base: "#33363c", luz: "#5a5f68", tinta: "#f3f4f6", suave: "#bcc0c8" },
  bronce: { sombra: "#9a5c34", base: "#cf9266", luz: "#f6cfab", tinta: "#200d03", suave: "#3f1d09" },
  plata: { sombra: "#8d939c", base: "#c4c9d0", luz: "#f7f9fb", tinta: "#14171c", suave: "#31363e" },
  oro: { sombra: "#a87a22", base: "#dcb14c", luz: "#ffeeb0", tinta: "#1f1402", suave: "#432d06" },
  platino: { sombra: "#a9b1b8", base: "#dfe5e9", luz: "#ffffff", tinta: "#10151b", suave: "#2e3842" },
};
// Si el nivel se llama Bronce, Plata, Oro… manda el nombre; si no, el sitio que ocupa.
const POR_NOMBRE = [[/bronce|cobre/i, "bronce"], [/plata|silver/i, "plata"], [/\boro\b|gold/i, "oro"], [/platino|diamante|titanio/i, "platino"]];
const deNombre = (x) => POR_NOMBRE.find(([re]) => re.test(x))?.[1];
function material({ indice, total, nombre, nombres }) {
  const suyo = ({ 2: ["grafito", "oro"], 3: ["grafito", "plata", "oro"], 4: ["grafito", "bronce", "plata", "oro"] }[total] || ["grafito", "oro"])[indice] || "oro";
  return deNombre(nombre) || (nombres.some((x) => deNombre(x) === suyo) ? "platino" : suyo);
}
/** El esmalte: el color de la tienda, llevado a donde se lea sobre ese metal. */
function esmalte(k, m) {
  const claro = k.luz(m.base) < 0.2, contra = claro ? m.luz : m.base, [r, g, b] = k.p.acento.slice(1).match(/../g).map((x) => parseInt(x, 16));
  // Sobre el grafito va más apagado: un esmalte claro y vivo parece un cartel luminoso.
  const vivo = Math.max(r, g, b) - Math.min(r, g, b) > 30, s = claro ? (vivo ? 0.42 : 0.04) : null;
  let c = claro ? k.tono(k.p.acento, { s, l: 0.6 }) : k.p.acento;
  for (let l = claro ? 0.6 : 0.34; k.contraste(c, contra) < (claro ? 3.4 : 4.6) && l > 0.05 && l < 0.95; l += claro ? 0.03 : -0.03) c = k.tono(k.p.acento, { s, l });
  return c;
}
/**
 * Un rótulo hundido en el metal y relleno de esmalte. `pinta(color)` lo dibuja. La luz viene de
 * arriba a la izquierda: esa pared queda a oscuras, y el borde de enfrente brilla.
 */
const hundido = (k, id, pinta, m, color, h, [y0, y1]) => {
  const mueve = (x, y, dentro, extra = "") => `<g transform="translate(${k.n(x * h)} ${k.n(y * h)})"${extra}>${dentro}</g>`;
  return k.defs(k.mascara(id, pinta("#fff")), k.lineal(`${id}g`, [[0, k.aclarar(color, 0.22)], [0.5, k.aclarar(color, 0.05)], [0.52, color], [1, k.oscurecer(color, 0.2)]], { x1: 0, y1: y0, x2: 2.5, y2: y1, puntos: true }))
    + mueve(1, 1.2, pinta(m.luz)) + mueve(-0.7, -0.8, pinta(m.hondo), ' opacity="0.5"')
    + `<g mask="${k.url(id)}">${k.lleno(m.hondo)}${mueve(1.3, 1.7, `<g mask="${k.url(id)}">${k.lleno(k.url(`${id}g`))}</g>`)}</g>`;
};

export default {
  id: "lingote",
  nombre: "Lingote",
  idea: "Una placa de metal troquelada: el metal es tu nivel",
  tipos: ["niveles"],
  necesita: ["nivel", "titular"],
  tono: "clara",
  paleta: "botella",
  paletas: {
    botella: { nombre: "Esmalte botella", fondo: "#eef2ee", fondo2: "#d5e0d8", tinta: "#0d1c16", suave: "#3a4a42", acento: "#0c4634", acento2: "#2f8a68" },
    lacre: { nombre: "Esmalte lacre", fondo: "#f6eeec", fondo2: "#ead6d2", tinta: "#210907", suave: "#523430", acento: "#8f1d17", acento2: "#d0553f" },
    tinta: { nombre: "Esmalte negro", fondo: "#f0f0f1", fondo2: "#dcdde0", tinta: "#0e0f12", suave: "#3c3f46", acento: "#14151a", acento2: "#5a5e69" },
  },

  // Lo que Wallet escribe encima tiene que leerse sobre ese metal, no sobre la paleta.
  colores: (v) => { const m = METALES[material(v.nivel)]; return { fondo: m.base, fondo2: m.sombra, tinta: m.tinta, suave: m.suave }; },
  claveFondo: (v) => material(v.nivel),

  fondo(v, k) {
    const m = METALES[material(v.nivel)], al = k.azar("cepillo"), { x0, x1 } = k.VISIBLE;
    // El cepillado: rayas de lado a lado, casi transparentes. Van juntas por grosor (mil trazos
    // sueltos tardan) y a lo ancho, que en el PNG casi no pesa.
    const rayas = (cuantas, color, a) => Array.from({ length: 6 }, (_, g) => `<path d="${Array.from({ length: cuantas }, () => { const entera = al() < 0.6; return `M${entera ? 0 : k.n(al() * 200)} ${k.n(al() * k.ALTO)}h${entera ? 358 : k.n(120 + al() * 240)}`; }).join("")}" stroke="${color}" stroke-width="${0.25 + g * 0.09}" stroke-opacity="${k.n(a * (1.1 - g * 0.13))}"/>`).join("");
    const banda = (t) => k.mezcla(m.base, t > 0 ? m.luz : m.sombra, Math.abs(t));
    const caja = (d, r) => `M${x0 + d + r} ${d}H${x1 - d - r}A${r} ${r} 0 0 1 ${x1 - d} ${d + r}V${k.ALTO - d - r}A${r} ${r} 0 0 1 ${x1 - d - r} ${k.ALTO - d}H${x0 + d + r}A${r} ${r} 0 0 1 ${x0 + d} ${k.ALTO - d - r}V${d + r}A${r} ${r} 0 0 1 ${x0 + d + r} ${d}Z`;
    // El cajeado donde se asienta el QR.
    const q = { x: k.QR.x0 - 8, y: k.QR.y0 - 7, w: k.QR.x1 - k.QR.x0 + 16, h: k.QR.y1 - k.QR.y0 + 15 };
    const hueco = (d, relleno, extra = "") => `<rect x="${q.x + d}" y="${q.y + d}" width="${q.w - d * 2}" height="${q.h - d * 2}" rx="${15 - d}" ${relleno} ${extra}/>`;
    return k.defs(
      k.lineal("metal", [[0, banda(-0.25)], [0.14, banda(0.3)], [0.27, banda(0.05)], [0.42, banda(-0.35)], [0.56, banda(0.1)], [0.7, banda(0.85)], [0.8, banda(0.25)], [0.92, banda(-0.3)], [1, banda(-0.05)]], { x1: 0, y1: 40, x2: 358, y2: 0, puntos: true }),
      k.lineal("alto", [[0, m.luz, 0.35], [0.22, m.luz, 0], [0.6, m.sombra, 0], [1, m.sombra, 0.55]], { x1: 0, y1: 0, x2: 0, y2: 448, puntos: true }),
      k.lineal("canto", [[0, m.luz], [0.3, k.mezcla(m.luz, m.base, 0.5)], [0.6, m.base], [1, k.oscurecer(m.sombra, 0.35)]], { x1: 40, y1: 0, x2: 318, y2: 448, puntos: true }),
      k.lineal("fondoQR", [[0, k.oscurecer(m.sombra, 0.4)], [0.12, m.sombra], [1, k.mezcla(m.base, m.sombra, 0.3)]]),
      k.lineal("labio", [[0, k.oscurecer(m.sombra, 0.5)], [1, m.luz]]),
    )
      + k.lleno(k.url("metal")) + k.lleno(k.url("alto")) + rayas(80, m.luz, 0.2) + rayas(80, k.oscurecer(m.sombra, 0.3), 0.13)
      + `<path d="${caja(-2, 16)}${caja(4.5, 12)}" fill="${k.url("canto")}" fill-rule="evenodd"/><path d="${caja(4.5, 12)}" fill="none" stroke="${k.oscurecer(m.sombra, 0.3)}" stroke-width="0.7" stroke-opacity="0.7"/><path d="${caja(5.3, 11.4)}" fill="none" stroke="${m.luz}" stroke-width="0.7" stroke-opacity="0.8"/>`
      + hueco(0, `fill="${k.url("fondoQR")}"`) + hueco(0, `fill="none" stroke="${k.url("labio")}" stroke-width="1.3"`)
      + k.cabecera({ fuente: "ancha", tam: 12, color: m.tinta });
  },

  frente(v, k) {
    const m0 = METALES[material(v.nivel)], m = { ...m0, hondo: k.oscurecer(m0.sombra, 0.62) }, color = esmalte(k, m), { indice, total } = v.nivel;
    // Con tilde (ÉLITE) hay que dejarle sitio debajo de los contrastes.
    const nombre = v.titular.toUpperCase(), tilde = /[ÁÉÍÓÚÀÈÒÜÏÑ]/.test(nombre), tam = k.tam(nombre, { fuente: "ancha", max: tilde ? 64 : 84, ancho: 284 }), alto = k.alto({ fuente: "ancha", tam });
    const medio = tilde ? 129 : 121, base = medio + alto / 2, h = Math.max(0.55, tam / 78);
    // La B y la E de esta letra tienen el lomo quebrado y aquí parece un fallo: se les pone recto con una I encima.
    const letra = (t, x, c) => k.texto(t, { x, y: base, tam, fuente: "ancha", color: c }), mide = (t) => k.ancho(t, { fuente: "ancha", tam });
    const lomos = Array.from(nombre).flatMap((c, i, todas) => ("BEÉÈ".includes(c) ? [36 + mide(todas.slice(0, i + 1).join("")) - mide(c) - tam * 0.023] : []));
    const letras = hundido(k, "nombre", (c) => letra(nombre, 36, c) + lomos.map((x) => letra("I", x, c)).join(""), m, color, h, [base - alto, base]);
    // Los contrastes: el de la tienda y uno por nivel ganado. Los que faltan, solo marcados.
    const troquel = (cx, lado, dentro) => { const f = (c, d = 0) => `<rect x="${k.n(cx - lado / 2 + d)}" y="${57.5 + d}" width="${lado - d * 2}" height="${17 - d * 2}" rx="${8.5 - d}" fill="${c}"/>`; return `<g transform="translate(0.7 0.9)">${f(m.luz)}</g>${f(m.hondo)}<g transform="translate(0.4 0.6)">${f(k.mezcla(m.base, m.sombra, 0.75), 0.4)}</g>${dentro}`; };
    const relieve = (pinta) => `<g transform="translate(0.5 0.6)">${pinta(m.hondo)}</g>${pinta(k.luz(m.base) < 0.2 ? k.aclarar(m.luz, 0.45) : m.luz)}`;
    const contrastes = troquel(52, 32, relieve((c) => k.marca({ cx: 52, cy: 66, lado: 17, color: c })))
      + Array.from({ length: total }, (_, i) => { const cx = 82 + i * 21; return i <= indice ? troquel(cx, 17, relieve((c) => k.texto(String(i + 1), { x: cx, y: 66, tam: 10, fuente: "ancha", color: c, ancla: "medio", base: "centro" }))) : `<circle cx="${cx}" cy="66" r="7.6" fill="none" stroke="${m.hondo}" stroke-width="0.8" stroke-dasharray="1.6 1.6" stroke-opacity="0.75"/>`; }).join("");
    // La regla: las muescas que faltan hasta el nivel siguiente; las andadas, con esmalte.
    const n = 40, hechas = Math.round((v.progreso ?? 1) * n), paso = 286 / n;
    const muesca = (i) => `M${k.n(36.8 + i * (paso - 0.04))} 168v${i % 10 ? 5.5 : 9}`;
    const lista = (desde, hasta) => Array.from({ length: Math.max(0, hasta - desde) }, (_, i) => muesca(desde + i)).join("");
    const regla = `<path d="${lista(0, n + 1)}" transform="translate(0.8 0.8)" stroke="${m.luz}" stroke-width="1.4" stroke-opacity="0.7"/><path d="${lista(hechas, n + 1)}" stroke="${m.hondo}" stroke-width="1.2" stroke-opacity="0.55"/><path d="${lista(0, hechas + 1)}" stroke="${color}" stroke-width="2.4"/>`;
    return contrastes + letras + regla
      + k.texto(v.detalle, { x: 36, y: 194, tam: 12, fuente: "sans", color: m.tinta, ancho: 286 });
  },
};
