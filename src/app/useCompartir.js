"use client";

import { useState } from "react";

// ============================================================================
// COMPARTIR UN ENLACE (lib/amigos.js: «Invita a un amigo»)
// ----------------------------------------------------------------------------
// Con el menú del propio móvil (WhatsApp, Mensajes…). Donde no lo hay, casi solo en un
// ordenador, se copia. Lo usan la tarjeta web y /invita/<llave>.
// ============================================================================

/** @param {{titulo:string, texto:string, url:string}} que @returns {[() => Promise<void>, boolean]} compartir, y si se acaba de copiar */
export function useCompartir({ titulo, texto, url }) {
  const [copiado, setCopiado] = useState(false);
  async function compartir() {
    if (navigator.share) {
      try { await navigator.share({ title: titulo, text: texto, url }); return; }
      catch (e) { if (e?.name === "AbortError") return; } // cerró el menú sin elegir: no se copia nada a escondidas
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch { /* sin permiso para copiar: el enlace sigue a la vista en su página */ }
  }
  return [compartir, copiado];
}
