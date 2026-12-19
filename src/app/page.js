import { cookies } from "next/headers";
import { permanentRedirect, redirect } from "next/navigation";
import { COOKIE } from "@/lib/auth";
import { sesionDeCookie } from "@/lib/sesionVigente";
import { sitioDeSesion } from "@/lib/acceso";

export const dynamic = "force-dynamic";

// La raíz no enseña nada propio. Con sesión, a su sitio (el móvil de la caja o
// del dueño abre fiddle.es y llega a lo suyo). Sin ella, a la web (/home): quien
// escribe fiddle.es es casi siempre una cafetería que aún no nos conoce, y un
// login no le dice nada (24-11-2026). «Entrar» de la web va a /login.
// Las páginas públicas de cada tienda siguen viviendo en /<negocio> (es lo que
// abre el tag NFC), no hace falta un directorio que las liste.
// La web se lleva la query: `fiddle.es/?ref=instagram` tiene que llegar a /home con su
// ref (lib/analitica.js), o el enlace no diría de dónde vino nadie.
export default async function Home({ searchParams }) {
  const sesion = await sesionDeCookie((await cookies()).get(COOKIE)?.value);
  if (sesion) redirect(sitioDeSesion(sesion));
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries((await searchParams) || {})) {
    if (typeof v === "string") query.set(k, v);
  }
  const resto = query.toString();
  // Permanente (308), no temporal: con el 307 Google se quedaba con `www.fiddle.es/`
  // como la buena y dejaba /home fuera del índice como «duplicada» (Search Console,
  // 14-12-2026). La página es force-dynamic y sale con no-store: el navegador no
  // guarda el salto, así que quien entre luego con sesión sigue yendo a lo suyo.
  permanentRedirect(resto ? `/home?${resto}` : "/home");
}
