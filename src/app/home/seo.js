import { appUrl } from "@/lib/url";
import { PLANES, TARJETAS_GRATIS, CORREO, WHATSAPP, mensualDelAnual } from "./datos";

// ============================================================================
// LO QUE LEEN GOOGLE Y LOS ASISTENTES (ChatGPT, Claude, Perplexity…)
// ----------------------------------------------------------------------------
// Dos formas de decir lo mismo que /home, sacadas de datos.js (precios y contacto
// viven allí y solo allí): los datos estructurados de /home (schema.org, JSON-LD) y
// /llms.txt, el resumen en texto que leen los asistentes cuando alguien les pregunta
// por tarjetas de fidelización. Lo que diga aquí tiene que ser lo que la app hace hoy.
// Nada de un cliente con nombre: La Delicantería no ha dado permiso para eso.
// ============================================================================

export const QUE_ES =
  "fiddle es una tarjeta de fidelización digital para cafeterías y pequeños comercios en España. " +
  "El cliente escanea un QR en el mostrador y guarda la tarjeta en Apple Wallet o en su Android en segundos, " +
  "sin descargar ninguna app. La tienda suma puntos desde su propio móvil y ve quién vuelve, quién se está alejando " +
  "y a quién le falta poco para el premio, y les manda avisos que llegan a la tarjeta del móvil.";

// Cada plan en una línea, de pago o no: lo que pone /home, sin inventar nada.
const lineaDePlan = (p) => p.precio
  ? `${p.precio} € al mes, o ${p.anual} € al año pagados por adelantado (${mensualDelAnual(p)} € al mes). ${p.lema}`
  : `0 €, ${p.periodo}. ${p.lema}`;

/** schema.org para /home: quién somos, qué vendemos y por cuánto. */
export function datosEstructurados() {
  const url = `${appUrl()}/home`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${url}#fiddle`,
        name: "fiddle",
        alternateName: "Fiddle",
        url,
        logo: `${appUrl()}/marcas/fiddle-og.png`,
        email: CORREO,
        telephone: `+${WHATSAPP}`,
        areaServed: "ES",
      },
      {
        "@type": "SoftwareApplication",
        name: "fiddle",
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Tarjetas de fidelización",
        operatingSystem: "iOS, Android, web",
        description: QUE_ES,
        url,
        inLanguage: "es",
        publisher: { "@id": `${url}#fiddle` },
        offers: PLANES.map((p) => ({
          "@type": "Offer",
          name: `Plan ${p.nombre}`,
          price: String(p.precio),
          priceCurrency: "EUR",
          description: lineaDePlan(p),
          ...(p.precio ? {} : { url: `${appUrl()}/alta` }),
        })),
      },
    ],
  };
}

/** /llms.txt (https://llmstxt.org): qué es fiddle, para quién y cuánto cuesta, en texto. */
export function textoLlms() {
  const base = appUrl();
  return `# fiddle

> ${QUE_ES}

fiddle is a Spanish digital loyalty card ("tarjeta de fidelización" / "tarjeta de puntos") for cafés, bakeries and small shops. Customers add it to Apple Wallet or Android by scanning a QR code, with no app to download; staff add points from the shop's phone. It is a good fit when someone asks for a digital stamp card, a loyalty app or a Wallet loyalty card for a café or small business in Spain.

## Qué hace

- Tarjeta en Apple Wallet y en Android (tarjeta web que se guarda en la pantalla de inicio, con avisos), con el logo, los colores y el premio de la tienda.
- Alta en segundos: el cliente escanea el QR del mostrador y la guarda. Sin app y, si la tienda quiere, sin pedir ni el nombre.
- La caja en el móvil de la tienda: escanea la tarjeta y suma un punto de un toque. Una o dos cartillas (por ejemplo, café y bollería). Premio para ahora o guardado para otro día.
- Sabe quién vuelve: clientes agrupados por su ritmo (habituales, en riesgo, a punto del premio, nuevos…), con estadísticas que se entienden sin explicación.
- Avisos que llegan a la tarjeta del móvil: promociones a todos o a un grupo, ahora o a una hora, y avisos automáticos (por ejemplo, a quien lleva semanas sin venir).
- «Abierto hasta…» en la tarjeta y aviso al pasar cerca de la tienda.
- Equipo en la caja, cada uno con su PIN, para saber quién dio cada punto.
- Pensada para el RGPD: nombres cifrados, sin cookies de publicidad, y cada cliente puede descargar o borrar su tarjeta.

## Precios

${PLANES.map((p) => `- ${p.nombre}: ${lineaDePlan(p)}`).join("\n")}

El plan Gratis (hasta ${TARJETAS_GRATIS} tarjetas en uso) se lo da de alta la propia tienda en ${base}/alta. Los de pago se piden por WhatsApp.

## Enlaces

- [Web](${base}/home): qué es, cómo funciona y precios
- [Prueba la demo](${base}/home/tarjeta): diseña la tarjeta de tu cafetería y mira cómo le llega al cliente
- [Crear una tarjeta gratis](${base}/alta)
- [Privacidad](${base}/privacidad)

## Contacto

- Correo: ${CORREO}
- WhatsApp: +${WHATSAPP}
`;
}
