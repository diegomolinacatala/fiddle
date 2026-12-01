"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { apuntar, leerLlegada } from "@/lib/analiticaCliente";

// ============================================================================
// LA CUENTA DE LA WEB (lib/analitica.js), en las páginas de fiddle para quien aún
// no es cliente: /home, la demo y /alta. Nunca en las de una tienda ni en las del
// personal: ahí no hay nada que medir y sí datos de clientes.
//
// Apunta cada página vista y cada toque en un enlace o un botón (su texto, o
// `data-clic` si el texto no lo dice). Nunca lo que se escribe en un campo.
// ============================================================================

const TOCABLE = "a, button, summary, [role=button], [data-clic]";

function textoDe(el) {
  const propio = el.getAttribute("data-clic") || el.getAttribute("aria-label") || el.textContent;
  if (propio && propio.trim()) return propio;
  const href = el.getAttribute("href");
  return href ? href.split("?")[0] : el.tagName.toLowerCase();
}

export default function Analitica() {
  const ruta = usePathname();

  useEffect(() => {
    leerLlegada();
    apuntar("vista", { origen: document.referrer || null });
  }, [ruta]);

  useEffect(() => {
    const alTocar = (ev) => {
      const el = ev.target?.closest?.(TOCABLE);
      if (el) apuntar("clic", { que: textoDe(el) });
    };
    // En captura: un botón que cambia de página o se desmonta al tocarlo también cuenta.
    document.addEventListener("click", alTocar, true);
    return () => document.removeEventListener("click", alTocar, true);
  }, []);

  return null;
}
