import { addUso } from "@/lib/store";
import { leerUso, ROLES_USO } from "@/lib/uso";
import { esMovil, esRobot } from "@/lib/analitica";
import { COOKIE } from "@/lib/auth";
import { sesionDeCookie } from "@/lib/sesionVigente";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// CÓMO USA UNA TIENDA SU PANEL (lib/uso.js)
// ----------------------------------------------------------------------------
//   POST { tipo, ruta, que? }  -> 204 siempre
// Lo manda UsoPanel.js con sendBeacon. La tienda y el rol salen de la sesión: del
// navegador solo llega qué pantalla y qué etiqueta. Así nadie apunta nada en el
// panel de otra tienda, y sin sesión (o con la del admin, que somos nosotros) no se
// guarda nada. Siempre 204: a quien usa el panel no le importa.
// ============================================================================

const LIMITE = { max: 300, ventanaMs: 10 * 60 * 1000 };
const nada = () => new Response(null, { status: 204 });

export async function POST(request) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") return nada();
    const ua = request.headers.get("user-agent") || "";
    if (esRobot(ua)) return nada();
    const sesion = await sesionDeCookie(request.cookies.get(COOKIE)?.value).catch(() => null);
    if (!sesion || !ROLES_USO.includes(sesion.rol)) return nada();
    if (limiteEnMemoria(`uso:${sesion.negocio}:${ipDe(request) || "?"}`, LIMITE)) return nada();

    const cuerpo = await request.text().then((t) => JSON.parse(t)).catch(() => null);
    const evento = leerUso(cuerpo, sesion.negocio);
    if (!evento) return nada();
    await addUso({ ...evento, negocio: sesion.negocio, rol: sesion.rol, movil: esMovil(ua) });
  } catch (e) {
    console.error("[uso] no se pudo guardar:", e?.message || e);
  }
  return nada();
}
