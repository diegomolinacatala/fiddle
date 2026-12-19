import { NextResponse } from "next/server";
import { slugDeBaja } from "@/lib/correosDueno";
import { getNegocio, saveNegocio } from "@/lib/store";
import { auditar } from "@/lib/auditoria";
import { errorInterno } from "@/lib/http";

// ============================================================================
// DEJAR LOS CORREOS AL DUEÑO (público, con la firma del enlace)
// ----------------------------------------------------------------------------
// POST /api/correos/baja?t=<firma>: apaga recordatorios y resumen del mes
// (lib/correosDueno.js). Lo llaman el botón de /correos/baja y la baja de un toque
// de Gmail o Apple Mail (List-Unsubscribe-Post). Solo POST: un antivirus que abre
// los enlaces del correo no puede dar de baja a nadie. Se vuelven a encender en
// Ajustes.
// ============================================================================

export async function POST(request) {
  try {
    const url = new URL(request.url);
    const slug = await slugDeBaja(url.searchParams.get("t"));
    const desdeLaPagina = url.searchParams.get("desde") === "pagina";
    if (!slug || !(await getNegocio(slug))) {
      return desdeLaPagina
        ? NextResponse.redirect(new URL("/correos/baja?mal=1", request.url), 303)
        : NextResponse.json({ error: "Enlace no válido" }, { status: 400 });
    }
    await saveNegocio(slug, { correosApagados: true });
    await auditar(null, slug, "config", "correos apagados (enlace)");
    return desdeLaPagina
      ? NextResponse.redirect(new URL(`/correos/baja?hecho=1`, request.url), 303)
      : NextResponse.json({ ok: true });
  } catch (e) {
    return errorInterno("correos baja", e);
  }
}
