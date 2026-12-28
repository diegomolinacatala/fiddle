import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { COOKIE } from "@/lib/auth";
import { sesionDeCookie } from "@/lib/sesionVigente";
import { getAcceso, getNegocio, planesGlobales } from "@/lib/store";
import { planQueLoLleva, tiene } from "@/lib/planes";
import { conectorActivo } from "@/lib/conector/disponible";
import { leerPeticion, firmarPeticion, DIAS_CONEXION } from "@/lib/conector/oauth";
import { esLocal, hostDe } from "@/lib/conector/clientes";
import LogoFiddle from "@/app/LogoFiddle";
import MarcaTienda from "@/app/MarcaTienda";
import EstiloModerno from "@/app/EstiloModerno";
import { C, paginaCentrada, panel, titulo } from "@/app/ui";
import Conectar from "./Conectar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conectar Claude", robots: { index: false, follow: false } };

// ============================================================================
// «¿DEJAS QUE CLAUDE ENTRE EN TU TIENDA?» (docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// Aquí manda Claude al dueño cuando añade el conector (es el `authorization_endpoint` de OAuth).
// Abrirla no da permiso de nada: eso lo hace el botón, con la sesión del dueño y la petición
// firmada (/api/oauth/permiso). Si no se sabe quién pide o a dónde volver, se dice y ya está:
// nunca se redirige a una dirección que no sea de la lista (lib/conector/clientes.js).
// La CSP de toda la web ya impide meterla en un marco de otra página (next.config.mjs).
// ============================================================================

const PROBLEMAS = {
  cliente: "No sabemos qué programa lo pide. De momento solo se puede conectar Claude.",
  destino: "El enlace no vuelve a Claude, así que no lo seguimos.",
  repetido: "El enlace trae algo dos veces.",
};

export default async function Page({ searchParams }) {
  if (!conectorActivo()) notFound();
  const { problema, ir, peticion } = await leerPeticion(await searchParams);
  if (ir) redirect(ir);
  if (problema) {
    return (
      <Marco>
        <h1 style={titulo}>Este enlace no vale</h1>
        <p style={{ color: C.suave, fontSize: 15, lineHeight: 1.5, margin: "8px 0 0" }}>{PROBLEMAS[problema]} Vuelve a empezar desde Claude.</p>
      </Marco>
    );
  }

  const sesion = await sesionDeCookie((await cookies()).get(COOKIE)?.value);
  // La caja es una cuenta compartida y el admin entra en todas: ninguno decide por el dueño.
  const tienda = sesion?.rol === "manager" ? await getNegocio(sesion.negocio) : null;
  const cuenta = tienda ? (await getAcceso(sesion.usuario).catch(() => null))?.login ?? sesion.usuario : null;
  // Va con el plan (lib/planes.js): sin él no hay nada que permitir, y se dice cuál lo lleva.
  const enPlan = !tienda || tiene(tienda, "claude");
  const planes = enPlan ? null : await planesGlobales();
  return (
    <Marco acento={tienda?.tema.accent}>
      <Conectar
        peticion={tienda && enPlan ? await firmarPeticion(peticion, sesion) : null}
        fueraDelPlan={enPlan ? null : { suyo: planes[tienda.planId].nombre, loLleva: planQueLoLleva(planes, "claude"), ajustes: `/${tienda.slug}/ajustes` }}
        tienda={tienda && { nombre: tienda.nombre, cuenta, accent: tienda.tema.accent }}
        marca={tienda && <MarcaTienda tema={tienda.tema} tam={44} icono />}
        dias={DIAS_CONEXION} vuelveA={hostDe(peticion.destino)} esLocal={esLocal(peticion.destino)}
        otraCuenta={sesion && !tienda ? (sesion.rol === "caja" ? "Has entrado con la cuenta de la caja." : "Has entrado como administrador.") : null}
      />
    </Marco>
  );
}

function Marco({ acento, children }) {
  return (
    <main style={paginaCentrada}>
      <EstiloModerno acento={acento} />
      <div style={{ width: "min(430px, 100%)", minWidth: 0 }}>
        <div style={{ display: "grid", placeItems: "center", marginBottom: 18 }}><LogoFiddle tam={32} /></div>
        <section style={panel}>{children}</section>
      </div>
    </main>
  );
}
