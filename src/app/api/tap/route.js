import { NextResponse } from "next/server";
import { emitirPase, TiendaLlena } from "@/lib/wallet";
import { TEXTO_LLENA } from "@/lib/planes";
import { getCliente, getNegocio, guardarNombre } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { hayApple } from "@/lib/apple/config";
import { destinoDelTap } from "@/lib/googlewallet";
import { esSlug } from "@/lib/negocios";
import { plataformaDe } from "@/lib/plataforma";
import { rutaListo } from "@/lib/todoListo";
import { cookieDeTarjeta, serialRecordado, opcionesCookieTarjeta } from "@/lib/recordar";
import { nombreDeCliente } from "@/lib/validacion";
import { jsonError, errorInterno } from "@/lib/http";
import { usoExcedido, ipDe } from "@/lib/limitador";
import { tipoDe, vistaDePrograma } from "@/lib/tipos/motor";
import { apuntarInvitacion, quienInvita } from "@/lib/amigosServidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// En iPhone, el .pkpass NO va en esta misma respuesta: se redirige a
// /p/<serial>/listo, que lo abre y, cuando sale la Cartera, dice «Todo listo»
// (lib/todoListo.js): a pelo, al cerrarla quedaba una pestaña en blanco. Y así
// la cookie que recuerda la tarjeta viaja en una redirección normal, que Safari
// guarda siempre, y no en la descarga que se queda el Wallet (si esa cookie se
// pierde, el siguiente escaneo da otra tarjeta).
const descargaPkpass = (serial, request) => NextResponse.redirect(new URL(rutaListo(serial), request.url), 302);

// La tarjeta que este teléfono ya tiene en la tienda, o null. Si la recordada
// se fusionó en otra (ver lib/unaTarjeta.js), la buena es esa.
async function tarjetaRecordada(request, slug) {
  const serial = serialRecordado(request.cookies.get(cookieDeTarjeta(slug))?.value);
  const suya = serial ? await clienteVigente(getCliente, serial) : null;
  return suya?.negocio === slug ? suya : null;
}

/**
 * ¿Es una tarjeta que ya tiene lo suyo, de las que van sueltas (`suelta` en lib/tipos: una
 * tarjeta regalo)? Cada una es una cosa, como un billete: quien compra la segunda escanea el
 * mismo QR y tiene que salir otra, no la que regaló en Navidad. Mientras siga sin cargar es la
 * misma, para que dos toques seguidos no dejen dos. Solo lee la tienda si la tarjeta lleva algo
 * de un tipo nuevo: a las de puntos, el tap de siempre no les cuesta ni una consulta más.
 */
async function tocaOtra(suya, slug, leida = null) {
  if (!suya?.programa) return false;
  const negocio = leida || await getNegocio(slug);
  return Boolean(tipoDe(negocio)?.suelta) && vistaDePrograma(suya, negocio).estado !== "nueva";
}

const recordar = (respuesta, slug, serial, url) => {
  respuesta.cookies.set(cookieDeTarjeta(slug), serial, opcionesCookieTarjeta(url.protocol === "https:"));
  return respuesta;
};

// El "tap NFC" de un negocio. El tag y el QR del mostrador guardan /api/tap?b=<slug>.
//
// Si este teléfono YA tiene tarjeta de la tienda (cookie), se le devuelve la
// suya: tocar el tag dos veces no parte los sellos en dos cartillas, y en
// Android el tag es la forma natural de volver a abrir la tarjeta.
//   iPhone + pase real -> el .pkpass, desde /p/<serial>/listo (iOS lo reconoce
//   por el serial y lo actualiza en vez de duplicarlo). Android + Google Wallet
//   -> a guardarla ahí.
//   Resto -> la tarjeta web (/p/<serial>).
//
// Si no, depende de la tienda (`pedirNombre`, lo cambia el manager en Tienda):
//   - Sin pedirlo (lo de partida): se crea la tarjeta aquí mismo y va directa a
//     la Wallet, como la suya. Un paso menos en el mostrador.
//   - Pidiéndolo: a la página de la tienda, que pide el nombre y luego ofrece la
//     Wallet (el POST de abajo). Así quien escanea y se va no deja un cliente vacío.
// `?nuevo=1` pide otra aunque ya tenga una (para probar desde el mostrador). Con las tarjetas
// que van sueltas pasa solo cuando la que tiene ya está cargada (tocaOtra).
export async function GET(request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("b");
  if (!esSlug(slug)) return jsonError("Falta o no existe ?b=<negocio>", 400);
  let nuevo = url.searchParams.get("nuevo") === "1";

  try {
    let suya = nuevo ? null : await tarjetaRecordada(request, slug);
    if (await tocaOtra(suya, slug)) {
      suya = null;
      nuevo = true; // que la página de la tienda, si pide el nombre, no le enseñe la de antes
    }
    if (!suya) {
      const negocio = await getNegocio(slug);
      if (!negocio || negocio.pedirNombre) {
        return NextResponse.redirect(new URL(`/${slug}${nuevo ? "?nuevo=1" : ""}`, request.url), 302);
      }
      if (await usoExcedido("tap", ipDe(request))) {
        return jsonError("Demasiadas tarjetas desde esta conexión. Prueba en unos minutos.", 429);
      }
      suya = (await emitirPase(slug, { origen: "tap", tienda: negocio })).cliente;
    }

    const plataforma = plataformaDe(request.headers.get("user-agent"));
    const respuesta = plataforma === "ios" && hayApple()
      ? descargaPkpass(suya.serial, request)
      // Al destino en el MISMO dominio por el que entró: un deploy de prueba no
      // debe mandar al cliente a producción.
      : NextResponse.redirect(new URL(destinoDelTap(plataforma, suya.serial), request.url), 302);
    return recordar(respuesta, slug, suya.serial, url);
  } catch (e) {
    // Sin tarjetas libres en su plan (lib/planes.js): a la página de la tienda,
    // que se lo dice con sus colores y le deja apuntarse en la lista de espera.
    if (e instanceof TiendaLlena) return NextResponse.redirect(new URL(`/${slug}`, request.url), 302);
    return errorInterno("tap", e);
  }
}

