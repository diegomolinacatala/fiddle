import { NextResponse } from "next/server";
import { listCorreosSeguidos, addCorreoSeguido, borrarCorreoSeguido } from "@/lib/store";
import { auditar } from "@/lib/auditoria";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Los correos que mandamos a mano con un píxel (/admin → Correos, /api/abierto/<id>).
//   GET                         -> [{ id, para, asunto, creado, aperturas, abierto, ultima }]
//   POST { para, asunto? }      -> el correo nuevo (su id es la llave del píxel)
//   DELETE ?id=<id>             lo borra (el píxel deja de contar)

const MAX = 120;
const texto = (v) => (typeof v === "string" ? v.trim().slice(0, MAX) : "");

export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    return NextResponse.json(await listCorreosSeguidos());
  } catch (e) {
    return errorInterno("admin correos GET", e);
  }
}

export async function POST(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const cuerpo = await request.json().catch(() => ({}));
    const para = texto(cuerpo?.para);
    if (!para) return jsonError("Di a quién se lo mandas", 400);
    const correo = await addCorreoSeguido({ para, asunto: texto(cuerpo?.asunto) || null });
    await auditar(sesion, "plataforma", "crear_correo_seguido");
    return NextResponse.json(correo, { status: 201 });
  } catch (e) {
    return errorInterno("admin correos POST", e);
  }
}

export async function DELETE(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonError("Falta el id", 400);
    await borrarCorreoSeguido(id);
    await auditar(sesion, "plataforma", "borrar_correo_seguido");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorInterno("admin correos DELETE", e);
  }
}
