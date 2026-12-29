// ============================================================================
// UNA TARJETA POR TELÉFONO Y TIENDA
// ----------------------------------------------------------------------------
// La cookie del tap (lib/recordar.js) devuelve la MISMA tarjeta a quien vuelve
// a escanear el QR. Pero una cookie se pierde: Safari en privado, datos
// borrados, abrir el QR desde otra app... y entonces el tap emite otra tarjeta
// con los sellos a cero. Así se acababa con veinte tarjetas de la misma tienda.
//
// El iPhone sí lleva un identificador estable: al añadir un pase al Wallet se
// registra con su `deviceLibraryIdentifier`, que no cambia aunque borre el pase
// y lo vuelva a añadir. Apuntamos qué tarjeta tiene cada iPhone en cada tienda
// (`tarjetas_de_dispositivo`, que NO se borra al quitar el pase) y, si un
// iPhone añade una tarjeta NUEVA de una tienda de la que ya tenía otra, la
// vieja se FUSIONA en la nueva:
//
//   - la nueva se queda con los sellos, premios, nombre, código e historial;
//   - la vieja queda anulada (`fusionado_en`) y, si sigue en el Wallet, iOS la
//     aparta a "pases caducados": no hay dos tarjetas vivas de la misma tienda;
//   - salvo que la vieja siga registrada en OTRO teléfono: entonces es de alguien
//     que la usa y no se toca (el identificador del iPhone no se puede comprobar).
//
// Sobrevive la NUEVA porque es la que el cliente acaba de añadir: a la vieja
// quizá ya no hay forma de llegar (la borró). Que el serial cambie da igual:
// para el cliente es su tarjeta de siempre, con sus sellos.
//
// Solo iPhone. En Android no hay identificador del teléfono: ahí queda la cookie.
// ============================================================================

import { cartillasDe, CONTADORES, GUARDADOS } from "./cartillas";
import { regaloRepetido } from "./regalo";
import { conPrograma, fusionarProgramas, tipoDe } from "./tipos/motor";

/**
 * Lo que queda en la tarjeta nueva al fusionar la vieja en ella. PURA.
 *
 * Los sellos se SUMAN: si las dos se usaron, las dos compras fueron de verdad.
 * Si la suma pasa de la meta, las cartillas llenas de sobra se convierten en
 * premios guardados (nunca se pierde un sello ni se regala uno). Los puntos de
 * regalo del alta solo cuentan una vez (lib/regalo.js; `yaJunta`: la vieja ya se
 * juntó antes con otra).
 */
export function fusionar(viejo, nuevo, negocio, { yaJunta = false } = {}) {
  const r = {};
  if (negocio.tipo === "descuento") {
    // Un cupón es de un uso: si se usó en cualquiera de las dos, está usado.
    r.premios = Math.max(viejo.premios || 0, nuevo.premios || 0);
  } else if (!conPrograma(negocio)) {
    r.premios = (viejo.premios || 0) + (nuevo.premios || 0);
    // Los puntos de regalo, una vez: si la vieja ya los tuvo, los de la nueva sobran.
    const repetido = regaloRepetido(negocio, viejo, nuevo, { yaJunta });
    for (const c of cartillasDe(nuevo, negocio)) {
      const deLaNueva = (nuevo[c.clave] || 0) - (c.indice === 0 ? repetido : 0);
      const total = (viejo[c.clave] || 0) + deLaNueva;
      const deSobra = total > c.meta ? Math.floor((total - 1) / c.meta) : 0;
      r[c.clave] = total - deSobra * c.meta;
      r[c.claveGuardados] = (viejo[c.claveGuardados] || 0) + (nuevo[c.claveGuardados] || 0) + deSobra;
    }
  } else {
    // La tienda lleva ahora uno de los tipos nuevos: sus puntos y premios de antes no se ven,
    // pero vuelven si la tienda vuelve a la cartilla. Se suman tal cual, sin su meta.
    for (const k of [...CONTADORES, ...GUARDADOS, "premios"]) r[k] = (viejo[k] || 0) + (nuevo[k] || 0);
  }
  // Lo que la tienda no lleva ahora (una cartilla aparcada, los puntos de un cupón que antes era
  // cartilla) también pasa, sumado tal cual: vuelve si la tienda la recupera.
  for (const k of [...CONTADORES, ...GUARDADOS]) if (!(k in r)) r[k] = (viejo[k] || 0) + (nuevo[k] || 0);
  // Lo de los tipos nuevos (lib/tipos), aunque la tienda ya lleve otro: nadie pierde un saldo.
  const programa = fusionarProgramas(viejo, nuevo, negocio);
  if (programa) r.programa = programa;
  const primera = (a, b) => (a && b ? (a < b ? a : b) : a || b || null);
  const ultima = (a, b) => (a && b ? (a > b ? a : b) : a || b || null);
  return {
    ...r,
    // El código es el que la caja ya conoce: se lo queda la tarjeta nueva.
    codigo: viejo.codigo,
    nombre: viejo.nombre ?? nuevo.nombre ?? null,
    nota: viejo.nota ?? nuevo.nota ?? null,
    visitas: (viejo.visitas || 0) + (nuevo.visitas || 0),
    ultima_visita: ultima(viejo.ultima_visita, nuevo.ultima_visita),
    // Cliente desde la PRIMERA: con el alta de la nueva, el CRM le mediría el
    // ritmo (y el tope de visitas) desde ayer.
    creado: primera(viejo.creado, nuevo.creado),
    instalado: primera(viejo.instalado, nuevo.instalado),
    origen: viejo.origen ?? nuevo.origen ?? null,
    // Dejó las promos en cualquiera de las dos: sigue sin recibirlas (docs/RGPD.md, 2.3).
    promos_no: viejo.promos_no ?? nuevo.promos_no ?? null,
  };
}

