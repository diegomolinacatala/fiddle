"use client";

import Icono from "@/app/Icono";
import { useCompartir } from "@/app/useCompartir";

export default function Compartir(que) {
  const [compartir, copiado] = useCompartir(que);
  return (
    <button type="button" className="boton" onClick={compartir}>
      <Icono nombre={copiado ? "check" : "compartir"} tam={20} />
      <span aria-live="polite">{copiado ? "Enlace copiado" : "Compartir mi enlace"}</span>
    </button>
  );
}
