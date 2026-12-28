"use client";

import { useMemo } from "react";
import CaraDeDemo from "@/app/home/tarjeta/CaraDeDemo";
import { tarjetaDe } from "@/app/home/tarjeta/opciones";

/** La tarjeta que diseñó en la web, con el nombre que va escribiendo: así se ve suya antes de crearla. */
export default function TarjetaElegida({ eleccion, nombre }) {
  const suya = useMemo(() => ({ ...eleccion, nombre }), [eleccion, nombre]);
  const { cliente, negocio } = useMemo(() => tarjetaDe(suya), [suya]);
  return <CaraDeDemo eleccion={suya} cliente={cliente} negocio={negocio} />;
}
