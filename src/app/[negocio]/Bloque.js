"use client";

import Icono from "@/app/Icono";
import { Interruptor } from "@/app/Interruptor";
import Info from "@/app/Info";
import { C, botonPequeno, RADIO, legible } from "@/app/ui";

// ============================================================================
// UNA FILA DE AJUSTE: la pieza con la que se arman Tienda y Ajustes
// ----------------------------------------------------------------------------
// Todas iguales, para que la pantalla se lea de un vistazo: el icono en su
// cuadrado del color de la tienda, el título, una línea con cómo está ahora y
// UN botón, siempre del mismo tipo. Lo que se pone una vez y se toca poco (el
// horario, el mapa) va plegado: la fila dice cómo está y el botón lo abre debajo.
//
// Antes cada trozo tenía su forma (un título grande, una etiqueta en
// mayúsculas, un botón de color y otro blanco) sin que eso quisiera decir nada.
// ============================================================================

/**
 * @param {object} props
 * @param {string} props.icono       nombre de Icono
 * @param {string} props.titulo
 * @param {React.ReactNode} props.resumen  cómo está ahora, en una línea. SOLO eso: para qué
 *   sirve o qué pasa al tocarlo va en `ayuda`.
 * @param {React.ReactNode} [props.ayuda]  la explicación, tras la (?) del título (app/Info.js)
 * @param {{texto:string, icono?:string, onClick:Function}} [props.accion]
 * @param {{on:boolean, onClick:Function, disabled?:boolean}} [props.interruptor]
 *   lo que se enciende y se apaga: el interruptor a la derecha EN VEZ del botón.
 * @param {boolean} [props.abierto]  si lo de dentro (children) se ve
 * @param {boolean} [props.falta]    el resumen en rojo: falta ponerlo
 * @param {string} props.accent
 */
export default function Bloque({ icono, titulo, resumen = null, ayuda = null, accion = null, interruptor = null, abierto = false, falta = false, accent, children = null, primero = false, ...resto }) {
  return (
    <div {...resto} style={{ padding: "14px 0", borderTop: primero ? "none" : `1px solid ${C.borde}`, scrollMarginTop: 20 }}>
      {/* El botón siempre debajo del resumen, alineado con el texto: al lado
          cabía en unas filas y en otras no, y cada una acababa con su forma. */}
      {/* Con interruptor no hay botón debajo: va centrado con el icono y el texto
          (arriba del todo quedaba más alto que el icono). */}
      <div style={{ display: "flex", alignItems: interruptor ? "center" : "flex-start", gap: 12 }}>
        <span aria-hidden style={{ width: 40, height: 40, borderRadius: RADIO.boton, background: `${accent}14`, color: legible(accent), display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Icono nombre={icono} tam={20} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ fontSize: 14.5, fontWeight: 650, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ minWidth: 0 }}>{titulo}</span>
            {ayuda && <Info etiqueta={typeof titulo === "string" ? `Qué es «${titulo}»` : undefined}>{ayuda}</Info>}
          </h2>
          {resumen && <div style={{ fontSize: 13, color: falta ? C.mal : C.suave, marginTop: 2, lineHeight: 1.35 }}>{resumen}</div>}
          {accion && (
            <button type="button" onClick={accion.onClick} aria-expanded={children ? abierto : undefined} data-uso={typeof accion.texto === "string" ? accion.texto : typeof titulo === "string" ? titulo : undefined}
              style={{ ...botonPequeno, display: "inline-flex", alignItems: "center", gap: 6, marginTop: 9, minHeight: 40 }}>
              {accion.icono && <Icono nombre={accion.icono} tam={15} />}
              {accion.texto}
            </button>
          )}
        </div>
        {interruptor && (
          <span data-uso={typeof titulo === "string" ? `${titulo} (interruptor)` : undefined} style={{ display: "contents" }}>
          <Interruptor on={interruptor.on} onClick={interruptor.onClick} disabled={interruptor.disabled} accent={accent} etiqueta={titulo} />
          </span>
        )}
      </div>
      {abierto && children && <div style={{ marginTop: 14 }}>{children}</div>}
    </div>
  );
}
