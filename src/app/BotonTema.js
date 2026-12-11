"use client";

import { useEffect, useRef, useState } from "react";
import Icono from "@/app/Icono";
import { CLAVE_TEMA, MODOS_TEMA, aplicarModo } from "@/app/temprano";
import { C, botonPequeno, RADIO } from "@/app/ui";

// ============================================================================
// EL MODO DE LA PANTALLA — al lado de «Salir», en todas las pantallas del personal
// ----------------------------------------------------------------------------
// Es de cada DISPOSITIVO, no de la cuenta ni de la tienda: el móvil de la caja,
// que nunca abre Ajustes, también tiene que poder cambiarlo. Por eso vive junto
// a «Salir», el único sitio que está en todas (manager, caja, admin).
// Claro de partida. Se guarda en el navegador y lo aplica TEMA_TEMPRANO al
// cargar; aquí se cambia <html> y se apunta.
// «Moderno» es el vidrio del panel del dueño (en el móvil lo lleva siempre); en la
// caja y el admin es solo claro u oscuro.
// ============================================================================

const OPCIONES = {
  claro: ["Claro", "sol"],
  oscuro: ["Oscuro", "luna"],
  auto: ["Automático", "movil"],
  moderno: ["Moderno claro", "estrella"],
  "moderno-oscuro": ["Moderno oscuro", "estrella"],
};

export default function BotonTema() {
  const [modo, setModo] = useState("claro");
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    let guardado = "claro";
    try { guardado = localStorage.getItem(CLAVE_TEMA) || "claro"; } catch { /* sin almacén */ }
    setModo(MODOS_TEMA.includes(guardado) ? guardado : "claro");
  }, []);
  // El automático sigue al teléfono también si cambia con la página abierta.
  useEffect(() => {
    if (modo !== "auto") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const cambio = () => aplicarModo(modo);
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, [modo]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla); };
  }, [abierto]);

  function elegir(m) {
    setModo(m);
    setAbierto(false);
    aplicarModo(m);
    try { localStorage.setItem(CLAVE_TEMA, m); } catch { /* sin almacén: dura hasta recargar */ }
  }

  return (
    <span ref={caja} style={{ position: "relative", flexShrink: 0, display: "inline-flex" }}>
      <button type="button" onClick={() => setAbierto((a) => !a)} aria-haspopup="menu" aria-expanded={abierto}
        aria-label={`Modo de la pantalla: ${OPCIONES[modo][0]}`} title="Modo de la pantalla" data-uso="Modo de la pantalla"
        style={{ ...botonPequeno, padding: "0.4rem 0.55rem", display: "inline-flex", alignItems: "center" }}>
        <Icono nombre={OPCIONES[modo][1]} tam={16} />
      </button>
      {abierto && (
        <div role="menu" style={{
          position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 100, minWidth: 170, padding: 4,
          background: C.panel, border: `1px solid ${C.borde}`, borderRadius: RADIO.panel, boxShadow: "0 12px 32px rgba(16,20,28,.16)",
        }}>
          {MODOS_TEMA.map((m) => (
            <button key={m} type="button" role="menuitemradio" aria-checked={m === modo} onClick={() => elegir(m)} data-uso={`Modo: ${OPCIONES[m][0]}`}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", border: 0, borderRadius: RADIO.boton,
                background: m === modo ? C.panelSuave : "transparent", color: C.texto, fontSize: 14, fontWeight: m === modo ? 650 : 500, cursor: "pointer", textAlign: "left",
              }}>
              <Icono nombre={OPCIONES[m][1]} tam={16} />
              <span style={{ flex: 1 }}>{OPCIONES[m][0]}</span>
              {m === modo && <Icono nombre="check" tam={15} />}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
