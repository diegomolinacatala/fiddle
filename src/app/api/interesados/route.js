import { NextResponse } from "next/server";
import { addInteresado } from "@/lib/store";
import { leerContactos } from "@/lib/interesados";
import { leerRef } from "@/lib/analitica";
import { limpiar } from "@/app/home/tarjeta/opciones";
import { usoExcedido, ipDe } from "@/lib/limitador";
import { jsonError, errorInterno } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// El último paso de «Diseña tu tarjeta» (público: quien llega aún no es cliente).
//   POST { email, telefono, eleccion, ref? }   uno de los dos o ambos, sin verificar, la tarjeta que diseñó
//                                            y de qué enlace llegó (`?ref=`, lib/analitica.js)
// De lo elegido solo se guarda lo que está en las listas (`limpiar`).

export async function POST(request) {
  try {
    if (await usoExcedido("interesado", ipDe(request))) return jsonError("Demasiados intentos. Espera unos minutos.", 429);
    const cuerpo = await request.json().catch(() => null);
    const { email, telefono, errores } = leerContactos({ email: cuerpo?.email, telefono: cuerpo?.telefono });
    if (errores) return jsonError(Object.values(errores)[0], 400);
    await addInteresado({ email, telefono, eleccion: limpiar(cuerpo?.eleccion), ref: leerRef(cuerpo?.ref) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorInterno("interesados POST", e);
  }
}
