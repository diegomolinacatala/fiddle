"use client";

import { useEffect, useState } from "react";
import CaraDelPase from "@/app/CaraDelPase";
import CaraPoster from "@/app/CaraPoster";
import { Especiales } from "@/app/home/tarjeta/PasoDiseno";
import { camposDelPoster } from "@/lib/apple/pase";
import { ESPECIALES } from "@/lib/poster/especiales";
import { WALLET } from "@/lib/vistaWallet";
import { pedirPrevia, useArte } from "../manager/VistaPrograma";
import { cuerpoDePrevia } from "../manager/programa";

// Las tarjetas especiales en los primeros pasos: lo mismo que en la demo de la web, pero con SU
// tienda (su premio, su logo, su icono subido), que solo la sabe dibujar /api/poster/previa.

/** La galería, dibujada con lo tocado hasta ahora. De una en una: son dibujos de verdad. */
export default function EspecialesDeTienda({ previo, elegida, alElegir }) {
  const [fuentes, setFuentes] = useState({});
  const pedidos = ESPECIALES.map((x) => [x.id, JSON.stringify(cuerpoDePrevia(previo.slug, { ...previo, poster: { diseno: x.id, paleta: "marca" } }))]);
  const clave = pedidos.map((p) => p[1]).join();
  useEffect(() => {
    const corte = new AbortController();
    (async () => {
      for (const [id, cuerpo] of pedidos) {
        const r = await pedirPrevia(JSON.parse(cuerpo), corte.signal).catch(() => null);
        if (corte.signal.aborted) return;
        if (r) setFuentes((f) => ({ ...f, [id]: r.imagen })); // sin dibujo queda su nombre, que se elige igual
      }
    })();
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
