"use client";

import { useEffect, useState } from "react";
import Icono from "@/app/Icono";
import { CLAVE_TEMA, VIDRIO, aplicarModo, esOscuro } from "@/app/temprano";
import { botonPequeno } from "@/app/ui";

// ============================================================================
// CLARO / OSCURO — al lado de «Salir», en todas las pantallas del personal
// ----------------------------------------------------------------------------
// Es de cada DISPOSITIVO, no de la cuenta ni de la tienda: el móvil de la caja,
// que nunca abre Ajustes, también tiene que poder cambiarlo. Por eso vive junto
// a «Salir», el único sitio que está en todas (manager, caja, admin).
// Un toque cambia (11-12-2026, lo pidió Víctor: el menú de cuatro sobraba). El
// aspecto es el vidrio; el de antes sigue escondido tras VIDRIO (temprano.js).
// ============================================================================

export default function BotonTema() {
  const [oscuro, setOscuro] = useState(false);

  useEffect(() => {
    try { setOscuro(esOscuro(localStorage.getItem(CLAVE_TEMA) || "claro")); } catch { /* sin almacén */ }
  }, []);

  function cambiar() {
    const modo = oscuro ? "claro" : "oscuro";
    setOscuro(!oscuro);
    aplicarModo(modo, VIDRIO);
    try { localStorage.setItem(CLAVE_TEMA, modo); } catch { /* sin almacén: dura hasta recargar */ }
  }

  return (
    <button type="button" onClick={cambiar} aria-pressed={oscuro} data-uso="Modo oscuro"
      aria-label={oscuro ? "Pasar a modo claro" : "Pasar a modo oscuro"} title={oscuro ? "Modo claro" : "Modo oscuro"}
      style={{ ...botonPequeno, padding: "0.4rem 0.55rem", display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
      <Icono nombre={oscuro ? "sol" : "luna"} tam={16} />
    </button>
  );
}
