"use client";

import Icono from "@/app/Icono";
import { C, RADIO, legible } from "@/app/ui";

// ============================================================================
// ENCENDIDO / APAGADO — el mismo en todas las pantallas
// ----------------------------------------------------------------------------
// Para lo que se enciende y se apaga, un interruptor, nunca una casilla: una
// casilla vacía no dice "apagado", parece un formulario a medias. Píldora, como
// la barra de pestañas y las solapas del vidrio (20-12-2026, lo pidió Víctor: el
// rectángulo de antes era lo único cuadrado entre píldoras).
//
//   <Interruptor>       solo el interruptor (al lado del nombre de una regla)
//   <FilaInterruptor>   una fila entera que se pulsa: título, explicación y el
//                       interruptor a la derecha (ajustes de la tienda, la caja)
// ============================================================================

export function Interruptor({ on, onClick, accent, disabled, etiqueta }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={`${etiqueta}: ${on ? "encendido" : "apagado"}`}
      onClick={onClick} disabled={disabled}
      style={{ border: 0, padding: 0, background: "none", cursor: disabled ? "default" : "pointer", flexShrink: 0, display: "inline-flex" }}
    >
      <Palanca on={on} accent={accent} />
    </button>
  );
}

/**
 * @param {{on:boolean, onClick:Function, accent:string, titulo:React.ReactNode, texto?:React.ReactNode, icono?:string, disabled?:boolean, style?:object}} props
 */
export function FilaInterruptor({ on, onClick, accent, titulo, texto = null, icono = null, disabled = false, style, ...resto }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} disabled={disabled} {...resto} style={{
      display: "flex", gap: 12, alignItems: "center", width: "100%", textAlign: "left", padding: "11px 13px",
      borderRadius: RADIO.fila, border: `1px solid ${on ? accent : C.borde}`, background: on ? `${accent}0d` : C.panel,
      cursor: disabled ? "default" : "pointer", font: "inherit", color: C.texto, opacity: disabled ? 0.6 : 1, ...style,
    }}>
      {icono && <span style={{ color: legible(accent), display: "inline-flex" }}><Icono nombre={icono} tam={20} /></span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ fontWeight: 600, fontSize: 14, display: "block" }}>{titulo}</strong>
        {texto && <span style={{ color: C.suave, fontSize: 12.5, display: "block", marginTop: 1 }}>{texto}</span>}
      </span>
      <Palanca on={on} accent={accent} />
    </button>
  );
}

function Palanca({ on, accent }) {
  // La bola va con transform y no con justify-content: así se desliza, y queda
  // centrada en el carril pase lo que pase con la fila de alrededor.
  return (
    <span aria-hidden style={{
      position: "relative", width: 51, height: 31, borderRadius: 99, flexShrink: 0, display: "block",
      background: on ? accent : C.bordeFuerte, transition: "background .25s",
    }}>
      <span style={{
        position: "absolute", top: 2, left: 2, width: 27, height: 27, borderRadius: 99, background: "#fff",
        boxShadow: "0 3px 8px rgba(0,0,0,.15), 0 1px 1px rgba(0,0,0,.16)",
        transform: on ? "translateX(20px)" : "none", transition: "transform .28s cubic-bezier(.3,1.4,.5,1)",
      }} />
    </span>
  );
}
