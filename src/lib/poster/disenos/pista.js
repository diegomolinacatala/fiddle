import { defsPelota, pelota, falta } from "../padel";

// PISTA — la pista vista desde el foco, de noche: cada partido deja una pelota en el suelo y lo que
// falta está pintado con tiza. En el último sitio, pintado en el suelo, el premio. La red cruza por detrás del
// código. Con varias cartillas, la primera va en pelotas y las demás en posavasos con su dibujo.
export default {
  id: "pista",
  nombre: "Pista",
  idea: "La pista desde arriba: una pelota por partido y, en el último hueco, el premio",
  tipos: ["sellos"],
  sector: "padel",
  necesita: ["cartillas"],
  tono: "oscura",
  paleta: "azul",
  paletas: {
    azul: { nombre: "Azul", fondo: "#123c9c", fondo2: "#2463e0", tinta: "#ffffff", suave: "#c3d6ff", acento: "#d6f23c", acento2: "#ffb02e" },
    verde: { nombre: "Verde", fondo: "#0d4a35", fondo2: "#17805a", tinta: "#ffffff", suave: "#bfe5d3", acento: "#d6f23c", acento2: "#ffb02e" },
    tierra: { nombre: "Tierra", fondo: "#7c2c17", fondo2: "#bd4c28", tinta: "#fff8ee", suave: "#f6cfb8", acento: "#d6f23c", acento2: "#ffcf5a" },
  },

  claveFondo: (v) => v.cartillas.length > 1,

  fondo(v, k) {
    const { p } = k, fuera = k.oscurecer(p.fondo, 0.5), raya = (d, w = 3.4) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${w}" opacity="0.92"/>`;
    const malla = Array.from({ length: 46 }, (_, i) => `M${20 + i * 7} 203V225`).join("") + "M20 208.500H338M20 214H338M20 219.500H338";
    return k.defs(
      k.radial("foco1", [[0, k.aclarar(p.fondo2, 0.35), 0.95], [0.5, p.fondo2, 0.6], [1, p.fondo2, 0]], { cx: 95, cy: 95, r: 210, puntos: true }),
      k.radial("foco2", [[0, k.aclarar(p.fondo2, 0.2), 0.7], [1, p.fondo2, 0]], { cx: 300, cy: 300, r: 190, puntos: true }),
      k.radial("vineta", [[0, "#000", 0], [0.65, "#000", 0], [1, "#000", 0.42]], { cx: 179, cy: 190, r: 330, puntos: true }),
      // Césped artificial con arena: grano fino.
      `<filter id="${k.id("arena")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.5" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.6 0 0 0 -0.72"/></filter>`,
      k.difuminar("cae", 3), k.lineal("cristal", [[0, "#ffffff", 0.5], [0.5, "#ffffff", 0.12], [1, "#ffffff", 0.4]]),
    )
      + k.lleno(fuera) + `<rect x="27" y="-10" width="304" height="470" fill="${p.fondo}"/><g>${k.lleno(k.url("foco1"))}${k.lleno(k.url("foco2"))}</g>`
      + `<rect width="358" height="448" filter="${k.url("arena")}" opacity="0.2"/>`
      // Las rayas: la de saque y la central. Con varias cartillas, sin la central: cruzaría sus letras.
      + (v.cartillas.length > 1 ? raya("M27 47H331") : raya("M27 77H331") + raya("M179 77V460")) + raya("M27 392H331")
      // La red desde arriba: su sombra, la malla caída y la cinta blanca.
      + `<rect x="20" y="212" width="322" height="20" fill="#000" opacity="0.5" filter="${k.url("cae")}"/><path d="${malla}" stroke="#0a0d14" stroke-width="0.9" opacity="0.75"/><rect x="18" y="200" width="324" height="5.400" rx="1.500" fill="#ffffff"/><rect x="18" y="203.800" width="324" height="1.600" fill="#000" opacity="0.18"/>`
      + [22, 336].map((x) => `<circle cx="${x + 1.5}" cy="205" r="6" fill="#000" opacity="0.4"/><circle cx="${x}" cy="202.700" r="5.200" fill="#20242e"/><circle cx="${x - 1.2}" cy="201.200" r="1.700" fill="#8f97a8"/>`).join("")
      // Los cristales de los lados.
      + `<rect x="24" y="-5" width="3.200" height="460" fill="${k.url("cristal")}"/><rect x="331" y="-5" width="3.200" height="460" fill="${k.url("cristal")}"/>`
      + k.lleno(k.url("vineta")) + k.cabecera({ dibujo: v.cartillas.length > 1 ? null : "pala", fuente: "sansGruesa", tam: 14.5, colorMarca: p.acento });
  },

  frente(v, k) {
    const { p } = k, filas = v.cartillas, varias = filas.length > 1, defs = [...defsPelota(k), k.difuminar("sombra", 1.8)];
    const hueco = (q, lado, j, ultimo, c) => {
      const r = lado * 0.42;
      if (ultimo) return `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r * 1.06)}" fill="#ffffff" opacity="0.96"/><circle cx="${q.x}" cy="${q.y}" r="${k.n(r * 0.9)}" fill="none" stroke="${p.fondo}" stroke-width="${k.n(Math.max(0.7, r * 0.05))}" opacity="0.6"/>` + k.dibujo({ cx: q.x, cy: q.y, ancho: r * 1.12, alto: r * 1.12, color: p.fondo, marca: c.marca });
      return `<circle cx="${q.x}" cy="${q.y}" r="${k.n(r)}" fill="#000" fill-opacity="0.12" stroke="#ffffff" stroke-width="${lado < 20 ? 1 : 1.7}" stroke-dasharray="${lado < 20 ? "3 2" : "6 3.600"}" stroke-linecap="round" opacity="0.72"/>`
        + (lado < 18 ? "" : k.texto(String(j + 1), { x: q.x, y: q.y, base: "centro", tam: Math.min(19, r * 0.85), fuente: "ancha", color: "#ffffff", ancla: "medio", opacidad: 0.75 }));
    };
    const puesta = (q, lado, j, i, ultimo, c) => {
      const r = lado * 0.43, sombra = `<ellipse cx="${k.n(q.x + r * 0.5)}" cy="${k.n(q.y + r * 0.55)}" rx="${k.n(r * 1.05)}" ry="${k.n(r * 0.82)}" transform="rotate(42 ${k.n(q.x + r * 0.5)} ${k.n(q.y + r * 0.55)})" fill="#000" opacity="0.5" filter="${k.url("sombra")}"/>`;
      if (!i && !ultimo) return sombra + pelota(k, { x: q.x, y: q.y, r, giro: (j * 67 + 20) % 180 });
      const color = ultimo ? p.acento2 : "#ffffff";
      return `${sombra}<circle cx="${q.x}" cy="${q.y}" r="${k.n(r)}" fill="${color}"/><circle cx="${q.x}" cy="${q.y}" r="${k.n(r * 0.86)}" fill="none" stroke="${k.oscurecer(p.fondo, 0.25)}" stroke-width="${k.n(Math.max(0.7, r * 0.06))}" opacity="0.7"/>` + k.dibujo({ cx: q.x, cy: q.y, ancho: r * 1.08, alto: r * 1.08, color: k.oscurecer(p.fondo, 0.25), marca: c.marca });
    };
    const fila = (c, i, caja, maxFilas) => {
      const { lado, puntos } = k.rejilla(c.total, { ...caja, hueco: c.total > 24 ? 3 : varias ? 4 : 8, maxFilas });
      return puntos.map((q, j) => (j < c.llenas ? puesta : (a, b, d, _i, u, e) => hueco(a, b, d, u, e))(q, lado, j, i, j === c.total - 1, c)).join("");
    };
    if (!varias) return k.defs(...defs) + k.texto(v.detalle, { x: 36, y: 67, tam: 17, fuente: "sansGruesa", color: p.tinta, ancho: 286 }) + fila(filas[0], 0, { x0: 36, y0: 84, x1: 322, y1: 194 }, filas[0].total > 30 ? 5 : 4);
    const alto = 143 / filas.length, tres = filas.length === 3;
    return k.defs(...defs) + filas.map((c, i) => {
      const y = 54 + alto * i, tam = tres ? 13 : 16;
      return k.texto(c.nombre, { x: 36, y: y + (tres ? 10 : 14), tam, fuente: "sansGruesa", color: p.tinta, ancho: 150 }) + k.texto(falta(c), { x: 322, y: y + (tres ? 10 : 14), tam: tam * 0.86, fuente: "sansGruesa", color: c.completa || c.guardados ? p.acento : p.suave, ancla: "fin", ancho: 130 })
        + fila(c, i, { x0: 34, y0: y + (tres ? 13.5 : 19), x1: 324, y1: y + alto - (tres ? 0 : 3) }, 1);
    }).join("");
  },
};
