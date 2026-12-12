"use client";

import { useCallback, useEffect, useState } from "react";
import { problemaCodigoCaja } from "@/lib/codigoCaja";
import { C } from "@/app/ui";

// ============================================================================
// EL PIN DE LA CAJA, COMO EL DEL IPHONE
// ----------------------------------------------------------------------------
// Seis puntos y un teclado de cifras redondo: es lo que todo el mundo ya sabe
// usar, y un PIN es lo que se va a teclear de pie en el mostrador. Se escribe dos
// veces (como el iPhone al poner el código): con una sola no sabes si te has
// equivocado de cifra, y lo vas a dictar a quien trabaje contigo.
//
// Al sexto número pasa solo, sin botón. Las reglas de lo «fácil de adivinar» son
// las del servidor (lib/codigoCaja.js): se avisan al acabar la primera vez.
// También vale el teclado del ordenador.
// ============================================================================

export const CIFRAS_PIN = 6;
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"];

/**
 * @param {{usuario:string, accent:string, busy:boolean, error:string|null, onListo:(pin:string)=>void}} props
 */
export default function PinCaja({ usuario, accent, busy, error, onListo }) {
  const [primero, setPrimero] = useState(null); // el PIN ya escrito una vez
  const [pin, setPin] = useState("");
  const [aviso, setAviso] = useState(null);
  const [temblor, setTemblor] = useState(0);

  const fallo = (texto) => {
    setAviso(texto);
    setTemblor((n) => n + 1);
    setPin("");
  };

  const completo = useCallback((valor) => {
    if (primero === null) {
      const problema = problemaCodigoCaja(valor);
      if (problema) return fallo(problema);
      setAviso(null);
      setPrimero(valor);
      return setPin("");
    }
    if (valor !== primero) {
      setPrimero(null);
      return fallo("No coinciden. Vuelve a elegirlo.");
    }
    onListo(valor);
  }, [primero, onListo]);

  // Nada de efectos dentro de setPin: React puede llamar dos veces a un actualizador
  // y el PIN repetido se mandaría dos veces.
  const pulsar = useCallback((tecla) => {
    if (busy) return;
    if (tecla === "borrar") return setPin(pin.slice(0, -1));
    if (pin.length >= CIFRAS_PIN) return;
    const nuevo = pin + tecla;
    setPin(nuevo);
    if (nuevo.length === CIFRAS_PIN) setTimeout(() => completo(nuevo), 120); // que se vea el sexto punto
  }, [busy, pin, completo]);

  // El servidor dijo que no: se vuelve a empezar desde la primera vez.
  useEffect(() => {
    if (!error) return;
    setPrimero(null);
    setPin("");
    setTemblor((n) => n + 1);
  }, [error]);

  useEffect(() => {
    const tecla = (e) => {
      if (/^\d$/.test(e.key)) pulsar(e.key);
      else if (e.key === "Backspace") pulsar("borrar");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [pulsar]);

  const mensaje = error || aviso;
  return (
    <div>
      <p style={texto}>
        El <strong style={{ color: C.texto }}>móvil de la caja</strong> entrará con este usuario. Ya lo tienes, no hace falta elegirlo:
      </p>
      <p style={usuarioCaja}>{usuario}</p>

      <p style={titulo} aria-live="polite">{busy ? "Guardando…" : primero === null ? "Elige un PIN de 6 cifras" : "Repítelo"}</p>
      <div key={temblor} style={{ ...puntos, animation: temblor ? "pin-temblor 0.4s" : undefined }} aria-label={`${pin.length} de ${CIFRAS_PIN} cifras`}>
        {Array.from({ length: CIFRAS_PIN }, (_, i) => (
          <span key={i} style={punto(i < pin.length, accent)} />
        ))}
      </div>
      <p role={mensaje ? "alert" : undefined} style={{ ...avisoEstilo, visibility: mensaje ? "visible" : "hidden" }}>{mensaje || "."}</p>

      <div style={teclado}>
        {TECLAS.map((t, i) => t === ""
          ? <span key={i} />
          : t === "borrar"
            ? <button key={i} type="button" onClick={() => pulsar("borrar")} disabled={busy || !pin} style={borrar(Boolean(pin))}>Borrar</button>
            : <button key={i} type="button" onClick={() => pulsar(t)} disabled={busy} style={tecla} aria-label={t}>{t}</button>)}
      </div>
      <p style={pie}>Solo sirve para sumar puntos: quien lo sepa no ve tus clientes ni cambia nada. Apúntalo.</p>
      <style>{"@keyframes pin-temblor{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-9px)}40%,80%{transform:translateX(9px)}}@media (prefers-reduced-motion: reduce){[style*='pin-temblor']{animation:none!important}}"}</style>
    </div>
  );
}

const texto = { color: C.suave, fontSize: 14, lineHeight: 1.5, margin: "0 0 6px" };
const usuarioCaja = { margin: "0 0 18px", padding: "10px 12px", borderRadius: 10, background: C.panelSuave, border: `1px solid ${C.borde}`, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 17, fontWeight: 600, textAlign: "center", wordBreak: "break-all", color: C.texto };
const titulo = { margin: "0 0 14px", textAlign: "center", fontSize: 16, fontWeight: 600, color: C.texto };
const puntos = { display: "flex", justifyContent: "center", gap: 16 };
const punto = (lleno, accent) => ({ width: 14, height: 14, borderRadius: "50%", border: `1.5px solid ${lleno ? accent : C.suave}`, background: lleno ? accent : "transparent", transition: "background 0.12s" });
const avisoEstilo = { minHeight: 20, margin: "12px 0 6px", textAlign: "center", fontSize: 13, color: C.mal };
const teclado = { display: "grid", gridTemplateColumns: "repeat(3, 72px)", justifyContent: "center", gap: "14px 24px", margin: "6px 0 16px" };
const tecla = { width: 72, height: 72, borderRadius: "50%", border: `1px solid ${C.borde}`, background: C.panelSuave, color: C.texto, fontSize: 28, fontWeight: 400, cursor: "pointer", touchAction: "manipulation" };
const borrar = (activo) => ({ border: 0, background: "none", color: activo ? C.texto : C.tenue, fontSize: 14, fontWeight: 600, cursor: activo ? "pointer" : "default" });
const pie = { margin: 0, fontSize: 12, lineHeight: 1.45, color: C.tenue, textAlign: "center" };
