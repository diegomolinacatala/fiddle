import { NextResponse } from "next/server";
import { baldas, sorpresas } from "@/lib/poster/galeria";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/admin/disenos -> { baldas, sorpresas, version }: la galería de /admin → Tarjetas
// (lib/poster/galeria.js). Solo el admin: en producción estos diseños aún no se ofrecen a nadie.
// `version` va en la dirección de cada imagen: con otro despliegue, el navegador las pide otra vez.
export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const lista = baldas();
    if (!lista.length) return jsonError("No hay diseños", 500);
    return NextResponse.json({ baldas: lista, sorpresas: sorpresas(), version: (process.env.VERCEL_GIT_COMMIT_SHA || String(Math.floor(Date.now() / 60_000))).slice(0, 10) });
  } catch (e) {
    return errorInterno("admin disenos GET", e);
  }
}
