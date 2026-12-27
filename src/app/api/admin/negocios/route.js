import { leerCorreoDueno } from "@/lib/correosDuenoDatos";
import { primerosPasosNuevos } from "@/lib/primerosPasos";
import { NextResponse } from "next/server";
import {
  listNegocios, getNegocio, crearNegocio, saveNegocio, archivarNegocio, borrarNegocio, listClientes, registrarBorrado,
} from "@/lib/store";
import { esSlug, ESTILOS, temaPorDefecto } from "@/lib/negocios";
import { ACCIONES } from "@/lib/acciones";
import { datosNegocioNuevo, patchNegocioAdmin, notaDeCampo } from "@/lib/validacion";
import { notificarNegocio } from "@/lib/wallet";
import { nuevaClave, ROLES_TIENDA, slugChocaConLogin } from "@/lib/accesos";
import { auditar } from "@/lib/auditoria";
import { borrarClientesDeTienda } from "@/lib/derechos";
import { normalizarLegal } from "@/lib/legal";
import { normalizarComparacion } from "@/lib/comparacion";
import { prepararPropios } from "@/lib/propiosServidor";
import { jsonError, errorInterno, exigirAdmin } from "@/lib/http";
import { IDS_PLAN } from "@/lib/planes";
import { atenderEspera } from "@/lib/listaDeEspera";
import { listo } from "@/lib/catalogoStripe";
import { leerVinculo } from "@/lib/vinculoStripe";
import { cortarSuscripcion } from "@/lib/facturacion";
import { resumenDeTienda } from "@/lib/importanciaTiendas";
import { posterValido } from "@/lib/poster/catalogo";
import { esTipo, tipoDe } from "@/lib/tipos/motor";
import { conEspeciales, conTiposNuevos, tiposNuevosActivos } from "@/lib/tipos/disponibles";
import { avisosDelCambio, avisoDelBorrado, patchDeTipo } from "./cambioDeTipo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// API DEL ADMIN DE LA PLATAFORMA
// ----------------------------------------------------------------------------
// Crear, editar, archivar y borrar negocios. El middleware ya ha comprobado que
// la sesión es de admin (acceso.js -> tipo "admin"); cada handler lo vuelve a
// mirar (exigirAdmin) por si una ruta se le escapa, y luego mira que los datos
// tengan sentido.
//
//   GET    ?archivados=1        lista (activos, o los archivados)
//   POST                        crea un negocio
//   PUT                         edita uno; con `nota` guarda un comentario de campo; con
//                               `tipo` (y nada más) le cambia el tipo de tarjeta
//   DELETE ?slug=&modo=         archivar (por defecto), borrar para siempre o
//                               vaciar (borrar todas sus tarjetas; la tienda sigue). Con
//                               algo pagado sin gastar, 409 hasta que llegue `perder=1`
// ============================================================================

// Lo que el admin enciende o apaga para una tienda (app/admin/InterruptorTienda.js).
// Ninguno sale en el pase: se guardan solos, sin mover ningún teléfono, y
// apagarlos no borra nada.
//   plantillaActiva  quién atiende la caja y su PIN (lib/plantilla.js): la lista se queda
// (`avisosAvanzados` ya no: desde el 18-12-2026 los avisos que salen solos los
// enciende la tienda, meta a meta, y su plan dice si puede. Lo guardado se queda.)
const INTERRUPTORES = ["plantillaActiva"];

// `tarjetaDueno` lleva el token del pase del dueño: no sale del servidor ni al admin
// (ninguna pantalla del admin lo usa; se enciende y se baja desde Ajustes del dueño).
const sinTarjetaDueno = ({ tarjetaDueno: _tarjetaDueno, ...resto }) => resto;

// Cuántos clientes tiene cada negocio (el admin necesita saberlo antes de borrar) y, de
// los mismos clientes, cómo va: lo que ordena y filtra la lista (lib/importanciaTiendas.js).
// Solo cuentas y fechas: ningún nombre sale de aquí.
async function conClientes(negocios) {
  const ahora = Date.now();
  return Promise.all(
    negocios.map(async (n) => {
      const clientes = await listClientes(n.slug);
      return { ...sinTarjetaDueno(n), clientes: clientes.length, ...resumenDeTienda(clientes, ahora) };
    }),
  );
}

