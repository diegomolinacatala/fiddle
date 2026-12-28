import { firmarTexto, verificarTexto } from "./auth";
import { SALDO, restaurarCliente, guardarPrograma, movimientosDeCliente, listEventos, ultimoEvento, quitarEventosDesde, addEvento } from "./store";
import { ACCIONES } from "./acciones";
import { EVENTOS_DE_TIPOS } from "./tipos/motor";
import { deshacerPrimeraVisita, devolverPuntosDeAmigos } from "./amigosServidor";

// ============================================================================
// «DESHACER CAMBIOS» EN LA CAJA
// ----------------------------------------------------------------------------
// Quien atiende se equivoca (sumó en la cartilla que no era, abrió al cliente
// que no era, dio un premio de más): un botón deja la tarjeta COMO ESTABA AL
// ESCANEARLA. No es otro movimiento que lo compense, como el «−»: lo hecho NO
// PASÓ. Se quitan del historial los movimientos de la caja desde que se abrió la
// ficha, y la tarjeta recupera su saldo, sus visitas, su última visita y el
// mensaje que sumar la visita le quitó. Así ninguna cuenta (visitas y ritmo del
// CRM, Actividad, Rendimiento de la plantilla, «¿volvió?» de una campaña) ve una
// visita que no hubo. Con el «−», el sello y su corrección se quedan, y la
// visita cuenta.
//
// Cómo estaba lo dice el SERVIDOR, no el navegador: la ficha recibe al abrirse
// una instantánea firmada con el secreto de las sesiones (`firmarInstantanea`) y
// solo vale esa. Si no, una caja podría «volver» a una tarjeta llena que nunca
// existió. Caduca a los MINUTOS_DESHACER_CAMBIOS: es para el error del momento.
//
// Queda una línea en su historial («Deshechos 2 movimientos de la caja»), de un
// tipo que no es de la caja (`deshacer`): no cuenta en nada, pero quien mire su
// historial ve que algo se deshizo.
// ============================================================================

export const MINUTOS_DESHACER_CAMBIOS = 30;

/** Lo que escribe /api/accion en `eventos.tipo`: una entrada por acción de la caja. */
export const TIPOS_DE_CAJA = [...Object.keys(ACCIONES), ...EVENTOS_DE_TIPOS];

const CAMPOS = [...SALDO, "visitas", "ultima_visita", "mensaje"];

/** La tarjeta tal como está ahora, firmada: lo que la ficha devuelve para deshacer. */
export async function firmarInstantanea(cliente, ahora = Date.now()) {
  const foto = { serial: cliente.serial, desde: new Date(ahora).toISOString() };
  for (const k of CAMPOS) foto[k] = cliente[k] ?? (SALDO.includes(k) || k === "visitas" ? 0 : null);
  // Los tipos nuevos (lib/tipos). Solo si lleva algo: la foto de una tarjeta de puntos no cambia.
  if (cliente.programa || cliente.programa_v) Object.assign(foto, { programa: cliente.programa ?? null, programa_v: cliente.programa_v || 0 });
  return firmarTexto(Buffer.from(JSON.stringify(foto)).toString("base64url"), ahora + MINUTOS_DESHACER_CAMBIOS * 60_000);
}

/** La instantánea de esa tarjeta si la firma vale y no ha caducado; si no, null. Nunca lanza. */
export async function leerInstantanea(token, serial, ahora = Date.now()) {
  const texto = await verificarTexto(token, ahora);
  if (!texto) return null;
  try {
    const foto = JSON.parse(Buffer.from(texto, "base64url").toString("utf8"));
    return foto?.serial === serial && typeof foto.desde === "string" ? foto : null;
  } catch {
    return null;
  }
}

const igual = (a, b) => CAMPOS.every((k) => (a[k] ?? null) === (b[k] ?? null));

/**
 * Deja la tarjeta como en la instantánea y quita lo que hizo la caja desde
 * entonces. Primero la tarjeta (optimista: si otra caja la tocó entre medias, no
 * se hace nada y se avisa) y después el historial.
 * @param {object} cliente la fila de ahora (getCliente)
 * @param {object} antes   de leerInstantanea
 * @param {{actor: string, empleado?: string|null, toques?: number}} quien  `toques`: cuántas veces ha
 *   movido la tarjeta ESTA ficha (solo cuenta en los tipos de lib/tipos)
 * @returns {Promise<{ok:false, conflicto:true, junta?:true} | {ok:true, cliente:object, cambiado:boolean, quitados:number}>}
 *   `junta`: mientras la ficha estaba abierta, la tarjeta se juntó con la que ese iPhone tenía antes
 */
