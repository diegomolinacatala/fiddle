import { pausaCompartida, sinAvisoReciente } from "./automatizaciones";
import {
  saveNegocio, getNegocio, listClientes, listCampanas, serialesRegistrados,
  guardarMensajes, crearCampana, addEventos, reservarPromociones, tocarClientes,
} from "./store";
import { medicionDe } from "./objetivos";
import { repartirEnvio } from "./comparacion";
import { perfilesDe } from "./crm";
import { tiene } from "./planes";
import { avisarSeriales, notificarNegocio } from "./wallet";
import {
  esDestino, esPromo, infoDestino, incluyeDestino, textoDeEnvio, caducidadMomento, repartirPendientes, MOMENTO, funcionDeDestino,
} from "./envios";

// ============================================================================
// MANDAR UN AVISO (servidor)
// ----------------------------------------------------------------------------
// Lo que hacen «Enviar ahora» (/api/crm/campana, /api/promo) y los envíos a una
// hora que suelta el reloj (enviarPendientes): el MISMO camino, para que lo
// programado no pueda portarse distinto de lo mandado a mano.
//
// El destino se calcula AQUÍ, en el momento de mandar: del navegador llega una
// clave ("premio_listo"), nunca a quién.
// ============================================================================

const MAX_DESTINO = 400; // tope por envío: más no cabe en el tiempo de una función serverless
const ID = () => `env-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * ¿Lo deja su plan (lib/planes.js)? A todos y «solo ese día» son promociones; el
 * resto, avisos a un grupo. null si sí; si no, el error para la pantalla. Quitar
 * (texto vacío) no pasa por aquí: recoger lo de antes siempre se puede.
 */
export function fueraDelPlan(negocio, destino) {
  const funcion = funcionDeDestino(destino);
  if (tiene(negocio, funcion)) return null;
  return {
    error: funcion === "promos" ? "Las promociones no van en tu plan. Mira Ajustes → Tu plan." : "Los avisos a un grupo no van en tu plan. Mira Ajustes → Tu plan.",
    status: 403,
  };
}

/** Las campañas manuales y las automáticas comparten la misma pausa. */
async function disponibles(negocio, seriales) {
  const ahora = Date.now();
  const desde = new Date(ahora - pausaCompartida(negocio) * 86400000).toISOString();
  const campanas = await listCampanas(negocio.slug, { desde, limite: 1000 });
  // Un historial truncado no permite descartar que ya se les haya avisado.
  return campanas.length >= 1000 ? [] : sinAvisoReciente(seriales, campanas, negocio, ahora);
}

/**
 * A cuántos llegaría si se mandara ahora, sin mandar nada: la vista previa del conector de
 * Claude (lib/conector). Las mismas cuentas que `ponerPromo` y `mandarMensaje`. Solo números.
 */
export async function alcanceDe(negocio, destino) {
  const [clientes, registrados] = await Promise.all([listClientes(negocio.slug), serialesRegistrados(negocio.slug)]);
  const { perfiles } = perfilesDe(clientes.map((c) => ({ ...c, instalado: c.instalado || (registrados.has(c.serial) ? c.creado : null) })), negocio);
  const dentro = clientes.filter((c, i) => incluyeDestino(destino, perfiles[i]));
  const enMovil = dentro.filter((c) => registrados.has(c.serial));
  const quieren = enMovil.filter((c) => !c.promos_no);
  const libres = await disponibles(negocio, quieren.map((c) => c.serial));
  return {
    total: dentro.length,
    sinTarjetaEnElMovil: dentro.length - enMovil.length,
    noQuierenPromos: enMovil.length - quieren.length,
    avisadosHacePoco: quieren.length - libres.length,
    llegaria: esPromo(destino) ? libres.length : Math.min(libres.length, MAX_DESTINO),
  };
}

export async function ponerPromo(slug, texto, { objetivo } = {}) {
  const promo = textoDeEnvio("todos", texto);
  const tienda = await getNegocio(slug);
  if (!tienda) return { error: "Ese negocio no existe", status: 404 };
  if (!promo) {
    const negocio = await saveNegocio(slug, { promo });
    return { promo, ...await notificarNegocio(negocio, { promo: true }) };
  }
  const fuera = fueraDelPlan(tienda, "todos");
  if (fuera) return fuera;
  const [clientes, registros] = await Promise.all([listClientes(slug), serialesRegistrados(slug)]);
  const posibles = clientes.filter(c => !c.promos_no && registros.has(c.serial)).map(c => c.serial);
  const candidatos = await disponibles(tienda, posibles);
  const seriales = await reservarPromociones(slug, candidatos, pausaCompartida(tienda));
  if (candidatos.length && !seriales.length) return { error: "Ya se está enviando otra promoción a estos clientes.", status: 409 };
  const negocio = await saveNegocio(slug, { promo });
  // La promo no se escribe en cada tarjeta (sale de la tienda): sin apuntarles el cambio, el iPhone
  // recibe el empujón, pregunta qué hay nuevo y se le contesta que nada.
  await tocarClientes(seriales);
  const aviso = await avisarSeriales(seriales, { negocio, texto: promo, promo: true });
  if (seriales.length) await crearCampana({ negocio: slug, grupo: "todos", texto: promo, seriales, avisados: aviso.avisados, ...medicionDe(objetivo, negocio.horario) });
  return { promo, ...aviso, destinatarios: seriales.length };
}

/**
 * Escribe un mensaje en el pase de cada cliente del destino y les avisa.
 * Texto vacío = quitarlo (a todos los del destino, también a quien no quiere
 * promos: por si lo tenía de antes).
 * @returns {Promise<object>} lo que cuenta la pantalla, o {error, status}
 */
export async function mandarMensaje(negocio, destino, texto, { actor = "manager", objetivo } = {}) {
  if (!esDestino(destino) || esPromo(destino)) return { error: `No existe el grupo "${destino}"`, status: 400 };
  const mensaje = textoDeEnvio(destino, texto);
  // Lo de las reglas automáticas va por mandarRegla (lib/motorAvisos.js), con su propio interruptor.
  if (mensaje) {
    const fuera = fueraDelPlan(negocio, destino);
    if (fuera) return fuera;
  }
  const [clientes, registrados] = await Promise.all([listClientes(negocio.slug), serialesRegistrados(negocio.slug)]);
  // Todos a la vez (perfilesDe): quien aún no tiene costumbre se mide con la de la tienda, como en Clientes.
  const { perfiles } = perfilesDe(clientes.map((c) => ({ ...c, instalado: c.instalado || (registrados.has(c.serial) ? c.creado : null) })), negocio);
  const delGrupo = clientes.filter((c, i) => incluyeDestino(destino, perfiles[i]));

  // Sin pase en un teléfono no hay a dónde mandar nada. No es un fallo: es el
  // límite de avisar por Wallet, y la pantalla ya lo cuenta antes de enviar.
  // Y es una promo: a quien dijo que no, tampoco.
  const avisables = delGrupo.filter((c) => registrados.has(c.serial) && (!mensaje || !c.promos_no));
  const libres = mensaje ? new Set(await disponibles(negocio, avisables.map(c => c.serial))) : null;
  const elegidos = avisables.filter(c => !libres || libres.has(c.serial)).slice(0, MAX_DESTINO);
  if (avisables.length && !elegidos.length) return { error: "Todos han recibido una promoción hace poco. Espera a que termine la pausa.", status: 409 };
  if (!elegidos.length) {
    return { error: `Nadie de "${infoDestino(destino, negocio).label}" tiene la tarjeta en el teléfono y acepta promos: no hay a quién avisar.`, status: 409 };
  }

  const candidatos = elegidos.map((c) => c.serial);
  const reservados = mensaje ? await reservarPromociones(negocio.slug, candidatos, pausaCompartida(negocio)) : candidatos;
  if (!reservados.length) return { error: "Ya se está enviando otra promoción a estos clientes.", status: 409 };
  // Con la comparación encendida (lib/comparacion.js) y un envío no pequeño, una
  // parte al azar se queda sin el aviso. Si no, `seriales` son todos y nada cambia.
  // Quitar no compara.
  const { reciben: seriales, apartados } = mensaje ? repartirEnvio(negocio, reservados) : { reciben: reservados, apartados: null };
  await guardarMensajes(seriales, mensaje);
  const aviso = await avisarSeriales(seriales, { negocio, texto: mensaje });

  // Quitar el mensaje no es una campaña: es recoger la anterior.
  if (!mensaje) return { ok: true, quitado: seriales.length, ...aviso };

  const campana = await crearCampana({ ...medicionDe(objetivo, negocio.horario), negocio: negocio.slug, grupo: destino, texto: mensaje, seriales, avisados: aviso.avisados, excluidos: apartados });
  await addEventos(seriales.map((serial) => ({
    serial, tipo: "campana", mensaje: `Campaña «${mensaje}»`, negocio: negocio.slug, actor,
  })));

  // "Solo ese día": al cerrar, el reloj lo quita de quien lo siga teniendo.
  if (destino === MOMENTO) await apuntarPendiente(negocio.slug, { accion: "retirar", texto: mensaje, seriales, cuando: caducidadMomento(negocio.horario, Date.now()) });

  return {
    ok: true,
    campana: { id: campana.id, grupo: destino, texto: mensaje, creado: campana.creado },
    enGrupo: delGrupo.length,
    destinatarios: seriales.length,
    recortado: avisables.length > MAX_DESTINO,
    // Solo con la comparación encendida: a cuántos se dejó sin él a propósito.
    ...(apartados ? { apartados: apartados.length } : {}),
    ...aviso,
  };
}

/** Manda ya, a todos (la promo) o a un destino. */
export const mandarAhora = (negocio, destino, texto, opciones) =>
  esPromo(destino) ? ponerPromo(negocio.slug, texto, opciones) : mandarMensaje(negocio, destino, texto, opciones);

// ---------------------------------------------------- envíos a una hora
/** Añade un envío a la lista de la tienda. Relee antes de escribir: dos pestañas abiertas no se pisan. */
export async function apuntarPendiente(slug, envio) {
  const negocio = await getNegocio(slug);
  if (!negocio) return null;
  const nuevo = { id: ID(), ...envio };
  await saveNegocio(slug, { enviosProgramados: [...(negocio.enviosProgramados || []), nuevo] });
  return nuevo;
}

/** Quita un envío de la lista (cancelarlo). @returns {Promise<boolean>} si estaba */
export async function quitarPendiente(slug, id) {
  const negocio = await getNegocio(slug);
  const lista = negocio?.enviosProgramados || [];
  if (!lista.some((p) => p.id === id)) return false;
  await saveNegocio(slug, { enviosProgramados: lista.filter((p) => p.id !== id) });
  return true;
}

/** Quita el mensaje de "solo ese día" a quien lo siga teniendo (otro posterior no se toca). */
async function retirar(negocio, { texto, seriales }) {
  const mios = new Set(seriales);
  const siguen = (await listClientes(negocio.slug)).filter((c) => mios.has(c.serial) && c.mensaje === texto).map((c) => c.serial);
  if (!siguen.length) return 0;
  await guardarMensajes(siguen, null);
  // Sin texto: el pase se pone al día en silencio.
  await avisarSeriales(siguen, { negocio, texto: null });
  return siguen.length;
}

/**
 * Lo que le toca a una tienda en esta pasada del reloj. Primero se SACAN de la
 * lista y luego se mandan: si el envío falla a medias, no se repite en la
 * siguiente pasada (un aviso doble es peor que uno que no salió, y el
 * historial dirá lo que llegó).
 */
export async function enviarPendientes(negocio, ahora = Date.now()) {
  if (!repartirPendientes(negocio.enviosProgramados, ahora).tocan.length) return [];
  // La tienda se leyó al empezar la pasada, antes de atender a las demás: se vuelve a leer, que en
  // ese rato el dueño pudo cancelar un envío o programar otro.
  const actual = await getNegocio(negocio.slug);
  if (!actual) return [];
  const { tocan, esperan } = repartirPendientes(actual.enviosProgramados, ahora);
  if (!tocan.length) return [];
  await saveNegocio(actual.slug, { enviosProgramados: esperan });
  const fresco = { ...actual, enviosProgramados: esperan };
  const hechos = [];
  for (const p of tocan) {
    try {
      if (p.accion === "retirar") {
        hechos.push({ id: p.id, retirados: await retirar(fresco, p) });
      } else {
        const r = await mandarAhora(fresco, p.destino, p.texto, { actor: "programado", objetivo: p.objetivo });
        hechos.push({ id: p.id, destino: p.destino, ...(r.error ? { error: r.error } : { destinatarios: r.destinatarios ?? r.total ?? 0 }) });
      }
    } catch (e) {
      console.error(`[envios] ${negocio.slug}/${p.id} falló:`, e);
      hechos.push({ id: p.id, error: String(e?.message || e) });
    }
  }
  return hechos;
}
