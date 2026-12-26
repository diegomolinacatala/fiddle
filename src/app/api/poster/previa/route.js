import { NextResponse } from "next/server";
import { getNegocio } from "@/lib/store";
import { esSlug, ESTILOS, temaPorDefecto, normalizarPoster } from "@/lib/negocios";
import { patchNegocio } from "@/lib/validacion";
import { prepararPropios } from "@/lib/propiosServidor";
import { camposDelPoster } from "@/lib/apple/pase";
import { TIPOS, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { conTiposNuevos } from "@/lib/tipos/disponibles";
import { posterDe } from "@/lib/poster/render";
import { catalogoDeDisenos, posterValido } from "@/lib/poster/catalogo";
import { limiteEnMemoria } from "@/lib/limitador";
import { jsonError, errorInterno, exigirNegocio } from "@/lib/http";
import { webpDe, coloresDe, ESCALA_VISTA } from "../arte";
import { muestraDe } from "../muestra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El editor pide una por cada cambio (con pausa entre teclas): 120 al minuto sobra.
const LIMITE = { max: 120, ventanaMs: 60 * 1000 };

const MAX_ESTADO = 8000; // letras: una colección entera cabe de sobra

const objeto = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);

// POST /api/poster/previa -> cómo quedaría la tarjeta, SIN guardar nada. Del dueño (o el admin).
//   body: { negocio, tipo?, programa?, poster?, tema?, nombre?, ejemplo?, estado?, catalogo? }
//     tipo, programa, poster, tema, nombre   lo que se está probando; lo que falte, lo guardado
//     ejemplo                                qué ejemplo del tipo se enseña (0, el que mejor luce)
//     estado                                 en vez de un ejemplo, una tarjeta con eso (null: recién sacada);
//                                            la ficha del cliente y los avisos ya lo tienen a mano
//     catalogo                               además, los diseños que valen para ese tipo
//   -> { imagen, campos, paleta, diseno, paletaId, ejemplos, disenos? }
//
// Lo que llega se limpia igual que al guardar (lib/validacion.js): colores solo #rrggbb,
// dibujos solo los de todos o los suyos. Acaba dentro de un SVG que abre sharp.
export async function POST(request) {
  const body = objeto(await request.json().catch(() => null)) || {};
  const slug = body.negocio;
  if (!esSlug(slug)) return jsonError("negocio desconocido", 404);
  const { respuesta } = await exigirNegocio(request, slug, "manager");
  if (respuesta) return respuesta;
  if (limiteEnMemoria(`previa:${slug}`, LIMITE)) return jsonError("Demasiadas vistas seguidas. Espera un momento.", 429);

  try {
    const actual = await getNegocio(slug);
    if (!actual) return jsonError("negocio desconocido", 404);
    const tipo = body.tipo === undefined ? actual.tipo : String(body.tipo);
    if (!Object.hasOwn(TIPOS, tipo) || !conTiposNuevos(actual)) return jsonError("Ese tipo de tarjeta no tiene vista previa", 400);

    const negocio = await borrador(actual, tipo, body);
    if (negocio.error) return jsonError(negocio.error, 400);

    const ctx = contexto(negocio);
    let cliente = muestraDe(negocio, body.ejemplo, ctx);
    // El tipo lo limpia al leerlo (alDia): solo cifras, fechas e ids de los suyos.
    if (body.estado !== undefined) {
      if (JSON.stringify(body.estado).length > MAX_ESTADO) return jsonError("Esa tarjeta no se puede dibujar", 400);
      cliente = { ...cliente, programa: { [tipo]: objeto(body.estado) } };
    }
    const poster = posterDe(cliente, negocio, { ctx });
    const imagen = await webpDe(poster, ESCALA_VISTA);
    // Los del pase de verdad: con una promo puesta, el pie es la promo.
    const { headerFields: [cabecera = null], primaryFields: principales, footerFields: [pie = null], backFields: reverso } = camposDelPoster(cliente, negocio);
    return NextResponse.json({
      imagen: `data:image/webp;base64,${imagen.toString("base64")}`,
      campos: { cabecera, principales, pie, reverso },
      paleta: coloresDe(poster),
      diseno: poster.diseno.id,
      paletaId: negocio.poster?.diseno === poster.diseno.id && negocio.poster.paleta ? negocio.poster.paleta : poster.diseno.paleta,
      ejemplos: TIPOS[tipo].ejemplos(negocio.programa, ctx).map((e) => e.nombre),
      ...(body.catalogo === true ? { disenos: catalogoDeDisenos(tipo, { programa: negocio.programa, tema: negocio.tema, negocio }) } : {}),
    }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return errorInterno("poster previa", e);
  }
}

/** La tienda como quedaría con lo que se está probando, o { error }. */
async function borrador(actual, tipo, body) {
  const guardada = actual.tipo === tipo ? actual.programa : actual.programas?.[tipo];
  const programa = normalizarPrograma(tipo, { ...(guardada || {}), ...(objeto(body.programa) || {}) });
  // Sin decir nada, el diseño guardado; con algo que no existe, el de partida del tipo.
  const pedido = normalizarPoster(body.poster);
  const poster = body.poster === undefined ? (actual.tipo === tipo ? actual.poster : null) : pedido && posterValido(pedido) ? pedido : null;

  let tema = actual.tema;
  if (objeto(body.tema)) {
    const r = patchNegocio({ tema: body.tema }, [], { ESTILOS, temaPorDefecto });
    if (r.error) return r;
    if (r.patch.tema) {
      const p = await prepararPropios(actual.slug, r.patch, actual);
      if (p.error) return p;
      tema = { ...actual.tema, ...p.patch.tema };
    }
  }
  const nombre = typeof body.nombre === "string" && body.nombre.trim() ? body.nombre.trim().slice(0, 60) : actual.nombre;
  return { ...actual, nombre, tipo, programa, poster, tema };
}
