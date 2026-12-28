import { preload } from "react-dom";
import { notFound, redirect } from "next/navigation";
import { negocioDePeticion, sesionDePeticion } from "../negocioDePeticion";
import { relojVivo } from "@/lib/relojAvisos";
import { puedeAcceder } from "@/lib/auth";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { explicarErrorSupabase } from "@/lib/diagnostico";
import ErrorDatos from "@/app/ErrorDatos";
import { negocioDelPersonal } from "@/lib/tarjeta";
import { recorridoVisto } from "@/lib/tutorial";
import PanelManager from "./PanelManager";
import { clienteDeVista } from "./clienteDeVista";
import { conPosterClasico, rutaDeVista } from "@/lib/poster/clasicas";
import { tarjetaParaElPanel } from "@/lib/dueno/tarjeta";
import { urlTap } from "@/lib/url";
import { listClientes, listEventosDeNegocio } from "@/lib/store";
import { resumenHoy } from "@/lib/hoy";
import { zonaDe } from "@/lib/actividad";
import { tiene } from "@/lib/planes";
import { conEspeciales } from "@/lib/tipos/disponibles";

export const dynamic = "force-dynamic";

// El negocio se lee AQUÍ, en el servidor, y la página llega ya pintada: antes
// el navegador cargaba el JS, pedía /api/negocio y mientras tanto "Cargando…".
// Mientras llega, Next enseña loading.js (el esqueleto).
export default async function Page({ params }) {
  const { negocio: slug } = await params;
  // El middleware ya lo exige; esto es la segunda puerta, como en /w/<serial>.
  const sesion = await sesionDePeticion();
  if (!puedeAcceder(sesion, slug, "manager")) redirect(`/login?b=${slug}&next=/${slug}/manager`);
  // Lo que ve aquí el admin son los clientes de otro: queda apuntado (docs/RGPD.md, 6.9).
  await apuntarEntradaAdmin(sesion, slug, "Tienda");

  let n;
  let reloj;
  let visto;
  try {
    // `visto`: el recorrido de bienvenida, ya sabido (lib/tutorial.js): sin otra petición desde el navegador.
    [n, reloj, visto] = await Promise.all([negocioDePeticion(slug), relojVivo(), recorridoVisto(sesion, "manager")]);
  } catch (e) {
    console.error(`[manager ${slug}] no se pudo leer la base de datos:`, e);
    return <ErrorDatos detalle={explicarErrorSupabase(e?.message || e, "negocios")} />;
  }
  if (!n) notFound();
  // El dibujo de «Tu tarjeta», pidiéndose ya mientras se calcula lo demás y llega el JavaScript (useArte lo recoge).
  if (conPosterClasico(n)) preload(rutaDeVista(clienteDeVista(n), n), { as: "fetch", crossOrigin: "anonymous" });
  let hoy = null;
  if (tiene(n, "estadisticas")) {
    try {
      const limite = 5000;
      const [clientes, eventos] = await Promise.all([
        listClientes(slug), listEventosDeNegocio(slug, { dias: 30, limite }),
      ]);
      // Si el corte deja fuera parte de hoy, mejor no enseñar una cifra incompleta.
      const completo = eventos.length < limite;
      if (completo || Date.parse(eventos.at(-1)?.ts) < Date.now() - 29 * 3600000) {
        hoy = resumenHoy(clientes, eventos, zonaDe(n));
        if (!completo) hoy.media = null;
      }
    } catch (e) {
      console.error("[manager] No se pudo calcular Hoy", e);
    }
  }
  // `reloj`: si anda, el pase lleva "ABIERTO / CERRADO" y la vista previa también.
  // `pantallaCompleta`: ¿puede elegir un diseño a pantalla completa para su cartilla? (en producción aún no)
  // `tarjetaDueno`: solo si la tienda la tiene, y sin serial ni token (lib/dueno/tarjeta.js).
  return (
    <PanelManager
      hoy={hoy}
      negocio={slug} inicial={negocioDelPersonal(n)} reloj={reloj} recorridoVisto={visto}
      tarjetaDueno={tarjetaParaElPanel(n)} tapUrl={urlTap(slug)} pantallaCompleta={conEspeciales(n)}
    />
  );
}