export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const archivados = new URL(request.url).searchParams.get("archivados") === "1";
    const todos = await listNegocios({ incluirArchivados: true });
    // En la cabecera, si se pueden elegir los tipos de tarjeta nuevos (lib/tipos/disponibles.js):
    // lo sabe el servidor, y la respuesta es la lista de tiendas.
    return NextResponse.json(await conClientes(todos.filter((n) => n.archivado === archivados)), {
      headers: { "x-tipos-nuevos": tiposNuevosActivos() ? "1" : "0" },
    });
  } catch (e) {
    return errorInterno("admin negocios GET", e);
  }
}

export async function POST(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const body = await request.json().catch(() => ({}));
    const r = datosNegocioNuevo(body, { esSlug, ESTILOS, temaPorDefecto, tiposNuevos: tiposNuevosActivos() });
    if (r.error) return jsonError(r.error, 400);
    // Sus usuarios de siempre (`pan`, `pan-caja`) no pueden ser el que eligió la caja de otra.
    if (await slugChocaConLogin(r.datos.slug)) return jsonError("Ese identificador ya lo usa alguien para entrar. Elige otro.", 409);

    // Con primeros pasos, como las del alta: al aceptar la invitación el dueño entra en
    // ellos (lib/primerosPasos.js). Guían, no bloquean: su QR funciona desde ya.
    const creado = await crearNegocio(r.datos, { primerosPasos: primerosPasosNuevos(), ...(r.programas ? { programas: r.programas } : {}) });
    if (creado.error) return jsonError(creado.error, 409);
    // Las contraseñas nacen con la tienda y se enseñan UNA vez: nadie tiene que
    // tocar Vercel para que pueda entrar. Si fallan, la tienda ya existe y se
    // generan después desde su ficha.
    let accesos = null;
    try {
      accesos = await Promise.all(ROLES_TIENDA.map((rol) => nuevaClave(creado.negocio.slug, rol)));
    } catch (e) {
      console.error(`[admin] tienda ${creado.negocio.slug} creada sin contraseñas:`, e);
    }
    return NextResponse.json({ ...sinTarjetaDueno(creado.negocio), accesos }, { status: 201 });
  } catch (e) {
    return errorInterno("admin negocios POST", e);
  }
}

