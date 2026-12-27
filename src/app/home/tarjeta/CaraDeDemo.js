"use client";

import { useEffect, useRef, useState } from "react";
import CaraDelPase from "@/app/CaraDelPase";
import CaraPoster from "@/app/CaraPoster";
import { camposDelPoster } from "@/lib/apple/pase";
import { coloresDeEspecial } from "@/lib/poster/especiales";
import { WALLET } from "@/lib/vistaWallet";
import { rutaDeEspecial, META_WEB } from "./opciones";

// La tarjeta de la demo, sea clásica (CaraDelPase, se pinta aquí) o especial (la dibuja el
// servidor). La usan la escena, los precios, el alta y /admin → Interesados: quien elige una
// especial la ve igual en todas partes.
export default function CaraDeDemo({ eleccion, negocio, cliente, puntos, premios = 0, estado = null, qr = null }) {
  if (!negocio.poster) return <CaraDelPase cliente={cliente} negocio={negocio} estado={estado} qr={qr ? { src: qr, codigo: cliente.codigo } : null} />;
  return <Especial {...{ eleccion, negocio, cliente, puntos, premios, qr }} />;
}

const PAUSA_AL_ESCRIBIR = 450; // ms: cada letra del nombre sería un dibujo

function Especial({ eleccion, negocio, cliente, puntos, premios, qr }) {
  const src = rutaDeEspecial(eleccion, { puntos, premios }), nombre = eleccion.nombre;
  const [visto, setVisto] = useState(src);
  const antes = useRef(nombre);
  useEffect(() => {
    const t = setTimeout(() => setVisto(src), antes.current === nombre ? 0 : PAUSA_AL_ESCRIBIR);
    antes.current = nombre;
    return () => clearTimeout(t);
  }, [src, nombre]);
  // En la prueba se suma un punto detrás de otro: el siguiente dibujo, ya pedido.
  useEffect(() => {
    if (puntos == null || puntos >= META_WEB) return;
    new Image().src = rutaDeEspecial(eleccion, { puntos: puntos + 1, premios });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  return (
    <CaraPoster src={visto} campos={camposDelPoster(cliente, negocio)} paleta={coloresDeEspecial(negocio.tema, negocio.poster.diseno)}
      qr={qr} codigo={qr ? cliente.codigo : null} nombre={negocio.nombre} ancho={WALLET.ancho} />
  );
}
