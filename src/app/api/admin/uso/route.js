import { NextResponse } from "next/server";
import { esSlug } from "@/lib/negocios";
import { listUso, listAuditoria } from "@/lib/store";
import { resumenUso } from "@/lib/uso";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIAS = 30;
/** Lo que hizo la tienda (no nosotros) según `auditoria`: entrar, guardar, exportar… */
const DE_LA_TIENDA = new Set(["manager", "caja"]);

// GET ?slug=  ->  { dias, uso: resumenUso, hechos: [{ts, rol, accion, detalle}] }
// Lo que enseña /admin/<slug> → Uso: cómo usa la tienda su panel los últimos DIAS
// (lib/uso.js) y, al lado, lo que guardó (auditoria, sin lo del admin).
export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const slug = new URL(request.url).searchParams.get("slug");
    if (!esSlug(slug)) return jsonError("Falta la tienda", 400);
    const desde = new Date(Date.now() - DIAS * 86_400_000).toISOString();
    const [filas, auditoria] = await Promise.all([listUso(slug, { desde }), listAuditoria(slug, { limite: 200 })]);
    const hechos = auditoria
      .filter((a) => DE_LA_TIENDA.has(a.rol) && a.ts >= desde)
      .slice(0, 40)
      .map(({ ts, rol, accion, detalle }) => ({ ts, rol, accion, detalle }));
    return NextResponse.json({ dias: DIAS, uso: resumenUso(filas), hechos });
  } catch (e) {
    return errorInterno("admin uso GET", e);
  }
}
