"use client";

import { useMemo } from "react";
import { LogoApple } from "@/app/LogoTienda";
import { stripDelPase, svgBandaOpaca, comoDataUri } from "@/lib/apple/dibujo";
import { ICONOS, PALETAS, MAX_NOMBRE, NOMBRE_POR_DEFECTO, tarjetaDe, formasDe } from "./opciones";
import Colores from "./Colores";
import { Opcion, Segmentos, Flecha } from "./controles";

const CUANTOS = [
  { id: 1, nombre: "Un premio" },
  { id: 2, nombre: "Dos premios" },
];

/**
 * El contenido de cada paso de diseño (premio, color, cómo se llena y nombre).
 * No lleva estado de la elección: todo entra por props. El paso de guardar es de
 * <Guardar />, no de aquí.
 *
 * @param {object}   props
 * @param {"icono"|"color"|"puntos"|"nombre"} props.id  qué paso pintar (PASOS_DISENO[i].id)
 * @param {object}   props.e          lo elegido, ya pasado por limpiar()
 * @param {string}   props.nombre     el nombre tal como se escribe (sin limpiar)
 * @param {0|1}      props.hueco      con dos premios, de cuál se elige el icono (0 el primero)
 * @param {object}   props.tema       temaDe(e): de ahí sale el fondo de los iconos
 * @param {boolean}  props.quieto     «reducir movimiento»
 * @param {(cambios: object) => void} props.cambiar          cambia la elección sin pasar de paso
 * @param {(texto: string) => void}   props.escribirNombre   ya recortado a MAX_NOMBRE
 * @param {(cambios: object) => void} props.elegirYSeguir    cambia y quien manda pasa al siguiente
 * @param {(id: string) => void}      props.elegirIcono      quien manda decide el hueco y si sigue
 * @param {(n: 1|2) => void}          props.elegirCuantos    uno o dos premios; quien manda vuelve al primer hueco
 * @param {() => void} [props.alIntro]  Enter en el nombre
 */
export default function PasoDiseno({ id, e, nombre, hueco, tema, quieto, cambiar, escribirNombre, elegirYSeguir, elegirIcono, elegirCuantos, alIntro }) {
  const iconoDe = hueco === 0 ? e.icono : e.icono2;

  if (id === "icono") {
    return (
      <>
        <Segmentos opciones={CUANTOS} valor={e.cartillas} alCambiar={elegirCuantos} />
        <div className="prob-rejilla prob-iconos" role="radiogroup" aria-label="Premio">
          {ICONOS.filter((ic) => hueco === 0 || ic.id !== e.icono).map((ic) => (
            <Opcion key={ic.id} activa={iconoDe === ic.id} alElegir={() => elegirIcono(ic.id)} etiqueta={ic.nombre}>
              <span className="prob-icono" style={{ background: tema.cardBg }}>
                <LogoApple tema={{ ...tema, marca: ic.id }} tam={34} />
              </span>
            </Opcion>
          ))}
        </div>
      </>
    );
  }

  if (id === "color") return <Color e={e} cambiar={cambiar} quieto={quieto} />;

  if (id === "puntos") return <div className="prob-centro"><Formas e={e} alElegir={(modo) => elegirYSeguir({ modo })} /></div>;

  if (id === "nombre") {
    return (
      <div className="prob-centro">
      <label className="prob-nombre">
        <span className="prob-oculto">El nombre de tu cafetería</span>
        <input
          value={nombre}
          onChange={(ev) => escribirNombre(ev.target.value.slice(0, MAX_NOMBRE))}
          placeholder={NOMBRE_POR_DEFECTO}
          maxLength={MAX_NOMBRE}
          autoComplete="organization"
          enterKeyHint="next"
          onKeyDown={(ev) => ev.key === "Enter" && alIntro?.()}
        />
        <span className="prob-cuenta">{nombre.length}/{MAX_NOMBRE}</span>
      </label>
      </div>
    );
  }

  return null;
}

// El color: la fila que se desliza, grande y en medio del panel, y debajo su nombre
// entre dos flechas (con ratón, deslizar no es lo primero que se intenta).
function Color({ e, cambiar, quieto }) {
  const n = PALETAS.length;
  const i = Math.max(0, PALETAS.findIndex((p) => p.id === e.paleta));
  const ir = (d) => cambiar({ paleta: PALETAS[(i + d + n) % n].id });
  return (
    <div className="prob-centro prob-color">
      <Colores valor={e.paleta} alCambiar={(paleta) => cambiar({ paleta })} quieto={quieto} />
      <div className="prob-color-pie">
        <button type="button" className="prob-color-flecha" onClick={() => ir(-1)} aria-label="Color anterior" data-clic="Color: anterior"><Flecha atras /></button>
        <span key={e.paleta} className="prob-color-nombre" aria-live="polite">{PALETAS[i].nombre}</span>
        <button type="button" className="prob-color-flecha" onClick={() => ir(1)} aria-label="Color siguiente" data-clic="Color: siguiente"><Flecha /></button>
      </div>
    </div>
  );
}

// Cómo se llena: cada forma, la banda de verdad de su tarjeta (stripDelPase, con su
// color y sus iconos), sin el resto de la tarjeta: lo que cambia de una a otra es eso.
function Formas({ e, alElegir }) {
  const { paleta, icono, icono2, cartillas, fondo, cifras } = e;
  const fotos = useMemo(
    () => formasDe(cartillas).map((f) => {
      const { negocio, cliente } = tarjetaDe({ paleta, icono, icono2, cartillas, fondo, cifras, modo: f.id });
      return { ...f, src: comoDataUri(svgBandaOpaca(stripDelPase(negocio, cliente).svg, negocio.tema.cardBg)) };
    }),
    [paleta, icono, icono2, cartillas, fondo, cifras],
  );
  return (
    <div className="prob-rejilla prob-formas" role="radiogroup" aria-label="Cómo se llena">
      {fotos.map((f) => (
        <Opcion key={f.id} activa={e.modo === f.id} alElegir={() => alElegir(f.id)} etiqueta={f.nombre} clic={`Forma: ${f.nombre}`}>
          <img className="prob-banda" src={f.src} alt="" />
        </Opcion>
      ))}
    </div>
  );
}
