"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icono from "@/app/Icono";
import { C, RADIO, botonPrimario, tinte, legible } from "@/app/ui";

/** La ventana de «esto ha cambiado», abierta. Cuándo sale y qué se apunta al cerrarla, en Novedad.js. */
export default function VentanaNovedad({ novedad, slug, accent, cerrar }) {
  const ref = useRef(null);
  const [desplegado, setDesplegado] = useState(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="novedad-titulo"
      onCancel={(e) => { e.preventDefault(); cerrar(); }}
      onClick={(e) => { if (e.target === ref.current) cerrar(); }}
      style={{ border: 0, padding: 0, background: "transparent", color: C.texto, width: "min(400px, calc(100% - 32px))", maxWidth: "none", maxHeight: "calc(100dvh - 32px)" }}
    >
      <div style={{ background: C.panel, borderRadius: RADIO.panel + 6, overflow: "hidden", boxShadow: "0 18px 50px rgb(0 0 0 / 0.28)" }}>
        <div style={{ position: "relative", height: 148, display: "grid", placeItems: "center", background: `linear-gradient(140deg, ${tinte(accent, 26)}, ${tinte(accent, 8)})` }}>
          <Dibujo cual={novedad.dibujo} accent={accent} />
          <button type="button" onClick={cerrar} aria-label="Cerrar"
            style={{ position: "absolute", top: 10, right: 10, width: 34, height: 34, borderRadius: 99, border: 0, display: "grid", placeItems: "center", cursor: "pointer", background: tinte(C.panel, 70), color: C.texto }}>
            <Icono nombre="cerrar" tam={17} />
          </button>
        </div>
        <div style={{ padding: "16px 18px 18px" }}>
          <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 650, letterSpacing: ".06em", textTransform: "uppercase", color: legible(accent) }}>
            <Icono nombre="destello" tam={14} /> Novedades
          </p>
          <h2 id="novedad-titulo" style={{ margin: "4px 0 10px", fontSize: 19, fontWeight: 680, lineHeight: 1.25 }}>{novedad.titulo}</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {novedad.cambios.map((c, i) => {
              const abierto = desplegado === i;
              return (
                <li key={c.titulo} style={{ borderTop: i ? `1px solid ${C.borde}` : 0 }}>
                  <button type="button" aria-expanded={abierto} onClick={() => setDesplegado(abierto ? null : i)}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 0", border: 0, background: "none", cursor: "pointer", textAlign: "left", font: "inherit", fontSize: 14.5, fontWeight: 560, color: C.texto }}>
                    <span style={{ flex: 1, minWidth: 0 }}>{c.titulo}</span>
                    <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
                      style={{ flex: "none", color: C.tenue, transform: abierto ? "rotate(90deg)" : "none", transition: "transform .18s" }}>
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </button>
                  {abierto && (
                    <div style={{ padding: "0 0 12px", fontSize: 13.5, lineHeight: 1.5, color: C.suave }}>
                      {c.texto}
                      {c.ir && slug && (
                        <Link href={`/${slug}/${c.ir}`} onClick={cerrar}
                          style={{ display: "flex", width: "fit-content", alignItems: "center", gap: 5, marginTop: 8, fontWeight: 600, color: legible(accent), textDecoration: "none" }}>
                          {c.irTexto} <Icono nombre="adelante" tam={15} />
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={cerrar} autoFocus style={{ ...botonPrimario(accent), width: "100%", marginTop: 8 }}>Entendido</button>
        </div>
      </div>
    </dialog>
  );
}

// Los dibujos de arriba: lo que cambió, en pequeño y con el color de la tienda. Formas
// simples, sin letras: es un guiño, no una captura.
function Dibujo({ cual, accent }) {
  const linea = { fill: "none", stroke: accent, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" };
  const destellos = (
    <g fill={accent}>
      <path d="M258 10l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" />
      <path d="M32 78l3.5 9 9 3.5-9 3.5-3.5 9-3.5-9-9-3.5 9-3.5z" opacity=".7" />
      <circle cx="58" cy="26" r="4" opacity=".5" /><circle cx="262" cy="108" r="3.5" opacity=".5" />
    </g>
  );
  if (cual === "ficha") {
    return (
      <svg aria-hidden width="280" height="128" viewBox="0 0 280 128">
        {destellos}
        <rect x="88" y="6" width="104" height="140" rx="18" fill={C.panel} stroke={accent} strokeWidth="3" />
        <rect x="100" y="20" width="22" height="12" rx="6" fill={tinte(accent, 30)} />
        <rect x="128" y="20" width="52" height="12" rx="6" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 4" />
        {[44, 88].map((y) => (
          <g key={y}>
            <rect x="100" y={y} width="80" height="36" rx="10" fill={tinte(accent, 14)} />
            <circle cx="116" cy={y + 18} r="8" fill={accent} />
            <rect x="130" y={y + 13} width="24" height="10" rx="5" fill={tinte(accent, 45)} />
            <rect x="160" y={y + 9} width="14" height="18" rx="5" fill={accent} />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg aria-hidden width="280" height="128" viewBox="0 0 280 128">
      {destellos}
      <g transform="rotate(-6 118 66)">
        <rect x="62" y="20" width="112" height="92" rx="14" fill={C.panel} stroke={accent} strokeWidth="3" />
        <circle cx="80" cy="38" r="7" fill={accent} />
        <rect x="93" y="33" width="44" height="10" rx="5" fill={tinte(accent, 40)} />
        {[0, 1, 2, 3].map((i) => <circle key={i} cx={84 + i * 23} cy="68" r="8.5" fill={i < 3 ? accent : "none"} stroke={accent} strokeWidth="2.5" strokeDasharray={i < 3 ? undefined : "4 4"} />)}
        <rect x="76" y="90" width="34" height="9" rx="4.5" fill={tinte(accent, 40)} />
      </g>
      {/* Las pestañas del editor, al lado de la tarjeta. */}
      <g>
        <rect x="190" y="38" width="50" height="16" rx="8" fill={accent} />
        <rect x="190" y="60" width="38" height="16" rx="8" fill={tinte(accent, 30)} />
        <rect x="190" y="82" width="44" height="16" rx="8" fill={tinte(accent, 30)} />
      </g>
      <path d="M180 46h4" {...linea} />
    </svg>
  );
}
