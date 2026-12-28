import { NextResponse } from "next/server";
import { getCliente, saveCliente, guardarPrograma, getNegocio, addEvento, ultimoEvento, registrarVisita, clientePublico } from "@/lib/store";
import { TIPOS_VISITA } from "@/lib/crm";
import { TIPOS_SELLO } from "@/lib/actividad";
import { contarPrimeraVisita } from "@/lib/amigosServidor";
import { ACCIONES, accionPermitida } from "@/lib/acciones";
import { notificarCliente } from "@/lib/wallet";
import { hayQueElegir, plantillaDeCaja } from "@/lib/plantilla";
import { quienDeRequest, ponerCookiesQuien } from "@/lib/quien";
import { jsonError, errorInterno, exigirNegocio } from "@/lib/http";
import { todas } from "@/lib/aLaVez";
import { EVENTOS_DE_TIPOS, accionesDePrograma, aplicarPrograma, conPrograma, eventoDe, pidePin } from "@/lib/tipos/motor";
import { pinCorrecto } from "@/lib/pinTarjeta";
import { LIMITES, anotarFalloPin, ipDe, limiteEnMemoria, pinBloqueado } from "@/lib/limitador";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// La caja ejecuta una acción sobre un cliente. El negocio se deduce del cliente y
// la sesión tiene que ser de ESE negocio.
// POST /api/accion  body: { serial, accion }
// En los tipos de tarjeta nuevos (lib/tipos), además: `valor` (el importe en céntimos, o lo
// elegido), `idem` (el identificador del toque: repetir la petición no cobra dos veces) y
// `pin` (el de la tarjeta, si la acción lo pide).
export async function POST(request) {
  try {
    const { serial, accion, valor = null, idem = null, pin = null } = (await request.json().catch(() => null)) || {};
    if (typeof serial !== "string" || typeof accion !== "string") return jsonError("Falta serial o accion", 400);

    const def = Object.hasOwn(ACCIONES, accion) ? ACCIONES[accion] : null;
    if (!def && !EVENTOS_DE_TIPOS.some((t) => t.endsWith(`.${accion}`))) return jsonError(`Acción desconocida: ${accion}`, 400);

    const cliente = await getCliente(serial);
    if (!cliente) return jsonError("Cliente no encontrado", 404);
    // Sus sellos ya viven en la tarjeta nueva (lib/unaTarjeta.js): sellar aquí se perdería.
    if (cliente.fusionado_en) return jsonError("Esta tarjeta se pasó a una nueva. Vuelve a escanear al cliente.", 409);
    if (cliente.borrado_en) return jsonError("Esta tarjeta se borró a petición del cliente. Puede sacar otra.", 410);

    // El permiso y la tienda, a la vez: son dos viajes a la base y ninguno espera nada del otro.
    const leida = getNegocio(cliente.negocio);
    const [{ sesion, respuesta }, negocio] = await todas([exigirNegocio(request, cliente.negocio, "caja", { leida }), leida]);
    if (respuesta) return respuesta;
    if (!negocio) return jsonError("Negocio no encontrado", 404);
    const esPrograma = conPrograma(negocio);
    if (!esPrograma && !accionPermitida(negocio, accion)) return jsonError("Esa acción no está activada por el manager", 403);

    // Quién atiende desde este móvil (lib/quien.js): la cookie firmada con su PIN. Con
    // gente dada de alta, la caja tiene que haberse identificado (y no hace más de
    // HORAS_PIN); la pantalla lo pide con `elegir`. El dueño, con su cuenta, no: queda
    // como actor "manager". Con la plantilla apagada en la tienda, nadie: sello sin nombre.
    const plantilla = plantillaDeCaja(negocio);
    const quien = await quienDeRequest(request, negocio.slug, plantilla);
    if (hayQueElegir(sesion, plantilla) && !quien) {
      return NextResponse.json({ ok: false, elegir: true, mensaje: "Antes de sumar, di quién atiende en este móvil." }, { status: 428 });
    }
    const empleado = sesion.rol === "caja" ? quien?.id ?? null : null;

    if (esPrograma) {
      const r = await moverPrograma(request, { cliente, negocio, accion, valor, idem, pin, sesion, empleado });
      if (quien) await ponerCookiesQuien(r, negocio.slug, quien);
      return r;
    }

    const r = def.aplicar(cliente, negocio);
    if (r.ok === false) return NextResponse.json({ ok: false, mensaje: r.mensaje, cliente: clientePublico(cliente) });

    // Guardado optimista: si otra caja tocó a este cliente entre la lectura y ahora
    // (dos canjes a la vez), no se aplica y se pide repetir con el estado nuevo.
    const guardado = await saveCliente(r.cliente, { esperado: cliente });
    if (!guardado) {
      return NextResponse.json(
        { ok: false, mensaje: "Otra caja acaba de actualizar a este cliente. Vuelve a intentarlo.", cliente: clientePublico(await getCliente(serial)) },
        { status: 409 },
      );
    }
    // El historial y la visita, a la vez. El aviso NO: el iPhone baja el pase en cuanto le llega, y es
    // la visita la que quita el «PARA TI» de su tarjeta. El punto ya está guardado: si esto falla no
    // se contesta con un error, que la caja lo sumaría otra vez.
    const [, visita] = await todas([
      r.evento && sigue("el historial", () => addEvento(serial, accion, r.evento, { negocio: cliente.negocio, actor: sesion.rol, empleado })),
      // El cliente estuvo aquí: cuenta como visita. Una corrección, no (ver crm.js).
      TIPOS_VISITA.includes(accion) && sigue("la visita", () => registrarVisita(serial)),
    ]);
    // Su primer punto y vino invitado: unos más para él y para su amigo (lib/amigos.js).
    const suya = (!cliente.visitas && TIPOS_SELLO.includes(accion) && await contarPrimeraVisita(r.cliente, negocio)) || r.cliente;
    // La visita ya le ha quitado el mensaje: que a Google no se le vuelva a mandar. Y ya ha venido: su
    // tarjeta de Google, que se escribe con esto, puede llevar «Invita a un amigo».
    const queda = visita ? { ...suya, mensaje: null, visitas: cliente.visitas || 1 } : suya;
    // Con el estado de antes se sabe qué pasó (un sello, un canje) y si Android debe sonar.
    const aviso = await notificarCliente(queda, negocio, { antes: cliente });

    const res = NextResponse.json({ ok: true, mensaje: r.mensaje, cliente: clientePublico(queda), aviso });
    // Usar la caja renueva la cookie de quién atiende: con cola no se pide el PIN.
    if (quien) await ponerCookiesQuien(res, negocio.slug, quien);
    return res;
  } catch (e) {
    return errorInterno("accion", e);
  }
}

