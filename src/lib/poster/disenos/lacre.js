// LACRE — cada punto es un lacre estampado en papel de algodón, con tu dibujo en relieve. El
// relieve no está pintado: cada lacre es un mapa de alturas y la luz se la pone un filtro, la misma
// para todos (por eso no se giran: la luz giraría con ellos). Lo que falta está marcado en seco en
// el papel, y el último, el del premio, es de oro.
export default {
  id: "lacre",
  nombre: "Lacre",
  idea: "Un lacre por punto, con tu dibujo en relieve; el último, de oro",
  tipos: ["sellos"],
  necesita: ["cartillas"],
  tono: "clara",
  paleta: "crema",
  paletas: {
    crema: { nombre: "Crema", fondo: "#f0e6d4", fondo2: "#dccdb2", tinta: "#3a1712", suave: "#7a4c3a", acento: "#8e0f1b", acento2: "#d89a24" },
    salvia: { nombre: "Salvia", fondo: "#dfe4d3", fondo2: "#c2cbb1", tinta: "#1d2c20", suave: "#4c6149", acento: "#174733", acento2: "#d89a24" },
    medianoche: { nombre: "Medianoche", fondo: "#151b33", fondo2: "#0b0f20", tinta: "#f6ecd9", suave: "#b6b3c4", acento: "#9c3222", acento2: "#e0a02c" },
  },

  fondo(v, k) {
    const { p } = k, claro = k.luz(p.fondo) > 0.3, cx = 178.5, cy = 281;
    // El sello en seco del papel: una roseta de cordón alrededor del código.
    const cordon = (r, ondas, a) => { const pts = Array.from({ length: 181 }, (_, i) => { const g = i * 2; return k.enCirculo(cx, cy, r + Math.sin((g * ondas * Math.PI) / 180) * a, g); }); return `M${pts.map((q) => q.join(" ")).join("L")}Z`; };
    const roseta = [112, 118, 124].flatMap((r, i) => [cordon(r, 24, 5), cordon(r, 24, -5)].map((d) => ({ d, i }))).map((x) => x.d).join("") + [104, 134, 137.5, 172, 175.5].map((r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");
    const hojas = Array.from({ length: 28 }, (_, i) => { const g = (i * 360) / 28, [x, y] = k.enCirculo(cx, cy, 155, g); return `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="13.5" transform="rotate(${k.n(g)} ${x} ${y})"/>`; }).join("");
    const enSeco = (color, dx, dy, a) => `<g transform="translate(${dx} ${dy})" fill="none" stroke="${color}" stroke-width="1.1" opacity="${a}"><path d="${roseta}"/>${hojas}</g>`;
    return k.defs(
      // Papel de algodón: ruido con luz rasante.
      `<filter id="${k.id("papel")}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.045 0.06" numOctaves="3" seed="8" result="r"/><feDiffuseLighting in="r" surfaceScale="${claro ? 1.5 : 1.8}" diffuseConstant="1.12" lighting-color="#ffffff"><feDistantLight azimuth="235" elevation="62"/></feDiffuseLighting></filter>`,
      // El sello en seco se borra donde van los lacres: dos relieves encima no se leen.
      k.lineal("baja", [[0, "#000", 1], [1, "#fff", 1]], { x1: 0, y1: 200, x2: 0, y2: 236, puntos: true }), k.mascara("abajo", k.lleno(k.url("baja"))),
      k.radial("luz", [[0, "#ffffff", claro ? 0.55 : 0.07], [0.5, "#ffffff", 0], [1, p.fondo2, claro ? 0.9 : 0.95]], { cx: 70, cy: 20, r: 480, puntos: true }),
    )
      + k.lleno(p.fondo) + `<g style="mix-blend-mode:${claro ? "multiply" : "overlay"}" opacity="${claro ? 0.8 : 0.28}"><rect width="358" height="448" filter="${k.url("papel")}"/></g>`
      + k.lleno(k.url("luz"))
      + `<g mask="${k.url("abajo")}">${enSeco("#ffffff", 0.7, 0.9, claro ? 0.75 : 0.1)}${enSeco(claro ? k.oscurecer(p.fondo2, 0.35) : "#000000", -0.3, -0.4, claro ? 0.42 : 0.5)}</g>`
      + k.cabecera({ fuente: "serif", tam: 18, colorMarca: claro ? p.acento : p.acento2 });
  },

  frente(v, k) {
    const { p } = k, claro = k.luz(p.fondo) > 0.3, filas = v.cartillas, varias = filas.length > 1;
    // Cada cartilla, su cera: la primera del color que manda y las demás en tonos que casan.
    const ceras = [p.acento, k.tono(p.acento, { giro: 150, s: 0.5, l: 0.19 }), k.tono(p.acento, { giro: 222, s: 0.45, l: 0.24 })];
    // Oro de verdad: con los colores de una tienda, `acento2` puede salir turquesa.
    const oro = "#d89a24";
    const cera = (id, c, brillo) => `<filter id="${k.id(id)}" x="-30%" y="-25%" width="165%" height="175%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="0.75" result="h"/>
      <feDiffuseLighting in="h" surfaceScale="7" diffuseConstant="1.3" lighting-color="#ffffff" result="d"><feDistantLight azimuth="232" elevation="50"/></feDiffuseLighting>
      <feSpecularLighting in="h" surfaceScale="7" specularConstant="${brillo}" specularExponent="34" lighting-color="#ffffff" result="s"><feDistantLight azimuth="232" elevation="46"/></feSpecularLighting>
      <feComponentTransfer in="SourceAlpha" result="m"><feFuncA type="linear" slope="6"/></feComponentTransfer>
      <feFlood flood-color="${c}"/><feComposite in2="d" operator="arithmetic" k1="1.08" k2="0.02" result="cd"/>
      <feComposite in="s" in2="cd" operator="arithmetic" k2="1" k3="1" result="t"/><feComposite in="t" in2="m" operator="in" result="cara"/>
      <feGaussianBlur in="m" stdDeviation="2.6"/><feOffset dx="2.2" dy="3.6" result="o"/><feFlood flood-color="${claro ? k.oscurecer(p.fondo2, 0.72) : "#000000"}" flood-opacity="0.62"/><feComposite in2="o" operator="in" result="sombra"/>
      <feMerge><feMergeNode in="sombra"/><feMergeNode in="cara"/></feMerge></filter>`;

    // El borde de la cera, que se sale al apretar: un círculo con bultos, distinto en cada uno.
    const az = k.azar("lacre");
    const borde = (r, f) => {
      const [a, b, c, d] = f, pts = Array.from({ length: 28 }, (_, i) => { const g = (i * 360) / 28, t = (g * Math.PI) / 180; return k.enCirculo(0, 0, r * (1 + 0.045 * Math.sin(2 * t + a) + 0.035 * Math.sin(3 * t + b) + 0.028 * Math.sin(5 * t + c) + 0.018 * Math.sin(8 * t + d)), g); });
      return `${k.curva([...pts, pts[0]])}Z`;
    };
    const lacre = (x, y, lado, marca, filtro) => {
      const r = lado * 0.49, f = [az() * 6, az() * 6, az() * 6, az() * 6], disco = `M${k.n(-r * 0.74)} 0a${k.n(r * 0.74)} ${k.n(r * 0.74)} 0 1 1 ${k.n(r * 1.48)} 0a${k.n(r * 0.74)} ${k.n(r * 0.74)} 0 1 1 ${k.n(-r * 1.48)} 0Z`;
      return `<g transform="translate(${x} ${y})"><g filter="${k.url(filtro)}" fill="#000000">`
        + `<path d="${borde(r, f)}" fill-opacity="0.26"/><path d="${borde(r * 0.95, f)}${disco}" fill-rule="evenodd" fill-opacity="0.24"/><path d="${borde(r * 0.89, f)}${disco}" fill-rule="evenodd" fill-opacity="0.22"/>`
        + `<circle r="${k.n(r * 0.66)}" fill="none" stroke="#000" stroke-width="${k.n(Math.max(0.6, r * 0.045))}" stroke-opacity="0.3"/>`
        + k.dibujo({ cx: 0, cy: 0, ancho: r * 0.96, alto: r * 0.92, color: "#000000", marca, opacidad: 0.34 }) + "</g></g>";
    };
    // Marcado en seco: hundido en el papel, con el número para saber cuántos son.
    const hueco = (x, y, lado, i, ultimo) => {
      const r = lado * 0.4, baja = claro ? k.oscurecer(p.fondo2, 0.42) : "#000000", sube = "#ffffff", aro = ultimo ? oro : null;
      return `<circle cx="${x + 0.7}" cy="${y + 0.9}" r="${k.n(r)}" fill="none" stroke="${sube}" stroke-width="1.3" opacity="${claro ? 0.95 : 0.24}"/><circle cx="${x}" cy="${y}" r="${k.n(r)}" fill="${baja}" fill-opacity="${claro ? 0.09 : 0.24}" stroke="${aro || baja}" stroke-width="${aro ? 1.5 : 1.1}" stroke-opacity="${aro ? 1 : 0.55}"/>`
        + (lado < 17 ? "" : k.texto(String(i + 1), { x, y, base: "centro", tam: Math.min(24, r * 0.95), fuente: "serif", color: aro ? k.mezcla(oro, p.tinta, claro ? 0.35 : 0) : p.suave, ancla: "medio", opacidad: aro ? 1 : 0.75 }));
    };

    const fila = (c, i, caja, maxFilas) => {
      const n = c.total, { lado, puntos } = k.rejilla(n, { ...caja, hueco: n > 24 ? 3 : varias ? 4.5 : 9, maxFilas });
      return puntos.map((q, j) => (j < c.llenas ? lacre(q.x, q.y, lado, c.marca, j === n - 1 ? "oro" : `cera${i}`) : hueco(q.x, q.y, lado, j, j === n - 1))).join("");
    };
    let cuerpo;
    if (!varias) {
      cuerpo = k.texto(v.detalle, { x: 36, y: 69, tam: 21, fuente: "serifCursiva", color: p.tinta, ancho: 286 }) + fila(filas[0], 0, { x0: 36, y0: 80, x1: 322, y1: 205 }, filas[0].total > 30 ? 5 : 4);
    } else {
      const alto = 152 / filas.length, tres = filas.length === 3;
      cuerpo = filas.map((c, i) => {
        const y = 52 + alto * i, letra = tres ? 14.5 : 18, dice = c.completa ? `¡${c.premio}!` : c.guardados ? `${c.guardados} gratis` : `faltan ${c.faltan}`;
        return k.texto(c.nombre, { x: 36, y: y + (tres ? 11 : 15), tam: letra, fuente: "serif", color: p.tinta, ancho: 150 })
          + k.texto(dice, { x: 322, y: y + (tres ? 11 : 15), tam: letra, fuente: "serifCursiva", color: c.completa || c.guardados ? k.mezcla(ceras[0], p.tinta, claro ? 0 : 0.55) : p.suave, ancla: "fin", ancho: 130 })
          + fila(c, i, { x0: 34, y0: y + (tres ? 17 : 20), x1: 324, y1: y + alto - (tres ? 5 : 4) }, 1);
      }).join("");
    }
    return k.defs(...filas.map((_, i) => cera(`cera${i}`, ceras[i], 0.85)), cera("oro", oro, 1)) + cuerpo;
  },
};
