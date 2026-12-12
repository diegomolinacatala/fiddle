import { notFound, redirect } from "next/navigation";
import { negocioDePeticion, sesionDePeticion } from "../negocioDePeticion";
import { puedeAcceder } from "@/lib/auth";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { explicarErrorSupabase } from "@/lib/diagnostico";
import ErrorDatos from "@/app/ErrorDatos";
import { negocioDelPersonal } from "@/lib/tarjeta";
import { urlTap } from "@/lib/url";
import Imprimir from "./Imprimir";

export const dynamic = "force-dynamic";

// Tienda → «Imprimir para el mostrador»: el QR del tap en un cartel, una tarjeta
// o el triángulo que se dobla, con su color y su tarjeta (lib/imprimibles). La
// vista previa se dibuja en el navegador con las mismas funciones que el PDF.
export default async function Page({ params }) {
  const { negocio: slug } = await params;
  const sesion = await sesionDePeticion();
  if (!puedeAcceder(sesion, slug, "manager")) redirect(`/login?b=${slug}&next=/${slug}/imprimir`);
  await apuntarEntradaAdmin(sesion, slug, "Imprimir");
  let n;
  try {
    n = await negocioDePeticion(slug);
  } catch (e) {
    console.error(`[imprimir ${slug}] no se pudo leer la base de datos:`, e);
    return <ErrorDatos detalle={explicarErrorSupabase(e?.message || e, "negocios")} />;
  }
  if (!n) notFound();
  return <Imprimir slug={slug} inicial={negocioDelPersonal(n)} tapUrl={urlTap(slug)} />;
}