/** Lo que va después de guardar: si falla queda en el log, y lo guardado sigue siendo un sí. */
async function sigue(que, tarea) {
  try { return await tarea(); } catch (e) { console.error(`[accion] guardado, pero falló ${que}:`, e); return null; }
}

/**
 * Lo mismo para un tipo de tarjeta nuevo (lib/tipos): el tipo dice qué pasa y el estado se
 * guarda junto con su línea en el libro de dinero, o ninguno de los dos.
 *
 * Aquí hay dinero, así que la respuesta tiene que ser verdad: `ok:false` con la tarjeta es «no
 * se ha guardado», y un 5xx es «no se sabe» (la caja reintenta con el mismo `idem`). Por eso lo
 * que va DESPUÉS de guardar (historial, visita, avisos) no puede convertir un cobro hecho en error.
 */
async function moverPrograma(request, { cliente, negocio, accion, valor, idem, pin, sesion, empleado }) {
  const { serial } = cliente;
  const mal = (mensaje, status = 200, mas = {}) => NextResponse.json({ ok: false, mensaje, ...mas, cliente: clientePublico(cliente) }, { status });
  if (idem !== null && !(typeof idem === "string" && /^[\w-]{8,64}$/.test(idem))) return jsonError("idem no válido", 400);

  const a = accionesDePrograma(cliente, negocio).find((x) => x.clave === accion);
  if (a?.soloDueno && sesion.rol === "caja") return mal("Esto lo hace el dueño desde su cuenta.", 403);

  const r = aplicarPrograma(cliente, negocio, accion, { valor, idem });
  if (r.ok === false) return mal(r.mensaje);
  if (r.repetido) return yaEstaba(cliente, eventoDe(negocio.tipo, accion));

  // Lo que no se teclea no decide nada: sin casilla, el PIN se mira sin el valor que llegue.
  if (pidePin(cliente, negocio, accion, a?.entrada ? valor : null)) {
    if (pin === null || pin === "") return mal("Pídele el PIN de su tarjeta: está en la información (ⓘ).", 422, { pin: true });
    // Mismo límite que el PIN de la plantilla: diez mil combinaciones se prueban en nada. El de
    // memoria cuenta ANTES de mirar: cien a la vez pasarían todas antes de apuntarse el primer fallo.
    const quien = `tarjeta-${serial}`, ip = ipDe(request);
    if (limiteEnMemoria(`pin:${serial}`, LIMITES.pinPersona) || await pinBloqueado(negocio.slug, quien, ip)) {
      return mal("Demasiados intentos con el PIN. Espera 15 minutos.", 429, { pin: true, bloqueado: true });
    }
    if (!pinCorrecto(cliente, pin)) {
      await anotarFalloPin(negocio.slug, quien, ip);
      return mal("Ese no es el PIN de esta tarjeta.", 422, { pin: true });
    }
  }

  const movimientos = r.movimientos.map((m) => ({ ...m, tipo: negocio.tipo, actor: sesion.rol, empleado }));
  if (!(await guardarPrograma(r.cliente, { revision: cliente.programa_v, movimientos }))) {
    const ahora = await getCliente(serial);
    // El mismo toque dos veces A LA VEZ (el reintento llegó con el primero aún en marcha): el que
    // pierde no es «otra caja». Decirle que lo repita sería cobrar dos veces.
    if (idem && ahora?.programa?._i?.includes(idem)) return yaEstaba(ahora, r.tipoEvento);
    return NextResponse.json(
      { ok: false, mensaje: "Otra caja acaba de actualizar a este cliente. Vuelve a intentarlo.", cliente: clientePublico(ahora) },
      { status: 409 },
    );
  }

  await Promise.all([
    r.evento && sigue("el historial", () => addEvento(serial, r.tipoEvento, r.evento, { negocio: cliente.negocio, actor: sesion.rol, empleado })),
    r.visita && sigue("la visita", () => registrarVisita(serial)),
  ]);
  // La visita ya le ha quitado el mensaje de su tarjeta: que a Google no se le vuelva a mandar.
  const queda = r.visita ? { ...r.cliente, mensaje: null } : r.cliente;
  // Una corrección pone la tarjeta al día sin `antes`: en Android no suena.
  const aviso = await sigue("el aviso", () => notificarCliente(queda, negocio, { antes: a?.papel === "correccion" ? null : cliente }));
  return NextResponse.json({ ok: true, mensaje: r.mensaje, cliente: clientePublico(queda), aviso });
}

/** El toque repetido: no se hace nada, y se dice QUÉ se hizo la primera vez (a la caja no le llegó). */
async function yaEstaba(cliente, tipoEvento) {
  const ev = await ultimoEvento(cliente.serial, [tipoEvento]).catch(() => null);
  return NextResponse.json({ ok: true, repetido: true, mensaje: `Ya estaba apuntado.${ev ? ` ${ev.mensaje}` : ""}`, cliente: clientePublico(cliente), aviso: null });
}
