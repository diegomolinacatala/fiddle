// ============================================================================
// CÓMO SE VE LA CAJA (Tienda → "Editar vista de caja")
// ----------------------------------------------------------------------------
// Qué puede hacer la caja lo dicen las `acciones` de la tienda (lib/acciones.js).
// Cómo se le enseña a quien atiende, esto: opciones de pantalla, sin tocar qué
// se guarda ni cómo. Todo con un valor de partida que es lo que había antes de
// que existiera, para que nada cambie solo en las tiendas que ya funcionan.
//
// LA FILA DE UNA CARTILLA: un solo botón ancho que suma ("Añadir cookie   +").
// Corregir uno de más no es otro botón igual de grande al lado (con prisa se
// pulsa el que no es): es un "−" pequeño en la punta izquierda de la misma fila.
//
// Funciones puras: las usan la caja, la vista previa del manager y los tests.
// ============================================================================

import { ACCIONES } from "./acciones";
import { cartillasDe } from "./cartillas";
import { singular } from "./acciones";
import { conPrograma } from "./tipos/motor";

// Desde el 15-12-2026 aquí solo queda lo que cambia la ficha de verdad. Se fueron el
// «+2», «Volver al escáner al sumar» (lo cubre la vuelta a los 30 s) y «Confirmar
// visita» (ver `filasDeCaja`). «Volver al escáner si nadie la toca» ya no es de la
// tienda: es de cada móvil y se enciende en los ajustes rápidos de la caja
// (app/[negocio]/caja/AjustesRapidos.js), que es donde está el móvil fijo.
// `normalizarCaja` tira lo que no está aquí: lo guardado de antes deja de contar.
export const OPCIONES_CAJA = {
  guardarPremios: {
    label: "Preguntar si guarda el premio",
    descripcion: "Con la cartilla llena: «¿lo quiere ahora o se lo guardas?». Apagado, solo se da.",
    def: true,
  },
  historial: {
    label: "Ver su actividad",
    descripcion: "Plegada al final de la ficha: al abrirla, los últimos puntos y canjes con su fecha y hora.",
    def: false,
  },
  nombre: {
    label: "Apuntar el nombre del cliente",
    descripcion: "Un campo para escribir cómo se llama, si no lo dio al sacar la tarjeta.",
    def: true,
  },
  grande: {
    label: "Botones grandes",
    descripcion: "Más altos y con letra más grande, para móviles pequeños o con prisa.",
    def: false,
  },
};

/** Las opciones guardadas, completas: lo que no esté, su valor de partida. */
export function normalizarCaja(entrada) {
  const e = entrada && typeof entrada === "object" ? entrada : {};
  return Object.fromEntries(Object.entries(OPCIONES_CAJA).map(([k, o]) => [k, typeof e[k] === "boolean" ? e[k] : o.def]));
}

const claveDe = (base, i) => (i === 0 ? base : `${base}${i + 1}`);
const puede = (negocio, base) => negocio.acciones?.includes(base);

/**
 * Las filas de la caja para esta tienda, en orden. Un tipo nuevo (lib/tipos) no tiene
 * ninguna: su caja se arma con `accionesDePrograma`.
 * @returns {{tipo:"cartilla"|"accion", key:string, label:string, icon:string, restar?:string|null, cartilla?:number}[]}
 */
export function filasDeCaja(negocio) {
  if (conPrograma(negocio)) return [];
  const filas = [];
  if (negocio.tipo !== "descuento" && puede(negocio, "sellar")) {
    for (const c of cartillasDe({}, negocio)) {
      const palabra = negocio.cartillas ? singular(c.nombre) : "punto";
      filas.push({
        tipo: "cartilla",
        key: claveDe("sellar", c.indice),
        restar: puede(negocio, "restar") ? claveDe("restar", c.indice) : null,
        label: `Añadir ${palabra}`,
        icon: ACCIONES.sellar.icon,
        cartilla: c.indice,
      });
    }
  }
  // Una tienda de cupones no suma: canjea. «Confirmar visita» ya no sale aunque la
  // tienda la tenga en `acciones`: sumar un punto ya cuenta la visita, y un botón que
  // no cambia la tarjeta solo hacía dudar en el mostrador.
  if (negocio.tipo === "descuento" && puede(negocio, "canjear")) {
    filas.push({ tipo: "accion", key: "canjear", label: "Aplicar el descuento", icon: ACCIONES.canjear.icon });
  }
  return filas;
}
