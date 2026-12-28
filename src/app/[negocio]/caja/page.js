import { notFound, redirect } from "next/navigation";
import { negocioDePeticion, sesionDePeticion } from "../negocioDePeticion";
import { puedeAcceder } from "@/lib/auth";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { explicarErrorSupabase } from "@/lib/diagnostico";
import { empleadosActivos, plantillaDeCaja, PIN_MIN, PIN_MAX, HORAS_PIN } from "@/lib/plantilla";
import { vistoDe } from "@/lib/tutorial";
import { novedadPara } from "@/lib/novedades";
import { conPrograma, daPremios } from "@/lib/tipos/motor";
import ErrorDatos from "@/app/ErrorDatos";
import MarcaTienda from "@/app/MarcaTienda";
import { contarTarjetas } from "@/lib/store";
import { cupoDe, cupoALaVista } from "@/lib/planes";
import Caja from "./Caja";

export const dynamic = "force-dynamic";

// La caja llega ya con su tienda, como el manager: el layout ya ha leído el negocio
// y la sesión en esta misma petición (negocioDePeticion), así que aquí no cuestan
// nada. Antes el navegador pedía /api/negocio, /api/plantilla/quien y
// /api/tutorial al abrirse, y la caja se abre tras cada cliente: eran tres
// funciones de Vercel más por cada uno.
//
// Al navegador va lo justo de la tienda y la marca ya dibujada: pintarla allí bajaba el
// código que dibuja las tarjetas (60 KB comprimidos con el de los tipos) para un icono.
export default async function Page({ params }) {
  const { negocio: slug } = await params;
  // El middleware ya lo exige; esto es la segunda puerta. Una sesión que ya no vale
  // (cambiaron la contraseña de la caja) vuelve a entrar, como hacía el 401 de antes.
  const sesion = await sesionDePeticion();
  if (!puedeAcceder(sesion, slug, "caja")) redirect(`/login?b=${slug}&next=/${slug}/caja`);
  // La caja abre fichas de clientes: el admin queda apuntado (docs/RGPD.md, 6.9).
  await apuntarEntradaAdmin(sesion, slug, "Caja");

  let n;
  let visto;
  try {
    [n, visto] = await Promise.all([negocioDePeticion(slug), vistoDe(sesion, "caja")]);
  } catch (e) {
    console.error(`[caja ${slug}] no se pudo leer la base de datos:`, e);
    return <ErrorDatos detalle={explicarErrorSupabase(e?.message || e, "negocios")} />;
  }
  if (!n) notFound();
  // Solo con alguien en la plantilla (y encendida) hay que preguntar quién atiende.
  const conPlantilla = empleadosActivos(plantillaDeCaja(n)).length > 0;
  // Con límite (Gratis), cuántas lleva: la caja lo enseña discreto desde el 80 %
  // (`cupoALaVista`). Solo se cuenta con límite; si contar falla, no sale.
  const emitidas = n.cupo ? await contarTarjetas(slug).catch(() => null) : null;
  const cupo = emitidas === null ? null : cupoALaVista(cupoDe(n, emitidas));
  const { novedad, destello } = novedadPara(visto, "caja", conPrograma(n));
  return (
    <Caja
      tienda={{ nombre: n.nombre, accent: n.tema?.accent, esPrograma: conPrograma(n), daPremios: !conPrograma(n) || daPremios(n) }}
      marca={n.tema && <MarcaTienda tema={n.tema} tam={32} icono />}
      reglasPin={{ PIN_MIN, PIN_MAX, HORAS_PIN }}
      conPlantilla={conPlantilla} recorridoVisto={visto.recorrido} novedadVista={novedad} destello={destello} cupo={cupo?.visible ? cupo : null}
    />
  );
}
