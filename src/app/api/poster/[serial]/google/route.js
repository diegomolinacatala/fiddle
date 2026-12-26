import sharp from "sharp";
import { getCliente, getNegocio } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import { posterDe, arteDe } from "@/lib/poster/render";
import { VISIBLE, CABECERA } from "@/lib/poster/medidas";
import { rutaImagenGrande } from "@/lib/google/pase";
import { limiteEnMemoria } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/poster/<serial>/google?v=<programa_v>&d=<huella> -> la imagen grande de la tarjeta
// de Google Wallet (`heroImage`, 1032×812 PNG) en las tiendas con la tarjeta a pantalla completa.
// Pública como /api/imagen: la descarga Google desde sus servidores, sin sesión. El serial es la
// llave de la tarjeta y el dibujo no lleva el nombre de nadie.
//
// Es el mismo arte del iPhone, de la mitad de arriba, con los bordes de arriba y abajo
// transparentes: el color de la tarjeta es el fondo del diseño (construirClase), así que no se
// ve dónde acaba la imagen. El nombre de la tienda que lleva dibujado se tapa: Google ya
// lo pone encima, y repetido unos centímetros más abajo parece un fallo.

const TAM = [1032, 812]; // lo que pide Google desde 2026
const ESCALA = 3; // la de arteDe
const ARRIBA = 14; // en puntos del arte: por encima no hay nada que ver
const MAX_EN_MEMORIA = 40;
const dibujadas = new Map(); // lo que enseña -> Promise<Buffer>

// Por tarjeta y no por IP: las pide Google, siempre desde los mismos sitios, y una campaña
// a toda la tienda son cientos a la vez. Una tarjeta sola no necesita tantas.
const LIMITE = { max: 30, ventanaMs: 60 * 1000 };

const PASO = TAM[0] / (VISIBLE.x1 - VISIBLE.x0); // de puntos del arte a píxeles de Google
const SUAVE = 12; // cuánto se difumina el parche del nombre, que acaba dos veces eso más allá: si no, asomaban sus últimas letras
const MARGEN = 300; // por la izquierda: sharp recorta lo de fuera antes de difuminar, y el borde saldría a medias

/** Lo que se ve de la imagen: todo menos los bordes de arriba y abajo, que se van apagando. */
const bordes = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TAM[0]}" height="${TAM[1]}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">`
  + `<stop offset="0" stop-opacity="0"/><stop offset="0.095" stop-opacity="1"/><stop offset="0.7" stop-opacity="1"/><stop offset="1" stop-opacity="0"/>`
  + `</linearGradient></defs><rect width="${TAM[0]}" height="${TAM[1]}" fill="url(#g)"/></svg>`,
);

/**
 * El parche que tapa el nombre, del color de ESTA tarjeta: en un diseño que cambia con el
 * nivel (oro, plata) no es el de la clase, y con un hueco transparente se veía un mordisco.
 */
const parche = (fondo) => sharp(Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TAM[0] + MARGEN}" height="${TAM[1]}" viewBox="${-MARGEN} 0 ${TAM[0] + MARGEN} ${TAM[1]}">`
  + `<filter id="b" x="-40%" y="-60%" width="180%" height="220%"><feGaussianBlur stdDeviation="${SUAVE * PASO} ${3.5 * PASO}"/></filter>`
  + `<rect x="${-MARGEN}" y="${-MARGEN}" width="${(CABECERA.corte + 2 * SUAVE - VISIBLE.x0) * PASO + MARGEN}" height="${(CABECERA.y1 - 2 - ARRIBA) * PASO + MARGEN}" fill="${fondo}" filter="url(#b)"/></svg>`,
)).extract({ left: MARGEN, top: 0, width: TAM[0], height: TAM[1] }).png({ compressionLevel: 1 }).toBuffer();

async function dibujar(poster) {
  const ancho = (VISIBLE.x1 - VISIBLE.x0) * ESCALA;
  const recorte = await sharp(await arteDe(poster))
    .extract({ left: VISIBLE.x0 * ESCALA, top: ARRIBA * ESCALA, width: ancho, height: Math.round((ancho * TAM[1]) / TAM[0]) })
    .resize(...TAM, { fit: "fill" }).ensureAlpha().png({ compressionLevel: 1 }).toBuffer();
  // Sin paleta de colores: con 256, el borde transparente salía a rayas.
  return sharp(recorte)
    .composite([{ input: await parche(poster.paleta.fondo) }, { input: bordes, blend: "dest-in" }])
    .png({ compressionLevel: 9 }).toBuffer();
}

/** Por lo que enseña, nunca por el serial: así no hay forma de darle a uno la de otro. */
function imagenDe(poster) {
  const clave = `${poster.clave}:${JSON.stringify(poster.vista)}`;
  const hecha = dibujadas.get(clave);
  if (hecha) return hecha;
  if (dibujadas.size >= MAX_EN_MEMORIA) dibujadas.delete(dibujadas.keys().next().value);
  const p = dibujar(poster);
  p.catch(() => dibujadas.delete(clave));
  dibujadas.set(clave, p);
  return p;
}

export async function GET(request, { params }) {
  try {
    const { serial } = await params;
    if (limiteEnMemoria(`heroe:${serial}`, LIMITE)) return jsonError("Demasiadas consultas", 429);
    const pedida = await getCliente(serial);
    if (!pedida) return jsonError("Tarjeta no encontrada", 404);
    if (pedida.borrado_en) return jsonError("Esta tarjeta se ha borrado", 410);
    const cliente = pedida.fusionado_en ? await clienteVigente(getCliente, serial) : pedida;
    const negocio = cliente ? await getNegocio(cliente.negocio) : null;
    if (!negocio || !aPantallaCompleta(negocio)) return jsonError("Tarjeta no encontrada", 404);

    const url = new URL(request.url);
    const imagen = await imagenDe(posterDe(cliente, negocio));
    // Se puede guardar solo si la dirección es la de AHORA: con una vieja, Google recordaría
    // el saldo de hoy como si fuera el de entonces. Sin `s-maxage`: en nuestra CDN no se queda,
    // y al borrar la tarjeta deja de verse en el momento.
    const alDia = `${url.pathname}${url.search}` === rutaImagenGrande(cliente, negocio);
    return new Response(imagen, {
      headers: { "content-type": "image/png", "cache-control": alDia ? "public, max-age=86400" : "no-store" },
    });
  } catch (e) {
    return errorInterno("poster google", e);
  }
}
