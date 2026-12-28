"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Metas from "./Metas";
import Solapas from "../Solapas";
import { pestanasDe, primeraDe } from "./pestanas";
import Icono from "@/app/Icono";
import { aparte, useAdelantar } from "@/app/aparte";
import { EsqueletoGestion, PanelHueso } from "@/app/Esqueleto";
import { abrirDatos } from "@/lib/empaquetar";
import { C, h2, botonPequeno, solapa } from "@/app/ui";

// Las otras pestañas, aparte: Enviar lleva la vista previa con el dibujo de la tarjeta y las
// reglas a medida casi nadie las abre. Enviar y Enviados se adelantan con la pantalla quieta.
const hueco = () => <EsqueletoGestion margen={0}><PanelHueso alto={220} /></EsqueletoGestion>;
const Enviar = aparte(() => import("./Enviar"), { hueco });
const Enviados = aparte(() => import("./Enviados"), { hueco });
const Automaticos = aparte(() => import("./Automaticos"), { hueco });
const Programados = aparte(() => import("./Programados"), { hueco });
// Sin avisos automáticos en su plan, Enviar es la primera: esa llega pintada del servidor.
const EnviarDePrimeras = dynamic(() => import("./Enviar"));

// ============================================================================
// AVISOS — todo lo que se les dice a los clientes, en un solo sitio
// ----------------------------------------------------------------------------
//   AUTOMÁTICOS   las metas: «que recojan sus premios», un interruptor cada una
//                 (lib/metasAvisos.js); fiddle pone a quién, cuándo y cuánto
//   ENVIAR        un mensaje a mano, ahora o a una hora de hoy o de mañana
//   ENVIADOS      lo que ya salió, a mano o solo, y quién volvió
//
// Y escondidas, para quien las busca (el enlace al pie de Automáticos), las
// REGLAS A MEDIDA: las automáticas de antes y las programadas (18-12-2026: al
// dueño no le importa configurar disparos ni horas; al que sí, ahí las tiene).
//
// Automáticos y las reglas a medida van con su plan (`avisosAutomaticos`): sin
// él, ni salen las pestañas ni se manda nada (lib/motorAvisos.js).
//
// Antes la promo vivía en el manager y los grupos en el CRM: dos sitios para
// lo mismo. Llega con los datos cargados en el servidor (page.js); cada acción
// devuelve los datos frescos y se cambian de golpe.
// ============================================================================


// Se puede llegar con algo ya empezado desde Clientes:
//   ?grupo=<clave>        Enviar, con ese destino elegido (un grupo, "todos" o "momento")
//     &texto=  &dia=<0-6>  &hora=<HH:MM>  &por=<la frase de «lo que dicen los números»>
//   ?programar=<base64>   un aviso programado a medias (abre las reglas a medida)
function deLaUrl() {
  if (typeof window === "undefined") return {};
  const q = new URLSearchParams(window.location.search);
  let programar = null;
  try {
    const crudo = q.get("programar");
    if (crudo) programar = JSON.parse(decodeURIComponent(escape(atob(crudo.replace(/-/g, "+").replace(/_/g, "/")))));
  } catch {
    programar = null;
  }
  const dia = Number(q.get("dia"));
  return {
    grupo: q.get("grupo"),
    texto: q.get("texto")?.slice(0, 200) || null,
    dia: q.get("dia") !== null && Number.isInteger(dia) && dia >= 0 && dia <= 6 ? dia : null,
    hora: /^\d{2}:\d{2}$/.test(q.get("hora") || "") ? q.get("hora") : null,
    por: q.get("por")?.slice(0, 200) || null,
    programar,
  };
}

/** `datos`: los de datosAvisos (lib/motorAvisos.js), con sus listas largas empaquetadas (lib/empaquetar.js). */
export default function PanelAvisos({ slug, datos }) {
  const [d, setD] = useState(() => abrirDatos(datos));
  const automaticos = d.negocio.avisosAutomaticos === true;
  const pestanas = pestanasDe(automaticos);
  const [pestana, setPestana] = useState(primeraDe(automaticos));
  // Dentro de «Reglas a medida»: las automáticas o las programadas.
  const [medida, setMedida] = useState("reglas");
  const [msg, setMsg] = useState(null);
  const [llegada, setLlegada] = useState({});

  // Lo que viene en la URL se lee al montar (en el servidor no hay URL que leer).
  useEffect(() => {
    const u = deLaUrl();
    if (u.programar && automaticos) { setPestana("medida"); setMedida("programados"); }
    else if (u.grupo) setPestana("enviar");
    setLlegada(u);
  }, []);

  useAdelantar(Enviar, Enviados);

  function flash(m) { setMsg(m); setTimeout(() => setMsg(null), 4000); }

  async function recargar() {
    try {
      const r = await fetch(`/api/automatizaciones?b=${slug}&e=1`);
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "No se pudo cargar");
      setD(abrirDatos(data));
    } catch (e) {
      flash(`No se pudo actualizar: ${e?.message || e}`);
    }
  }

  const accent = d.negocio.tema.accent;
  const [PanelEnviar] = useState(() => (primeraDe(automaticos) === "enviar" ? EnviarDePrimeras : Enviar));

  return (
    <>

        <Solapas pestanas={pestanas} activa={pestana === "medida" ? "automaticos" : pestana} accent={accent} onCambiar={setPestana} />

        {automaticos && pestana === "automaticos" && <Metas slug={slug} datos={d} onDatos={setD} flash={flash} onMedida={() => { setPestana("medida"); window.scrollTo({ top: 0 }); }} />}
        {automaticos && pestana === "medida" && (
          <div style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <button type="button" onClick={() => setPestana("automaticos")} style={{ ...botonPequeno, display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Icono nombre="volver" tam={15} /> Automáticos
              </button>
              <h2 style={{ ...h2, margin: 0 }}>Reglas a medida</h2>
            </div>
            <div role="tablist" style={{ display: "flex", gap: 8 }}>
              {[["reglas", "Automáticas"], ["programados", "Programadas"]].map(([id, t]) => (
                <button key={id} type="button" role="tab" aria-selected={medida === id} onClick={() => setMedida(id)} style={solapa(medida === id, accent)}>{t}</button>
              ))}
            </div>
            {medida === "reglas"
              ? <Automaticos slug={slug} datos={d} onDatos={setD} flash={flash} />
              : <Programados slug={slug} datos={d} onDatos={setD} flash={flash} semilla={llegada.programar} />}
          </div>
        )}
        {pestana === "enviar" && <PanelEnviar datos={d} flash={flash} onDatos={setD} onEnviado={recargar} llegada={llegada} />}
        {pestana === "enviados" && <Enviados datos={d} />}

        {msg && <div role="status" style={toast}>{msg}</div>}
    </>
  );
}

const toast = {
  position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
  background: C.toastFondo, color: C.toastTexto, padding: "10px 18px", borderRadius: 10,
  fontWeight: 500, maxWidth: "90vw", textAlign: "center", boxShadow: "0 6px 20px rgba(16,20,28,.25)", zIndex: 60,
};
