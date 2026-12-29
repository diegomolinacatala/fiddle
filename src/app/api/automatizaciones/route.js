import { NextResponse } from "next/server";
import { getNegocio, saveNegocio } from "@/lib/store";
import { datosAvisos, repasarNegocio } from "@/lib/motorAvisos";
import { validarReglas, normalizarPausa, normalizarLimiteDia } from "@/lib/automatizaciones";
import { esSlug } from "@/lib/negocios";
import { jsonError, errorInterno, exigirNegocio } from "@/lib/http";
import { auditar } from "@/lib/auditoria";
import { conAvisosAutomaticos } from "@/lib/planes";
import { METAS, leFalta, validarCambioDeMetas, reglasAbsorbidas } from "@/lib/metasAvisos";
import { empaquetarDatos } from "@/lib/empaquetar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Los avisos automáticos de una tienda. Solo su manager (lo exige también el middleware).
//   GET  ?b=<slug>                                  -> lo que pinta la pestaña Avisos (con &e=1, sus
//        listas largas empaquetadas, como /api/crm)
//   PUT  ?b=<slug>  { metas?, automatizaciones?, pausaAvisos?, avisosActivos? } -> guarda (no toca los pases)
//        `metas`: {clave: {activa?, texto?}}, solo lo que cambia (lib/metasAvisos.js)
//   POST ?b=<slug>  { regla }                        -> "Enviar ahora": esa regla a medida, ya
//
// Si su plan no lleva los avisos automáticos, PUT y POST se niegan: no hay
// pantalla desde la que pedirlo, y nada debería poder encender uno por detrás.

const APAGADOS = "Los avisos automáticos no van en el plan de esta tienda";

async function tienda(request, slug) {
  if (!esSlug(slug)) return { respuesta: jsonError("Falta o no existe ?b=<negocio>", 400) };
  return exigirNegocio(request, slug, "manager");
}

export async function GET(request) {
  const { searchParams } = new URL(request.url), slug = searchParams.get("b");
  const { respuesta } = await tienda(request, slug);
  if (respuesta) return respuesta;
  try {
    const datos = await datosAvisos(slug);
    if (!datos) return jsonError("Ese negocio no existe", 404);
    return NextResponse.json(searchParams.get("e") === "1" ? empaquetarDatos(datos) : datos);
  } catch (e) {
    return errorInterno("automatizaciones GET", e);
  }
}

export async function PUT(request) {
  const slug = new URL(request.url).searchParams.get("b");
  const { sesion, respuesta } = await tienda(request, slug);
  if (respuesta) return respuesta;
  try {
    const negocio = await getNegocio(slug);
    if (!negocio) return jsonError("Ese negocio no existe", 404);
    if (!conAvisosAutomaticos(negocio)) return jsonError(APAGADOS, 403);
    const body = await request.json().catch(() => ({}));
    const patch = {};
    if (body.metas !== undefined) {
      const r = validarCambioDeMetas(body.metas, negocio.metasAvisos);
      if (r.error) return jsonError(r.error, 400);
      // Encendida sin el enlace, la pantalla diría que pide reseñas y no saldría ninguna.
      if (METAS.some((m) => body.metas[m.clave]?.activa === true && leFalta(m, negocio))) return jsonError("Pon antes el enlace de tus reseñas de Google", 400);
      patch.metasAvisos = r.metas;
    }
    if (body.automatizaciones !== undefined) {
      const r = validarReglas(body.automatizaciones);
      if (r.error) return jsonError(r.error, 400);
      patch.automatizaciones = r.reglas;
    }
    if (body.pausaAvisos !== undefined) patch.pausaAvisos = normalizarPausa(body.pausaAvisos);
    if (body.limiteAvisosDia !== undefined) patch.limiteAvisosDia = normalizarLimiteDia(body.limiteAvisosDia);
    // El interruptor general: sin él encendido, el reloj no manda nada de esta tienda.
    if (typeof body.avisosActivos === "boolean") patch.avisosActivos = body.avisosActivos;
    if (!Object.keys(patch).length) return jsonError("Nada que guardar", 400);
    // La primera vez que se guarda algo de Avisos, las metas que salían de las reglas
    // de antes (metasDeConfig) se guardan tal cual y esas reglas se apagan: desde
    // aquí cada cosa sale por un solo sitio, y nada cambia para sus clientes.
    if (!negocio.metasGuardadas) {
      const absorbidas = reglasAbsorbidas(negocio);
      patch.metasAvisos ??= negocio.metasAvisos;
      if (absorbidas.size) {
        patch.automatizaciones = (patch.automatizaciones ?? negocio.automatizaciones).map((r) => (absorbidas.has(r.id) ? { ...r, activa: false } : r));
      }
    }
    // Cambiar una regla no cambia ningún pase: nada de avisar a los teléfonos aquí.
    if (!(await saveNegocio(slug, patch))) return jsonError("Ese negocio no existe", 404);
    await auditar(sesion, slug, "config", Object.keys(patch).join(", "));
    return NextResponse.json(await datosAvisos(slug));
  } catch (e) {
    return errorInterno("automatizaciones PUT", e);
  }
}

export async function POST(request) {
  const slug = new URL(request.url).searchParams.get("b");
  const { respuesta } = await tienda(request, slug);
  if (respuesta) return respuesta;
  try {
    const { regla } = await request.json().catch(() => ({}));
    const negocio = await getNegocio(slug);
    if (!negocio) return jsonError("Ese negocio no existe", 404);
    if (!conAvisosAutomaticos(negocio)) return jsonError(APAGADOS, 403);
    if (!negocio.automatizaciones.some((r) => r.id === regla)) return jsonError("Ese aviso no existe. Guárdalo antes de enviarlo.", 404);
    const resultado = await repasarNegocio(negocio, { soloRegla: regla });
    return NextResponse.json({ envio: resultado.envios[0] ?? null, datos: await datosAvisos(slug) });
  } catch (e) {
    return errorInterno("automatizaciones POST", e);
  }
}
