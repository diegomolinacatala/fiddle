import { mascaraDeSilueta, cajaDeMascara } from "./silueta";
import { ANCHO_MAX, ANCHO_MIN } from "./logo";

// ============================================================================
// ENCUADRAR UNA IMAGEN ANTES DE SUBIRLA (puro: la cuenta del editor)
// ----------------------------------------------------------------------------
// Como al poner una foto de perfil: la imagen se arrastra y se acerca debajo de
// un MARCO fijo (el rectángulo de puntos) y lo que queda dentro es lo que se
// sube. El marco del logo además se estira a lo ancho (de cuadrado a 3,2:1, lo
// que deja Apple: 160 × 50 puntos), y lo que sale tiene esa proporción.
//
// Todo en píxeles de la escena (el recuadro donde se arrastra):
//   marco   {ancho, alto}     centrado en la escena
//   estado  {zoom, cx, cy}    zoom = píxeles de escena por píxel de imagen;
//                             (cx, cy) = cuánto se aparta el centro de la imagen
//                             del centro del marco
//   imagen  {ancho, alto}     en píxeles de la imagen
//
// El componente (app/[negocio]/manager/Encuadre.js) solo pinta y escucha el
// dedo; las cuentas, aquí y con sus tests.
// ============================================================================

export const PROPORCION_MAX = ANCHO_MAX; // el logo más ancho que pinta Apple (lib/logo.js)
const IMAN = ANCHO_MIN - 1;               // tan cerca del cuadrado, es cuadrado

export const proporcionDe = (marco) => marco.ancho / marco.alto;

/** Proporción dentro de lo que deja Apple, y cuadrada si se queda a nada. */
export function proporcionValida(p) {
  const v = Math.min(PROPORCION_MAX, Math.max(1, Number(p) || 1));
  return v - 1 < IMAN ? 1 : Math.round(v * 100) / 100;
}

/**
 * El marco dentro de la escena, con su margen. Si se puede estirar, su alto es
 * el que deja sitio al más ancho (así estirarlo no cambia el alto).
 */
export function marcoPara(escena, { proporcion = 1, estirable = false, margen = 18 } = {}) {
  const w = Math.max(40, escena.ancho - margen * 2);
  const h = Math.max(40, escena.alto - margen * 2);
  if (estirable) {
    const alto = Math.min(h, w / PROPORCION_MAX);
    return { ancho: alto * proporcionValida(proporcion), alto };
  }
  const alto = Math.min(h, w / proporcion);
  return { ancho: alto * proporcion, alto };
}

/** Otro ancho para el marco estirable (al arrastrar sus lados), dentro de lo que deja Apple. */
export function conAncho(marco, ancho) {
  return { ...marco, ancho: marco.alto * proporcionValida(ancho / marco.alto) };
}

const cubre = (imagen, marco) => Math.max(marco.ancho / imagen.ancho, marco.alto / imagen.alto);
const cabe = (imagen, marco) => Math.min(marco.ancho / imagen.ancho, marco.alto / imagen.alto);

/**
 * Hasta dónde se aleja y se acerca. `cubrir`: la imagen tiene que llenar el marco
 * (la foto de la banda va a sangre); si no, se puede alejar y dejar aire (un
 * logo con transparencias).
 */
export function limitesDeZoom(imagen, marco, cubrir) {
  const min = cubrir ? cubre(imagen, marco) : cabe(imagen, marco) * 0.4;
  return { min, max: Math.max(cubre(imagen, marco), cabe(imagen, marco)) * 8 };
}

