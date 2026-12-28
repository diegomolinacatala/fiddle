"use client";

import { useConFotoBanda } from "@/app/fotoBanda";
import CaraConQr from "./CaraConQr";

/** La misma tarjeta, dibujada en el navegador: con la foto de la banda, si la lleva, dentro del dibujo (fotoBanda.js). */
export default function CaraViva({ negocio, ...resto }) {
  return <CaraConQr {...resto} negocio={useConFotoBanda(negocio)} />;
}
