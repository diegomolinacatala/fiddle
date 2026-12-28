import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCliente, getNegocio } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { proveedorWallet } from "@/lib/wallet";
import { rutaGuardarGoogle } from "@/lib/googlewallet";
import { clavesPush } from "@/lib/push/vapid";
import { plataformaDe } from "@/lib/plataforma";
import { clienteDeTarjeta, negocioDeTarjeta } from "@/lib/tarjeta";
import { ICONOS_WEB, appleWebApp } from "@/lib/marcaFiddle";
import { urlCaja, urlWeb } from "@/lib/url";
import { conDisenoInstalado, conDisenoPedido } from "@/lib/poster/pedido";
import { paletaDeTarjeta } from "@/app/api/poster/paleta";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import { imagenQr } from "@/lib/imagenQr";
import { fraseDeInvitar, puedeInvitar, textoPuntos } from "@/lib/amigos";
import { enlaceDeAmigo, llaveDeAmigo } from "@/lib/llaveDeAmigo";
import Tarjeta from "./Tarjeta";
import CaraConQr from "./CaraConQr";
import { CAPTURAR_INSTALAR, REGISTRAR_SW } from "@/app/temprano";
import { C, paginaCentrada } from "@/app/ui";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Página de la TARJETA del cliente. En iPhone es el paso previo a Apple Wallet;
// en Android ES la tarjeta: se instala en la pantalla de inicio, se actualiza
// sola y avisa de cada sello. Pública: el serial es un uuid aleatorio.

// Metadatos, viewport y página piden lo mismo: una sola lectura por visita.
const cargar = cache(async (serial) => {
  const cliente = await getCliente(serial);
  const negocio = cliente ? await getNegocio(cliente.negocio) : null;
  return { cliente, negocio };
});

// `?diseno=&paleta=`: en la web de dev, la misma tarjeta con otro de los diseños a pantalla
// completa. Sin pedirlo, una tarjeta de muestra sale con el que se instaló. Fuera de dev no
// hace nada (lib/poster/pedido.js). `pedido` es lo que hay que repetir en la imagen, en el pase
// y al preguntar si ha cambiado.
async function conDiseno(negocio, serial, searchParams) {
  const q = new URLSearchParams(Object.entries((await searchParams) || {}).filter(([, v]) => typeof v === "string"));
  const con = q.get("diseno") ? conDisenoPedido(negocio, q) : await conDisenoInstalado(negocio, serial);
  const pedido = con === negocio ? "" : String(new URLSearchParams(Object.entries(con.poster).filter(([, v]) => v)));
  return { negocio: con, pedido };
}

export async function generateMetadata({ params }) {
  const { serial } = await params;
  const { negocio } = await cargar(serial).catch(() => ({}));
  if (!negocio) return { title: "Tarjeta" };
  return {
    title: `${negocio.nombre} · tu tarjeta`,
    description: `Tu tarjeta de ${negocio.nombre}`,
    // Cada tarjeta es su propia app instalable: abre directamente en ella. En la
    // pantalla de inicio es fiddle (lib/marcaFiddle.js); dentro, la tienda.
    manifest: `/api/manifest?p=${serial}`,
    icons: ICONOS_WEB,
    appleWebApp: appleWebApp(),
    robots: { index: false, follow: false },
  };
}

export async function generateViewport({ params, searchParams }) {
  const { serial } = await params;
  const { cliente, negocio } = await cargar(serial).catch(() => ({}));
  // A pantalla completa la página es del color del dibujo: la barra del móvil, también.
  const paleta = cliente && negocio && !cliente.borrado_en ? await paletaDeTarjeta(cliente, (await conDiseno(negocio, serial, searchParams)).negocio).catch(() => null) : null;
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: paleta?.fondo || negocio?.tema?.accent || C.fondo };
}

// El service worker se registra ANTES de que cargue React (hace falta para
// poder instalar la tarjeta y para los avisos), y se recoge el "se puede
// instalar" de Chrome, que llega una sola vez.
const temprano = REGISTRAR_SW + CAPTURAR_INSTALAR;

export default async function Page({ params, searchParams }) {
  const { serial } = await params;
  const { cliente, negocio: guardado } = await cargar(serial);
  // Tarjeta sustituida por otra (mismo iPhone, ver lib/unaTarjeta.js): a la vigente.
  if (cliente?.fusionado_en) {
    const vigente = await clienteVigente(getCliente, serial);
    if (vigente) redirect(`/p/${vigente.serial}`);
  }
  if (!cliente || !guardado || cliente.borrado_en) {
    return (
      <main style={paginaCentrada}>
        <div style={{ textAlign: "center", maxWidth: 320 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 6px" }}>{cliente?.borrado_en ? "Esta tarjeta se ha borrado" : "Esta tarjeta no existe"}</h1>
          <p style={{ color: C.suave, margin: 0 }}>
            {cliente?.borrado_en
              ? "Sus datos se han borrado, como se pidió. Ya puedes quitarla del teléfono."
              : "Puede que el enlace esté incompleto. Pide en la tienda que te la vuelvan a dar."}
          </p>
        </div>
      </main>
    );
  }

  const proveedor = proveedorWallet();
  const claves = clavesPush();
  const { negocio, pedido } = await conDiseno(guardado, serial, searchParams);
  const deCliente = clienteDeTarjeta(cliente), deTienda = negocioDeTarjeta(negocio);
  const completa = aPantallaCompleta(deTienda);
  // El QR, ya hecho: es lo que se enseña en caja y se ve sin esperar al JavaScript. La caja de
  // la tarjeta a pantalla completa ya trae su borde blanco.
  const qr = await imagenQr(urlCaja(serial), completa ? 0 : 1);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: temprano }} />
      <Tarjeta
        serial={serial}
        inicial={{ cliente: deCliente, negocio: deTienda, paleta: await paletaDeTarjeta(cliente, negocio), completa }}
        pintada={!completa && deTienda.tema?.banda !== "foto" ? <CaraConQr cliente={deCliente} negocio={deTienda} qr={qr} /> : null}
        pedido={pedido}
        qr={qr}
        plataforma={plataformaDe((await headers()).get("user-agent"))}
        appleUrl={proveedor === "apple" ? `/api/pase/${serial}${pedido ? `?${pedido}` : ""}` : null}
        googleUrl={rutaGuardarGoogle(serial)}
        clavePush={claves?.publica || null}
        amigos={paraInvitar(cliente, negocio)}
        demo={proveedor === "demo"}
      />
    </>
  );
}

/** «Invita a un amigo» (lib/amigos.js): lo que comparte y lo que se lee en su botón. null si aún no puede. */
function paraInvitar(cliente, negocio) {
  const llave = puedeInvitar(cliente, negocio) ? llaveDeAmigo(cliente.serial) : null;
  if (!llave) return null;
  return {
    frase: fraseDeInvitar(negocio), titulo: negocio.nombre, url: enlaceDeAmigo(urlWeb(), negocio.slug, llave),
    texto: `Saca la tarjeta de ${negocio.nombre}: ${textoPuntos(negocio.amigos.puntos, null, "de regalo")} para cada uno cuando vengas por primera vez.`,
  };
}
