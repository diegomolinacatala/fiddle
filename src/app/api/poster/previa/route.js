import { NextResponse } from "next/server";
import { getNegocio } from "@/lib/store";
import { esSlug, ESTILOS, temaPorDefecto, normalizarPoster } from "@/lib/negocios";
import { patchNegocio } from "@/lib/validacion";
import { prepararPropios } from "@/lib/propiosServidor";
import { camposDelPoster } from "@/lib/apple/pase";
import { TIPOS, contexto, normalizarPrograma } from "@/lib/tipos/motor";
import { conEspeciales, conTiposNuevos } from "@/lib/tipos/disponibles";
import { clasicaDe, ejemplosClasicos } from "@/lib/poster/clasicas";
import { CONTADORES, GUARDADOS } from "@/lib/cartillas";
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
//     meta, premio, cartillas, cuentas       en una cartilla de puntos: sus reglas y lo que lleva la tarjeta
//                                            ({sellos, sellos2, guardados…}; sin ellas, el ejemplo)
//     catalogo                               además, los diseños que valen para ese tipo
//     dibujo                                 false: sin imagen (se quiere el catálogo, y dibujarla es lo que tarda)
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
    const clasica = tipo === actual.tipo && Boolean(clasicaDe(actual));
    if (!(clasica ? conEspeciales(actual) : Object.hasOwn(TIPOS, tipo) && conTiposNuevos(actual))) return jsonError("Ese tipo de tarjeta no tiene vista previa", 400);

    const negocio = clasica ? await borradorDeCartilla(actual, body) : await borrador(actual, tipo, body);
    if (negocio.error) return jsonError(negocio.error, 400);

    const ctx = contexto(negocio);
    let cliente = muestraDe(negocio, body.ejemplo, ctx);
    // El tipo lo limpia al leerlo (alDia): solo cifras, fechas e ids de los suyos.
    if (clasica && objeto(body.cuentas)) cliente = { ...cliente, ...cuentasDe(body.cuentas) };
    if (!clasica && body.estado !== undefined) {
      if (JSON.stringify(body.estado).length > MAX_ESTADO) return jsonError("Esa tarjeta no se puede dibujar", 400);
      cliente = { ...cliente, programa: { [tipo]: objeto(body.estado) } };
    }
    const poster = posterDe(cliente, negocio, { ctx });
    const imagen = body.dibujo === false ? null : await webpDe(poster, ESCALA_VISTA);
    // Los del pase de verdad: con una promo puesta, el pie es la promo.
    const { headerFields: [cabecera = null], primaryFields: principales, footerFields: [pie = null], backFields: reverso } = camposDelPoster(cliente, negocio);
    return NextResponse.json({
      imagen: imagen && `data:image/webp;base64,${imagen.toString("base64")}`,
      campos: { cabecera, principales, pie, reverso },
      paleta: coloresDe(poster),
      diseno: poster.diseno.id,
      paletaId: negocio.poster?.diseno === poster.diseno.id && negocio.poster.paleta ? negocio.poster.paleta : poster.diseno.paleta,
      ejemplos: (clasica ? ejemplosClasicos(negocio) : TIPOS[tipo].ejemplos(negocio.programa, ctx)).map((e) => e.nombre),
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

  const limpio = await loQueSeVe(actual, { tema: body.tema });
  return limpio.error ? limpio : { ...actual, ...limpio, nombre: nombreDe(actual, body), tipo, programa, poster };
}

/** Lo mismo con una cartilla de puntos: sus reglas van en la tienda y no en `programa`. */
async function borradorDeCartilla(actual, body) {
  const pedido = normalizarPoster(body.poster);
  const poster = pedido && posterValido(pedido) ? pedido : actual.poster || { diseno: clasicaDe(actual).diseno, paleta: null };
  const { meta, premio, cartillas, tema } = body;
  const limpio = await loQueSeVe(actual, { meta, premio, cartillas, tema });
  return limpio.error ? limpio : { ...actual, ...limpio, nombre: nombreDe(actual, body), poster };
}

/** El tema (y las reglas de una cartilla) por el mismo filtro que al guardar, con sus iconos dentro. */
async function loQueSeVe(actual, cambios) {
  const suyos = Object.fromEntries(Object.entries(cambios).filter(([k, v]) => (k === "tema" ? objeto(v) : v !== undefined)));
  if (!Object.keys(suyos).length) return {};
  const r = patchNegocio(suyos, [], { ESTILOS, temaPorDefecto, cartillasActuales: actual.cartillas, cartillasAparcadas: actual.cartillasAparcadas });
  if (r.error) return r;
  const p = await prepararPropios(actual.slug, r.patch, actual);
  return p.error ? p : { ...p.patch, tema: { ...actual.tema, ...(p.patch.tema || {}) } };
}

const nombreDe = (actual, body) => (typeof body.nombre === "string" && body.nombre.trim() ? body.nombre.trim().slice(0, 60) : actual.nombre);
const cuentasDe = (c) => Object.fromEntries([...CONTADORES, ...GUARDADOS].map((k) => [k, Math.max(0, Math.min(99, Math.floor(Number(c[k])) || 0))]));
