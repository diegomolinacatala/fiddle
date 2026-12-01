import { NextResponse } from "next/server";
import { listEventosWeb } from "@/lib/store";
import { resumenWeb } from "@/lib/analitica";
import { errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lo que pasa en la web de fiddle (/admin → Web, lib/analitica.js).
//   GET ?dias=7|30|90   -> resumenWeb: visitas, páginas, toques, refs y de dónde vienen

const DIAS = [7, 30, 90];

export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const pedidos = Number(new URL(request.url).searchParams.get("dias"));
    const dias = DIAS.includes(pedidos) ? pedidos : 30;
    const ahora = Date.now();
    const filas = await listEventosWeb({ desde: new Date(ahora - dias * 86_400_000).toISOString() });
    return NextResponse.json(resumenWeb(filas, { dias, ahora }));
  } catch (e) {
    return errorInterno("admin web GET", e);
  }
}
