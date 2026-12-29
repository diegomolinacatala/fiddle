import {
  getCliente, guardarPromos, marcarBorrado, addEvento, listEventos, listCampanas,
  canalesDeTarjeta, registrarBorrado, listClientes, movimientosDeCliente, getAmigo, amigosPremiados,
} from "./store";
import { notificarCliente, refrescarPasesApple } from "./wallet";
import { tiendaEnGoogle } from "./googlewallet";
import { cartillasDe, totalGuardados } from "./cartillas";
import { conPrograma, contexto, crmDePrograma, debeDePrograma, estadoDePrograma, TIPOS } from "./tipos/motor";
import { CONCEPTOS } from "./tipos/contrato";

// ============================================================================
// LOS DERECHOS DEL CLIENTE (docs/RGPD.md, sección 3)
// ----------------------------------------------------------------------------
// Lo mismo lo pide la tienda desde la ficha del cliente que el propio cliente
// desde "Tu tarjeta y tus datos" (/p/<serial>/datos): un sitio para cada cosa,
// dos puertas. `actor` dice quién fue, como en el resto del historial.
// ============================================================================

/**
 * Promos sí o no (soft opt-in, LSSI 21.2). Deja su evento en el historial (quién
 * y cuándo: es el registro del consentimiento) y pone el pase al día en silencio.
 * @param {"cliente"|"manager"|"admin"} actor
 * @returns {Promise<object|null>} el cliente ya cambiado, o null si no existe
 */
export async function cambiarPromos(cliente, negocio, quiere, actor) {
  if (Boolean(quiere) === !cliente.promos_no) return cliente;
  if (!(await guardarPromos(cliente.serial, quiere))) return null;
  await addEvento(
    cliente.serial,
    quiere ? "promos_si" : "promos_no",
    quiere ? "Vuelve a recibir promos" : "Ya no quiere promos",
    { negocio: cliente.negocio, actor },
  );
  const nuevo = await getCliente(cliente.serial);
  // Sin `antes`: no suena en ningún teléfono, solo desaparece (o vuelve) la promo.
  await notificarCliente(nuevo, negocio);
  return nuevo;
}

/**
 * Borra la tarjeta (primer tiempo, ver marcarBorrado): vacía y anulada al
 * momento, y su pase de Apple y de Google pasan a caducados. La fila cae en la
 * pasada diaria (lib/limpieza.js). Queda constancia, sin datos personales.
 * @param {{motivo:"manager"|"cliente"|"admin"|"plazo", rol?:string}} quien
 * @returns {Promise<boolean>} true si se borró ahora
 */
export async function borrarCliente(cliente, negocio, { motivo, rol = motivo }) {
  if (!(await marcarBorrado(cliente.serial))) return false;
  await registrarBorrado({ negocio: cliente.negocio, tipo: "cliente", motivo, rol, cuantos: 1 });
  const borrado = await getCliente(cliente.serial);
  if (borrado && negocio) await notificarCliente(borrado, negocio);
  return true;
}

/**
 * Borra TODAS las tarjetas de una tienda (primer tiempo, como borrarCliente) con
 * un solo empujón a sus iPhone y a Google. La tienda no se toca. Lo usan la baja
 * de una tienda archivada (lib/limpieza.js) y «Vaciar tarjetas» del admin.
 * @returns {Promise<number>} tarjetas borradas
 */
export async function borrarClientesDeTienda(negocio) {
  const vivas = await listClientes(negocio.slug);
  if (!vivas.length) return 0;
  for (const c of vivas) await marcarBorrado(c.serial);
  await refrescarPasesApple(negocio);
  const anuladas = (await Promise.all(vivas.map((c) => getCliente(c.serial)))).filter(Boolean);
  await tiendaEnGoogle(negocio, { clientes: anuladas });
  return vivas.length;
}

const CAMPANAS_MIRADAS = 1000;
const MOVIMIENTOS_MIRADOS = 10_000;

const enEuros = (centimos) => (centimos || 0) / 100;

/** Lo que lleva en la tarjeta, dicho para él: sus cartillas, su cupón o lo de su tipo (lib/tipos). */
function saldoDe(cliente, negocio) {
  if (conPrograma(negocio)) {
    const ctx = contexto(negocio), debe = debeDePrograma(cliente, negocio, ctx);
    return {
      tarjeta: TIPOS[negocio.tipo].nombre,
      comoVa: crmDePrograma(cliente, negocio, ctx).frase,
      ...(TIPOS[negocio.tipo].dinero ? { saldoEnEuros: enEuros(debe.centimos) } : {}),
      detalle: estadoDePrograma(cliente, negocio, ctx),
    };
  }
  if (negocio?.tipo === "descuento") return { cupon: (cliente.premios || 0) > 0 ? "usado" : "sin usar" };
  return {
    cartillas: negocio ? cartillasDe(cliente, negocio).map((c) => ({ cartilla: c.nombre, puntos: c.sellos, de: c.meta, guardados: c.guardados })) : [],
    premiosGuardados: totalGuardados(cliente),
    premiosCanjeados: cliente.premios || 0,
  };
}

