import { abrirPeticion, permitir, negar } from "@/lib/conector/oauth";
import { json, puerta } from "@/lib/conector/respuestas";
import { sesionVigenteDe } from "@/lib/http";
import { getNegocio } from "@/lib/store";
import { tiene } from "@/lib/planes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/oauth/permiso { peticion, permitir }: el botón de /conectar. Con la sesión del DUEÑO
// (ni la caja ni el admin: nadie más puede dejar entrar a nadie) y con la petición que le enseñó la
// página, firmada para esa sesión: otra web no puede mandarla por él. Devuelve a dónde ir; va el
// navegador y no una redirección, que la CSP no deja que un formulario acabe en otra web.
export async function POST(request) {
  const fuera = puerta(request, "permiso", 60);
  if (fuera) return fuera;
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return json({ error: "Origen no permitido" }, 403);
  try {
    const sesion = await sesionVigenteDe(request);
    if (!sesion) return json({ error: "Tu sesión ha caducado. Entra otra vez." }, 401);
    if (sesion.rol !== "manager") return json({ error: "Solo la cuenta del dueño puede conectar Claude." }, 403);
    const cuerpo = await request.json().catch(() => null);
    const peticion = await abrirPeticion(cuerpo?.peticion, sesion);
    if (!peticion) return json({ error: "Esto ha caducado. Vuelve a empezar desde Claude." }, 400);
    if (cuerpo.permitir === true && !tiene(await getNegocio(sesion.negocio), "claude")) return json({ error: "Tu plan no lleva el conector de Claude." }, 403);
    return json({ ir: cuerpo.permitir === true ? await permitir(peticion, sesion) : negar(peticion) });
  } catch (e) {
    console.error("[oauth permiso]", e);
    return json({ error: "No se ha podido conectar. Prueba en un momento." }, 503);
  }
}
