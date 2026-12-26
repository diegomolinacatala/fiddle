"use client";

import { useMemo, useState } from "react";
import PaseVista from "@/app/PaseVista";
import { contexto, tipoDe } from "@/lib/tipos/motor";
import { ElegirEjemplo } from "./VistaPrograma";

// La tarjeta de una tienda con un tipo nuevo (lib/tipos), en Tienda y en la ficha del admin: la
// vista previa de siempre (PaseVista: Apple, Google y su información) con las tarjetas de ejemplo
// del tipo, porque una recién sacada y una con premio no se parecen en nada.
//
// Aparte de VistaPrograma.js porque PaseVista le pide a aquel el dibujo.
export default function VistaConEjemplos({ negocio, origin = "", estado = null }) {
  const [cual, setCual] = useState(0);
  const ejemplos = useMemo(() => tipoDe(negocio).ejemplos(negocio.programa, contexto(negocio)), [negocio]);
  const { estado: lleva } = ejemplos[Math.min(cual, ejemplos.length - 1)];
  const cliente = { serial: "ejemplo-0000-0000-0000-000000000000", codigo: "ABC", nombre: "Cliente", premios: 0, programa: { [negocio.tipo]: lleva }, programa_v: 1 };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <ElegirEjemplo nombres={ejemplos.map((e) => e.nombre)} valor={cual} onChange={setCual} />
      {/* `key`: el dibujo solo se vuelve a pedir si cambia la tarjeta, y al guardar otro logo o color tiene que pedirse. */}
      <PaseVista key={JSON.stringify([negocio.nombre, negocio.tema])} negocio={negocio} cliente={cliente} qrTexto={`${origin}/w/${cliente.serial}`} estado={estado} />
    </div>
  );
}
