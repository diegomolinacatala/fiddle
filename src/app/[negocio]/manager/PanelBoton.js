"use client";

import { useRef } from "react";
import Icono from "@/app/Icono";
import { C, campo, etiqueta, botonSecundario } from "@/app/ui";
import { LLAMAR, TIPOS_DE_BOTON, TIPOS_DE_ENLACE, VACIO, estadoDeRecuadro } from "@/lib/botones";

// ============================================================================
// EL PANEL DE UN RECUADRO (los botones de debajo de la tarjeta, lib/botones.js)
// ----------------------------------------------------------------------------
// Dos caminos: abrir un enlace (qué dice y a dónde va) o llamar por teléfono, que con el
// teléfono de la tienda ya puesto queda completado de un toque.
// ============================================================================

/**
 * @param {{boton:{tipo:string,destino:string}, numero:number, telefono:string, onChange:(b:{tipo:string,destino:string}) => void}} props
 */
export default function PanelBoton({ boton, numero, telefono, onChange }) {
  const llama = boton.tipo === LLAMAR;
  // Al ir y volver de un camino al otro no se pierde lo escrito.
  const ultimo = useRef({ enlace: llama ? VACIO : boton, llamada: llama ? boton : null });
  const cambiar = (b) => {
    ultimo.current = { ...ultimo.current, [b.tipo === LLAMAR ? "llamada" : "enlace"]: b };
    onChange(b);
  };
  const quitar = () => {
    ultimo.current = { enlace: VACIO, llamada: null };
    onChange(VACIO);
  };
  const estado = estadoDeRecuadro(boton);

  return (
    <section aria-label={`Botón ${numero}`}>
      <h3 style={{ margin: "2px 0 12px", fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
        Botón {numero}
        {estado === "listo" && <span role="status" style={completado}><Icono nombre="check" tam={12} grosor={3} /> Completado</span>}
      </h3>

      <div role="radiogroup" aria-label="Qué hace" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <Opcion puesta={!llama} icono="adelante" onClick={() => llama && cambiar(ultimo.current.enlace)}>Abrir un enlace</Opcion>
        <Opcion puesta={llama} icono="telefono" onClick={() => !llama && cambiar(ultimo.current.llamada?.destino ? ultimo.current.llamada : { tipo: LLAMAR, destino: telefono || "" })}>Llamar por teléfono</Opcion>
      </div>

      {llama ? (
        <>
          <label htmlFor="boton-tel" style={etiqueta}>Teléfono</label>
          <input id="boton-tel" value={boton.destino} onChange={(e) => cambiar({ ...boton, destino: e.target.value })} inputMode="tel" placeholder="+34 960 00 00 00" maxLength={20} style={campo} />
          {estado === "mal" && <p style={{ ...nota, color: C.mal }}>Solo números, espacios y + delante.</p>}
        </>
      ) : (
        <>
          <div style={etiqueta}>Título</div>
          <div role="radiogroup" aria-label="Título" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {TIPOS_DE_ENLACE.map((tipo) => (
              <Opcion key={tipo} puesta={boton.tipo === tipo} icono={TIPOS_DE_BOTON[tipo].icono} onClick={() => cambiar({ ...boton, tipo })}>{TIPOS_DE_BOTON[tipo].titulo}</Opcion>
            ))}
          </div>
          <label htmlFor="boton-enlace" style={etiqueta}>Enlace</label>
          <input id="boton-enlace" value={boton.destino} onChange={(e) => cambiar({ ...boton, destino: e.target.value })} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="latienda.es/reservas" maxLength={300} style={campo} />
          {estado === "mal" && <p style={{ ...nota, color: C.mal }}>Pega la dirección entera, como latienda.es/reservas.</p>}
        </>
      )}

      <p style={nota}>Sale bajo la tarjeta en los iPhone con iOS 27. Ahí el texto lo escribe Apple según el título, y puede cambiar un poco. En los demás móviles queda como enlace en la información de la tarjeta.</p>
      {boton.destino && <button type="button" onClick={quitar} style={{ ...botonSecundario, marginTop: 14 }}>Quitar este botón</button>}
    </section>
  );
}

function Opcion({ puesta, icono, onClick, children }) {
  return (
    <button type="button" role="radio" aria-checked={puesta} onClick={onClick}
      style={{ ...opcion, ...(puesta ? { border: `1px solid ${C.texto}`, boxShadow: `inset 0 0 0 1px ${C.texto}`, fontWeight: 650 } : {}) }}>
      <Icono nombre={icono} tam={16} /> {children}
    </button>
  );
}

const opcion = { display: "inline-flex", alignItems: "center", gap: 7, minHeight: 42, padding: "8px 12px", borderRadius: 11, border: `1px solid ${C.borde}`, background: C.panel, color: C.texto, font: "inherit", fontSize: 13, fontWeight: 500, cursor: "pointer", textAlign: "left" };
const completado = { display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 999, background: C.okFondo, color: C.ok, fontSize: 12, fontWeight: 650 };
const nota = { fontSize: 12.5, color: C.suave, margin: "10px 0 0", lineHeight: 1.45 };
