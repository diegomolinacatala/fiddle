import PwaRegister from "@/app/pwa-register";
import { negocioDePeticion, sesionDePeticion } from "./negocioDePeticion";
import { puedeAcceder } from "@/lib/auth";
import MarcoGestion from "./MarcoGestion";
import MarcaTienda from "@/app/MarcaTienda";
import UsoPanel from "./UsoPanel";
import { ROLES_USO } from "@/lib/uso";
import { conPlantilla } from "@/lib/plantilla";
import { conAvisosAutomaticos, cupoDe, cupoALaVista, PLANES_DE_PARTIDA } from "@/lib/planes";
import { contarTarjetas } from "@/lib/store";
import { vistoDe } from "@/lib/tutorial";
import { novedadPara } from "@/lib/novedades";
import { conPrograma } from "@/lib/tipos/cual";

const leerNegocio = (slug) => negocioDePeticion(slug).catch(() => null);
import { ICONOS_WEB, appleWebApp } from "@/lib/marcaFiddle";
import { CAPTURAR_INSTALAR } from "@/app/temprano";

// Cada negocio es su propia app instalable (su manifest), pero guardada en el
// móvil es fiddle: el lacre y «fiddle» bajo el icono (lib/marcaFiddle.js).
export async function generateMetadata({ params }) {
  const { negocio } = await params;
  const n = await leerNegocio(negocio);
  if (!n) return { title: "fiddle" };
  return {
    title: n.nombre,
    manifest: `/api/manifest?b=${negocio}`,
    appleWebApp: appleWebApp("black-translucent"),
    icons: ICONOS_WEB,
  };
}

export async function generateViewport({ params }) {
  const { negocio } = await params;
  const n = await leerNegocio(negocio);
  return { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: n?.tema?.accent };
}

export default async function NegocioLayout({ children, params }) {
  const { negocio: slug } = await params;
  const [n, sesion] = await Promise.all([leerNegocio(slug), sesionDePeticion().catch(() => null)]);
  // La cabecera del dueño, solo a quien puede entrar: al resto la página le manda al login.
  const dueno = n && puedeAcceder(sesion, slug, "manager");
  const cabecera = dueno
    // `marca`, ya pintada: el código que la dibuja solo baja si el dueño cambia el tema (CabeceraGestion.js).
    ? { nombre: n.nombre, tema: n.tema, marca: <MarcaTienda tema={n.tema} tam={42} icono />, avisosAutomaticos: conAvisosAutomaticos(n), plantillaActiva: conPlantilla(n), funciones: n.funciones ?? null, plan: await planDeCabecera(n, slug),
        // «Tu panel tiene cosas nuevas» (lib/novedades.js): si ya la vio. En sus primeros pasos, ni se pregunta.
        ...(n.primerosPasos ? { novedadVista: true, destello: false } : await novedadDeCabecera(sesion, n)) }
    : null;
  return (
    <>
      {/* Para ofrecer "Instalar la caja" en Android: Chrome lo avisa una sola vez. */}
      <script dangerouslySetInnerHTML={{ __html: CAPTURAR_INSTALAR }} />
      <PwaRegister />
      {/* Cómo usa la tienda su panel (lib/uso.js): solo con SU sesión de dueño o de caja. */}
      {sesion?.negocio === slug && ROLES_USO.includes(sesion.rol) && <UsoPanel />}
      <MarcoGestion slug={slug} negocio={cabecera}>{children}</MarcoGestion>
    </>
  );
}

/** La ventana de novedades del panel: si ya la vio y si su destello sigue en la cabecera (tres días). */
async function novedadDeCabecera(sesion, n) {
  const { novedad, destello } = novedadPara(await vistoDe(sesion, "manager"), "manager", conPrograma(n));
  return { novedadVista: novedad, destello };
}

/**
 * El plan junto al nombre de la tienda (como «Victor · Pro» en Claude): su nombre y,
 * si tiene límite (Gratis), cuántas tarjetas lleva. Solo se cuentan con límite: a las
 * demás no les cuesta una consulta. Si contar falla, sale el nombre solo.
 */
async function planDeCabecera(n, slug) {
  const nombre = PLANES_DE_PARTIDA[n.planId]?.nombre ?? null;
  if (!nombre) return null;
  if (!n.cupo) return { nombre, cupo: null };
  const emitidas = await contarTarjetas(slug).catch(() => null);
  return { nombre, cupo: emitidas === null ? null : cupoALaVista(cupoDe(n, emitidas)) };
}
