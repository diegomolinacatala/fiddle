import { conEspeciales } from "@/lib/tipos/disponibles";
import { notFound, redirect } from "next/navigation";
import { negocioDePeticion, sesionDePeticion } from "../negocioDePeticion";
import { puedeAcceder } from "@/lib/auth";
import { estadoAccesos } from "@/lib/accesos";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { explicarErrorSupabase } from "@/lib/diagnostico";
import ErrorDatos from "@/app/ErrorDatos";
import { negocioDelPersonal } from "@/lib/tarjeta";
import PanelAjustes from "./PanelAjustes";
import { relojVivo } from "@/lib/relojAvisos";
import { enPruebas, habilitado, admiteAltas, fichaDe } from "@/lib/facturacion";
import { planesGlobales, contarTarjetas, amigosDeTienda } from "@/lib/store";
import { cupoDe, FUNCIONES, cortesiaVigente, planQueLoLleva, tiene } from "@/lib/planes";
import { estadoEspera } from "@/lib/listaDeEspera";
import { conectorActivo } from "@/lib/conector/disponible";
import { conexionesDe, recurso } from "@/lib/conector/oauth";

export const dynamic = "force-dynamic";

// Lo de la cuenta, que se toca casi nunca: la contraseña de la caja y cómo abrir
// la caja en otro móvil. Como el resto, llega pintado desde el servidor.
export default async function Page({ params }) {
  const { negocio: slug } = await params;
  const sesion = await sesionDePeticion();
  if (!puedeAcceder(sesion, slug, "manager")) redirect(`/login?b=${slug}&next=/${slug}/ajustes`);
  // Lo que ve aquí el admin son los clientes de otro: queda apuntado (docs/RGPD.md, 6.9).
  await apuntarEntradaAdmin(sesion, slug, "Ajustes");

  let n, reloj, planes, accesos;
  try {
    [n, reloj, planes, accesos] = await Promise.all([negocioDePeticion(slug), relojVivo(), planesGlobales(), estadoAccesos(slug)]);
  } catch (e) {
    console.error(`[ajustes ${slug}] no se pudo leer la base de datos:`, e);
    return <ErrorDatos detalle={explicarErrorSupabase(e?.message || e, "negocios")} />;
  }
  if (!n) notFound();
  // Claude (docs/CONECTOR.md): apagado, no hay fila. Si sus tablas fallan, la fila lo dice y Ajustes abre igual.
  const conexiones = conectorActivo() ? conexionesDe(n).catch((e) => { console.error(`[ajustes ${slug}] conector:`, e); return null; }) : null;
  // «Tu plan» (lib/planes.js): su nombre y, si tiene límite, cuántas tarjetas lleva
  // y cuántos esperan en la lista (lib/listaDeEspera.js). Solo se cuenta con
  // límite: a las demás no les cuesta nada.
  const [emitidas, espera] = n.cupo
    ? await Promise.all([contarTarjetas(slug).catch(() => 0), estadoEspera(slug)])
    : [0, null];
  // Cuántos han venido con una invitación (lib/amigos.js). Solo en las que la han encendido.
  const amigosVenidos = n.amigos ? await amigosDeTienda(slug).catch(() => 0) : 0;
  const cliente = sesion.rol === "manager" && habilitado() && !!(await fichaDe(slug).catch(() => null));
  const plan = {
    cliente,
    prueba: enPruebas(),
    altas: admiteAltas(),
    cobro: sesion.rol === "manager" && (cliente || (admiteAltas() && n.planBase === "gratis")),
    id: n.planId,
    // El que se paga; con un regalo vigente, `id` es el del regalo.
    base: n.planBase,
    nombre: planes[n.planId].nombre,
    regaloHasta: cortesiaVigente(n)?.hasta ?? null,
    cupo: n.cupo ? cupoDe(n, emitidas) : null,
    esperan: espera?.esperan ?? 0,
    // ¿Se ofrecen las tarjetas a medida? Van en Pro (app/home/datos.js).
    aMedida: conEspeciales(n),
    // Lo que su plan no lleva (Básico), para decir qué ganaría pasando a Pro.
    // El conector de Claude, solo donde está encendido: apagado no existe, ni para echarlo en falta.
    faltan: FUNCIONES.filter((f) => n.funciones?.[f.id] === false && (f.id !== "claude" || conectorActivo())).map((f) => f.nombre),
  };
  return (
    <PanelAjustes
      slug={slug} negocio={negocioDelPersonal(n)} plan={plan}
      usuarios={usuariosDeEntrada(accesos)}
      esAdmin={sesion.rol === "admin"} reloj={reloj} amigosVenidos={amigosVenidos}
      claude={conexiones && { direccion: recurso(), conexiones: await conexiones, enPlan: tiene(n, "claude"), loLleva: planQueLoLleva(planes, "claude") }}
    />
  );
}

/**
 * Con qué entra cada uno, para enseñarlo en «Tu acceso» y en la caja: el correo del
 * dueño o el usuario elegido de la caja (accesos.login) y, si aún no lo tienen (una
 * tienda sin migrar), el usuario de siempre (`slug`, `slug-caja`).
 */
function usuariosDeEntrada(accesos) {
  const de = (rol) => {
    const a = accesos.find((x) => x.rol === rol);
    return a?.login || a?.usuario || "";
  };
  return { manager: de("manager"), caja: de("caja") };
}
