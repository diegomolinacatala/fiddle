import { RESERVADOS } from "./negocios";

// ============================================================================
// REGLAS DE ACCESO POR RUTA (función pura, la usa el middleware)
// ----------------------------------------------------------------------------
// Devuelve qué exige una petición antes de llegar a la página / API:
//   { tipo: "publica" }                      -> pasa sin sesión
//   { tipo: "admin" }                        -> solo el admin de la plataforma
//   { tipo: "sesion" }                       -> cualquier sesión válida; el handler
//                                               comprueba el negocio (p.ej. el
//                                               negocio sale del cliente o del body)
//   { tipo: "negocio", slug, rol }           -> sesión de ESE negocio con ese rol
//
// Por defecto, cualquier /api desconocida exige sesión (falla cerrado).
// ============================================================================

// Públicas a propósito:
//   /  /login  /api/login  /api/logout     entrada
//   /home                                  la web de fiddle (precios y contacto)
//   /home/tarjeta                          «Diseña tu tarjeta», el probador de la web
//   /api/tap                               el cliente emite su pase (sin login)
//   /p/<serial>  /api/pase/<serial>        el cliente ve / descarga SU pase
//   /invita/<llave>                        el cliente comparte su enlace (lib/amigosServidor.js)
//   /p/<serial>/listo                      lo abre en iPhone y dice «Todo listo»
//   /api/wallet/...                        web service de Apple Wallet (se
//                                          autentica con el token del pase)
//   /api/dueno/v1/...                      web service de la tarjeta del dueño (lo
//                                          protege el token de su pase); el .pkpass,
//                                          la vista previa y la prueba son del manager,
//                                          salvo el .pkpass con la llave del QR (?t=)
//   /api/manifest  /api/negocios           manifest PWA y directorio
//   /api/tarjeta/<serial>                  la tarjeta web se pone al día sola
//   /p/<serial>/datos                      "Tu tarjeta y tus datos": promos, descargar
//   /api/tarjeta/<serial>/datos            y borrar. Sin login, pero con la llave del
//                                          pase o la cookie del tap (lib/gestion.js)
//   /api/push/<serial>                     el cliente activa los avisos en Android
//   /api/google/guardar/<serial>           "Añadir a Google Wallet"
//   /api/imagen/<tipo>                     iconos y banda: los descargan Google
//                                          Wallet y Android, sin sesión
//   /invitacion  /api/invitacion           el dueño de una tienda nueva elige sus
//                                          contraseñas (vale el token del enlace)
//   /api/interesados                       el último paso de «Diseña tu tarjeta»:
//                                          deja un contacto, con límite por IP
//   /recuperar  /api/recuperar             «He olvidado mi contraseña»: un código al
//                                          correo del dueño (lib/codigos.js)
//   /alta  /api/alta                       una cafetería se da de alta sola, en
//                                          el plan Gratis (lib/alta.js), con límite
//   /api/espera                            el correo de quien quiere tarjeta de una
//                                          tienda llena (lib/listaDeEspera.js)
//   /conectar                              el dueño deja entrar a Claude en su tienda
//   /.well-known/oauth-…  /api/oauth/…     (lib/conector): dónde se pide permiso y los
//   /api/mcp                               tokens. /api/mcp pide el suyo en Authorization.
//                                          El «Permitir» (/api/oauth/permiso) sí es con sesión
//   /api/web                               la cuenta de visitas de la web de fiddle
//                                          (lib/analitica.js): sin datos personales
//   /api/abierto/<id>                      el píxel de un correo que mandamos a mano
//                                          (/admin → Correos); /api/ir/<id>, su enlace
//   /robots.txt  /sitemap.xml  /llms.txt   para buscadores y asistentes (app/robots.js…)
//   /indexnow.txt                          la llave de IndexNow (public/): con ella avisamos a
//                                          Bing de las páginas nuevas sin entrar en su panel
//   /api/cron/avisos                       el reloj de los avisos automáticos: no
//                                          hay sesión, lo protege CRON_SECRET en
//                                          su handler (sin él, no hace nada)
const PUBLICAS = [
  /^\/api\/stripe\/webhook$/,
  /^\/$/,
  /^\/home$/,
  /^\/home\/tarjeta$/, // «Diseña tu tarjeta», el probador de la web
  /^\/home\/guia$/, // la guía para buscadores y asistentes (app/home/guia)
  /^\/home\/ayuda\/[a-z0-9-]+$/, // el centro de ayuda (app/home/ayuda.js); el índice (/home/ayuda) entra por la de páginas
  /^\/home\/blog(\/[a-z0-9-]+)?$/, // el blog (app/home/blog): el índice y cada artículo
  /^\/home\/[a-z0-9-]+$/, // páginas por ciudad y negocio (app/home/paginas.js); lo que no existe da 404
  /^\/maqueta$/, // la maqueta del panel en el móvil, con datos inventados (app/maqueta)
  /^\/muestras(\/[a-z0-9-]+)?$/, // la galería de los tipos de tarjeta: solo con datos de prueba, en producción da 404
  /^\/alta$/, // el alta sola de una cafetería (lib/alta.js)
  /^\/login$/,
  /^\/privacidad$/,
  /^\/condiciones$/,
  /^\/[0-9a-f]{32}\.txt$/, // la llave de IndexNow (public/), para que Bing nos lea (scripts/indexnow.mjs)
  /^\/invitacion$/,
  /^\/api\/invitacion$/,
  /^\/recuperar$/,
  /^\/api\/recuperar$/,
  /^\/api\/interesados$/,
  /^\/api\/espera$/,
  /^\/api\/alta$/,
  /^\/conectar$/,
  /^\/\.well-known\/oauth-(protected-resource|authorization-server)(\/.*)?$/,
  /^\/api\/oauth\/(token|registro|revocar)$/,
  /^\/api\/mcp$/,
  /^\/api\/login$/,
  /^\/api\/logout$/,
  /^\/api\/tap$/,
  /^\/p\/[^/]+(\/listo)?$/,
  /^\/p\/[^/]+\/datos$/,
  /^\/invita\/[^/]+$/,
  /^\/api\/pase\/[^/]+$/,
  /^\/api\/wallet(\/.*)?$/,
  /^\/api\/dueno\/v1\/.+$/,
  /^\/api\/manifest$/,
  /^\/api\/negocios$/,
  /^\/api\/salud$/,
  /^\/api\/tarjeta\/[^/]+$/,
  /^\/api\/tarjeta\/[^/]+\/datos$/,
  /^\/api\/push\/[^/]+$/,
  /^\/api\/google\/guardar\/[^/]+$/,
  /^\/api\/imagen\/[^/]+$/,
  // La tarjeta a pantalla completa de un cliente (por su serial) y la de muestra de una tienda.
  // La previa del editor, no: es del personal.
  /^\/api\/poster\/(?!previa$)[^/]+(\/google)?$/,
  /^\/api\/cron\/avisos$/,
  /^\/api\/web$/,
  /^\/api\/abierto\/[^/]+$/,
  /^\/api\/ir\/[^/]+$/,
  // Dejar los correos al dueño desde el pie del correo: lleva su firma, sin login (lib/correosDueno.js).
  /^\/correos\/baja$/,
  /^\/api\/correos\/baja$/,
  /^\/(robots\.txt|sitemap\.xml|llms\.txt|indexnow\.txt)$/,
];

