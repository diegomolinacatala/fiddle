import {
  addEvento, amigosPremiados, apuntarAmigo, contarAmigo, descontarAmigo, getAmigo, getCliente, getNegocio, guardarMensajes,
  pasarAmigos, puntosDeAmigos, quitarAmigos, quitarEventosDesde, saveCliente,
} from "./store";
import { EVENTO_AMIGO, MAX_AMIGOS, conAmigos, mensajeDeAmigo, puedeInvitar, puedeTenerAmigos, quitarPuntos, sumarPuntos, textoPuntos } from "./amigos";
import { clienteVigente } from "./unaTarjeta";
import { serialDeLlave } from "./llaveDeAmigo";

// ============================================================================
// INVITA A UN AMIGO: el enlace, el apunte y los puntos (lib/amigos.js, lo que es de la tienda)
// ----------------------------------------------------------------------------
//   1. Quien ya ha venido lleva en su tarjeta un enlace a /invita/<llave>: allí lo comparte
//      (qué es la llave, en lib/llaveDeAmigo.js).
//   2. El amigo abre /<tienda>?amigo=<llave> y saca SU tarjeta: se apunta quién le invitó
//      (tabla `amigos`) y cuántos puntos se les prometieron ese día.
//   3. La caja le suma su primer punto: `contarPrimeraVisita` da los puntos a los dos.
//   4. Si la caja deshace esa visita, `deshacerPrimeraVisita` los quita.
//
// LO QUE NO CUELA:
//   - el propio cliente: su móvil ya tiene tarjeta (la cookie del tap) y ahí no se saca otra; en
//     el iPhone, además, al añadirla se junta con la suya (`mismoTelefono`, `pasarInvitaciones`);
//   - quien ya era cliente: lo mismo, y solo cuenta si su tarjeta estaba a cero visitas;
//   - tarjetas que se invitan unas a otras sin pisar la tienda: solo invita quien ya ha venido;
//   - llenarse de puntos: MAX_AMIGOS por cliente, y un amigo que borra su tarjeta sigue contando.
//     Es también lo que acota lo que no se puede ver, dos móviles de Android de la misma persona.
// ============================================================================

/**
 * Quién invita con esta llave, si su invitación sigue valiendo en ESTA tienda: la tienda lo tiene
 * encendido, él ya ha venido, su tarjeta existe y no ha llegado a su tope. null: ninguna promesa.
 */
export async function quienInvita(llave, negocio) {
  if (!conAmigos(negocio)) return null;
  const serial = serialDeLlave(llave);
  const suya = serial && await clienteVigente(getCliente, serial);
  if (!suya || suya.negocio !== negocio.slug || !puedeInvitar(suya, negocio)) return null;
  return (await amigosPremiados(suya.serial)) < MAX_AMIGOS ? suya : null;
}

/** El amigo acaba de sacar su tarjeta. Nunca lanza: la tarjeta ya es suya. */
export async function apuntarInvitacion(cliente, quien, negocio) {
  try {
    return await apuntarAmigo({ serial: cliente.serial, negocio: negocio.slug, de: quien.serial, puntos: negocio.amigos.puntos });
  } catch (e) {
    console.error(`[amigos] no se pudo apuntar la invitación de ${cliente.serial}:`, e);
    return false;
  }
}

/**
 * La invitación que aún espera su primera visita, para decirlo en la caja y en la página de la
 * tienda. Solo se pregunta por quien no ha venido nunca y en las tiendas que alguna vez la
 * encendieron: a las demás no les cuesta nada.
 */
export async function invitacionPendiente(cliente, negocio) {
  if (!negocio?.amigos || !puedeTenerAmigos(negocio) || cliente?.visitas) return null;
  const a = await getAmigo(cliente.serial).catch(() => null);
  return a && !a.contado ? a : null;
}

// Al avisar y no arriba: trae Google y APNs enteros, y esto lo carga también la ficha de la caja.
const avisar = async (...datos) => (await import("./wallet")).notificarCliente(...datos);

/** Mueve los puntos de una tarjeta aunque otra caja la esté tocando. null si ya no existe. */
async function mover(serial, negocio, como) {
  for (let intento = 0; intento < 4; intento++) {
    const antes = await clienteVigente(getCliente, serial);
    if (!antes || antes.negocio !== negocio.slug) return null;
    const despues = como(antes);
    if (await saveCliente(despues, { esperado: antes })) return { antes, despues };
  }
  throw new Error("la tarjeta no se está quieta");
}

/**
 * La caja le ha sumado su primer punto a alguien que nunca había venido. Si le invitó un amigo,
 * puntos para los dos. Se da lo que se prometió al sacar la tarjeta aunque la tienda lo haya
 * apagado después. Nunca lanza: el punto de la caja ya está guardado.
 * @returns {Promise<object|null>} su tarjeta, ya con los puntos; null si no había invitación
 */
export async function contarPrimeraVisita(cliente, negocio) {
  try {
    const a = await invitacionPendiente({ ...cliente, visitas: 0 }, negocio);
    if (!a) return null;
    const quien = a.de && a.de !== cliente.serial ? await clienteVigente(getCliente, a.de) : null;
    const premiar = quien && quien.serial !== cliente.serial && (await amigosPremiados(quien.serial)) < MAX_AMIGOS;
    // Primero se reclama: si algo falla después se pierde un punto, no se da dos veces.
    if (!(await contarAmigo(cliente.serial, premiar ? a.puntos : 0))) return null;

    // A la vez: avisar al móvil del que está en su casa no puede hacer esperar a la caja.
    const [suyo] = await Promise.all([
      mover(cliente.serial, negocio, (c) => sumarPuntos(c, negocio, a.puntos)),
      premiar && premiarA(quien.serial, a.puntos, negocio),
    ]);
    if (!suyo) return null;
    await addEvento(cliente.serial, EVENTO_AMIGO, `Vino con la invitación de un amigo: ${textoPuntos(a.puntos, negocio, "más")}`, { negocio: negocio.slug });
    return suyo.despues;
  } catch (e) {
    console.error(`[amigos] no se pudo premiar la invitación de ${cliente.serial}:`, e);
    return null;
  }
}