/** Lo que lleva de tipos que la tienda tuvo antes: sigue guardado (cambiar de tipo no lo borra), así que es suyo. */
function deAntes(cliente, negocio) {
  const { _i: _toques, [negocio?.tipo]: _elDeAhora, ...otros } = cliente.programa || {};
  return Object.keys(otros).length ? { deTiposAnteriores: otros } : {};
}

/**
 * Todo lo que guardamos de un cliente, para dárselo (arts. 15 y 20): su tarjeta,
 * su historial entero, los movimientos de su saldo, los avisos que recibió y por qué
 * canales la tiene. Nunca tokens: ni el del pase ni los de los teléfonos.
 */
export async function datosDeCliente(cliente, negocio) {
  const [eventos, campanas, canales, movimientos, invitacion, amigos] = await Promise.all([
    listEventos(cliente.serial, 10000),
    listCampanas(cliente.negocio, { limite: CAMPANAS_MIRADAS }),
    canalesDeTarjeta(cliente.serial),
    movimientosDeCliente(cliente.serial, { limite: MOVIMIENTOS_MIRADOS }),
    getAmigo(cliente.serial),
    amigosPremiados(cliente.serial),
  ]);
  return {
    generado: new Date().toISOString(),
    tienda: negocio ? { nombre: negocio.nombre, identificador: negocio.slug } : { identificador: cliente.negocio },
    tarjeta: {
      codigo: cliente.codigo,
      identificador: cliente.serial,
      nombre: cliente.nombre,
      notaDeLaTienda: cliente.nota,
      saldo: saldoDe(cliente, negocio),
      ...deAntes(cliente, negocio),
      alta: cliente.creado,
      llegoPor: cliente.origen,
      visitas: cliente.visitas,
      ultimaVisita: cliente.ultima_visita,
      enElTelefonoDesde: cliente.instalado,
      quitadaDelTelefono: cliente.desinstalado,
      mensajeEnLaTarjeta: cliente.mensaje,
      recibePromos: !cliente.promos_no,
      sinPromosDesde: cliente.promos_no,
      avisoDePrivacidadAlDarseDeAlta: cliente.aviso_version,
    },
    canales,
    historial: eventos.map((e) => ({ cuando: e.ts, que: e.tipo, detalle: e.mensaje, quien: e.actor ?? null })),
    // «Invita a un amigo» (lib/amigos.js). Que le invitaron y cuántos trajo, nunca quiénes: es dato de otro.
    ...(invitacion || amigos ? {
      invitaciones: {
        vinoInvitadoPorOtroCliente: Boolean(invitacion),
        ...(invitacion ? { tarjetaSacadaConLaInvitacion: invitacion.creado, primeraVisitaContada: invitacion.contado } : {}),
        amigosQueHanVenidoConLaSuya: amigos,
      },
    } : {}),
    // El libro del dinero y los usos (saldo, bonos, tarjetas regalo), si alguna vez llevó.
    ...(movimientos.length ? {
      movimientosDelSaldo: movimientos.map((m) => ({
        cuando: m.ts, que: CONCEPTOS[m.concepto] || m.concepto, enEuros: enEuros(m.centimos),
        pagadoEnEuros: enEuros(m.cobrado), usos: m.unidades,
      })),
    } : {}),
    avisosRecibidos: campanas
      .filter((c) => (c.seriales || []).includes(cliente.serial))
      .map((c) => ({ cuando: c.creado, texto: c.texto, automatico: String(c.grupo).startsWith("auto:") })),
    // El grupo de comparación (lib/comparacion.js): avisos que le tocaban y se le
    // dejaron sin mandar, al azar, para medir si los avisos sirven. Solo si hubo.
    ...(campanas.some((c) => (c.excluidos || []).includes(cliente.serial)) ? {
      avisosNoEnviadosParaComparar: campanas
        .filter((c) => (c.excluidos || []).includes(cliente.serial))
        .map((c) => ({ cuando: c.creado, texto: c.texto, automatico: String(c.grupo).startsWith("auto:") })),
    } : {}),
  };
}

/** Nombre del fichero de la descarga: sin el nombre de la persona, solo el código. */
export const ficheroDeDatos = (cliente) => `datos-tarjeta-${cliente.codigo || "cliente"}.json`;
