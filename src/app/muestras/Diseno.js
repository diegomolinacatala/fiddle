"use client";

import { useState } from "react";
import { BotonAppleWallet } from "@/app/BotonesWallet";
import Info from "@/app/Info";
import CaraAlLlegar from "./CaraAlLlegar";

/**
 * Un diseño, grande, con sus colores para ir tocando y el botón para llevárselo a la Cartera
 * tal como se está viendo. Cada diseño es la tarjeta de un cliente distinto (`serial`): así se
 * instalan todos y se comparan juntos en el iPhone.
 *
 * `apple`: false donde no hay certificado para firmar (en local): el botón daría error.
 */
export default function Diseno({ diseno, serial, version, campos, qr, codigo, tienda, apple }) {
  const [elegida, setElegida] = useState(diseno.paleta);
  const paleta = diseno.paletas.find((p) => p.id === elegida) || diseno.paletas[0];
  const pedido = new URLSearchParams({ diseno: diseno.id, paleta: paleta.id });

  return (
    <article aria-label={`Diseño ${diseno.nombre}`}>
      <CaraAlLlegar src={`/api/poster/${serial}?v=${version}&${pedido}`} campos={campos} paleta={paleta.colores} qr={qr} codigo={codigo} nombre={tienda} ancho={350} />
      <div className="mu-pie">
        <div className="mu-fila">
          <h3>{diseno.nombre}</h3>
          <Info etiqueta={`Cómo es ${diseno.nombre}`}>{diseno.idea}</Info>
        </div>
        <div className="mu-paletas" role="group" aria-label="Colores">
          {diseno.paletas.map((p) => (
            <button key={p.id} type="button" className="mu-paleta" aria-pressed={p.id === paleta.id} aria-label={p.nombre} title={p.nombre} onClick={() => setElegida(p.id)}>
              <i style={{ background: `linear-gradient(135deg, ${p.colores.fondo} 50%, ${p.colores.acento} 50%)` }} />
            </button>
          ))}
        </div>
        {apple && <BotonAppleWallet href={`/api/pase/${serial}?${pedido}`} />}
        <a className="mu-web" href={`/p/${serial}?${pedido}`}>Verla en la web</a>
      </div>
    </article>
  );
}
