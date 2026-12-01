import { abrirCorreoSeguido } from "@/lib/store";
import { verificarSesion, COOKIE } from "@/lib/auth";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { esRobot } from "@/lib/analitica";
import { urlWeb } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// EL ENLACE DE UN CORREO (público): /api/ir/<id>
// ----------------------------------------------------------------------------
// El enlace a la web que va en un correo que mandamos a mano (/admin → Correos).
// Apunta un clic y lleva SIEMPRE a /home?ref=correo: el destino no sale de la URL,
// así que no sirve para mandar a nadie a otra web. Un clic es más fiable que una
// apertura, pero los antivirus del correo abren algunos enlaces solos: por eso no
// cuentan los robots ni nuestra sesión.
// ============================================================================

const ID = /^[0-9a-f]{32}$/;
const LIMITE = { max: 60, ventanaMs: 10 * 60 * 1000 };

export async function GET(request, { params }) {
  const destino = new URL("/home?ref=correo", urlWeb());
  try {
    const { id } = await params;
    const ua = request.headers.get("user-agent") || "";
    if (ID.test(String(id)) && !esRobot(ua) && !limiteEnMemoria(`ir:${ipDe(request) || "?"}`, LIMITE)) {
      const sesion = await verificarSesion(request.cookies.get(COOKIE)?.value).catch(() => null);
      if (sesion?.rol !== "admin") await abrirCorreoSeguido(id, "clic");
    }
  } catch (e) {
    console.error("[ir] no se pudo apuntar:", e?.message || e);
  }
  return Response.redirect(destino, 302);
}
