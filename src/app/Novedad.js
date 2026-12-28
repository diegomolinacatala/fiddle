"use client";

import { useEffect, useState } from "react";
import Icono from "@/app/Icono";
import { aparte } from "@/app/aparte";
import { NOVEDADES, destelloVigente } from "@/lib/novedades";
import { C, botonSecundario, tinte, legible } from "@/app/ui";

// La ventana y sus dibujos, aparte: se abre una vez y esto está en todas las pantallas del personal.
const VentanaNovedad = aparte(() => import("./VentanaNovedad"), { opcional: true });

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
 * La ventana (VentanaNovedad.js). `sola`: sale sin que nadie la pida la primera vez (el panel del dueño).
 * @param {{pantalla: string, slug?: string, accent?: string, vista?: boolean, sola?: boolean}} props
 */
export default function Novedad({ pantalla, slug, accent = C.texto, vista = true, sola = false }) {
  const novedad = NOVEDADES[pantalla];
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    const oir = (e) => { if (e.detail === pantalla) setAbierta(true); };
    window.addEventListener(ABRIR, oir);
    // Un momento después de pintar la página: que primero se vea dónde se está.
    const t = sola && !vista && !vistasAqui.has(pantalla) ? setTimeout(() => setAbierta(true), 700) : null;
    return () => { window.removeEventListener(ABRIR, oir); clearTimeout(t); };
  }, [pantalla, sola, vista]);

  if (!novedad || !abierta) return null;

  function cerrar() {
    setAbierta(false);
    if (vistasAqui.has(pantalla)) return;
    vistasAqui.add(pantalla);
    window.dispatchEvent(new CustomEvent(VISTA, { detail: pantalla }));
    // Si no llega, saldrá otra vez: mejor repetirlo que darlo por visto sin que lo esté.
    fetch("/api/tutorial", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recorrido: novedad.clave }) })
      .catch(() => {});
  }

  return <VentanaNovedad novedad={novedad} slug={slug} accent={accent} cerrar={cerrar} />;
}
