import { fuenteWeb } from "@/app/fuenteWeb";
import { urlWeb } from "@/lib/url";
import { PALETA } from "./paleta";
import { ICONOS_WEB, rutaMarca } from "@/lib/marcaFiddle";
import { fuentePase } from "@/app/fuentePase";
import Analitica from "@/app/Analitica";

const DESCRIPCION =
  "Tarjetas de fidelización para cafeterías en Apple Wallet y Android. Tus clientes la guardan con un escaneo y tú sumas puntos desde el móvil de la tienda.";

export const metadata = {
  metadataBase: new URL(urlWeb()),
  // El título es lo que más pesa en Google y es el titular del resultado: con solo
  // «Fiddle» no salíamos por nada más que el nombre. Empieza por «Fiddle», que es lo
  // que se ve en una pestaña estrecha (03-12-2026, lo decidió Víctor).
  title: "Fiddle · Tarjetas de fidelización para cafeterías",
  description: DESCRIPCION,
  alternates: { canonical: "/home" },
  icons: ICONOS_WEB,
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "/home",
    siteName: "fiddle",
    title: "fiddle, clientes que no se pierden",
    description: DESCRIPCION,
    images: [{ url: rutaMarca("fiddle-og.png"), width: 1200, height: 630, alt: "fiddle, tarjetas de fidelización en el móvil" }],
  },
};

// viewportFit cover: la barra de WhatsApp del móvil se apoya en el borde de abajo
// y respeta la raya del iPhone con env(safe-area-inset-bottom), que sin esto vale 0.
export const viewport = { themeColor: PALETA.papel, viewportFit: "cover" };

export default function LayoutHome({ children }) {
  return (
    <div className={`${fuenteWeb.variable} ${fuentePase.variable}`}>
      <Analitica />
      {children}
    </div>
  );
}
