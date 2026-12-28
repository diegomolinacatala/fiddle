import { useMemo, useState } from "react";
import Link from "next/link";
import LogoutButton from "@/app/LogoutButton";
import BotonTema from "@/app/BotonTema";
import Capsula from "@/app/Capsula";
import BotonAyuda from "@/app/BotonAyuda";
import { BotonNovedad } from "@/app/Novedad";
import { aparte } from "@/app/aparte";
import { titulo, C, tinte } from "@/app/ui";

const MarcaTienda = aparte(() => import("@/app/MarcaTienda"), { opcional: true, hueco: ({ pintada }) => pintada });

// Cuatro pestañas, una por pregunta, y cada cosa en UNA de ellas:
//   Tienda     cómo es la tarjeta, qué hace la caja, cuándo abre, el QR
//   Clientes   quién viene (y la exportación, junto a la lista que exporta)
//   Avisos     qué se les dice: a mano (a todos o a un grupo) y automático
//   Plantilla  quién atiende la caja y qué hace cada uno (solo si el admin la
//              encendió para la tienda: `plantillaActiva`, lib/plantilla.js)
// Y Ajustes, aparte y al final: lo de la cuenta (contraseñas), que se toca casi nunca.
const SECCIONES = [
  ["manager", "Tienda"],
  ["crm", "Clientes"],
  ["avisos", "Avisos"],
  ["plantilla", "Plantilla"],
];
const AJUSTES = ["ajustes", "Ajustes"];

// Cabecera de las pantallas del dueño: marca, nombre y las mismas pestañas en
// todas, para que se muevan entre ellas sin buscar.
// Con <Link>: el cambio no recarga la página y el esqueleto sale al momento.
// `ayuda`: la pantalla tiene recorrido de bienvenida y sale el (?) para repetirlo.
export default function CabeceraGestion({ negocio, slug, activa, ayuda = false }) {
  const accent = negocio.tema.accent;
  const secciones = negocio.plantillaActiva ? SECCIONES : SECCIONES.filter(([ruta]) => ruta !== "plantilla");
  return (
    // Sin `minmax(0, 1fr)` la columna crece con el nombre entero de la tienda (no
    // llega a cortarse con «…») y a 320 px toda la página se salía 16 px.
    <header style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <Marca tema={negocio.tema} pintada={negocio.marca} />
          {/* Con sitio, el plan va al lado del nombre; sin él, baja a la línea de debajo
              (flex-wrap): nunca le quita al nombre el sitio que necesita. */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 4, minWidth: 0 }}>
            {/* En el móvil, hasta dos líneas y algo más pequeño: con el (?) al lado, «La Delicantería» se cortaba. */}
            <h1 className="gestion-nombre" style={{ ...titulo, minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{negocio.nombre}</h1>
            <style>{`@media (max-width: 759px) { .gestion-nombre { white-space: normal !important; font-size: 1.2rem !important; line-height: 1.15; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } }`}</style>
            {negocio.plan && <PlanDeLaTienda plan={negocio.plan} slug={slug} />}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <BotonNovedad pantalla="manager" vista={negocio.novedadVista !== false} destello={Boolean(negocio.destello)} accent={accent} />
          {ayuda && <BotonAyuda />}
          <BotonTema />
          <LogoutButton negocio={slug} />
        </div>
      </div>
      {/* La cápsula de arriba, como en el admin (app/Capsula.js), también en el móvil. */}
      <Capsula
        etiqueta="Panel"
        activa={activa}
        pestanas={[...secciones, AJUSTES].map(([ruta, texto]) => ({
          id: ruta, texto, href: `/${slug}/${ruta}`,
          datos: { "data-recorrido": `pestana-${ruta === "crm" ? "clientes" : ruta}` },
        }))}
      />
    </header>
  );
}

// La marca llega pintada del servidor (layout.js) y vale mientras el tema sea aquel. Si el dueño
// lo cambia en Tienda se redibuja aquí, y hasta que llega el código se queda la de antes.
function Marca({ tema, pintada }) {
  // Por contenido: Tienda pasa el suyo nada más abrirse, igual pero en otro objeto.
  const como = useMemo(() => JSON.stringify(tema), [tema]);
  const [pintado] = useState(como);
  if (como === pintado && pintada) return pintada;
  return <MarcaTienda tema={tema} tam={42} icono pintada={pintada} />;
}

// El plan junto al nombre, como «Victor · Pro» en Claude (11-12-2026, lo pidió
// Víctor). Fuera del <h1>: si el nombre no cabe, se corta él y el plan sigue a la
// vista (en el móvil, debajo). Lleva a Ajustes → Tu plan, que es donde vive cambiarlo:
// aquí solo se señala.
// Con límite (Gratis), cuántas lleva; desde el 90 % en rojo y con «Mejorar».
function PlanDeLaTienda({ plan, slug }) {
  const { nombre, cupo } = plan;
  const alerta = cupo?.alerta;
  return (
    <Link href={`/${slug}/ajustes#plan`} data-uso="cabecera-plan"
      title={cupo ? `Plan ${nombre}: ${cupo.emitidas} de ${cupo.max} tarjetas en uso` : `Plan ${nombre}`}
      style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, whiteSpace: "nowrap", textDecoration: "none", fontSize: 12, lineHeight: "18px", color: C.tenue, border: `1px solid ${alerta ? tinte(C.mal, 35) : C.borde}`, borderRadius: 999, padding: "2px 4px 2px 9px" }}>
      <span style={{ color: C.suave, fontWeight: 600 }}>{nombre}</span>
      {cupo && (
        <span style={{ fontVariantNumeric: "tabular-nums", color: alerta ? C.mal : C.tenue, fontWeight: alerta ? 600 : 400 }}>
          {cupo.emitidas}/{cupo.max}
        </span>
      )}
      {alerta ? (
        <span style={{ fontWeight: 600, color: C.panel, background: C.mal, borderRadius: 999, padding: "0 8px" }}>Mejorar</span>
      ) : <span style={{ width: 5 }} />}
    </Link>
  );
}
