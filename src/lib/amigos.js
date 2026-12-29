// ============================================================================
// INVITA A UN AMIGO (docs/RESENAS-Y-AMIGOS.md)
// ----------------------------------------------------------------------------
// Un cliente comparte su enlace, el amigo saca SU tarjeta y, cuando viene por primera vez y
// la caja le suma el primer punto, los dos ganan puntos en la primera cartilla. Nunca al
// sacar la tarjeta: eso se falsea desde el sofá.
//
// Aquí, lo que es de la tienda y las cuentas (puro: lo usan el pase, las pantallas y los
// tests). El enlace, el apunte y los puntos de verdad, en lib/amigosServidor.js.
//
// `negocio.amigos` = { activo, puntos }. null: la tienda nunca lo encendió, y entonces la caja
// ni pregunta. Solo en las tarjetas de puntos: un cupón no tiene dónde sumar y en los tipos de
// lib/tipos «un punto más» no quiere decir nada (o es dinero).
// ============================================================================

import { regaloVigente } from "./regalo";
import { conPrograma } from "./tipos/cual";
import { tiene } from "./planes";

/** Lo que se puede dar a cada uno. Pocas a propósito. */
export const PUNTOS_AMIGO = [1, 2, 3];
/** A cuántos amigos se le premian a un cliente, en total. Pasado eso, su enlace no promete nada. */
export const MAX_AMIGOS = 10;
/** El tipo de los apuntes en el historial. No es de la caja ni una visita: no cuenta en ninguna suma. */
export const EVENTO_AMIGO = "amigo";

/** Lo guardado (`config.amigos`), limpio, o null si la tienda nunca lo encendió. */
export function normalizarAmigos(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  return { activo: v.activo === true, puntos: PUNTOS_AMIGO.includes(v.puntos) ? v.puntos : PUNTOS_AMIGO[0] };
}

/** ¿Tiene sentido con su tarjeta? Solo donde se suman puntos. */
export const puedeTenerAmigos = (negocio) => Boolean(negocio) && negocio.tipo !== "descuento" && !conPrograma(negocio);

/** ¿Está en marcha? Encendido por la tienda, en su plan y con una tarjeta de puntos. */
export const conAmigos = (negocio) => negocio?.amigos?.activo === true && puedeTenerAmigos(negocio) && tiene(negocio, "amigos");

/**
 * Los que se ofrecen en esta tienda: que el amigo no salga de su primera visita con la
 * cartilla llena (su punto, los de regalo al empezar y los de la invitación). El 1, siempre.
 */
export function opcionesDePuntos(negocio) {
  const meta = negocio?.cartillas?.[0]?.meta ?? negocio?.meta ?? 8;
  return PUNTOS_AMIGO.filter((n) => n === 1 || regaloVigente(negocio) + 1 + n < meta);
}

/**
 * ¿Esta tarjeta puede invitar? Solo quien ya ha venido: si no, una tarjeta recién sacada
 * invitaría a otra, y esa a otra. Sin el dato (la vista previa), sí.
 */
export const puedeInvitar = (cliente, negocio) => conAmigos(negocio) && cliente?.visitas !== 0 && !cliente?.borrado_en && !cliente?.fusionado_en;

/** «1 punto», «2 puntos más»; con varias cartillas, en cuál: «2 puntos de regalo en Cookies». */
export function textoPuntos(n, negocio = null, que = "") {
  const donde = negocio?.cartillas?.[0]?.nombre;
  return `${n} ${n === 1 ? "punto" : "puntos"}${que ? ` ${que}` : ""}${donde ? ` en ${donde}` : ""}`;
}

/** Lo que se gana, para la tarjeta de quien invita. */
export const fraseDeInvitar = (negocio) => `${textoPuntos(negocio.amigos.puntos, negocio)} para cada uno cuando venga por primera vez.`;

const metaDe = (negocio) => Math.max(1, negocio.cartillas?.[0]?.meta ?? negocio.meta ?? 1);

/**
 * `n` puntos más en la primera cartilla. PURA. Si pasa de la meta, la cartilla llena se guarda
 * como premio y se sigue contando, igual que al juntar dos tarjetas (`fusionar`): no se pierde
 * ni un punto aunque nadie esté en la caja para darle el premio.
 */
export function sumarPuntos(cliente, negocio, n) {
  const meta = metaDe(negocio), total = (cliente.sellos || 0) + n;
  const llenas = total > meta ? Math.floor((total - 1) / meta) : 0;
  return { ...cliente, sellos: total - llenas * meta, guardados: (cliente.guardados || 0) + llenas };
}

/**
 * Lo contrario, para cuando la visita se deshace. Si para eso hay que abrir un premio guardado,
 * se abre; lo que ya se gastó, gastado está: nunca baja de cero.
 */
export function quitarPuntos(cliente, negocio, n) {
  const meta = metaDe(negocio);
  let sellos = (cliente.sellos || 0) - n, guardados = cliente.guardados || 0;
  while (sellos < 0 && guardados > 0) { sellos += meta; guardados -= 1; }
  return { ...cliente, sellos: Math.max(0, sellos), guardados };
}

/** El PARA TI de quien invitó: por qué tiene más puntos. */
export const mensajeDeAmigo = (n, negocio) => `Ha venido un amigo con tu invitación: tienes ${textoPuntos(n, negocio, "más")}.`;