/** El estado dentro de sus límites: ni más zoom del que hay, ni la imagen fuera del marco. */
export function limitar(estado, imagen, marco, cubrir) {
  const { min, max } = limitesDeZoom(imagen, marco, cubrir);
  const zoom = Math.min(max, Math.max(min, estado.zoom));
  const w = imagen.ancho * zoom;
  const h = imagen.alto * zoom;
  // Cubriendo: ningún borde de la imagen entra en el marco. Sin cubrir: el centro
  // de la imagen no sale del marco (o de sí misma, si es más grande).
  const mx = cubrir ? Math.max(0, (w - marco.ancho) / 2) : Math.max(marco.ancho / 2, (w - marco.ancho) / 2);
  const my = cubrir ? Math.max(0, (h - marco.alto) / 2) : Math.max(marco.alto / 2, (h - marco.alto) / 2);
  return { zoom, cx: Math.min(mx, Math.max(-mx, estado.cx)), cy: Math.min(my, Math.max(-my, estado.cy)) };
}

/**
 * Cómo empieza: lo que importa de la imagen (`caja`, el dibujo sin su margen
 * vacío) centrado y llenando el marco. Una foto, llenándolo entero.
 */
export function encuadreInicial(imagen, marco, { caja = null, cubrir = false } = {}) {
  const c = caja || { x: 0, y: 0, w: imagen.ancho, h: imagen.alto };
  const zoom = cubrir ? cubre(imagen, marco) : Math.min(marco.ancho / c.w, marco.alto / c.h) * 0.92;
  const cx = (imagen.ancho / 2 - (c.x + c.w / 2)) * zoom;
  const cy = (imagen.alto / 2 - (c.y + c.h / 2)) * zoom;
  return limitar({ zoom, cx, cy }, imagen, marco, cubrir);
}

/** Acercar o alejar `factor` veces sin que se mueva lo que hay bajo `punto` (relativo al centro del marco). */
export function zoomEn(estado, factor, punto = { x: 0, y: 0 }) {
  const zoom = estado.zoom * factor;
  const k = zoom / estado.zoom;
  return { zoom, cx: punto.x + (estado.cx - punto.x) * k, cy: punto.y + (estado.cy - punto.y) * k };
}

/** Lo que queda dentro del marco, en píxeles de la imagen (puede salirse de ella: eso es aire). */
export function recorte(estado, imagen, marco) {
  return {
    x: imagen.ancho / 2 + (-marco.ancho / 2 - estado.cx) / estado.zoom,
    y: imagen.alto / 2 + (-marco.alto / 2 - estado.cy) / estado.zoom,
    w: marco.ancho / estado.zoom,
    h: marco.alto / estado.zoom,
  };
}

/**
 * Dónde pintar la imagen ENTERA en un lienzo de salida de `salida.ancho` ×
 * `salida.alto` para que salga lo del marco: {x, y, w, h} para drawImage.
 */
export function dibujoEnSalida(estado, imagen, marco, salida) {
  const k = salida.ancho / marco.ancho;
  const w = imagen.ancho * estado.zoom * k;
  const h = imagen.alto * estado.zoom * k;
  return { x: (marco.ancho / 2 + estado.cx) * k - w / 2, y: (marco.alto / 2 + estado.cy) * k - h / 2, w, h };
}

/** El tamaño de lo que se sube: `lado` de ancho (o de alto, si es más alta) con la proporción del marco. */
export function tamDeSalida(marco, lado) {
  const p = proporcionDe(marco);
  return p >= 1 ? { ancho: lado, alto: Math.round(lado / p) } : { ancho: Math.round(lado * p), alto: lado };
}

/**
 * Lo que importa de una imagen ya leída en RGBA: el dibujo sin el margen vacío
 * (blanco o transparente), con un poco de holgura. null si no se distingue nada
 * o es casi toda dibujo (una foto): entonces se encuadra entera.
 */
export function cajaDeTinta(rgba, ancho, alto) {
  const { mascara } = mascaraDeSilueta(rgba, ancho, alto);
  const c = cajaDeMascara(mascara, ancho, alto, 40);
  if (!c || c.w * c.h > ancho * alto * 0.9) return null;
  const hx = c.w * 0.04;
  const hy = c.h * 0.04;
  return { x: c.x - hx, y: c.y - hy, w: c.w + hx * 2, h: c.h + hy * 2 };
}
