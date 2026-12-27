"use client";

import Icono from "@/app/Icono";
import { C } from "@/app/ui";
import { TIPOS_DE_BOTON, destinoLegible, botonLimpio, estadoDeRecuadro } from "@/lib/botones";

// ============================================================================
// LOS DOS RECUADROS DE DEBAJO DE LA TARJETA DE APPLE
// ----------------------------------------------------------------------------
// Donde iOS 27 pone sus botones. En el editor (`onElegir`) salen siempre los dos: con puntitos
// el que está por rellenar y lleno, con su marca, el completado. En las demás vistas previas,
// solo los completados. El iPhone los pinta a su manera: aquí se dice qué hay, no se imita.
// ============================================================================

/**
 * @param {{recuadros: {tipo:string, destino:string}[], activo?: number|null, onElegir?: (i:number) => void, className?: string}} props
 */
export default function BotonesBajoTarjeta({ recuadros, activo = null, onElegir = null, className }) {
  const visibles = recuadros.map((b, i) => ({ b, i, estado: estadoDeRecuadro(b) })).filter((x) => onElegir || x.estado === "listo");
  if (!visibles.length) return null;
  return (
    <div className={className} style={fila} role="group" aria-label="Botones bajo la tarjeta">
      {visibles.map(({ b, i, estado }) => {
        const Caja = onElegir ? "button" : "div";
        const listo = estado === "listo", { titulo, icono } = TIPOS_DE_BOTON[b.tipo];
        const accion = onElegir ? { type: "button", onClick: () => onElegir(i), "aria-pressed": activo === i } : {};
        return (
          <Caja key={i} {...accion} style={{ ...caja, ...(listo ? lleno : vacio), ...(onElegir ? { cursor: "pointer" } : {}), ...(activo === i ? { ...elegido, border: `1.5px ${listo ? "solid" : "dashed"} #2563eb` } : {}) }}>
            <Icono nombre={listo ? icono : "mas"} tam={18} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={titular}>{listo ? titulo : estado === "mal" ? "Sin terminar" : "Añadir botón"}</span>
              {listo && <span style={debajo}>{destinoLegible(botonLimpio(b))}</span>}
            </span>
            {listo && <span style={marca}><Icono nombre="check" tam={11} grosor={3.4} titulo="Completado" /></span>}
          </Caja>
        );
      })}
    </div>
  );
}

const fila = { display: "flex", gap: 8, marginTop: 10 };
const caja = { flex: "1 1 0", minWidth: 0, minHeight: 50, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 7, padding: "7px 9px", borderRadius: 13, font: "inherit", textAlign: "left" };
const vacio = { border: `1.5px dashed ${C.bordeFuerte}`, background: "transparent", color: C.suave };
const lleno = { border: `1.5px solid ${C.borde}`, background: C.panel, color: C.texto };
const elegido = { boxShadow: "0 0 0 3px rgba(37,99,235,.18)" };
const corta = { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const titular = { display: "block", fontSize: 12.5, fontWeight: 650, lineHeight: 1.2 };
const debajo = { ...corta, fontSize: 10.5, color: C.suave, marginTop: 1 };
const marca = { width: 17, height: 17, borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0, background: C.ok, color: C.panel };