/** Los puntos de quien invitó, que está en su casa: por qué los tiene va en su tarjeta (PARA TI). */
async function premiarA(serial, puntos, negocio) {
  try {
    const m = await mover(serial, negocio, (c) => sumarPuntos(c, negocio, puntos));
    if (!m) return;
    await addEvento(m.antes.serial, EVENTO_AMIGO, `Un amigo vino con su invitación: ${textoPuntos(puntos, negocio, "más")}`, { negocio: negocio.slug });
    // Sin pisar lo que le haya escrito la tienda; y a quien no quiere mensajes, solo los puntos.
    const mensaje = mensajeDeAmigo(puntos, negocio);
    const dicho = !m.antes.mensaje && !m.antes.promos_no && (await guardarMensajes([m.antes.serial], mensaje)) > 0;
    await avisar(dicho ? { ...m.despues, mensaje } : m.despues, negocio, { antes: m.antes });
  } catch (e) {
    console.error(`[amigos] no se pudieron dar los puntos a ${serial}:`, e);
  }
}

/**
 * La caja ha deshecho la primera visita de alguien (lib/deshacer.js): para las cuentas no pasó.
 * Los puntos del amigo ya se han ido con su tarjeta, que ha vuelto a como estaba al escanearla;
 * aquí se quitan los de quien le invitó y la invitación vuelve a esperar. Nunca lanza.
 */
export async function deshacerPrimeraVisita(serial, desde) {
  try {
    const a = await getAmigo(serial);
    if (!a?.contado || Date.parse(a.contado) < Date.parse(desde) || !(await descontarAmigo(serial))) return;
    await quitarEventosDesde(serial, desde, [EVENTO_AMIGO]);
    const negocio = a.puntos_de > 0 && a.de ? await getNegocio(a.negocio) : null;
    if (!negocio) return;
    const m = await mover(a.de, negocio, (c) => quitarPuntos(c, negocio, a.puntos_de));
    if (!m) return;
    await addEvento(m.antes.serial, EVENTO_AMIGO, "La caja deshizo la visita de su amigo: se quitan esos puntos", { negocio: negocio.slug });
    const dicho = m.antes.mensaje === mensajeDeAmigo(a.puntos_de, negocio);
    if (dicho) await guardarMensajes([m.antes.serial], null);
    // Sin `antes`: se pone al día sin sonar, como todo lo que se deshace.
    await avisar(dicho ? { ...m.despues, mensaje: null } : m.despues, negocio);
  } catch (e) {
    console.error(`[amigos] no se pudo deshacer la invitación de ${serial}:`, e);
  }
}

/**
 * «Deshacer cambios» deja la tarjeta como en la foto de cuando se escaneó. Si entre medias otra caja
 * atendió a un amigo suyo, los puntos que ese le trajo no los hizo esta ficha: se le vuelven a poner.
 * Nunca lanza. @returns {Promise<object|null>} su tarjeta con ellos, o null si no había ninguno
 */
export async function devolverPuntosDeAmigos(cliente, desde) {
  try {
    const puntos = await puntosDeAmigos(cliente.serial, desde);
    const negocio = puntos ? await getNegocio(cliente.negocio) : null;
    return negocio ? (await mover(cliente.serial, negocio, (c) => sumarPuntos(c, negocio, puntos)))?.despues ?? null : null;
  } catch (e) {
    console.error(`[amigos] no se pudieron devolver los puntos de sus amigos a ${cliente.serial}:`, e);
    return null;
  }
}

/**
 * Un iPhone añade una tarjeta de una tienda de la que ya tuvo otra (lib/unaTarjeta.js), se vayan a
 * juntar o no. Si con aquella ya había venido, esta no es la de alguien nuevo. Nunca lanza.
 */
export async function mismoTelefono(viejo, nuevo) {
  if (!viejo?.visitas || viejo.negocio !== nuevo.negocio) return;
  await quitarAmigos([nuevo.serial]).catch((e) => console.error(`[amigos] no se pudo quitar la invitación de ${nuevo.serial}:`, e));
}

/**
 * Las dos tarjetas ya son una. Lo que invitó la vieja lo invitó la nueva; y si la vieja se sacó con
 * una invitación y nunca llegó a usarse, la invitación es de la nueva. Nunca lanza.
 */
export async function pasarInvitaciones(viejo, nuevo) {
  try {
    await pasarAmigos(viejo.serial, nuevo.serial);
    if (viejo.visitas || nuevo.visitas) return;
    const [deLaVieja, deLaNueva] = [await getAmigo(viejo.serial), await getAmigo(nuevo.serial)];
    if (!deLaVieja || deLaVieja.contado || deLaNueva || deLaVieja.de === nuevo.serial) return;
    await quitarAmigos([viejo.serial]);
    await apuntarAmigo({ ...deLaVieja, serial: nuevo.serial });
  } catch (e) {
    console.error(`[amigos] no se pudieron pasar las invitaciones de ${viejo.serial}:`, e);
  }
}