export async function PUT(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const body = await request.json().catch(() => ({}));
    const slug = body?.slug;
    if (!esSlug(slug)) return jsonError("Falta el negocio", 400);
    const actual = await getNegocio(slug, { incluirArchivados: true });
    if (!actual) return jsonError("Ese negocio no existe", 404);

    // Nota sobre un campo del pase ("esto debería ser X"): se mezcla con las que ya había.
    if (body.nota) {
      const n = notaDeCampo(body.nota);
      if (n.error) return jsonError(n.error, 400);
      const notas = { ...actual.notas };
      if (n.texto) notas[n.clave] = n.texto;
      else delete notas[n.clave];
      return NextResponse.json(sinTarjetaDueno(await saveNegocio(slug, { notas })));
    }

    // Los datos legales (razón social, NIF…) no salen en el pase: se guardan solos,
    // sin mover ningún teléfono.
    if ("legal" in body && Object.keys(body).every((k) => k === "slug" || k === "legal")) {
      const legal = normalizarLegal(body.legal);
      const guardado = await saveNegocio(slug, { legal });
      await auditar(sesion, slug, "config", "legal");
      return NextResponse.json(sinTarjetaDueno(guardado));
    }

    // A dónde van los correos al dueño si no entra con un correo (lib/correosDueno.js).
    // Vacío lo quita: vuelven a ir al de su login.
    if ("correoDueno" in body && Object.keys(body).every((k) => k === "slug" || k === "correoDueno")) {
      const correoDueno = leerCorreoDueno(body.correoDueno);
      if (String(body.correoDueno ?? "").trim() && !correoDueno) return jsonError("Ese correo no es válido", 400);
      const guardado = await saveNegocio(slug, { correoDueno });
      await auditar(sesion, slug, "config", "correo del dueño");
      return NextResponse.json(sinTarjetaDueno(guardado));
    }

    // Su plan (lib/planes.js), solo. Sí se ve en el pase (la promo, el «Abierto
    // hasta…» y el aviso al pasar cerca van según el plan): se ponen al día en
    // silencio, como al guardar algo de la tarjeta.
    if ("plan" in body && Object.keys(body).every((k) => k === "slug" || k === "plan")) {
      if (!IDS_PLAN.includes(body.plan)) return jsonError("Ese plan no existe", 400);
      if (listo() && (await leerVinculo("tienda", slug))?.suscripcion) {
        return jsonError("Esta suscripción se gestiona desde Stripe.", 409);
      }
      const guardado = await saveNegocio(slug, { plan: body.plan });
      await auditar(sesion, slug, "config", `plan=${body.plan}`);
      const aviso = await notificarNegocio(guardado, { cartilla: true });
      // Si pasa a un plan sin límite (Básico o Pro), a los primeros de su lista de espera les llega el correo ya,
      // sin esperar al reloj, que manda el resto (lib/listaDeEspera.js). Nunca lanza.
      const espera = await atenderEspera(guardado, { max: 10 });
      return NextResponse.json({ ...sinTarjetaDueno(guardado), aviso, espera });
    }

    // Semanas o meses de regalo (lib/planes.js, cortesiaVigente): mandan sobre su plan
    // hasta la fecha, pague o no en Stripe. Por eso no mira la suscripción, a propósito.
    if ("cortesia" in body && Object.keys(body).every((k) => k === "slug" || k === "cortesia")) {
      const c = body.cortesia;
      let cortesia = null;
      if (c !== null) {
        const hasta = Date.parse(c?.hasta);
        if (!["basico", "pro"].includes(c?.plan)) return jsonError("El regalo es de Básico o de Pro", 400);
        if (!(hasta > Date.now()) || hasta > Date.now() + 2 * 365 * 86400000) return jsonError("La fecha del regalo no vale", 400);
        cortesia = { plan: c.plan, hasta: new Date(hasta).toISOString() };
      }
      const guardado = await saveNegocio(slug, { cortesia });
      await auditar(sesion, slug, "config", cortesia ? `regalo=${cortesia.plan} hasta ${cortesia.hasta.slice(0, 10)}` : "regalo quitado");
      const aviso = await notificarNegocio(guardado, { cartilla: true });
      const espera = await atenderEspera(guardado, { max: 10 });
      return NextResponse.json({ ...sinTarjetaDueno(guardado), aviso, espera });
    }

    // El grupo de comparación de los avisos (lib/comparacion.js): {activo, porcentaje}.
    // Solo el admin; no sale en el pase. Apagarlo no borra lo ya medido.
    if ("comparacion" in body && Object.keys(body).every((k) => k === "slug" || k === "comparacion")) {
      const comparacion = normalizarComparacion(body.comparacion);
      if (!comparacion) return jsonError("Falta {activo, porcentaje}", 400);
      const guardado = await saveNegocio(slug, { comparacion });
      await auditar(sesion, slug, "config", `comparacion=${comparacion.activo ? `${comparacion.porcentaje}%` : "apagada"}`);
      return NextResponse.json(sinTarjetaDueno(guardado));
    }

    // El tipo de tarjeta, solo (cambioDeTipo.js). Lo que lleva cada cliente se queda guardado,
    // pero deja de verse y de poder gastarse: si ha pagado algo por adelantado (saldo, un bono),
    // sin `confirmar` no se cambia y se dice a cuántos y cuánto.
    if ("tipo" in body && Object.keys(body).every((k) => ["slug", "tipo", "sector", "confirmar"].includes(k))) {
      const { tipo } = body;
      if (!esTipo(tipo)) return jsonError("Ese tipo de tarjeta no existe", 400);
      if (!conTiposNuevos(actual) || (tipoDe({ tipo }) && !tiposNuevosActivos())) return jsonError("Ese tipo de tarjeta aún no se puede elegir", 403);
      if (tipo === actual.tipo) return NextResponse.json(sinTarjetaDueno(actual));
      const avisos = avisosDelCambio(actual, tipo, await listClientes(slug));
      if (avisos.textos.length && body.confirmar !== true) {
        return NextResponse.json({ error: avisos.textos.join(" "), confirmar: true, debe: avisos.debe }, { status: 409 });
      }
      const guardado = await saveNegocio(slug, patchDeTipo(actual, tipo, { sector: body.sector }));
      await auditar(sesion, slug, "config", `tipo=${actual.tipo}→${tipo}`);
      const aviso = guardado.archivado ? null : await notificarNegocio(guardado, { cartilla: true });
      return NextResponse.json({ ...sinTarjetaDueno(guardado), aviso });
    }

    // Un interruptor del admin, solo: tampoco sale en el pase.
    const interruptor = INTERRUPTORES.find((k) => typeof body[k] === "boolean");
    if (interruptor && Object.keys(body).every((k) => k === "slug" || k === interruptor)) {
      const guardado = await saveNegocio(slug, { [interruptor]: body[interruptor] });
      await auditar(sesion, slug, "config", `${interruptor}=${body[interruptor]}`);
      return NextResponse.json(sinTarjetaDueno(guardado));
    }

    const r = patchNegocioAdmin(body, Object.keys(ACCIONES), {
      ESTILOS, temaPorDefecto, cartillasActuales: actual.cartillas, cartillasAparcadas: actual.cartillasAparcadas,
      tipo: actual.tipo, programa: actual.programa, posterValido,
    });
    if (r.error) return jsonError(r.error, 400);
    // La cartilla a pantalla completa va detrás de la misma llave que los tipos nuevos.
    if (r.patch.poster && !conEspeciales(actual)) return jsonError("Ese diseño aún no se puede elegir", 403);
    // Tampoco el admin le pone a una tienda lo de otra (lib/propiosServidor.js).
    const p = await prepararPropios(slug, r.patch, actual);
    if (p.error) return jsonError(p.error, 400);
    const nuevo = await saveNegocio(slug, p.patch);
    await auditar(sesion, slug, "config", Object.keys(p.patch).join(", "));

    // Si cambió algo que se ve en el pase, los teléfonos tienen que enterarse.
    const aviso = nuevo.archivado ? null : await notificarNegocio(nuevo, { cartilla: true });
    return NextResponse.json({ ...sinTarjetaDueno(nuevo), aviso });
  } catch (e) {
    return errorInterno("admin negocios PUT", e);
  }
}

