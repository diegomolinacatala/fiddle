import sharp from "sharp";
import { ANCHO, ALTO } from "./medidas";
import { piezas, svgFondo, svgFrente, svgBanda, disenoDe } from "./dibujar";
import { tipoDe, vistaDePrograma, contexto } from "../tipos/motor";
import { versionDe } from "../rutasImagen";
import { clasicaDe, conPosterClasico, vistaClasica } from "./clasicas";

// ============================================================================
// DE SVG A PNG (servidor)
// ----------------------------------------------------------------------------
// El fondo de un diseño se rasteriza una vez y se guarda en memoria: es lo caro (luces,
// sombras) y es el mismo para todas las tarjetas de la tienda. Encima va el frente de
// cada cliente.
// ============================================================================

const ESCALA = 3;
const MAX_FONDOS = 24, MAX_ARTES = 80;
const fondos = new Map(), artes = new Map();

function recordar(mapa, tope, clave, crear) {
  const hay = mapa.get(clave);
  if (hay) { mapa.delete(clave); mapa.set(clave, hay); return hay; }
  const p = crear();
  p.catch(() => mapa.delete(clave));
  mapa.set(clave, p);
  if (mapa.size > tope) mapa.delete(mapa.keys().next().value);
  return p;
}

// `density`: librsvg dibuja a 72 ppp; a 3×, 216. Así los trazos salen nítidos.
const rasterizar = (svg, w, h, escala = ESCALA) => sharp(Buffer.from(svg), { density: 72 * escala, limitInputPixels: false }).resize(Math.round(w * escala), Math.round(h * escala), { fit: "fill" });

/** Lo que hace falta para dibujar la tarjeta de un cliente en su tienda. null en una de siempre que no va a pantalla completa. */
export function posterDe(cliente, negocio, { ctx = contexto(negocio), diseno = null, paleta = null } = {}) {
  const tipo = tipoDe(negocio) || (diseno || conPosterClasico(negocio) ? clasicaDe(negocio) : null);
  if (!tipo) return null;
  const vista = tipoDe(negocio) ? vistaDePrograma(cliente, negocio, ctx) : vistaClasica(cliente, negocio);
  return posterConVista(negocio, vista, disenoDe(diseno ?? negocio.poster?.diseno, vista, tipo.diseno), paleta);
}

/** Lo mismo con la vista ya hecha y el diseño elegido. */
export function posterConVista(negocio, vista, d, paleta = null) {
  const elegida = paleta ?? negocio.poster?.paleta ?? d.paleta;
  const p = piezas({ diseno: d, paleta: elegida, tema: negocio.tema, nombre: negocio.nombre, vista });
  return { ...p, diseno: d, vista, clave: `${negocio.slug}:${versionDe(negocio)}:${d.id}:${elegida}` };
}

/** El arte a @3x (1074×1344), en PNG. */
export function arteDe(poster) {
  const clave = `${poster.clave}:${JSON.stringify(poster.vista)}`;
  return recordar(artes, MAX_ARTES, clave, async () => {
    const fondo = await recordar(fondos, MAX_FONDOS, `${poster.clave}:${poster.claveFondo}`, () => rasterizar(svgFondo(poster), ANCHO, ALTO).flatten({ background: poster.paleta.fondo }).raw().toBuffer({ resolveWithObject: true }));
    const frente = await rasterizar(svgFrente(poster), ANCHO, ALTO).png({ compressionLevel: 1 }).toBuffer();
    const { data, info } = fondo;
    return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
      .composite([{ input: frente }]).removeAlpha()
      .png({ palette: true, quality: 95, effort: 4, dither: 1 }).toBuffer();
  });
}

/** artwork.png a las tres escalas. */
export async function imagenesDelArte(poster) {
  const x3 = await arteDe(poster);
  const menor = (k) => sharp(x3).resize(ANCHO * k, ALTO * k).png({ palette: true, quality: 90, effort: 4 }).toBuffer();
  const [x1, x2] = await Promise.all([menor(1), menor(2)]);
  return { "artwork.png": x1, "artwork@2x.png": x2, "artwork@3x.png": x3 };
}

/** La banda (la tarjeta de respaldo de iOS 26, Google) a `escala`. */
export const bandaDe = (poster, medidas, escala = 1) =>
  rasterizar(svgBanda(poster, medidas), medidas[0], medidas[1], escala).flatten({ background: poster.paleta.fondo }).png().toBuffer();

/** Las tres escalas de la banda del pase. */
export async function imagenesDeLaBanda(poster, medidas = [375, 123]) {
  const x3 = await bandaDe(poster, medidas, 3);
  const [x1, x2] = await Promise.all([1, 2].map((k) => sharp(x3).resize(medidas[0] * k, medidas[1] * k).png().toBuffer()));
  return { "strip.png": x1, "strip@2x.png": x2, "strip@3x.png": x3 };
}
