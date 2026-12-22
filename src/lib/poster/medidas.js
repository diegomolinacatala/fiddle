// ============================================================================
// EL PASE A PANTALLA COMPLETA (posterGeneric, iOS 27) — medidas
// ----------------------------------------------------------------------------
// En puntos del arte, que se dibuja a 358×448. Medido en un iPhone de verdad el
// 18-12-2026 (rama lab/poster-ios27, docs/POSTER-IOS27.md): Apple no lo publica.
// Si una captura nueva dice otra cosa, se cambia aquí y se mueven todos los diseños.
// ============================================================================

export const ANCHO = 358;
export const ALTO = 448;

/** Wallet recorta los lados: fuera de aquí no se ve nada. */
export const VISIBLE = { x0: 20, x1: 338, y0: 0, y1: 448 };

/** El campo de cabecera lo pone Wallet a la derecha; a la izquierda dibujamos la tienda. */
export const CABECERA = { x0: 36, x1: 322, y0: 0, y1: 45, corte: 210 };

/** El escenario: lo que cuenta la tarjeta (cifra, progreso, medallón) cabe aquí. */
export const ESCENA = { x0: 36, x1: 322, y0: 52, y1: 202 };

/** El QR de Apple, en su caja blanca, centrado y montado sobre el panel. */
export const QR = { x0: 109, x1: 248, y0: 211, y1: 350 };

/** El panel esmerilado con los campos: lo dibujado ahí debajo solo se ve como mancha. */
export const PANEL = { y0: 340, y1: 448 };

export const CENTRO = ANCHO / 2;
