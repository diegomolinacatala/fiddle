"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Escena from "@/app/home/tarjeta/Escena";
import Icono from "@/app/Icono";
import { PASOS } from "@/lib/primerosPasos";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import { Escenario, Panel, usePasos } from "./Marco";
import { armarTienda } from "./tienda";

// Los tipos de tarjeta nuevos no son una cartilla de puntos: llevan su propia cara.
const EscenaPoster = dynamic(() => import("./EscenaPoster"));

// ============================================================================
// LA BIENVENIDA (antes del primer paso)
// ----------------------------------------------------------------------------
// Entrar de golpe en «Tu color» sin saber cuánto queda echa para atrás. Aquí, de
// un vistazo: su tarjeta ya hecha y los cuatro pasos que vienen. Solo sale la primera vez (sin nada hecho y sin paso en la URL), no se
// cuenta en el progreso y no se apunta.
// ============================================================================

const ICONOS = { tarjeta: "cartera", qr: "qr", prueba: "check", horario: "reloj" };

export default function PasoHola() {
  const { n, qr, seguir } = usePasos();
  const armar = useMemo(() => armarTienda(n), [n]);
  return (
    <>
      <Escenario etiqueta="Tu tarjeta">
        {aPantallaCompleta(n) ? <EscenaPoster n={n} qr={qr} /> : <Escena eleccion={{}} armar={armar} qr={qr.src} aria-hidden="true" />}
      </Escenario>
      <Panel
        titulo="Vamos a dejarla lista"
        pista="Cuatro pasos, unos dos minutos. Tu tarjeta ya funciona: esto es para dejarla a tu gusto."
        principal={{ texto: "Empezar", onClick: seguir }}
        ahoraNo={false}
        className="pp-hola"
      >
        <ol className="pp-hola-lista">
          {PASOS.map((p, i) => (
            <li key={p.id} style={{ "--i": i }}>
              <span className="pp-hola-icono" aria-hidden="true"><Icono nombre={ICONOS[p.id]} tam={18} /></span>
              {p.nombre}
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
