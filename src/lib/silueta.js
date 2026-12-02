// ============================================================================
// LA SILUETA DE UNA IMAGEN (puro: servidor y navegador)
// ----------------------------------------------------------------------------
// De una imagen en RGBA, qué es «dibujo» y qué es fondo, en una máscara de un
// byte por píxel (0 fondo, 255 dibujo):
//   - con transparencias (un PNG de logo): el dibujo es lo opaco
//   - sin ellas (una foto, un JPG): lo que se aparta del color del borde (sirve
//     igual para un dibujo oscuro sobre blanco que para uno claro sobre negro)
//
// La usan el icono propio al guardarlo (lib/propiosImagen.js, con sharp) y el
// encuadre del editor (lib/encuadre.js) para enseñar ANTES de subir cómo quedará
// dentro de los puntos y para centrar lo que importa de un logo con margen. Una
// sola cuenta: si la vista previa y el servidor la hicieran cada uno a su
// manera, la vista previa mentiría.
// ============================================================================

/**
 * @param {Uint8Array|Uint8ClampedArray|Buffer} rgba  4 bytes por píxel
 * @param {number} ancho
 * @param {number} alto
 * @returns {{mascara: Uint8Array, transparente: boolean}}
 */
export function mascaraDeSilueta(rgba, ancho, alto) {
  const n = ancho * alto;
  let transparente = false;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 200) { transparente = true; break; }

  const mascara = new Uint8Array(n);
  if (transparente) {
    for (let p = 0; p < n; p += 1) mascara[p] = rgba[p * 4 + 3];
    return { mascara, transparente };
  }
  const luz = (p) => 0.299 * rgba[p * 4] + 0.587 * rgba[p * 4 + 1] + 0.114 * rgba[p * 4 + 2];
  let suma = 0;
  let cuenta = 0;
  for (let x = 0; x < ancho; x += 1) { suma += luz(x) + luz((alto - 1) * ancho + x); cuenta += 2; }
  for (let y = 0; y < alto; y += 1) { suma += luz(y * ancho) + luz(y * ancho + ancho - 1); cuenta += 2; }
  const fondo = suma / cuenta;
  for (let p = 0; p < n; p += 1) mascara[p] = Math.max(0, Math.min(255, (Math.abs(luz(p) - fondo) - 24) * 3));
  return { mascara, transparente };
}

/** Qué parte de la imagen es dibujo (de 0 a 1), contando lo que pasa de la mitad. */
export function partesDeTinta(mascara) {
  let tinta = 0;
  for (let p = 0; p < mascara.length; p += 1) if (mascara[p] > 128) tinta += 1;
  return mascara.length ? tinta / mascara.length : 0;
}

/** Por qué no vale de icono, o null si vale. */
export function problemaDeIcono(mascara) {
  const t = partesDeTinta(mascara);
  if (t < 0.01) return "No se distingue ningún dibujo. Prueba con un PNG con el fondo transparente o un dibujo oscuro sobre blanco.";
  if (t > 0.97) return "La imagen es toda «dibujo»: haría un cuadrado. Prueba con un PNG con el fondo transparente.";
  return null;
}

/**
 * El rectángulo que ocupa el dibujo, en píxeles: {x, y, w, h}, o null si no hay.
 * @param {Uint8Array} mascara
 * @param {number} umbral  desde qué valor cuenta como dibujo
 */
export function cajaDeMascara(mascara, ancho, alto, umbral = 128) {
  let x0 = ancho;
  let y0 = alto;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < alto; y += 1) {
    for (let x = 0; x < ancho; x += 1) {
      if (mascara[y * ancho + x] <= umbral) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
