"use client";

import { useEffect, useState } from "react";
import Icono from "@/app/Icono";
import { useModoOscuro } from "@/app/BotonTema";
import { leerVolverSolo, guardarVolverSolo } from "@/lib/volverSolo";
import { SEGUNDOS_SIN_TOCAR } from "@/lib/sinTocar";
import { C, legible } from "@/app/ui";

// ============================================================================
// AJUSTES RÁPIDOS DE LA CAJA (como el centro de control del iPhone)
// ----------------------------------------------------------------------------
// Lo que es de ESTE móvil y se cambia de un toque, sin ir a ningún sitio: cada
// tecla se ilumina con el color de la tienda cuando está encendida. Nada de la
// tienda vive aquí: lo de todos los móviles es del manager (Editar vista de caja).
// ============================================================================

export default function AjustesRapidos({ accent }) {
  const [volverSolo, setVolverSolo] = useState(true);
  const tema = useModoOscuro();
  useEffect(() => { setVolverSolo(leerVolverSolo()); }, []);

  function alternarVolver() {
    guardarVolverSolo(!volverSolo);
    setVolverSolo(!volverSolo);
  }

  return (
    <div data-recorrido="ajustes-rapidos" style={rejilla}>
      <Tecla on={volverSolo} onClick={alternarVolver} accent={accent} icono="reloj"
        titulo="Volver solo" estado={volverSolo ? `A los ${SEGUNDOS_SIN_TOCAR} s` : "Apagado"} />
      <Tecla on={tema.oscuro} onClick={tema.cambiar} accent={accent} icono={tema.oscuro ? "luna" : "sol"}
        titulo="Modo oscuro" estado={tema.oscuro ? "Encendido" : "Apagado"} />
    </div>
  );
}

function Tecla({ on, onClick, accent, icono, titulo, estado }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} style={tecla(on, accent)}>
      <span style={bola(on, accent)}><Icono nombre={icono} tam={20} grosor={2.1} /></span>
      <span style={{ minWidth: 0, textAlign: "left" }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 650, lineHeight: 1.2 }}>{titulo}</span>
        <span style={{ display: "block", fontSize: 12, lineHeight: 1.25, marginTop: 2, opacity: on ? 0.85 : 1, color: on ? "inherit" : C.suave }}>{estado}</span>
      </span>
    </button>
  );
}

const rejilla = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 };
const tecla = (on, accent) => ({
  display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", minHeight: 64, borderRadius: 22,
  border: `1px solid ${on ? "transparent" : C.borde}`, background: on ? accent : C.panel, color: on ? "#fff" : C.texto,
  cursor: "pointer", font: "inherit", transition: "background .18s, color .18s",
});
const bola = (on, accent) => ({
  width: 38, height: 38, flexShrink: 0, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
  background: on ? "rgba(255,255,255,.22)" : C.panelSuave, color: on ? "#fff" : legible(accent),
});
