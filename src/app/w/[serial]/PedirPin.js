"use client";

import { useEffect, useRef, useState } from "react";
import { C, RADIO, aviso, botonSecundario } from "@/app/ui";
import { Teclas } from "./PiezasPrograma";
import { junto } from "./programa";

// ============================================================================
// EL PIN DE LA TARJETA (lib/pinTarjeta.js), en una ventana como las de app/Dialogo.js
// ----------------------------------------------------------------------------
// Lo lee el cliente en la información de su tarjeta y se lo dice a quien atiende, o lo teclea
// él. Con la cuarta cifra sale solo. Si no es, la ventana se queda con el motivo y a teclear
// otra vez: el importe de detrás no se pierde. Escape, tocar fuera o «Cancelar»: no se cobra.
// ============================================================================

const CIFRAS = 4;

/** @param {{paraQue:string, error:{mensaje:string}|null, ocupado:boolean, bloqueado:boolean, onPin:(pin:string)=>void, onCancelar:()=>void}} props */
export default function PedirPin({ paraQue, error, ocupado, bloqueado = false, onPin, onCancelar }) {
  const ref = useRef(null);
  const [pin, setPin] = useState("");
  const [antes, setAntes] = useState(error);
  // Otro fallo: a teclear de cero. (`error` es un objeto nuevo cada vez, aunque diga lo mismo.)
  if (error !== antes) { setAntes(error); setPin(""); }

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const quieto = ocupado || bloqueado;
  function tecla(t) {
    if (quieto) return;
    if (t === "borrar") return setPin((p) => p.slice(0, -1));
    if (!/^\d$/.test(t) || pin.length >= CIFRAS) return undefined;
    const nuevo = pin + t;
    setPin(nuevo);
    if (nuevo.length === CIFRAS) onPin(nuevo);
    return undefined;
  }

  return (
    <dialog ref={ref} className="ventana" aria-labelledby="pin-titulo"
      onCancel={(e) => { e.preventDefault(); if (!ocupado) onCancelar(); }}
      onClick={(e) => { if (e.target === ref.current && !ocupado) onCancelar(); }}
      onKeyDown={(e) => {
        const t = e.key === "Backspace" ? "borrar" : /^\d$/.test(e.key) ? e.key : null;
        if (t) { e.preventDefault(); tecla(t); }
      }}
      style={{ border: 0, padding: 0, background: "transparent", color: C.texto, width: "min(340px, calc(100% - 32px))", maxWidth: "none" }}>
      <div style={{ background: C.panel, borderRadius: RADIO.panel + 2, padding: "18px 18px 14px", boxShadow: "0 18px 50px rgb(0 0 0 / 0.28)" }}>
        <h2 id="pin-titulo" style={{ fontSize: 17, fontWeight: 650, margin: 0, lineHeight: 1.3 }}>PIN de su tarjeta</h2>
        <p style={{ margin: "4px 0 0", color: C.suave, fontSize: 14, lineHeight: 1.45 }}>{junto(paraQue)}. El cliente lo ve en la información (ⓘ) de su tarjeta.</p>
        {/* Solo los puntos: el móvil está en el mostrador, a la vista de la cola. */}
        <div role="status" aria-label={`${pin.length} de ${CIFRAS} cifras`} aria-busy={ocupado || undefined} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 16, height: 52 }}>
          {ocupado ? <span className="giro" style={{ fontSize: 24 }} /> : Array.from({ length: CIFRAS }, (_, i) => (
            <span key={i} style={{ width: 15, height: 15, borderRadius: "50%", border: `2px solid ${C.texto}`, background: i < pin.length ? C.texto : "transparent" }} />
          ))}
        </div>
        {error && <div role="alert" style={{ ...aviso(false), marginBottom: 10 }}>{error.mensaje}</div>}
        <Teclas onTecla={tecla} coma={false} quieto={quieto} />
        <button type="button" onClick={onCancelar} disabled={ocupado} style={{ ...botonSecundario, width: "100%", minHeight: 46, marginTop: 10 }}>Cancelar</button>
      </div>
    </dialog>
  );
}
