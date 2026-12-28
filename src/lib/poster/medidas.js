// ============================================================================
// EL PASE A PANTALLA COMPLETA (posterGeneric, iOS 27) — medidas
// ----------------------------------------------------------------------------
// En puntos del arte, que se dibuja a 358×448. Medido en un iPhone de verdad: el 18-12-2026
// (rama lab/poster-ios27, docs/POSTER-IOS27.md) y el QR y los campos otra vez el 26-12-2026,
// encajando nuestro arte sobre una captura de Víctor. Apple no lo publica.
// Si una captura nueva dice otra cosa, se cambia aquí y se mueven todos los diseños.
// ============================================================================

export const ANCHO = 358;
export const ALTO = 448;

/** Wallet recorta los lados: fuera de aquí no se ve nada. */
export const VISIBLE = { x0: 20, x1: 338, y0: 0, y1: 448 };

/** El campo de cabecera lo pone Wallet a la derecha; a la izquierda dibujamos la tienda. */
export const CABECERA = { x0: 36, x1: 322, y0: 0, y1: 45, corte: 210 };

/** Hasta dónde llega la tinta de la cabecera (icono y nombre) en cualquier diseño. A 1,4 y a 2 da píxeles enteros. */
export const ALTO_CABECERA = 55;

/** El escenario: lo que cuenta la tarjeta (cifra, progreso, medallón) cabe aquí, sin tocar el QR. */
export const ESCENA = { x0: 36, x1: 322, y0: 52, y1: 196 };

/** El trozo del arte que se ve en la banda de siempre (iOS 26, Google): el escenario y algo de aire. */
export const BANDA = { y0: 52, y1: 202 };

/**
 * La caja blanca del QR de Apple, centrada y montada sobre el panel. El código de 3 letras
 * (`altText`) va DENTRO, debajo del dibujo, y la caja crece hacia arriba: en el laboratorio, sin
 * código, empezaba en 211 y así se quedó aquí hasta verlo en un iPhone. `lado`: lo que mide el
 * dibujo; `arriba`: dónde empieza; `codigo`: la línea base de las letras.
 */
export const QR = { x0: 111, x1: 247, y0: 201, y1: 350, lado: 117.6, arriba: 209.3, codigo: 340.5 };

/** El panel esmerilado con los campos: lo dibujado ahí debajo solo se ve como mancha. */
export const PANEL = { y0: 341, y1: 448 };

/** Los campos que escribe Wallet: sus márgenes y la línea base de cada etiqueta y de cada valor. */
export const CAMPOS = {
  izquierda: 33, derecha: 326,
  cabecera: { etiqueta: 21.7, valor: 37.7, tam: 14 },
  principal: { etiqueta: 381.8, valor: 399, tam: 15.5 },
  pie: { valor: 435.6, tam: 11.8 },
};

export const CENTRO = ANCHO / 2;
