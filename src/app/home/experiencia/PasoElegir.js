"use client";

import { useEffect, useRef, useState } from "react";
import { Flecha } from "../tarjeta/controles";
import { SECCIONES, conPlantilla } from "../tarjeta/opciones";
import PasoDiseno from "../tarjeta/PasoDiseno";
import { useTarjeta } from "./Tarjeta";
import { siguienteDe } from "./logica";
import Cabeza from "./Cabeza";

const PAUSA_AL_ELEGIR = 280; // ms: lo justo para ver el cambio en la tarjeta antes de seguir

// Los pasos de diseño (color y plantilla, icono, detalles, regalo, nombre): elegir avanza
// solo, salvo los detalles y el nombre (se escribe), que llevan su botón. Con dos
// premios, el icono se elige dos veces.
export default function PasoElegir({ paso, ir, latido, quieto }) {
  const { e, eleccion, tema, cambiar, escribirNombre } = useTarjeta();
  const [hueco, setHueco] = useState(0); // con dos premios, de cuál se elige el icono
  const espera = useRef(0);
  useEffect(() => () => clearTimeout(espera.current), []);

  const seccion = SECCIONES.find((s) => s.id === paso.seccion);
  const siguiente = siguienteDe(paso.id);

  const elegirYSeguir = (cambios) => {
    cambiar(cambios);
    latido();
    clearTimeout(espera.current);
    espera.current = setTimeout(() => ir(siguiente), quieto ? 0 : PAUSA_AL_ELEGIR);
  };
  // La plantilla pone cuántos premios y cómo se cuentan; lo demás se queda.
  const elegirPlantilla = (id) => elegirYSeguir(conPlantilla(e, id));
  const elegirIcono = (id) => {
    if (e.cartillas === 2 && hueco === 0) {
      cambiar({ icono: id });
      latido();
      setHueco(1);
      return;
    }
    elegirYSeguir(hueco === 0 ? { icono: id } : { icono2: id });
  };

  const titulo = paso.id === "icono" && e.cartillas === 2 ? (hueco === 0 ? "El primer premio" : "Y el segundo") : seccion.titulo;

  return (
    <>
      <div className="exp-cuerpo">
        {/* La portada de la demo lleva el h1 de la página. */}
        <Cabeza titulo={titulo} pista={seccion.pista} nivel={seccion.id === "plantilla" ? 1 : 2} />
        <PasoDiseno
          id={seccion.id}
          e={e}
          nombre={eleccion.nombre}
          hueco={hueco}
          tema={tema}
          quieto={quieto}
          cambiar={cambiar}
          escribirNombre={escribirNombre}
          elegirYSeguir={elegirYSeguir}
          elegirIcono={elegirIcono}
          elegirPlantilla={elegirPlantilla}
          alIntro={() => ir(siguiente)}
        />
      </div>
      {seccion.boton && (
        <div className="exp-accion">
          <button type="button" className="prob-siguiente prob-ancho exp-principal" onClick={() => ir(siguiente)}>
            Seguir <Flecha />
          </button>
        </div>
      )}
    </>
  );
}
