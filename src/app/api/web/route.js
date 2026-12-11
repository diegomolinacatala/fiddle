import { createHash } from "node:crypto";
import { addEventoWeb } from "@/lib/store";
import { leerEvento, esRobot, esMovil, lugarDe } from "@/lib/analitica";
import { verificarSesion, COOKIE } from "@/lib/auth";
import { limiteEnMemoria, ipDe } from "@/lib/limitador";
import { appUrl } from "@/lib/url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// LO QUE PASA EN LA WEB (público, lib/analitica.js)
// ----------------------------------------------------------------------------
//   POST { tipo, ruta, que?, ref?, origen? }  -> 204 siempre
// Lo manda Analitica.js con sendBeacon. Siempre 204, se guarde o no: a quien mira
// la web no le importa, y a un robot no le decimos qué se descarta.
// No se guarda: lo de otra web, robots, lo que llega con la sesión del admin (somos
// nosotros) y lo que pasa de LIMITE por conexión.
// ============================================================================

const LIMITE = { max: 120, ventanaMs: 10 * 60 * 1000 };
const nada = () => new Response(null, { status: 204 });

// Quién es, sin poder saber quién es: cambia cada día y sin el secreto no se rehace.
function huella(ip, ua) {
  const dia = new Date().toISOString().slice(0, 10);
  const secreto = process.env.AUTH_SECRET || "fiddle-local";
  return createHash("sha256").update(`${secreto}|${dia}|${ip || "?"}|${ua}`).digest("base64url").slice(0, 16);
}

export async function POST(request) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") return nada();
    const ua = request.headers.get("user-agent") || "";
    if (esRobot(ua)) return nada();
    const ip = ipDe(request);
    if (limiteEnMemoria(`web:${ip || "?"}`, LIMITE)) return nada();
    const sesion = await verificarSesion(request.cookies.get(COOKIE)?.value).catch(() => null);
    if (sesion?.rol === "admin") return nada();

    // sendBeacon manda texto: se lee como texto y se parsea aquí.
    const cuerpo = await request.text().then((t) => JSON.parse(t)).catch(() => null);
    const evento = leerEvento(cuerpo, new URL(appUrl()).hostname);
    if (!evento) return nada();
    await addEventoWeb({ ...evento, visitante: huella(ip, ua), movil: esMovil(ua), ...lugarDe(request.headers) });
  } catch (e) {
    // Una cuenta de visitas que falla no merece más que una línea.
    console.error("[web] no se pudo guardar:", e?.message || e);
  }
  return nada();
}
