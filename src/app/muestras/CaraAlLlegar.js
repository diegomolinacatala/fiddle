"use client";

import { useEffect, useRef, useState } from "react";
import CaraPoster from "@/app/CaraPoster";

/**
 * CaraPoster que pide su dibujo al acercarse a la pantalla: un tipo enseña hasta treinta
 * diseños y pedirlos a la vez son treinta dibujos en el servidor (y /api/poster corta a las
 * noventa imágenes por minuto). Mientras, la tarjeta se ve de su color, sin saltos.
 *
 * Y si cambia lo que enseña (otro icono, otro color), igual: la que está lejos se queda con lo que
 * tenía hasta que vuelve a acercarse. En la galería del admin, son doce dibujos en vez de cuarenta.
 */
export default function CaraAlLlegar({ src, encima = null, ...resto }) {
  const sitio = useRef(null);
  const [cerca, setCerca] = useState(false);
  const [puesto, setPuesto] = useState({ src: null, encima: null });

  useEffect(() => {
    const mira = new IntersectionObserver((l) => setCerca(l.at(-1).isIntersecting), { rootMargin: "700px 300px" });
    mira.observe(sitio.current);
    return () => mira.disconnect();
  }, []);
  useEffect(() => { if (cerca) setPuesto({ src, encima }); }, [cerca, src, encima]);

  return <div ref={sitio}><CaraPoster {...resto} {...puesto} /></div>;
}
