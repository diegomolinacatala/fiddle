import { NextResponse } from "next/server";
import { verificarSesion, renovarSesion, cookieSesion, puedeAcceder, COOKIE } from "@/lib/auth";
import { reglaDeRuta, negocioDeRuta } from "@/lib/acceso";
import { esProduccion, esRutaWeb, urlWeb } from "@/lib/url";

// ============================================================================
// GATE DE AUTENTICACIÓN
// ----------------------------------------------------------------------------
// Verifica la sesión (firma HMAC real, no solo "existe la cookie") antes de
// dejar pasar. Las reglas viven en lib/acceso.js (testeadas).
// Página sin permiso -> /login?b=<negocio>&next=<ruta>.  API sin permiso -> 401.
//
// Y RENUEVA la sesión del manager cuando le queda menos de la mitad (ventana que
// se desliza: mientras use la app no vuelve al login). Aquí y no en la página,
// porque una página de servidor no puede poner cookies. El token renovado
// conserva la fecha de emisión: si la contraseña cambió después de entrar, lo
// echa igual lib/sesionVigente.js, que es quien mira la base. Solo en las
// páginas, no en /api: hay handlers que ponen ellos la cookie nueva (cambiar la
// contraseña, cerrar las sesiones) y la renovada, con la emisión vieja, les pisaría
// la suya según el orden en que salgan las dos cabeceras.
// ============================================================================

export async function middleware(req) {
  const { pathname, searchParams } = req.nextUrl;

  // La web pública vive en UNA dirección (lib/url.js): la misma página en
  // fiddle-zeta.vercel.app sería un duplicado para Google. Solo esas rutas: la caja,
  // los pases y las tiendas siguen donde están (su dirección va dentro de cada pase).
  if (esProduccion() && esRutaWeb(pathname)) {
    const web = new URL(urlWeb());
    if (req.headers.get("host") !== web.host) {
      return NextResponse.redirect(new URL(pathname + req.nextUrl.search, web), 308);
    }
  }
  const regla = reglaDeRuta(pathname, searchParams, req.method);
  if (regla.tipo === "publica") return NextResponse.next();

  const sesion = await verificarSesion(req.cookies.get(COOKIE)?.value);
  const permitido =
    regla.tipo === "admin" ? sesion?.rol === "admin"
    : regla.tipo === "sesion" ? Boolean(sesion)
    : puedeAcceder(sesion, regla.slug, regla.rol);
  if (permitido) {
    const res = NextResponse.next();
    const renovada = pathname.startsWith("/api/") ? null : await renovarSesion(sesion).catch(() => null);
    if (renovada) res.cookies.set(COOKIE, renovada, cookieSesion(sesion.rol));
    return res;
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const negocio = negocioDeRuta(pathname) || sesion?.negocio;
  if (negocio) url.searchParams.set("b", negocio);
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

// Todo salvo estáticos: assets de Next, iconos, botones oficiales de Wallet, el
// worker del mapa de /alta, service worker y favicon. Cada carpeta que se salta
// aquí tiene que estar en RESERVADOS (lib/negocios.js): una tienda con ese nombre
// se saltaría el middleware.
//
// Y salvo las API que son públicas con CUALQUIER método (lib/acceso.js): lo que baja un
// teléfono o la CDN (el tap, los pases, sus imágenes, Apple, el reloj). En ellas esto solo
// decía «pasa», y en Vercel corre ANTES de la CDN: unos 50 ms de espera y una función de más
// por cada imagen ya guardada. /api/poster/previa es del personal y sigue pasando por aquí, y
// también /api/logo y /api/fondo, que con POST piden sesión. tests/middleware.test.js
// comprueba que nada protegido se salta esto. Tiene que ser un texto literal: Next lo lee
// al compilar.
export const config = {
  matcher: ["/((?!_next/|icons/|marcas/|banderas/|mapa/|sw\\.js|favicon\\.ico|api/(?:imagen/|poster/(?!previa)|wallet/|pase/|tarjeta/|push/|google/guardar/|cron/|tap$|web$|manifest$|stripe/webhook$)).*)"],
};
