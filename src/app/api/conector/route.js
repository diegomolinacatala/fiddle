import { NextResponse } from "next/server";
import { desconectar } from "@/lib/conector/oauth";
import { conectorActivo } from "@/lib/conector/disponible";
import { errorInterno, exigirTienda, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// DELETE /api/conector?b=<slug>: «Desconectar» de Ajustes. Claude se queda fuera al momento, en
// todos los sitios donde estuviera conectado a esta tienda.
export async function DELETE(request) {
  if (!conectorActivo()) return jsonError("No existe", 404);
  try {
    const { slug, sesion, respuesta } = await exigirTienda(request, "manager");
    if (respuesta) return respuesta;
    return NextResponse.json({ ok: true, cortadas: await desconectar(slug, sesion) });
  } catch (e) {
    return errorInterno("conector", e);
  }
}