/**
 * Tras registrar `serial` en el iPhone `dispositivo`: si ese iPhone ya tenía (o
 * tuvo) otra tarjeta de la misma tienda, la fusiona en esta. Nunca lanza: el
 * registro en el Wallet ya está hecho y no puede fallar por esto.
 *
 * @param {object} deps getCliente, getNegocio, tarjetaDeDispositivo,
 *   apuntarTarjetaDeDispositivo, dispositivosDeTarjeta, fusionarClientes,
 *   addEvento, notificarCliente, ultimoEvento; mismoTelefono y pasarInvitaciones (lib/amigosServidor.js)
 * @returns {Promise<{fusionada:string|null}>} el serial viejo, si hubo fusión
 */
export async function unificarTarjeta(deps, { dispositivo, negocio, serial }) {
  try {
    const anterior = await deps.tarjetaDeDispositivo({ dispositivo, negocio });
    const apuntar = () => deps.apuntarTarjetaDeDispositivo({ dispositivo, negocio, serial });
    if (!anterior || anterior === serial) {
      await apuntar();
      return { fusionada: null };
    }

    let [viejo, nuevo, n] = await Promise.all([
      deps.getCliente(anterior), deps.getCliente(serial), deps.getNegocio(negocio),
    ]);
    // Volver a añadir una tarjeta que ya se fusionó (la vieja, anulada) no
    // cambia nada: la buena sigue siendo la apuntada.
    if (!nuevo || nuevo.fusionado_en || nuevo.borrado_en || !n) return { fusionada: null };
    // Cada tarjeta regalo es una cosa, como un billete: quien compra dos para regalar las
    // guarda las dos en su iPhone, y juntarlas dejaría a uno sin regalo.
    if (tipoDe(n)?.suelta) return { fusionada: null };
    // Se junten o no: con otra tarjeta usada en este iPhone, no es un amigo nuevo (lib/amigos.js).
    await deps.mismoTelefono?.(viejo, nuevo);
    // Una tarjeta borrada no vuelve: lo que tenía ya no existe.
    if (!viejo || viejo.fusionado_en || viejo.borrado_en || viejo.negocio !== negocio) {
      await apuntar();
      return { fusionada: null };
    }
    // El identificador del iPhone lo pone quien llama, no se puede comprobar: quien
    // sepa el serial de otro (va en su QR) podría inventarse uno, registrar con él
    // la tarjeta ajena y luego la suya, y llevarse sus sellos. Si la vieja sigue
    // en OTRO teléfono (cualquier canal), alguien la usa: no es "la que este iPhone
    // perdió". Lo que NO cubre: una tarjeta que no está registrada en ningún sitio
    // (web sin avisos, nunca instalada). Con su serial ya se podía usar en el
    // mostrador enseñando una captura del QR; el serial es la llave de la tarjeta.
    // Al revés falla seguro: un registro viejo de otro aparato deja dos tarjetas
    // vivas en vez de una, pero no se pierde nada.
    const otros = (await deps.dispositivosDeTarjeta(anterior)).filter((d) => d !== dispositivo);
    if (otros.length) {
      await apuntar();
      return { fusionada: null };
    }

    // Si ya se juntó otra vez, los puntos de regalo ya los tuvo. Si no se puede saber, no.
    const yaJunta = Boolean(await deps.ultimoEvento?.(anterior, ["fusion"]).catch(() => null));
    let campos = fusionar(viejo, nuevo, n, { yaJunta });
    if (!(await deps.fusionarClientes(viejo, nuevo, campos))) {
      // La caja movió una de las dos justo ahora. El iPhone solo registra la tarjeta una vez: sin
      // volver a intentarlo, lo de la vieja se quedaría en una tarjeta que ya nadie tiene.
      [viejo, nuevo] = await Promise.all([deps.getCliente(anterior), deps.getCliente(serial)]);
      if (!viejo || !nuevo || [viejo, nuevo].some((c) => c.fusionado_en || c.borrado_en)) return { fusionada: null };
      campos = fusionar(viejo, nuevo, n, { yaJunta });
      if (!(await deps.fusionarClientes(viejo, nuevo, campos))) return { fusionada: null };
    }
    await apuntar();
    await deps.pasarInvitaciones?.(viejo, nuevo);
    await deps.addEvento(serial, "fusion", "Volvió a añadir su tarjeta: se recuperaron sus puntos", { negocio, actor: "apple" });

    // Los dos pases cambian: el nuevo se llena con los sellos de siempre y el
    // viejo, si sigue en algún iPhone, se anula.
    await deps.notificarCliente({ ...nuevo, ...campos }, n);
    await deps.notificarCliente({ ...viejo, fusionado_en: serial }, n);
    return { fusionada: anterior };
  } catch (e) {
    console.error(`[una tarjeta] no se pudo unificar ${serial} en ${dispositivo}:`, e);
    return { fusionada: null };
  }
}

/**
 * La tarjeta vigente a partir de una que quizá se fusionó en otra (una cookie
 * vieja, el QR de un pase anulado). Sigue la cadena unos pocos saltos.
 */
export async function clienteVigente(getCliente, serial) {
  let c = await getCliente(serial);
  for (let i = 0; c?.fusionado_en && i < 5; i++) c = await getCliente(c.fusionado_en);
  // Una tarjeta que se pidió borrar tampoco es de nadie (docs/RGPD.md, 3.3).
  return c?.fusionado_en || c?.borrado_en ? null : c;
}
