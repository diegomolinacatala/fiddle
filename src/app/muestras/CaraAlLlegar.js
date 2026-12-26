"use client";

import { useEffect, useRef, useState } from "react";
import CaraPoster from "@/app/CaraPoster";

/**
 * CaraPoster que pide su dibujo al acercarse a la pantalla: un tipo enseña hasta treinta
 * diseños y pedirlos a la vez son treinta dibujos en el servidor (y /api/poster corta a las
 * noventa imágenes por minuto). Mientras, la tarjeta se ve de su color, sin saltos.
 */
export default function CaraAlLlegar({ src, ...resto }) {
  const sitio = useRef(null);
  const [cerca, setCerca] = useState(false);

  useEffect(() => {
    const mira = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setCerca(true); mira.disconnect(); } }, { rootMargin: "700px 300px" });
    mira.observe(sitio.current);
    return () => mira.disconnect();
  }, []);

  return <div ref={sitio}><CaraPoster {...resto} src={cerca ? src : null} /></div>;
}
