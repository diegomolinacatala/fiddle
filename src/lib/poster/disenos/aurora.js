// AURORA — tu saldo es luz. Un cielo de noche con cortinas de aurora boreal hechas rayo a rayo;
// cuanto más saldo, más alta y más viva. La cifra es de cristal líquido y flota delante.
// El fondo cambia con el saldo en cinco pasos: así no hay que dibujar un cielo por cliente.
const nivel = (v) => (v.estado === "nueva" ? 0 : 1 + Math.round(Math.max(0, Math.min(1, v.progreso ?? 1)) * 3));

export default {
  id: "aurora",
  nombre: "Aurora",
  idea: "Una aurora boreal que brilla con tu saldo",
  tipos: ["saldo", "cashback", "puntos"],
  necesita: ["titular"],
  tono: "oscura",
  paleta: "boreal",
  paletas: {
    boreal: { nombre: "Boreal", fondo: "#040916", fondo2: "#0b2140", tinta: "#ffffff", suave: "#b5c9d8", acento: "#3df0a5", acento2: "#7a5cff" },
    rosada: { nombre: "Rosada", fondo: "#0d0518", fondo2: "#2c1048", tinta: "#ffffff", suave: "#d3bfdf", acento: "#ff6fae", acento2: "#5b6cff" },
    ambar: { nombre: "Ámbar", fondo: "#12060a", fondo2: "#3d1420", tinta: "#fffaf2", suave: "#e2c4b8", acento: "#ffb14a", acento2: "#e63f78" },
  },
  claveFondo: nivel,

  fondo(v, k) {
    // Con colores de tienda muy claros se baja la luz: la letra blanca tiene que leerse encima.
    const { p } = k, n = nivel(v), freno = Math.max(0.6, Math.min(1, 0.33 / k.luz(k.mezcla(p.acento, p.acento2)))), fuerza = [0.16, 0.42, 0.66, 0.85, 1][n] * freno, al = k.azar("cielo");
    // Una cortina: rayos verticales pegados cuyo pie sigue una onda. Cada rayo es un degradado
    // que nace fuerte abajo y se pierde hacia arriba; la luz va a rachas, como en el cielo.
    const cortina = ({ y, amp, f1, f2, fase, alto, relleno, luz }) => {
      let d = "";
      const g = k.azar(`c${fase}`);
      let racha = 0.6;
      for (let x = 14; x < 346; x += 1.7) {
        const pie = y + amp * Math.sin(x * f1 + fase) + amp * 0.45 * Math.sin(x * f2 + fase * 2.3);
        // Donde la cortina se dobla (la onda gira) los rayos se juntan y brilla más.
        const pliegue = 0.5 + 0.5 * Math.cos(x * f1 + fase);
        racha += (g() - 0.5) * 0.5; racha = Math.max(0.25, Math.min(1, racha));
        const a = luz * (0.28 + 0.72 * pliegue) * racha, h = alto * (0.55 + 0.45 * racha) * (0.7 + 0.3 * pliegue);
        d += `<path d="M${k.n(x)} ${k.n(pie - h)}h2.4V${k.n(pie + 5)}h-2.4z" fill="${relleno}" fill-opacity="${k.n(Math.min(1, a) * fuerza)}"/>`;
      }
      return d;
    };
    const rayo = (id, abajo, medio, arriba) => k.lineal(id, [[0, arriba, 0], [0.45, arriba, 0.3], [0.78, medio, 0.62], [0.95, abajo, 1], [1, abajo, 0]]);
    const estrellas = Array.from({ length: 90 }, () => { const r = al(); return `<circle cx="${k.n(20 + al() * 318)}" cy="${k.n(al() ** 1.3 * 330)}" r="${k.n(0.25 + r ** 4 * 0.85)}" fill="#ffffff" fill-opacity="${k.n(0.25 + al() * 0.6)}"/>`; }).join("");
    return k.defs(
      k.lineal("cielo", [[0, p.fondo], [0.16, p.fondo], [0.45, k.mezcla(p.fondo, p.fondo2, 0.55)], [0.72, k.mezcla(p.fondo2, p.acento, 0.12 * fuerza)], [1, p.fondo]]),
      rayo("r1", k.aclarar(p.acento, 0.55), p.acento, p.acento2),
      rayo("r2", p.acento, k.mezcla(p.acento, p.acento2, 0.5), p.acento2),
      rayo("r3", k.mezcla(p.acento2, p.acento, 0.5), p.acento2, k.oscurecer(p.acento2, 0.3)),
      k.radial("resplandor", [[0, p.acento, 0.5 * fuerza], [0.5, p.acento, 0.16 * fuerza], [1, p.acento, 0]], { cx: 179, cy: 285, r: 240, puntos: true }),
      k.difuminar("suave", 1.1),
    )
      + k.lleno(k.url("cielo")) + estrellas + k.lleno(k.url("resplandor"))
      + `<g filter="${k.url("suave")}">`
      + cortina({ y: 178, amp: 20, f1: 0.021, f2: 0.05, fase: 4.4, alto: 112, relleno: k.url("r3"), luz: 0.75 })
      + cortina({ y: 238, amp: 30, f1: 0.017, f2: 0.043, fase: 1.2, alto: 160, relleno: k.url("r2"), luz: 0.7 })
      + cortina({ y: 288, amp: 34, f1: 0.019, f2: 0.031, fase: 0.2, alto: 190, relleno: k.url("r1"), luz: 0.95 })
      + `</g>`
      + k.cabecera({ fuente: "sans", tam: 14 });
  },

  frente(v, k) {
    const { p } = k, c = k.CENTRO;
    // La unidad, pequeña y arriba, para que mande la cifra. Las palabras (puntos) van detrás.
    const corta = (v.unidad || "").length <= 2, tamU = (t) => t * (corta ? 0.42 : 0.24);
    const conU = (t) => k.ancho(v.titular, { fuente: "sans", tam: t }) + (v.unidad ? t * 0.1 + k.ancho(v.unidad, { fuente: "sans", tam: tamU(t) }) : 0);
    const tam = Math.min(96, 282 / conU(1)), alto = k.alto({ fuente: "sans", tam }), base = 124 + alto / 2;
    const x0 = c - conU(tam) / 2, xU = x0 + k.ancho(v.titular, { fuente: "sans", tam }) + tam * 0.1;
    const cifra = (color, dy = 0, extra) => k.texto(v.titular, { x: x0, y: base + dy, tam, fuente: "sans", color, extra })
      + (v.unidad ? k.texto(v.unidad, { x: xU, y: (corta ? base - alto + k.alto({ fuente: "sans", tam: tamU(tam) }) : base) + dy, tam: tamU(tam), fuente: "sans", color, extra }) : "");
    // Sin saldo todavía no hay aurora: el cristal está apagado.
    const pie = v.estado === "nueva" ? p.suave : k.mezcla("#ffffff", p.acento, 0.5);
    return k.defs(
      // Cristal: blanco arriba y, abajo, la luz de la aurora que entra por la base.
      k.mascara("cristal", cifra("#ffffff")),
      k.lineal("luz", [[0, "#ffffff"], [0.5, k.mezcla("#ffffff", pie, 0.12)], [1, pie]], { x1: 0, y1: base - alto, x2: 0, y2: base, puntos: true }),
      k.difuminar("aura", 7),
    )
      + `<g filter="${k.url("aura")}" opacity="0.6">${cifra(p.fondo, 3)}</g>`
      + `<rect x="0" y="50" width="358" height="160" fill="${k.url("luz")}" mask="${k.url("cristal")}"/>`
      + k.texto(v.etiqueta, { x: c, y: 74, tam: 10, fuente: "sansGruesa", color: p.tinta, ancla: "medio", espaciado: 2.2 })
      + k.texto(v.meta?.falta || v.detalle, { x: c, y: 192, tam: 12.5, fuente: "sans", color: p.tinta, ancla: "medio", ancho: 270 });
  },
};
