"use client";

import { useEffect, useState } from "react";
import CaraDelPase from "@/app/CaraDelPase";
import CaraPoster from "@/app/CaraPoster";
import { Especiales } from "@/app/home/tarjeta/PasoDiseno";
import { camposDelPoster } from "@/lib/apple/pase";
import { ESPECIALES } from "@/lib/poster/especiales";
import { WALLET } from "@/lib/vistaWallet";
import { useArte } from "../manager/VistaPrograma";
import { pedirPrevias } from "../manager/previas";
import { cuerpoDePrevia } from "../manager/programa";

// Las tarjetas especiales en los primeros pasos: lo mismo que en la demo de la web, pero con SU
// tienda (su premio, su logo, su icono subido), que solo la sabe dibujar /api/poster/previa.

/** La galería, dibujada con lo tocado hasta ahora. */
export default function EspecialesDeTienda({ previo, elegida, alElegir }) {
  const [fuentes, setFuentes] = useState({});
  const pedidos = ESPECIALES.map((x) => ({ id: x.id, cuerpo: cuerpoDePrevia(previo.slug, { ...previo, poster: { diseno: x.id, paleta: "marca" } }) }));
  const clave = JSON.stringify(pedidos);
  useEffect(() => {
    const corte = new AbortController();
    // Sin dibujo queda su nombre, que se elige igual.
    pedirPrevias(pedidos, (id, r) => setFuentes((f) => ({ ...f, [id]: r.imagen })), corte.signal);
    return () => corte.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return <Especiales e={{ diseno: elegida }} alElegir={alElegir} fuentes={fuentes} de={previo.nombre} plan={previo.planBase} />;
}

/** Con qué pinta la escena su tarjeta (Escena.js, `Cara`): la de la banda aquí, la especial con su dibujo. */
export function CaraDeSuTienda({ negocio, cliente, estado, qr }) {
  if (!negocio.poster?.diseno) return <CaraDelPase cliente={cliente} negocio={negocio} estado={estado} qr={{ src: qr, codigo: cliente.codigo }} />;
  return <Dibujada negocio={negocio} cliente={cliente} qr={qr} />;
}

function Dibujada({ negocio, cliente, qr }) {
  const [arte] = useArte(negocio, cliente);
  return <CaraPoster src={arte?.imagen} campos={camposDelPoster(cliente, negocio)} paleta={arte?.paleta} qr={qr} codigo={cliente.codigo} nombre={negocio.nombre} ancho={WALLET.ancho} />;
}
