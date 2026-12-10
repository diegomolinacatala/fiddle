"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { esYo } from "@/lib/analiticaCliente";

// ============================================================================
// EL USO DEL PANEL (lib/uso.js): solo con la sesión del dueño o de la caja de ESTA
// tienda (lo decide el layout). Apunta cada pantalla, cada toque en algo marcado con
// `data-uso` y cuándo se esconde la pestaña. Nunca el texto de la pantalla: aquí hay
// nombres y notas de clientes.
// ============================================================================

function mandar(tipo, datos = {}) {
  if (typeof window === "undefined" || esYo()) return;
  try {
    const cuerpo = JSON.stringify({ tipo, ruta: window.location.pathname, ...datos });
    if (navigator.sendBeacon?.("/api/uso", cuerpo)) return;
    fetch("/api/uso", { method: "POST", body: cuerpo, keepalive: true }).catch(() => {});
  } catch { /* una cuenta nunca rompe el panel */ }
}

/** Para lo que no es un toque (abrir un trozo del editor, un aviso enviado): una etiqueta escrita en el código. */
export const apuntarUso = (que) => mandar("clic", { que });

export default function UsoPanel() {
  const ruta = usePathname();

  useEffect(() => { mandar("vista"); }, [ruta]);

  useEffect(() => {
    const alTocar = (ev) => {
      const que = ev.target?.closest?.("[data-uso]")?.getAttribute("data-uso");
      if (que) mandar("clic", { que });
    };
    // Una vez por cada vez que se esconde: así se sabe cuánto duró la visita.
    const alEsconder = () => { if (document.visibilityState === "hidden") mandar("sale"); };
    document.addEventListener("click", alTocar, true);
    document.addEventListener("visibilitychange", alEsconder);
    return () => {
      document.removeEventListener("click", alTocar, true);
      document.removeEventListener("visibilitychange", alEsconder);
    };
  }, []);

  return null;
}