export async function DELETE(request) {
  const { sesion, respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    const modo = searchParams.get("modo") || "archivar";
    if (!esSlug(slug)) return jsonError("Falta el negocio", 400);
    const negocio = await getNegocio(slug, { incluirArchivados: true });
    if (!negocio) return jsonError("Ese negocio no existe", 404);

    // Borrado definitivo y vaciar: hay que escribir el slug para confirmarlo. Lo primero: si no,
    // un identificador mal escrito cancelaba su suscripción en Stripe y luego no borraba nada.
    if ((modo === "borrar" || modo === "vaciar") && searchParams.get("confirmar") !== slug) {
      return jsonError("Para esto hay que escribir el identificador exacto", 400);
    }

    // Con saldo o usos pagados sin gastar, borrar sus tarjetas es quedarse con dinero de alguien:
    // como al cambiar el tipo, se dice a cuántos y cuánto y no se sigue sin un segundo sí. Va
    // antes que nada, también antes de tocar Stripe.
    if ((modo === "borrar" || modo === "vaciar") && searchParams.get("perder") !== "1") {
      const { debe, texto } = avisoDelBorrado(negocio, await listClientes(slug));
      if (texto) return NextResponse.json({ error: texto, confirmar: true, debe }, { status: 409 });
    }

    // Antes de archivar o borrar, que Stripe deje de cobrarle. Si no se puede, no se toca.
    if (modo === "archivar" || modo === "borrar") {
      try {
        const cortadas = await cortarSuscripcion(slug);
        if (cortadas.length) await auditar(sesion, slug, "config", `Stripe: ${cortadas.length} suscripción cancelada`);
      } catch (e) {
        console.error("[admin negocios] no se pudo cortar la suscripción", e.type, e.code);
        return jsonError("No se pudo cancelar su suscripción en Stripe. No se ha archivado ni borrado nada.", 502);
      }
    }
    if (modo === "archivar" || modo === "desarchivar") {
      const guardado = await archivarNegocio(slug, modo === "archivar");
      await auditar(sesion, slug, modo);
      return NextResponse.json({ ok: true, archivado: guardado.archivado });
    }

    // Como borrar a cada cliente: anuladas ya en los teléfonos, la fila cae mañana.
    if (modo === "vaciar") {
      const cuantos = await borrarClientesDeTienda(negocio);
      if (cuantos) await registrarBorrado({ negocio: slug, tipo: "cliente", motivo: "admin", rol: "admin", cuantos });
      await auditar(sesion, slug, "vaciar_tienda", `${cuantos} tarjetas`);
      return NextResponse.json({ ok: true, clientes: cuantos });
    }
    if (modo === "borrar") {
      const { borrados } = await borrarNegocio(slug);
      // La constancia del borrado (sin datos personales): es lo que pide el contrato.
      await registrarBorrado({ negocio: slug, tipo: "tienda", motivo: "admin", rol: "admin", cuantos: borrados });
      await auditar(sesion, slug, "borrar_tienda", `${borrados} tarjetas`);
      return NextResponse.json({ ok: true, borrado: slug, clientes: borrados });
    }
    return jsonError("Modo no válido", 400);
  } catch (e) {
    return errorInterno("admin negocios DELETE", e);
  }
}
