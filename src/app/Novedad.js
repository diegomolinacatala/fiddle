"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icono from "@/app/Icono";
import { NOVEDADES, destelloVigente } from "@/lib/novedades";
import { C, RADIO, botonPrimario, botonSecundario, tinte, legible } from "@/app/ui";

// ============================================================================
// «ESTO HA CAMBIADO» (lib/novedades.js)
// ----------------------------------------------------------------------------
// Dos piezas que se hablan por eventos, porque viven en sitios distintos (el
// destello en la cabecera, la ventana en la página), como el (?) y el Recorrido:
//
//   <BotonNovedad>  el destello de la cabecera, con un punto mientras no se ha visto.
//                   Vuelve a abrir la ventana cuando se quiera, hasta que la novedad
//                   deja de serlo (tres días, lib/novedades.js).
//   <Novedad>       la ventana: un dibujo, qué hay nuevo en cuatro líneas y cerrar.
//                   Sale sola UNA vez (`sola`); en la caja no (hay un cliente
//                   delante): allí llama la atención el destello, que late.
//
// Que ya se vio llega de la página, en el servidor (`vistoDe`): la caja se abre tras
// cada cliente y preguntarlo sería una función de Vercel más cada vez.
// ============================================================================

const ABRIR = "novedad:abrir";
const VISTA = "novedad:vista";
// Las cerradas sin recargar (la cabecera del dueño no se vuelve a pintar entre pestañas).
const vistasAqui = new Set();

function useVista(pantalla, vista) {
  const [visto, setVisto] = useState(vista || vistasAqui.has(pantalla));
  useEffect(() => {
    const oir = (e) => { if (e.detail === pantalla) setVisto(true); };
    window.addEventListener(VISTA, oir);
    return () => window.removeEventListener(VISTA, oir);
  }, [pantalla]);
  return visto;
}

/**
 * El destello de la cabecera. `destello`: lo dice el servidor (sin ver, o vista hace menos de
 * tres días). Sin ver, además, cada móvil cuenta sus tres días desde que lo enseñó por primera
 * vez: en la caja nadie abre la ventana sola y no puede latir para siempre.
 */
export function BotonNovedad({ pantalla, vista = true, destello = false, accent = C.texto, style }) {
  const visto = useVista(pantalla, vista);
  const [caducado, setCaducado] = useState(false);
  const clave = NOVEDADES[pantalla]?.clave;
  useEffect(() => {
    if (!clave || !destello || vista) return;
    try {
      const k = `novedad:${clave}`;
      const desde = Number(localStorage.getItem(k)) || Date.now();
      localStorage.setItem(k, String(desde));
      setCaducado(!destelloVigente(desde));
    } catch { /* sin almacén (modo privado): se queda a la vista */ }
  }, [clave, destello, vista]);
  // Vista en esta visita: se queda, que acaba de empezar a contar.
  if (!clave || !destello || (caducado && !visto)) return null;
  return (
    <button
      type="button"
      className={visto ? undefined : "novedad-late"}
      onClick={() => window.dispatchEvent(new CustomEvent(ABRIR, { detail: pantalla }))}
      aria-label={visto ? "Ver qué ha cambiado" : "Hay cambios: ver qué ha cambiado"}
      title="Qué ha cambiado"
      style={{ ...botonSecundario, position: "relative", padding: 0, width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0, color: visto ? C.suave : legible(accent), ...style }}
    >
      <Icono nombre="destello" tam={20} />
      {!visto && <span aria-hidden style={{ position: "absolute", top: 7, right: 7, width: 8, height: 8, borderRadius: 99, background: accent, boxShadow: `0 0 0 2px ${C.panel}` }} />}
      {/* Late despacio y sin moverse de sitio: se ve de reojo, no reclama. */}
      <style>{`@keyframes novedad-late { 0%, 100% { box-shadow: 0 0 0 0 ${tinte(accent, 0)}; } 50% { box-shadow: 0 0 0 6px ${tinte(accent, 16)}; } }
        .novedad-late { animation: novedad-late 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .novedad-late { animation: none; } }`}</style>
    </button>
  );
}

/**
 * La ventana. `sola`: sale sin que nadie la pida la primera vez (el panel del dueño).
 * @param {{pantalla: string, slug?: string, accent?: string, vista?: boolean, sola?: boolean}} props
 */
export default function Novedad({ pantalla, slug, accent = C.texto, vista = true, sola = false }) {
  const novedad = NOVEDADES[pantalla];
  const ref = useRef(null);
  const [abierta, setAbierta] = useState(false);
  const [desplegado, setDesplegado] = useState(null);

  useEffect(() => {
    const oir = (e) => { if (e.detail === pantalla) setAbierta(true); };
    window.addEventListener(ABRIR, oir);
    // Un momento después de pintar la página: que primero se vea dónde se está.
    const t = sola && !vista && !vistasAqui.has(pantalla) ? setTimeout(() => setAbierta(true), 700) : null;
    return () => { window.removeEventListener(ABRIR, oir); clearTimeout(t); };
  }, [pantalla, sola, vista]);

  useEffect(() => {
    const d = ref.current;
    if (abierta && d && !d.open) d.showModal();
  }, [abierta]);

  if (!novedad || !abierta) return null;

  function cerrar() {
    setAbierta(false);
    setDesplegado(null);
    if (vistasAqui.has(pantalla)) return;
    vistasAqui.add(pantalla);
    window.dispatchEvent(new CustomEvent(VISTA, { detail: pantalla }));
    // Si no llega, saldrá otra vez: mejor repetirlo que darlo por visto sin que lo esté.
    fetch("/api/tutorial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recorrido: novedad.clave }) })
      .catch(() => {});
  }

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