// POST /api/tap?b=<slug>[&nuevo=1][&amigo=<llave>]  { nombre } -> crea la tarjeta con ese nombre.
// Sin nombre solo si la tienda no lo pide (el botón de su página, sin campo). `amigo`: viene del
// enlace de un cliente (lib/amigosServidor.js). Solo cuenta si este móvil no tenía ya tarjeta de la
// tienda; con cualquier otra cosa rara, la tarjeta sale igual y sin promesa.
//
// Lo manda el formulario de la página de la tienda: con JavaScript va en JSON y
// responde `{ ir }`; sin él (el cliente escribió antes de que cargara) es un
// formulario normal y responde con una redirección a `ir`. En los dos casos
// `ir` es la página de la tienda, que ya ve la cookie y ofrece la Wallet.
export async function POST(request) {
  const url = new URL(request.url);
  const slug = url.searchParams.get("b");
  if (!esSlug(slug)) return jsonError("Falta o no existe ?b=<negocio>", 400);
  // Solo desde nuestra propia página: otra web no puede sacar tarjetas en el
  // navegador de quien la visita (con ?nuevo=1 le cambiaría la suya por otra).
  if (request.headers.get("sec-fetch-site") === "cross-site") return jsonError("No permitido", 403);

  const nuevo = url.searchParams.get("nuevo") === "1";
  const amigo = url.searchParams.get("amigo");
  const pagina = `/${slug}${nuevo ? "?nuevo=1" : amigo ? `?amigo=${encodeURIComponent(amigo)}` : ""}`;
  const esJson = (request.headers.get("content-type") || "").includes("application/json");
  const datos = esJson ? await request.json().catch(() => null) : await request.formData().then(Object.fromEntries, () => null);
  const nombre = nombreDeCliente(datos?.nombre);

  try {
    const negocio = await getNegocio(slug);
    if (!negocio) return jsonError("Esta tienda no existe", 404);
    if (!nombre && negocio.pedirNombre) {
      return esJson ? jsonError("Escribe tu nombre", 400) : NextResponse.redirect(new URL(pagina, request.url), 303);
    }
    let cliente = nuevo ? null : await tarjetaRecordada(request, slug);
    if (await tocaOtra(cliente, slug, negocio)) cliente = null;
    const ir = `/${slug}`;
    if (cliente) {
      // Ya tenía (otra pestaña, o volvió atrás y lo envió de nuevo): la misma, no otra.
      if (nombre && !cliente.nombre) await guardarNombre(cliente.serial, nombre);
    } else {
      if (await usoExcedido("tap", ipDe(request))) {
        return jsonError("Demasiadas tarjetas desde esta conexión. Prueba en unos minutos.", 429);
      }
      const yaTenia = serialRecordado(request.cookies.get(cookieDeTarjeta(slug))?.value);
      const quien = amigo && !yaTenia ? await quienInvita(amigo, negocio) : null;
      const r = await emitirPase(slug, { origen: quien ? "amigo" : "tap", nombre, tienda: negocio });
      cliente = r.cliente;
      if (quien) await apuntarInvitacion(cliente, quien, negocio);
    }

    const respuesta = esJson ? NextResponse.json({ ok: true, ir }) : NextResponse.redirect(new URL(ir, request.url), 303);
    return recordar(respuesta, slug, cliente.serial, url);
  } catch (e) {
    if (e instanceof TiendaLlena) {
      return esJson
        ? NextResponse.json({ error: TEXTO_LLENA, lleno: true }, { status: 409 })
        : NextResponse.redirect(new URL(`/${slug}`, request.url), 303);
    }
    return errorInterno("tap POST", e);
  }
}