// Qué primeros segmentos NO son un negocio: RESERVADOS vive en negocios.js para
// que no se separe de la validación de slugs al crear una tienda.

/**
 * @param {string} pathname
 * @param {URLSearchParams} params
 * @param {string} [method]
 * @returns {{tipo:"publica"} | {tipo:"sesion"} | {tipo:"negocio", slug:string|null, rol:"caja"|"manager"}}
 */
export function reglaDeRuta(pathname, params, method = "GET") {
  if (PUBLICAS.some((re) => re.test(pathname))) return { tipo: "publica" };

  // El admin de la plataforma: su página y su API.
  // /api/estado es el panel de integraciones de /admin: de toda la plataforma.
  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin/") || pathname === "/api/estado") {
    return { tipo: "admin" };
  }

  // Páginas de un negocio: /<slug> (landing pública), /<slug>/caja, /<slug>/manager,
  // /<slug>/crm, /<slug>/avisos, /<slug>/plantilla, /<slug>/ajustes y /<slug>/primeros-pasos
  // (el onboarding del dueño). Todo lo que no es
  // la caja es del manager: ve a todos los clientes, les manda avisos y cambia las contraseñas.
  const pagina = pathname.match(/^\/([a-z0-9-]+)(?:\/(caja|manager|crm|avisos|plantilla|ajustes|primeros-pasos|imprimir))?\/?$/);
  if (pagina && !RESERVADOS.has(pagina[1])) {
    if (!pagina[2]) return { tipo: "publica" };
    return { tipo: "negocio", slug: pagina[1], rol: pagina[2] === "caja" ? "caja" : "manager" };
  }

  const b = params.get("b");
  // El logo propio de una tienda: verlo es público (la tarjeta web, el icono de
  // la app); subir uno es del manager.
  if (pathname === "/api/logo") return method === "GET" ? { tipo: "publica" } : { tipo: "negocio", slug: b, rol: "manager" };
  // Igual las fotos de la banda y los iconos que sube la tienda: verlos, cualquiera
  // (la tarjeta web pinta su banda); su lista, subir y quitar, solo el manager.
  if (pathname === "/api/fondo") return method === "GET" ? { tipo: "publica" } : { tipo: "negocio", slug: b, rol: "manager" };
  // La tarjeta del dueño: su pase, la vista, la prueba, qué recibe y la llave del QR, solo del
  // manager (el resto de /api/dueno/v1 es público arriba). El pase con `?t=` y sin `?b=` viene
  // del QR de Tienda, en un iPhone sin sesión: pasa, y la ruta comprueba la llave (lib/dueno/enlace.js).
  if (pathname === "/api/dueno/pase" && !b && params.get("t")) return { tipo: "publica" };
  if (["/api/dueno/pase", "/api/dueno/vista", "/api/dueno/prueba", "/api/dueno/recibir", "/api/dueno/enlace"].includes(pathname)) {
    return { tipo: "negocio", slug: b, rol: "manager" };
  }
  // Lo de Claude en Ajustes (lib/conector): cortarle el paso.
  if (pathname === "/api/conector") return { tipo: "negocio", slug: b, rol: "manager" };
  if (pathname === "/api/facturacion" || pathname === "/api/propios") return { tipo: "negocio", slug: b, rol: "manager" };
  // Los imprimibles del mostrador: con la sesión del dueño O con la llave de la API
  // (`Authorization: Bearer`, sin cookie). La ruta mira las dos (api/imprimir/route.js).
  if (pathname === "/api/imprimir") return { tipo: "publica" };
  // Los primeros pasos del dueño (lib/primerosPasos.js): marcar uno hecho u ocultar el aviso.
  if (pathname === "/api/primeros-pasos") return { tipo: "negocio", slug: b, rol: "manager" };
  if (pathname === "/api/negocio") {
    return { tipo: "negocio", slug: b, rol: method === "GET" ? "caja" : "manager" };
  }
  if (pathname === "/api/clientes") return { tipo: "negocio", slug: b, rol: "caja" };
  if (pathname === "/api/crear") return { tipo: "negocio", slug: b, rol: "manager" };
  // El manager puede cambiar la contraseña de SU caja (un empleado que se va), la
  // suya propia (dando la actual) y cerrar todas las sesiones de su tienda.
  if (pathname === "/api/accesos/caja" || pathname === "/api/accesos/manager" || pathname === "/api/sesiones") {
    return { tipo: "negocio", slug: b, rol: "manager" };
  }
  // CRM y avisos automáticos: quién es quién y qué se le dice. Solo el manager.
  // Las dos que llevan ?b= se comprueban aquí; /api/crm/campana (el negocio va
  // en el cuerpo, como en /api/promo) y /api/crm/cliente/<serial> (sale del
  // propio cliente) caen abajo, en "sesión", y las valida su handler.
  if (pathname === "/api/crm" || pathname === "/api/automatizaciones") {
    return { tipo: "negocio", slug: b, rol: "manager" };
  }
  // La plantilla (lib/plantilla.js): la lista y sus cuentas son del manager;
  // «quién atiende desde este móvil» lo pide y lo deja la caja.
  if (pathname === "/api/plantilla") return { tipo: "negocio", slug: b, rol: "manager" };
  if (pathname === "/api/plantilla/quien") return { tipo: "negocio", slug: b, rol: "caja" };

  // /w/<serial>, /api/accion, /api/cliente/<serial>, /api/promo y cualquier
  // otra: sesión válida; el handler valida el negocio concreto.
  return { tipo: "sesion" };
}

/** Adónde va cada sesión cuando no pide nada: el admin a /admin, el dueño a su panel, la caja a la caja. */
export const sitioDeSesion = ({ rol, negocio }) =>
  rol === "admin" ? "/admin" : `/${negocio}/${rol === "manager" ? "manager" : "caja"}`;

/** `next` seguro para redirigir tras el login (evita open redirects). */
export function destinoSeguro(next) {
  if (typeof next !== "string" || !next.startsWith("/")) return null;
  // El navegador se salta tabuladores y saltos de línea, y lee "\" como "/":
  // "/\t/evil.com" acaba siendo "//evil.com", que es otro dominio.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return null;
  if (next.startsWith("//")) return null;
  return next;
}

/** Negocio al que apunta una ruta (/nube/caja -> "nube"), o null. */
export function negocioDeRuta(pathname) {
  const m = typeof pathname === "string" && pathname.match(/^\/([a-z0-9-]+)(?:\/|$)/);
  return m && !RESERVADOS.has(m[1]) ? m[1] : null;
}
