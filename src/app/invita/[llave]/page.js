import { cache } from "react";
import { amigosPremiados, getCliente, getNegocio } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { enlaceDeAmigo, llaveDeAmigo, serialDeLlave } from "@/lib/llaveDeAmigo";
import { MAX_AMIGOS, puedeInvitar, textoPuntos } from "@/lib/amigos";
import { colorDelPase } from "@/lib/apple/dibujo";
import { paletaDeTarjeta } from "@/app/api/poster/paleta";
import { urlWeb } from "@/lib/url";
import { coloresDeTienda, paginaCentrada, C } from "@/app/ui";
import MarcaTienda from "@/app/MarcaTienda";
import Compartir from "./Compartir";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// «INVITA A UN AMIGO»: la página de quien invita
// ----------------------------------------------------------------------------
// A donde lleva la fila «Invita a un amigo» de su tarjeta (Apple y Google). Un botón: compartir.
// Por la LLAVE y no por el serial (lib/llaveDeAmigo.js): quien comparta esta misma página con
// el botón de Safari no puede estar mandando la llave de su tarjeta. Por si pasa, abajo está el
// enlace para el que ha llegado aquí sin querer.
// ============================================================================

const cargar = cache(async (llave) => {
  const serial = serialDeLlave(llave);
  const suya = serial ? await clienteVigente(getCliente, serial) : null;
  const negocio = suya ? await getNegocio(suya.negocio) : null;
  return negocio && puedeInvitar(suya, negocio) ? { negocio, suya } : {};
});

export async function generateMetadata({ params }) {
  const { negocio } = await cargar((await params).llave).catch(() => ({}));
  return { title: negocio ? `Invita a un amigo a ${negocio.nombre}` : "Invita a un amigo", robots: { index: false, follow: false } };
}

export async function generateViewport({ params }) {
  const { negocio } = await cargar((await params).llave).catch(() => ({}));
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: negocio?.tema?.accent };
}

export default async function Page({ params }) {
  const { negocio: n, suya } = await cargar((await params).llave);
  if (!n) {
    return (
      <main className="claro" style={paginaCentrada}>
        <div style={{ textAlign: "center", maxWidth: 320 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 6px" }}>Esta invitación ya no vale</h1>
          <p style={{ color: C.suave, margin: 0 }}>Puede que la tienda ya no las dé o que la tarjeta se haya borrado.</p>
        </div>
      </main>
    );
  }
  const han = await amigosPremiados(suya.serial).catch(() => 0);
  const puntos = textoPuntos(n.amigos.puntos, n);
  // La de la tarjeta de ahora, aunque se llegue con la de una que ya se juntó con otra.
  const url = enlaceDeAmigo(urlWeb(), n.slug, llaveDeAmigo(suya.serial));
  // Con una tarjeta a pantalla completa, sus colores, como la página de la tienda.
  const paleta = await paletaDeTarjeta(suya, n);
  const t = paleta ? { pageBg: paleta.fondo, pageInk: paleta.tinta } : n.tema;

  return (
    <main className="claro invita" style={coloresDeTienda(t, paleta ? paleta.acento : colorDelPase(t))}>
      <style>{css}</style>
      <div className="caja">
        <MarcaTienda tema={n.tema} tam={76} icono style={{ borderRadius: 22, boxShadow: "0 18px 36px -16px rgba(0,0,0,.5)" }} />
        {han >= MAX_AMIGOS ? (
          <>
            <h1>¡{han} amigos!</h1>
            <p>Ya has traído a todos los que puedes. Gracias por contarlo.</p>
          </>
        ) : (
          <>
            <h1>Invita a un amigo</h1>
            <p>{puntos} para ti y {n.amigos.puntos === 1 ? "otro" : `otros ${n.amigos.puntos}`} para tu amigo cuando venga por primera vez.</p>
            <Compartir titulo={n.nombre} texto={`Saca la tarjeta de ${n.nombre}: ${textoPuntos(n.amigos.puntos, null, "de regalo")} para cada uno cuando vengas por primera vez.`} url={url} />
            {han > 0 && <p className="han">{han === 1 ? "Ya ha venido 1 amigo tuyo" : `Ya han venido ${han} amigos tuyos`}</p>}
          </>
        )}
        <a href={url} className="otra">¿Te han pasado este enlace? Saca tu tarjeta</a>
      </div>
    </main>
  );
}

// En `currentColor` y `--acento`, como la página de la tienda.
const css = `
.invita{min-height:100dvh;display:grid;place-items:center;text-align:center;
  padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom))}
.invita .caja{width:min(340px,100%);display:grid;justify-items:center;padding-bottom:4vh}
.invita h1{margin:28px 0 0;font-size:30px;font-weight:650;letter-spacing:-.022em;line-height:1.12;text-wrap:balance}
.invita p{margin:10px 0 0;font-size:16px;line-height:1.45;opacity:.72;text-wrap:balance;overflow-wrap:anywhere}
.invita .boton{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;height:56px;margin-top:32px;border:0;
  border-radius:16px;background:var(--acento);color:var(--sobre-acento);font-size:17px;font-weight:600;cursor:pointer;
  box-shadow:0 14px 28px -16px rgba(0,0,0,.55);-webkit-tap-highlight-color:transparent}
.invita .boton:active{transform:scale(.985)}
.invita .han{font-size:14px;margin-top:16px}
.invita .otra{margin-top:44px;font-size:13px;opacity:.62;color:inherit;text-decoration-thickness:1px;text-underline-offset:3px}
`;
