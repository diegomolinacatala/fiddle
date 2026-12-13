import { NextResponse } from "next/server";
import { listActividades, listCartera, crearActividad, cambiarActividad } from "@/lib/store";
import { leerActividad, PERSONAS } from "@/lib/cartera";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El historial de una cafetería del CRM (lib/cartera.js). Solo el admin.
//   POST  {cuenta, tipo, texto, fecha?}  -> lo apuntado
//   PATCH ?id=<id> {borrada: false}      -> deshace un borrado
//   DELETE ?id=<id>                      -> la deja de lápida: `npm run cartera` quita su
//                                           línea del vault y luego la fila.
// Lo que viene de una cita del vault no se borra aquí: es una nota de allí.

const yoDe = (sesion) => (PERSONAS.some((p) => p.id === sesion.usuario) ? sesion.usuario : null);

export async function POST(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const r = leerActividad(await request.json().catch(() => null), { hoy: new Date().toISOString().slice(0, 10) });
    if (r.error) return jsonError(r.error, 400);
    if (!(await listCartera()).some((c) => c.id === r.actividad.cuenta)) return jsonError("Esa cafetería ya no existe", 404);
    return NextResponse.json(await crearActividad(r.actividad, { autor: yoDe(sesion) || "admin" }));
  } catch (e) {
    return errorInterno("admin cartera actividad POST", e);
  }
}

async function deLaCita(id) {
  const a = (await listActividades()).find((x) => x.id === id);
  return { a, cita: Boolean(a?.vault?.cita) };
}

export async function PATCH(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const id = new URL(request.url).searchParams.get("id");
    const cuerpo = await request.json().catch(() => null);
    if (!id || cuerpo?.borrada !== false) return jsonError("Solo se puede deshacer un borrado", 400);
    const a = await cambiarActividad(id, { borrada: false });
    if (!a) return jsonError("Ya no existe", 404);
    return NextResponse.json(a);
  } catch (e) {
    return errorInterno("admin cartera actividad PATCH", e);
  }
}

export async function DELETE(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonError("Falta el id", 400);
    const { a, cita } = await deLaCita(id);
    if (!a) return jsonError("Ya no existe", 404);
    if (cita) return jsonError("Es una cita del vault: se cambia allí", 400);
    await cambiarActividad(id, { borrada: true });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorInterno("admin cartera actividad DELETE", e);
  }
}
