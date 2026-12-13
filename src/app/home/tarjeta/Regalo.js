"use client";

import { REGALO_RECOMENDADO, regaloValido } from "@/lib/regalo";
import { Opcion } from "./controles";

// Cuántos puntos de regalo se ofrecen al elegir. Más de tres ya es medio premio:
// el tope de verdad (lib/regalo.js) se queda para quien lo cambie desde el editor.
const OFERTA = [0, 1, 2, 3];

/** Las cifras que se ofrecen para una cartilla de `meta` puntos: nunca la llenan. */
export const regalosOfrecidos = (meta) => OFERTA.filter((n) => regaloValido(n, meta) === n);

/**
 * Las opciones de «¿les regalas puntos?», de un toque. La misma pantalla en la demo de
 * la web y en los primeros pasos del dueño. Cada una se lee como «Empiezan en 2/8».
 * @param {{ valor: number, meta: number, alElegir: (n: number) => void }} props
 */
export default function OpcionesRegalo({ valor, meta, alElegir }) {
  return (
    <div className="prob-rejilla prob-regalo" role="radiogroup" aria-label="Puntos de regalo al empezar">
      {regalosOfrecidos(meta).map((n) => (
        <Opcion key={n} activa={valor === n} alElegir={() => alElegir(n)} etiqueta={`Empiezan en ${n}/${meta}`}>
          <span className="prob-regalo-cifra">{n === 0 ? "Sin regalo" : `${n} ${n === 1 ? "punto" : "puntos"}`}</span>
          {n === REGALO_RECOMENDADO && <span className="prob-regalo-marca">El que más funciona</span>}
        </Opcion>
      ))}
    </div>
  );
}
