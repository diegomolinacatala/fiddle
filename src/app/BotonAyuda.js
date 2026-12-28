"use client";

import Icono from "@/app/Icono";
import { botonSecundario } from "@/app/ui";

/** Lo que oye el recorrido (Recorrido.js) para volver a salir. */
export const EVENTO = "recorrido:abrir";

/** El (?) de la cabecera. Lanza el recorrido de la pantalla en la que está. */
export default function BotonAyuda({ style }) {
  return (
    <button
      type="button"
      data-recorrido="ayuda"
      onClick={() => window.dispatchEvent(new Event(EVENTO))}
      aria-label="Ver el recorrido de ayuda"
      title="Ayuda"
      style={{ ...botonSecundario, padding: 0, width: 40, height: 40, display: "grid", placeItems: "center", flexShrink: 0, ...style }}
    >
      <Icono nombre="ayuda" tam={20} />
    </button>
  );
}
