import { notFound, redirect } from "next/navigation";
import { sesionDePeticion } from "../negocioDePeticion";
import { puedeAcceder } from "@/lib/auth";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { explicarErrorSupabase } from "@/lib/diagnostico";
import ErrorDatos from "@/app/ErrorDatos";
import { empaquetarDatos } from "@/lib/empaquetar";
import PanelCrm from "./PanelCrm";
import { datosDelPanel } from "./datosPrograma";

export const dynamic = "force-dynamic";

// Los datos del CRM se calculan AQUÍ y la página llega ya pintada; mientras,
// Next enseña loading.js (el esqueleto). Ver lib/crmDatos.js.
export default async function Page({ params }) {
  const { negocio: slug } = await params;
  const sesion = await sesionDePeticion();
  if (!puedeAcceder(sesion, slug, "manager")) redirect(`/login?b=${slug}&next=/${slug}/crm`);
  // Lo que ve aquí el admin son los clientes de otro: queda apuntado (docs/RGPD.md, 6.9).
  await apuntarEntradaAdmin(sesion, slug, "Clientes");

  let datos;
  try {
    datos = await datosDelPanel(slug);
  } catch (e) {
    console.error(`[crm ${slug}] no se pudo leer la base de datos:`, e);
    return <ErrorDatos detalle={explicarErrorSupabase(e?.message || e, "clientes")} />;
  }
  if (!datos) notFound();
  return <PanelCrm slug={slug} datos={empaquetarDatos(datos)} />;
}