export async function deshacerCambios(cliente, antes, { actor, empleado = null, toques = 0 }) {
  // Si con la ficha abierta el cliente guardó la tarjeta en su iPhone y se le juntó con la de antes
  // (lib/unaTarjeta.js), la foto no lleva los puntos que esa traía: volver a ella los perdería.
  const fusion = await ultimoEvento(cliente.serial, ["fusion"]);
  if (fusion && Date.parse(fusion.ts) >= Date.parse(antes.desde)) return { ok: false, conflicto: true, junta: true };
  const restaurado = { ...cliente };
  for (const k of CAMPOS) restaurado[k] = antes[k];
  const programa = await deshacerPrograma(cliente, antes, { actor, empleado, toques });
  if (programa === false) return { ok: false, conflicto: true };
  if (programa) Object.assign(restaurado, programa);
  const cambiado = !igual(cliente, antes) || Boolean(programa);
  if (!igual(cliente, antes) && !(await restaurarCliente(cliente.serial, antes, { esperado: cliente }))) {
    return { ok: false, conflicto: true };
  }
  // Si era su primera visita y vino invitado, los puntos de quien le invitó tampoco pasaron (lib/amigos.js).
  if (!antes.visitas) await deshacerPrimeraVisita(cliente.serial, antes.desde);
  // Y al revés: lo que le trajo un amigo suyo mientras tanto no lo hizo esta ficha, y la foto no lo lleva.
  else Object.assign(restaurado, await devolverPuntosDeAmigos(cliente, antes.desde));
  const quitados = await quitarEventosDesde(cliente.serial, antes.desde, TIPOS_DE_CAJA);
  if (quitados) {
    await addEvento(cliente.serial, "deshacer", `Deshecho${quitados === 1 ? " 1 movimiento" : `s ${quitados} movimientos`} de la caja`, {
      negocio: cliente.negocio, actor, empleado,
    });
  }
  return { ok: true, cliente: restaurado, cambiado, quitados };
}

const sinToques = (p) => { const { _i, ...resto } = p || {}; void _i; return JSON.stringify(resto); };

/**
 * Lo de los tipos nuevos (lib/tipos). El estado vuelve a como estaba con una revisión NUEVA
 * (la revisión nunca retrocede: es lo que impide guardar dos veces sobre lo mismo) y, si hubo
 * dinero o usos de un bono, el libro no se toca: se apunta una anulación que los compensa.
 * @returns {Promise<null|false|{programa:object|null, programa_v:number}>} null: no había nada
 *   que deshacer; false: otra caja la tocó entre medias
 */
async function deshacerPrograma(cliente, antes, { actor, empleado, toques }) {
  const revision = cliente.programa_v || 0;
  if (revision === (antes.programa_v || 0)) return null;
  // Aquí hay dinero: solo se deshace lo de ESTA ficha. Si entre medias la movió otra caja, el
  // dueño (un reembolso que ya ha salido del cajón) o se juntó con su tarjeta de antes, volver
  // a la foto se lo llevaría por delante. Igual que la foto: ya se deshizo y se perdió la respuesta.
  if (revision !== (antes.programa_v || 0) + toques) return sinToques(cliente.programa) === sinToques(antes.programa) ? null : false;
  // Los toques ya aplicados siguen contando como hechos: un reintento tardío no los repite.
  const programa = { ...(antes.programa || {}), ...(cliente.programa?._i ? { _i: cliente.programa._i } : {}) };
  const hechos = await movimientosDeCliente(cliente.serial, { desde: antes.desde });
  // `toques` lo dice el navegador. Lo que hizo el dueño no lo deshace la caja, diga lo que diga; y en
  // el historial, porque cambiar de nivel o regalar días no dejan línea en el libro.
  if (actor === "caja") {
    const desde = Date.parse(antes.desde);
    const suyos = (await listEventos(cliente.serial, 200)).filter((e) => Date.parse(e.ts) >= desde && EVENTOS_DE_TIPOS.includes(e.tipo));
    if ([...hechos, ...suyos].some((x) => x.actor !== "caja")) return false;
  }
  const suma = (k) => hechos.reduce((s, m) => s + m[k], 0);
  const [centimos, cobrado, unidades] = [suma("centimos"), suma("cobrado"), suma("unidades")];
  const movimiento = centimos || cobrado || unidades
    ? { tipo: hechos[0].tipo, concepto: "anulacion", centimos: -centimos || 0, cobrado: -cobrado || 0, unidades: -unidades || 0, actor, empleado }
    : null;
  if (!(await guardarPrograma({ serial: cliente.serial, programa }, { revision, movimientos: movimiento ? [movimiento] : [] }))) return false;
  return { programa, programa_v: revision + 1 };
}
