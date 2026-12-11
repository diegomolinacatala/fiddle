"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C, campo, RADIO } from "@/app/ui";

// ============================================================================
// ELEGIR UN COLOR, CON NUESTRA VENTANA
// ----------------------------------------------------------------------------
// El <input type="color"> abre la ventana del sistema: en Windows, la vieja de
// colores básicos; en cada móvil, otra. Esta es la nuestra (11-12-2026, lo pidió
// Víctor): un cuadro para el tono claro/oscuro, una barra para el color, el
// hexadecimal para quien lo tenga de su marca y unos de partida a un toque.
// Siempre devuelve "#rrggbb" en minúsculas (lo único que guarda el tema, `HEX` en
// lib/validacion.js). La ventana va `fixed`, colgada de <body> (createPortal) y se
// coloca sola: dentro del panel del editor una `absolute` quedaría cortada, y un
// padre con desenfoque (el vidrio) atrapa a las `fixed`.
// ============================================================================

const DE_PARTIDA = ["#7a2e1f", "#a4442b", "#c26b04", "#1f4d3a", "#357049", "#2f5f8a", "#1d2430", "#6a4fc0", "#b8325a", "#f6ece0", "#ffffff", "#000000"];

const HEX = /^#[0-9a-f]{6}$/i;

function aHsv(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function aHex({ h, s, v }) {
  const f = (k) => {
    const x = (k + h / 60) % 6;
    return Math.round((v - v * s * Math.max(0, Math.min(x, 4 - x, 1))) * 255);
  };
  return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** Arrastrar dentro de una caja: llama a `mover(x, y)` con valores de 0 a 1. */
function arrastre(mover) {
  return {
    onPointerDown(e) {
      const caja = e.currentTarget;
      caja.setPointerCapture?.(e.pointerId);
      const ir = (ev) => {
        const r = caja.getBoundingClientRect();
        mover(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)));
      };
      ir(e);
      const fin = () => { caja.removeEventListener("pointermove", ir); caja.removeEventListener("pointerup", fin); caja.removeEventListener("pointercancel", fin); };
      caja.addEventListener("pointermove", ir);
      caja.addEventListener("pointerup", fin);
      caja.addEventListener("pointercancel", fin);
    },
    style: { touchAction: "none", cursor: "crosshair" },
  };
}

/**
 * @param {string} valor   "#rrggbb"
 * @param {(hex:string)=>void} onChange
 * @param {string} etiqueta  para quien no ve el color
 * @param {string[]} [colores]  los de partida (por defecto, unos de cafetería)
 */
