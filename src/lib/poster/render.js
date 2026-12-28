import sharp from "sharp";
import { ANCHO, ALTO } from "./medidas";
import { createHash } from "node:crypto";
import { piezas, svgFondo, svgFrente, svgArte, capasDelArte, capasDeLaBanda, svgSobre, disenoDe } from "./dibujar";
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
export const rasterizar = (svg, w, h, escala = ESCALA) => sharp(Buffer.from(svg), { density: 72 * escala, limitInputPixels: false }).resize(Math.round(w * escala), Math.round(h * escala), { fit: "fill" });

const huella = (texto) => createHash("sha1").update(texto).digest("base64url");

/**
 * Un dibujo de una pasada, con lo de debajo (luces, telas, sombras: tres cuartas partes del trabajo) guardado
 * de una vez para otra. Lo llevan igual todas las tarjetas de la tienda y al cambiar el nombre o el premio.
 *
 * IDÉNTICO a dibujarlo entero, píxel a píxel (hay un test): la imagen guardada va DENTRO del SVG y librsvg
 * sigue pintando encima como si acabara de dibujarla (componer dos imágenes redondea los bordes). Solo vale
 * si la escala da píxeles enteros.
 */
const MAX_BASES = 12; // de 2 a 4 MB cada una
const bases = new Map();
async function sobreBase({ debajo, encima }, [w, h], escala, background) {
  // La clave es el propio dibujo: no hay forma de darle a una tienda el fondo de otra.
  const uri = await recordar(bases, MAX_BASES, `${escala}:${background}:${huella(debajo)}`, async () =>
    `data:image/png;base64,${(await rasterizar(debajo, w, h, escala).flatten({ background }).png({ compressionLevel: 1 }).toBuffer()).toString("base64")}`);
  return sharp(Buffer.from(svgSobre(uri, encima, [w * escala, h * escala], [w, h])), { limitInputPixels: false }).flatten({ background });
}

/** El arte entero a `escala`, para acabarlo en el formato que haga falta. */
export async function artePlano(poster, escala) {
  const background = poster.paleta.fondo;
  if (!Number.isInteger(ANCHO * escala) || !Number.isInteger(ALTO * escala)) return rasterizar(svgArte(poster), ANCHO, ALTO, escala).flatten({ background });
  return sobreBase(capasDelArte(poster), [ANCHO, ALTO], escala, background);
}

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

// Los píxeles tal cual, de un paso al siguiente: guardarlos en PNG para volver a leerlos era tiempo tirado.
const deCrudo = ({ info: { width, height, channels } }) => ({ raw: { width, height, channels } });

/** El arte a @3x (1074×1344), en PNG. */
export function arteDe(poster) {
  const clave = `${poster.clave}:${JSON.stringify(poster.vista)}`;
  return recordar(artes, MAX_ARTES, clave, async () => {
    const fondo = await recordar(fondos, MAX_FONDOS, `${poster.clave}:${poster.claveFondo}`, () => rasterizar(svgFondo(poster), ANCHO, ALTO).flatten({ background: poster.paleta.fondo }).raw().toBuffer({ resolveWithObject: true }));
    const frente = await rasterizar(svgFrente(poster), ANCHO, ALTO).raw().toBuffer({ resolveWithObject: true });
    return sharp(fondo.data, deCrudo(fondo))
      .composite([{ input: frente.data, ...deCrudo(frente) }]).removeAlpha()
      .png({ palette: true, quality: 95, effort: 4, dither: 1 }).toBuffer();
  });
}

/** artwork.png a las tres escalas. */
export async function imagenesDelArte(poster) {
  const x3 = await arteDe(poster), leida = await sharp(x3).raw().toBuffer({ resolveWithObject: true });
  const menor = (k) => sharp(leida.data, deCrudo(leida)).resize(ANCHO * k, ALTO * k).png({ palette: true, quality: 90, effort: 4 }).toBuffer();
  const [x1, x2] = await Promise.all([menor(1), menor(2)]);
  return { "artwork.png": x1, "artwork@2x.png": x2, "artwork@3x.png": x3 };
}

/** La banda (la tarjeta de respaldo de iOS 26, Google) a `escala`. */
export const bandaDe = async (poster, medidas, escala = 1) => (await bandaPlana(poster, medidas, escala)).png().toBuffer();
const bandaPlana = (poster, medidas, escala) => sobreBase(capasDeLaBanda(poster, medidas), medidas, escala, poster.paleta.fondo);

/** Las tres escalas de la banda del pase. */
export async function imagenesDeLaBanda(poster, medidas = [375, 123]) {
  const plana = await (await bandaPlana(poster, medidas, 3)).raw().toBuffer({ resolveWithObject: true }), de = () => sharp(plana.data, deCrudo(plana));
  const [x3, x1, x2] = await Promise.all([de(), ...[1, 2].map((k) => de().resize(medidas[0] * k, medidas[1] * k))].map((x) => x.png().toBuffer()));
  return { "strip.png": x1, "strip@2x.png": x2, "strip@3x.png": x3 };
}
