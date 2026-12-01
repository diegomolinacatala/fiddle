import { abrirCorreoSeguido } from "@/lib/store";
import { verificarSesion, COOKIE } from "@/lib/auth";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// EL PÍXEL DE UN CORREO (público): /api/abierto/<id>
// ----------------------------------------------------------------------------
// Un GIF transparente de 1x1 que va dentro de un correo que mandamos a mano
// (/admin → Correos). Cada vez que el correo lo carga, apunta una apertura.
// Siempre devuelve la imagen, exista el id o no: no dice qué ids valen.
//
// No cuenta lo que se carga con la sesión del admin: es Gmail enseñándonos el
// borrador mientras lo escribimos. Lo que no puede saber: si lo abrimos desde
// «Enviados» (Gmail lo pide por su proxy, sin nuestra cookie) o si lo cargó el
// Mail del iPhone por adelantado (Protección de la privacidad de Mail lo baja
// aunque nadie lo abra). Una apertura es una pista, no una prueba.
// ============================================================================

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
const ID = /^[0-9a-f]{32}$/;
const LIMITE = { max: 60, ventanaMs: 10 * 60 * 1000 };

const imagen = () => new Response(GIF, {
  headers: {
    "Content-Type": "image/gif",
    // Sin caché en ningún sitio: cada apertura tiene que llegar aquí.
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  },
});

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const limpio = String(id || "").replace(/\.gif$/, "");
    if (!ID.test(limpio)) return imagen();
    if (limiteEnMemoria(`abierto:${ipDe(request) || "?"}`, LIMITE)) return imagen();
    const sesion = await verificarSesion(request.cookies.get(COOKIE)?.value).catch(() => null);
    if (sesion?.rol !== "admin") await abrirCorreoSeguido(limpio);
  } catch (e) {
    console.error("[abierto] no se pudo apuntar:", e?.message || e);
  }
  return imagen();
}