export default function SelectorColor({ valor, onChange, etiqueta = "Color", colores = DE_PARTIDA, tam = 42 }) {
  const actual = HEX.test(valor || "") ? valor.toLowerCase() : "#000000";
  const [abierto, setAbierto] = useState(false);
  const [hsv, setHsv] = useState(() => aHsv(actual));
  const [texto, setTexto] = useState(actual);
  const [sitio, setSitio] = useState(null);
  const boton = useRef(null);
  const ventana = useRef(null);

  // Si el color cambia desde fuera (un color de la marca), la ventana lo sigue;
  // el tono se conserva cuando el color es gris (sin tono propio).
  useEffect(() => {
    if (aHex(hsv) !== actual) setHsv((x) => { const n = aHsv(actual); return n.s === 0 ? { ...n, h: x.h } : n; });
    setTexto(actual);
  }, [actual]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const r = boton.current.getBoundingClientRect();
      const ancho = 264, alto = ventana.current?.offsetHeight || 330;
      const left = Math.min(Math.max(8, r.left), innerWidth - ancho - 8);
      const top = r.bottom + 8 + alto > innerHeight ? Math.max(8, r.top - alto - 8) : r.bottom + 8;
      setSitio({ left, top });
    };
    colocar();
    addEventListener("resize", colocar);
    addEventListener("scroll", colocar, true);
    return () => { removeEventListener("resize", colocar); removeEventListener("scroll", colocar, true); };
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if (!ventana.current?.contains(e.target) && !boton.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); setAbierto(false); boton.current?.focus(); } };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla, true);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla, true); };
  }, [abierto]);

  function poner(n) {
    setHsv(n);
    const hex = aHex(n);
    setTexto(hex);
    onChange(hex);
  }

  const puro = aHex({ h: hsv.h, s: 1, v: 1 });
  return (
    <>
      <button ref={boton} type="button" onClick={() => setAbierto((a) => !a)} aria-haspopup="dialog" aria-expanded={abierto}
        aria-label={`${etiqueta}: ${actual}`} title={actual}
        style={{
          width: tam, height: tam, padding: 4, borderRadius: RADIO.boton + 2, border: `1px solid ${C.bordeFuerte}`, background: C.panel,
          cursor: "pointer", flexShrink: 0, display: "grid",
        }}>
        <span style={{ borderRadius: RADIO.boton - 2, background: actual, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.12)" }} />
      </button>
      {abierto && createPortal(
        <div ref={ventana} role="dialog" aria-label={etiqueta} className="selector-color"
          style={{
            position: "fixed", zIndex: 1500, width: 264, boxSizing: "border-box", padding: 12, display: "grid", gap: 12,
            left: sitio?.left ?? -9999, top: sitio?.top ?? 0, visibility: sitio ? "visible" : "hidden",
            background: C.panel, border: `1px solid ${C.borde}`, borderRadius: RADIO.panel + 4,
            boxShadow: "0 18px 48px rgba(16,20,28,.22)", color: C.texto,
          }}>
          {/* Claro/oscuro y viveza del color elegido. */}
          <div {...arrastre((x, y) => poner({ h: hsv.h, s: x, v: 1 - y }))} aria-label="Tono" role="slider" aria-valuetext={actual}
            style={{
              ...arrastre(() => {}).style, position: "relative", height: 150, borderRadius: 12,
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${puro})`,
            }}>
            <span style={{
              position: "absolute", left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, width: 18, height: 18, borderRadius: 99,
              transform: "translate(-50%, -50%)", border: "3px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,.3), 0 2px 6px rgba(0,0,0,.3)",
              background: actual, pointerEvents: "none",
            }} />
          </div>
          {/* El color en sí. Con flechas también, para el teclado. */}
          <div {...arrastre((x) => poner({ ...hsv, h: x * 359.9 }))} role="slider" tabIndex={0} aria-label="Color"
            aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)}
            onKeyDown={(e) => {
              const paso = e.key === "ArrowRight" || e.key === "ArrowUp" ? 5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -5 : 0;
              if (paso) { e.preventDefault(); poner({ ...hsv, h: (hsv.h + paso + 360) % 360 }); }
            }}
            style={{
              ...arrastre(() => {}).style, position: "relative", height: 16, borderRadius: 99, cursor: "pointer",
              background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
            }}>
            <span style={{
              position: "absolute", left: `${(hsv.h / 360) * 100}%`, top: "50%", width: 20, height: 20, borderRadius: 99,
              transform: "translate(-50%, -50%)", border: "3px solid #fff", boxShadow: "0 0 0 1px rgba(0,0,0,.3), 0 2px 6px rgba(0,0,0,.3)",
              background: puro, pointerEvents: "none",
            }} />
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, background: actual, flexShrink: 0, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.12)" }} />
            {/* Se escribe libre y solo cuenta al quedar un color entero. */}
            <input value={texto} maxLength={7} aria-label={`${etiqueta} en hexadecimal`} spellCheck={false}
              onChange={(e) => {
                let v = e.target.value.trim();
                if (v && v[0] !== "#") v = `#${v}`;
                setTexto(v);
                if (HEX.test(v)) { setHsv(aHsv(v.toLowerCase())); onChange(v.toLowerCase()); }
              }}
              style={{ ...campo, fontFamily: "ui-monospace, Menlo, monospace", padding: "0.5rem 0.65rem" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
            {colores.map((c) => (
              <button key={c} type="button" onClick={() => poner(aHsv(c))} aria-label={c} aria-pressed={c === actual} title={c}
                style={{
                  aspectRatio: "1", borderRadius: 99, border: 0, padding: 0, cursor: "pointer", background: c,
                  boxShadow: c === actual ? `0 0 0 2px ${C.panel}, 0 0 0 4px ${C.azul}` : "inset 0 0 0 1px rgba(0,0,0,.14)",
                }} />
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
