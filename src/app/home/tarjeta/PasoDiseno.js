"use client";

import { useMemo } from "react";
import CaraDelPase from "@/app/CaraDelPase";
import { LogoApple } from "@/app/LogoTienda";
import { ICONOS, FONDOS, NUMEROS, PLANTILLAS, MAX_NOMBRE, NOMBRE_POR_DEFECTO, META_WEB, tarjetaDe, plantillaDe, conPlantilla } from "./opciones";
import Colores from "./Colores";
import OpcionesRegalo from "./Regalo";
import { Opcion, Segmentos, Grupo } from "./controles";

/**
 * El contenido de cada paso de diseño (color y plantilla, icono, detalles, regalo y nombre).
 * No lleva estado de la elección: todo entra por props. El paso de guardar es de
 * <Guardar />, no de aquí.
 *
 * @param {object}   props
 * @param {"plantilla"|"icono"|"detalles"|"regalo"|"nombre"} props.id  qué paso pintar (PASOS_DISENO[i].id)
 * @param {object}   props.e          lo elegido, ya pasado por limpiar()
 * @param {string}   props.nombre     el nombre tal como se escribe (sin limpiar)
 * @param {0|1}      props.hueco      con dos premios, de cuál se elige el icono (0 el primero)
 * @param {object}   props.tema       temaDe(e): de ahí sale el fondo de los iconos
 * @param {boolean}  props.quieto     «reducir movimiento»
 * @param {(cambios: object) => void} props.cambiar          cambia la elección sin pasar de paso
 * @param {(texto: string) => void}   props.escribirNombre   ya recortado a MAX_NOMBRE
 * @param {(cambios: object) => void} props.elegirYSeguir    cambia y quien manda pasa al siguiente
 * @param {(id: string) => void}      props.elegirIcono      quien manda decide el hueco y si sigue
 * @param {(id: string) => void}      props.elegirPlantilla  una de PLANTILLAS; quien manda la pone y sigue
 * @param {() => void} [props.alIntro]  Enter en el nombre
 */
export default function PasoDiseno({ id, e, nombre, hueco, tema, quieto, cambiar, escribirNombre, elegirYSeguir, elegirIcono, elegirPlantilla, alIntro }) {
  const iconoDe = hueco === 0 ? e.icono : e.icono2;

  // El color va con las plantillas: al deslizarlo, las nueve se pintan de ese color.
  if (id === "plantilla") {
    return (
      <>
        <div className="prob-colores-bajo"><Colores valor={e.paleta} alCambiar={(paleta) => cambiar({ paleta })} quieto={quieto} /></div>
        <Plantillas e={e} alElegir={elegirPlantilla} />
      </>
    );
  }

  if (id === "regalo") return <OpcionesRegalo valor={e.regalo} meta={META_WEB} alElegir={(regalo) => elegirYSeguir({ regalo })} />;

  if (id === "detalles") {
    return (
      <>
        <Grupo titulo="Fondo de la banda">
          <Segmentos opciones={FONDOS} valor={e.fondo} alCambiar={(fondo) => cambiar({ fondo })} />
        </Grupo>
        {e.modo !== "casillas" && (
          <Grupo titulo="Números">
            <Segmentos opciones={NUMEROS} valor={e.cifras} alCambiar={(cifras) => cambiar({ cifras })} />
          </Grupo>
        )}
      </>
    );
  }

  if (id === "icono") {
    return (
      <>
        <div className="prob-rejilla prob-iconos" role="radiogroup" aria-label="Icono">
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

  if (id === "nombre") {
    return (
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
    );
  }

  return null;
}

// Las plantillas: cada una, la tarjeta de verdad en pequeño (sin el QR: lo que cambia
// de una a otra es lo de arriba), con el color y los iconos que se lleven puestos.
// Sin el nombre escrito: aquí se elige la forma.
function Plantillas({ e, alElegir }) {
  const puesta = plantillaDe(e);
  const { paleta, icono, icono2, fondo, cifras } = e;
  const fotos = useMemo(
    () => PLANTILLAS.map((p) => ({ ...p, ...tarjetaDe(conPlantilla({ paleta, icono, icono2, fondo, cifras }, p.id)) })),
    [paleta, icono, icono2, fondo, cifras],
  );
  return (
    <div className="prob-rejilla prob-plantillas" role="radiogroup" aria-label="Plantillas">
      {fotos.map((p) => (
        <Opcion key={p.id} activa={puesta === p.id} alElegir={() => alElegir(p.id)} etiqueta={p.nombre} clic={`Plantilla: ${p.nombre}`}>
          <span className="prob-foto" aria-hidden="true"><CaraDelPase cliente={p.cliente} negocio={p.negocio} /></span>
        </Opcion>
      ))}
    </div>
  );
}
