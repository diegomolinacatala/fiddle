import { NextResponse } from "next/server";
import { listCartera, crearCuenta, cambiarCuenta, listActividades, crearActividad, huellaDeCartera, listNegocios } from "@/lib/store";
import { leerCuenta, nombreDeEtapa, PERSONAS } from "@/lib/cartera";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El CRM de Víctor y Diego (/admin/crm, lib/cartera.js). Solo el admin.
//   GET               -> { cuentas, actividades, tiendas, altas, yo, huella }
//                        tiendas: las de fiddle (slug y nombre) para enlazar una cuenta;
//                        altas: las que se dieron de alta solas y aún no están en el CRM.
//   GET ?huella=1     -> { huella }   lo que pregunta la pantalla abierta
//   POST  {nombre, …}           -> la cuenta creada
//   POST  ?alta=<slug>          -> la cuenta de esa alta sola (en «Probando», con quien la dio de alta)
//   PATCH ?id=<id>  {lo que cambie} -> la cuenta como queda (+ `actividad` si cambió la etapa)
// Las cuentas no se borran (en el vault tampoco se borran notas): «No sigue» o «No volvemos».
// No va a `auditoria`: es la libreta de ventas de los dos, no un dato de un cliente de una tienda.

const yoDe = (sesion) => (PERSONAS.some((p) => p.id === sesion.usuario) ? sesion.usuario : null);

export async function GET(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    if (new URL(request.url).searchParams.has("huella")) return NextResponse.json({ huella: await huellaDeCartera() });
    // La huella ANTES que los datos (ver /api/admin/tareas).
    const huella = await huellaDeCartera();
    const [cuentas, todas, negocios] = await Promise.all([listCartera(), listActividades(), listNegocios()]);
    const enlazadas = new Set(cuentas.map((c) => c.negocio).filter(Boolean));
    return NextResponse.json({
      cuentas,
      actividades: todas.filter((a) => !a.borrada),
      tiendas: negocios.map((n) => ({ slug: n.slug, nombre: n.nombre })),
      altas: negocios.filter((n) => n.alta && !enlazadas.has(n.slug))
        .map((n) => ({ slug: n.slug, nombre: n.nombre, fecha: n.alta.fecha, ref: n.alta.ref || null })),
      yo: yoDe(sesion),
      huella,
    });
  } catch (e) {
    return errorInterno("admin cartera GET", e);
  }
}

export async function POST(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const autor = yoDe(sesion) || "admin";
    const slug = new URL(request.url).searchParams.get("alta");
    if (slug) {
      const n = (await listNegocios()).find((x) => x.slug === slug);
      if (!n?.alta) return jsonError("Esa tienda no se dio de alta sola", 404);
      if ((await listCartera()).some((c) => c.negocio === slug)) return jsonError("Ya está en el CRM", 409);
      const persona = n.alta.nombre ? [{ nombre: n.alta.nombre, rol: "dueño", telefono: n.alta.telefono || null, email: n.alta.email || null }] : [];
      return NextResponse.json(await crearCuenta({
        nombre: n.nombre, etapa: "prueba", prioridad: "media", negocio: slug,
        origen: n.alta.ref ? `alta (${n.alta.ref})` : "alta", plan: "Gratis", personas: persona,
      }, { autor }));
    }
    const r = leerCuenta(await request.json().catch(() => null));
    if (r.error) return jsonError(r.error, 400);
    return NextResponse.json(await crearCuenta(r.cuenta, { autor }));
  } catch (e) {
    return errorInterno("admin cartera POST", e);
  }
}

export async function PATCH(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonError("Falta el id", 400);
    const r = leerCuenta(await request.json().catch(() => null), { parcial: true });
    if (r.error) return jsonError(r.error, 400);
    const antes = "etapa" in r.cuenta ? (await listCartera()).find((c) => c.id === id) : null;
    const cuenta = await cambiarCuenta(id, r.cuenta);
    if (!cuenta) return jsonError("Esa cafetería ya no existe", 404);
    // Un cambio de etapa queda en su historial: así se sabe cuándo pasó a «Quiere pagar».
    let actividad = null;
    if (antes && antes.etapa !== cuenta.etapa) {
      actividad = await crearActividad({
        cuenta: id, tipo: "etapa", fecha: new Date().toISOString().slice(0, 10),
        texto: `${nombreDeEtapa(antes.etapa)} → ${nombreDeEtapa(cuenta.etapa)}`,
      }, { autor: yoDe(sesion) || "admin" });
    }
    return NextResponse.json({ cuenta, actividad });
  } catch (e) {
    return errorInterno("admin cartera PATCH", e);
  }
}
