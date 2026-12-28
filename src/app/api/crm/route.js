import { NextResponse } from "next/server";
import { datosDelPanel } from "@/app/[negocio]/crm/datosPrograma";
import { esSlug } from "@/lib/negocios";
import { empaquetarDatos } from "@/lib/empaquetar";
import { jsonError, errorInterno, exigirNegocio } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Todo lo que pinta el panel del CRM, en UNA petición (ver lib/crmDatos.js).
// La página lo carga en el servidor; esto es para recargar desde el navegador.
// GET /api/crm?b=<slug>
// Con &e=1, sus listas largas empaquetadas (lib/empaquetar.js): el panel abierto lo vuelve a
// pedir tras cada venta, y el historial entero son 3 MB. Solo a quien lo pide: un panel que ya
// estaba abierto al desplegar no sabría abrirlas.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("b");
  if (!esSlug(slug)) return jsonError("Falta o no existe ?b=<negocio>", 400);
  const { respuesta } = await exigirNegocio(request, slug, "manager");
  if (respuesta) return respuesta;

  try {
    const datos = await datosDelPanel(slug);
    if (!datos) return jsonError("Ese negocio no existe", 404);
    return NextResponse.json(searchParams.get("e") === "1" ? empaquetarDatos(datos) : datos);
  } catch (e) {
    return errorInterno("crm", e);
  }
}
