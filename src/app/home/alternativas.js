import { PLANES, TARJETAS_GRATIS, incluyeDe, mensualDelAnual } from "./datos";
import { especialesActivos } from "@/lib/tipos/disponibles";
import { conDiseno } from "./paginas";

// ============================================================================
// «ALTERNATIVA A…»: FIDDLE FRENTE A CADA HERRAMIENTA (/home/alternativa-a-<x>)
// ----------------------------------------------------------------------------
// Lo que busca quien ya conoce otra herramienta («alternativa a LoyiCard»,
// «LoyiCard precios») y lo que leen los asistentes cuando les preguntan qué usar.
//
// Las reglas (publicidad comparativa, art. 10 de la Ley de Competencia Desleal):
// - De los demás, SOLO lo que dice su propia web, mirado el día de COMPROBADO, y la
//   fuente con la fecha al pie de cada página. Nada de memoria ni de lo que diga un
//   asistente. Si una cifra cambia en su web, se cambia aquí o se quita la fila.
// - Se eligen las filas que comparar (las que de verdad nos diferencian), pero cada
//   una es cierta para los dos lados y comparable: precios sin IVA con sin IVA, el
//   plan de entrada con el plan de entrada.
// - Nada despectivo. Ni «peor» ni «caro»: los datos y que cada uno decida.
// Volver a mirarlas todas a la vez, cada pocos meses, y subir COMPROBADO.
// ============================================================================

export const COMPROBADO = "19 de diciembre de 2026";
// Las que se añadieron después llevan su propio día (`comprobado`): decir el de las
// demás sería mentir. Al volver a mirarlas todas, se quitan y queda uno.
const COMPROBADO_NUEVAS = "26 de diciembre de 2026";
/** Para lo que habla de todas a la vez (el índice, llms.txt). */
export const COMPROBADAS = "entre el 19 y el 26 de diciembre de 2026";

const gratis = PLANES.find((p) => !p.precio);
const [basico, pro] = PLANES.filter((p) => p.precio);

// Lo de Fiddle, igual en todas las tablas (sale de datos.js, como la portada).
const F = {
  gratis: `Sí, para siempre: hasta ${TARJETAS_GRATIS} tarjetas en uso, con todo`,
  empezar: "Desde la web en unos minutos, sin tarjeta bancaria",
  pago: `${basico.precio} €/mes (${basico.nombre}) o ${pro.precio} €/mes (${pro.nombre}), sin IVA`,
  euros: "Euros",
  avisos: "Sí, también en el plan Gratis: promociones, avisos automáticos y a cada grupo",
  moviles: "Los que quieras: cualquier móvil sirve de caja",
  clientes: "Sin límite en los planes de pago",
  cliente: "Escanea un QR y la guarda en Apple Wallet o Google Wallet, sin registrarse",
};

const precios = `El plan ${gratis.nombre} no caduca: hasta ${TARJETAS_GRATIS} tarjetas en uso y con todas las funciones. Los de pago, sin límite de tarjetas, cuestan ${basico.precio} €/mes (${basico.nombre}) o ${pro.precio} €/mes (${pro.nombre}), sin IVA, y te la dejamos montada. Qué lleva cada uno, en [los precios de Fiddle](/home/precios).`;

const LO_DE_FIDDLE = [
  "El cliente no descarga ninguna aplicación ni se registra: escanea el QR del mostrador y guarda la tarjeta en Apple Wallet o Google Wallet.",
  "Cualquier móvil de la tienda hace de caja. No hay que cambiar el TPV ni comprar aparatos.",
  "Hasta dos cartillas en la misma tarjeta (por ejemplo, cafés y bollería), puntos de regalo al empezar y premios que el cliente puede guardar para otro día.",
  "Un panel que agrupa a los clientes por su propio ritmo: quién viene como siempre, quién se está alejando y a quién le falta poco para el premio.",
  "Avisos que llegan a la propia tarjeta, en la pantalla de bloqueo del móvil del cliente.",
  "En español y hecho en Valencia: en los planes de pago vamos a tu tienda y te la dejamos montada.",
];

/**
 * Cada herramienta: lo comprobado en su web y las filas en las que Fiddle sale igual
 * o mejor. `filas`: [qué se compara, Fiddle, ellos]. `comprobado`, si no es el de todas.
 */
const HERRAMIENTAS = [
  {
    id: "loyicard",
    nombre: "LoyiCard",
    web: "loyicard.com/precios-loyicard",
    entrada: "LoyiCard es una plataforma de fidelización en Mobile Wallet de Madrid, con planes de 30, 45 y 60 € al mes más IVA y una prueba de 14 días.",
    resumen: "No tiene plan gratis: prueba de 14 días",
    filas: [
      ["Plan gratis", F.gratis, "No: prueba de 14 días"],
      ["Plan de pago más barato", `${basico.precio} €/mes sin IVA`, "30 €/mes sin IVA (Starter)"],
    ],
  },
  {
    id: "now-wallet",
    nombre: "NOW Wallet",
    web: "nowwallet.es",
    entrada: "NOW Wallet ofrece una tarjeta de fidelización en Apple Wallet y Google Wallet con su panel NOW Hub, a 40 € al mes tras 14 días gratis.",
    resumen: "No tiene plan gratis: 14 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 14 días gratis, luego 40 €/mes"],
      ["Plan de pago más barato", `${basico.precio} €/mes sin IVA`, "40 €/mes"],
    ],
  },
  {
    id: "comeback",
    nombre: "Comeback",
    web: "comebackloyalty.com/pricing",
    entrada: "Comeback es un software de fidelización con tarjetas en Wallet, integración con TPV y campañas, por 29,99 € al mes más IVA y un local.",
    resumen: "No tiene plan gratis: 21 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 21 días de prueba"],
      ["Cómo se empieza", F.empezar, "Solicitando una demo"],
      ["Precio", `Desde ${basico.precio} €/mes sin IVA`, "29,99 €/mes sin IVA, un local"],
    ],
  },
  {
    id: "square-fidelizacion",
    nombre: "Fidelización Square",
    web: "squareup.com/es/es/software/loyalty",
    entrada: "Fidelización Square es el programa de puntos del TPV de Square: el cliente se apunta con su número de teléfono al pagar y recibe sus puntos por mensaje de texto.",
    resumen: "No tiene plan gratis: 30 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 30 días de prueba"],
      ["Precio", `${basico.precio} o ${pro.precio} €/mes sin IVA, fijo`, "Desde 40 €/mes sin IVA, y sube con las visitas de cada punto de venta"],
      ["Qué necesita la tienda", F.moviles, "Cobrar con el TPV o la tienda online de Square"],
      ["Cómo se apunta el cliente", F.cliente, "Con su número de teléfono al pagar"],
    ],
  },
  {
    id: "boomerangme",
    nombre: "Boomerangme",
    web: "boomerangme.com/pricing",
    entrada: "Boomerangme es una plataforma internacional de tarjetas digitales con muchos tipos de tarjeta, CRM y planes para agencias y franquicias, con precios en dólares.",
    resumen: "No tiene plan gratis: 14 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 14 días de prueba"],
      ["Plan de pago más barato", `${basico.precio} €/mes`, "Desde 164 $/mes (pagando el año)"],
      ["Moneda", F.euros, "Dólares"],
    ],
  },
  {
    id: "stamp-me",
    nombre: "Stamp Me",
    web: "stampme.com/pricing",
    entrada: "Stamp Me es una app de fidelización australiana con planes Lite, Pro y Elite en dólares; el cliente usa la app de Stamp Me.",
    resumen: "No tiene plan gratis: prueba gratuita",
    filas: [
      ["Plan gratis", F.gratis, "No: prueba gratuita"],
      ["Plan de pago más barato", `${basico.precio} €/mes`, "49 $/mes (Lite)"],
      ["Moneda", F.euros, "Dólares"],
      ["Cómo la lleva el cliente", "En Apple Wallet o Google Wallet, sin descargar nada", "En la app de Stamp Me"],
    ],
  },
  {
    id: "loopy-loyalty",
    nombre: "Loopy Loyalty",
    web: "loopyloyalty.com/pricing",
    entrada: "Loopy Loyalty es una herramienta de tarjetas de fidelización para Wallet con planes Starter, Growth y Ultimate en dólares y 15 días de prueba.",
    resumen: "No tiene plan gratis: 15 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 15 días de prueba"],
      ["Moneda", F.euros, "Dólares"],
      ["Quién puede sumar puntos", F.moviles, "3 subusuarios en Starter"],
    ],
  },
  {
    id: "stampywallet",
    nombre: "StampyWallet",
    web: "stampywallet.com/es/precios",
    entrada: "StampyWallet es una tarjeta de fidelidad para Wallet de origen francés, con planes Esencial (20 €) y Crecimiento (40 €) más IVA.",
    resumen: "No tiene plan gratis: oferta de 3 meses a 1 € hasta el 31 de diciembre",
    filas: [
      ["Plan gratis", F.gratis, "No: 3 meses a 1 € hasta el 31 de diciembre, luego 20 o 40 €/mes sin IVA"],
      ["Grupos de clientes y mensajes automáticos", "Sí, también en el plan Gratis", "Desde Crecimiento (40 €/mes sin IVA)"],
    ],
  },
  {
    id: "fiu",
    nombre: "FIU",
    web: "fiuapp.com/planes",
    entrada: "FIU es una tarjeta de fidelización por visitas o por gasto para Apple Wallet y Google Wallet, con planes Starter y Pro y el primer mes gratis.",
    resumen: "No tiene plan gratis: primer mes gratis",
    filas: [
      ["Plan gratis", F.gratis, "No: el primer mes gratis"],
      ["Avisos a tus clientes", F.avisos, "Solo en Pro (19,99 €/mes); Starter va sin avisos"],
      ["Móviles que suman puntos", F.moviles, "1 en Starter, hasta 3 en Pro"],
    ],
  },
  {
    id: "loyoo",
    nombre: "Loyoo",
    web: "loyoo.es",
    entrada: "Loyoo ofrece tarjetas de fidelización en Apple Wallet y Google Wallet con tres planes, desde 19,99 € al mes más IVA, y 30 días de prueba.",
    resumen: "No tiene plan gratis: 30 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 30 días de prueba"],
      ["Estadísticas y avisos en el plan de entrada", "Sí, en el plan Gratis", "No en Starter; desde Core (29,99 €/mes sin IVA)"],
      ["Aviso al pasar cerca de la tienda", "Sí, también en el plan Gratis", "No en Starter"],
    ],
  },
  {
    id: "swapstamp",
    nombre: "Swapstamp",
    web: "swapstamp.com/es/precios",
    entrada: "Swapstamp es una tarjeta de fidelización de Barcelona para Apple Wallet y Google Wallet, con un plan Pro y una prueba gratuita.",
    resumen: "No tiene plan gratis: prueba gratuita",
    filas: [
      ["Plan gratis", F.gratis, "No: prueba gratuita y luego el plan Pro"],
      ["Montaje en persona", "Sí, en Valencia, en los planes de pago", "Soporte por WhatsApp y email"],
    ],
  },
  {
    id: "loyaltify",
    nombre: "Loyaltify",
    web: "loyaltify.io/es",
    entrada: "Loyaltify ofrece tarjetas de puntos y de cashback en Apple Wallet y Google Wallet, con planes desde 19 € al mes y 14 días de prueba.",
    resumen: "No tiene plan gratis: 14 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 14 días de prueba"],
      ["Para empezar", F.empezar, "Hay que añadir los datos de pago para la prueba"],
    ],
  },
  {
    id: "loyalita",
    nombre: "Loyalita",
    web: "loyalita.es",
    entrada: "Loyalita ofrece tarjetas de fidelización en Apple Wallet y Google Wallet, con los planes Starter (25 €/mes) y Pro (49 €/mes) y prueba gratuita.",
    resumen: "No tiene plan gratis: prueba gratuita",
    filas: [
      ["Plan gratis", F.gratis, "No: prueba gratuita"],
      ["Avisos automáticos (primera visita, cuando deja de venir)", "Sí, también en el plan Gratis", "Solo en Pro (49 €/mes)"],
    ],
  },
  {
    id: "stampioo",
    nombre: "Stampioo",
    web: "stampioo.com/pricing",
    entrada: "Stampioo es una herramienta sueca de tarjetas para Apple Wallet y Google Wallet, con planes desde 29 € al mes más IVA y 30 días de prueba.",
    resumen: "No tiene plan gratis: 30 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 30 días de prueba"],
      ["Plan de pago más barato", `${basico.precio} €/mes sin IVA`, "29 €/mes sin IVA (Starter)"],
      ["Quién puede sumar puntos", F.moviles, "Hasta 3 personas del equipo en Starter"],
    ],
  },
  {
    id: "bonusqr",
    nombre: "BonusQR",
    web: "bonusqr.com/pricing",
    entrada: "BonusQR es una plataforma de fidelización con app propia para iOS y Android, tarjeta en Wallet y un plan Free sin límite de tiempo.",
    resumen: "Plan Free sin límite de tiempo, sin avisos a clientes",
    filas: [
      ["Avisos en el plan gratis", F.avisos, "No: las noticias por push y email empiezan en Basic"],
      ["Accesos en el plan gratis", "La caja y el panel del dueño, y tu equipo con su PIN", "1: solo el gerente"],
      ["Cómo se apunta el cliente", F.cliente, "Crea una cuenta y enseña su QR personal"],
    ],
  },
  {
    id: "walletap",
    nombre: "Walletap",
    web: "walletap.com/pricing",
    entrada: "Walletap es una plataforma de pases para Apple Wallet y Google Wallet pensada también para desarrolladores, con plan Free y planes desde 24 € al mes más IVA.",
    resumen: "Plan Free de 25 tarjetas",
    filas: [
      ["Plan gratis", F.gratis, "25 tarjetas, 1 local y 1 diseño"],
      ["Clientes en el plan de pago", F.clientes, "1.000 clientes activos al mes en Starter"],
    ],
  },
  {
    // Google ya nos enseñaba por «alternativas omniwallet» sin tener página (Search Console, 26-12-2026).
    id: "omniwallet",
    nombre: "Omniwallet",
    web: "omniwallet.net/precios",
    comprobado: COMPROBADO_NUEVAS,
    entrada: "Omniwallet es una plataforma española de fidelización omnicanal: une lo que cada cliente compra en la tienda y en la web, con integraciones para Shopify, WooCommerce, PrestaShop, TPV y CRM. Tiene un plan gratis de hasta 100 actividades al mes y planes de 39, 199 y 399 € al mes sin IVA. Si vendes sobre todo en el mostrador y no necesitas unir una tienda online, Fiddle es más sencillo de poner en marcha.",
    resumen: "Sí: hasta 100 actividades al mes; al pasarlas, la cuenta se pausa hasta el mes siguiente",
    filas: [
      ["Límite del plan gratis", `${TARJETAS_GRATIS} tarjetas en uso, sin contar las visitas`, "100 actividades al mes: cada compra que suma o canje que resta puntos es una"],
      ["Qué pasa al llegar al límite", "Las tarjetas que ya existen siguen sumando puntos; los clientes nuevos se apuntan a una lista de espera", "La cuenta se pausa y se reactiva al empezar el mes siguiente"],
      ["Plan de pago más barato", `${basico.precio} €/mes sin IVA`, "39 €/mes sin IVA (Starter)"],
      ["Grupos de clientes en los planes de pago", `En ${pro.nombre} (${pro.precio} €/mes sin IVA)`, "Segmentación desde Plus (199 €/mes sin IVA)"],
      ["Avisos automáticos en los planes de pago", `En ${pro.nombre} (${pro.precio} €/mes sin IVA)`, "Automatización de campañas desde Advanced (399 €/mes sin IVA)"],
    ],
  },
  {
    id: "sumup-fidelidad",
    nombre: "SumUp Fidelidad",
    web: "sumup.com/es-es/programa-de-fidelidad-de-sumup",
    comprobado: COMPROBADO_NUEVAS,
    entrada: "SumUp Fidelidad es el programa de recompensas de SumUp, gratis para los negocios que ya usan SumUp: el cliente descarga la app SumUp Local, añade su tarjeta de pago y suma puntos al pagar con ella. Si cobras con otro sistema, o prefieres que el cliente no instale nada ni dé los datos de su tarjeta, Fiddle funciona aparte del cobro.",
    resumen: "Gratis para los negocios que usan SumUp",
    filas: [
      ["Qué necesita la tienda", F.moviles, "Usar SumUp: se activa desde su panel de control"],
      ["Qué hace el cliente para apuntarse", F.cliente, "Descarga la app SumUp Local y añade su tarjeta de pago"],
      ["Cómo se suman los puntos", "Escaneando su tarjeta en la caja, pague como pague", "Al pagar con la tarjeta que añadió a la app"],
      ["Dónde ve el cliente sus puntos", "En la tarjeta con tu logo y tus colores, en Apple Wallet o Google Wallet", "En la app SumUp Local"],
    ],
  },
  {
    id: "fideliya",
    nombre: "Fideliya",
    web: "fideliyapass.com/es/pricing",
    comprobado: COMPROBADO_NUEVAS,
    entrada: "Fideliya es una herramienta de tarjetas para Apple Wallet y Google Wallet en cinco idiomas, con un plan gratis de 20 clientes y un plan Pro de 49,99 € al mes (39,99 € pagando el año).",
    resumen: "Sí: hasta 20 clientes y 1 envío de avisos al mes",
    filas: [
      ["Plan gratis", F.gratis, "20 clientes, 1 ubicación y 14 días de Pro incluidos"],
      ["Avisos en el plan gratis", F.avisos, "1 envío al mes"],
      ["Quién puede sumar puntos en el plan gratis", "La caja y el dueño, y tu equipo con su PIN", "Solo el propietario"],
      ["Plan de pago más barato", `${basico.precio} €/mes sin IVA`, "49,99 €/mes, o 39,99 €/mes pagando el año (Pro)"],
      ["Clientes en ese plan", "Sin límite", "2.500 clientes"],
    ],
  },
  {
    id: "loyalzoo",
    nombre: "Loyalzoo",
    web: "loyalzoo.com/pricing",
    comprobado: COMPROBADO_NUEVAS,
    entrada: "Loyalzoo es un programa de fidelización y suscripciones que se integra con TPV como Epos Now, Clover o Square, con planes de 77 y 167 $ al mes y 7 días de prueba.",
    resumen: "No tiene plan gratis: 7 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 7 días de prueba"],
      ["Plan de pago más barato", `${basico.precio} €/mes`, "77 $/mes (Grow)"],
      ["Moneda", F.euros, "Dólares"],
    ],
  },
  {
    id: "loyaltydog",
    nombre: "LoyaltyDog",
    web: "loyalty.dog/pricing",
    comprobado: COMPROBADO_NUEVAS,
    entrada: "LoyaltyDog es un programa de fidelización que se conecta con el TPV de Epos Now y con tiendas de Shopify y WooCommerce, por 29 $ al mes y local, con 30 días de prueba.",
    resumen: "No tiene plan gratis: 30 días de prueba",
    filas: [
      ["Plan gratis", F.gratis, "No: 30 días de prueba"],
      ["Moneda", F.euros, "Dólares"],
    ],
  },
];

const slugDe = (h) => `alternativa-a-${h.id}`;

const comprobadoDe = (h) => h.comprobado ?? COMPROBADO;

const pagina = (h) => ({
  comprobado: comprobadoDe(h),
  slug: slugDe(h),
  nombre: h.nombre,
  titulo: `Alternativa a ${h.nombre}: Fiddle, con plan gratis para siempre`,
  descripcion: `Fiddle frente a ${h.nombre}: tarjeta de fidelización en Apple Wallet y Google Wallet, gratis hasta ${TARJETAS_GRATIS} tarjetas y sin app para el cliente. Datos de su web, ${comprobadoDe(h)}.`.slice(0, 200),
  bloques: [
    { p: h.entrada },
    { p: `Si buscas una alternativa a ${h.nombre}, Fiddle es una tarjeta de fidelización digital hecha en Valencia para cafeterías y pequeños comercios, con un plan gratis que no caduca.` },
    { h2: `Fiddle frente a ${h.nombre}` },
    { tabla: { cabecera: ["", "Fiddle", h.nombre], filas: h.filas } },
    { fuente: `Lo de ${h.nombre} sale de su web (${h.web}), consultada el ${comprobadoDe(h)}. Los precios y planes pueden haber cambiado desde entonces: míralos allí antes de decidir.` },
    { h2: "Qué te da Fiddle" },
    { lista: LO_DE_FIDDLE },
    { h2: "Precio de Fiddle" },
    { p: precios },
    { p: `Puedes [probar la demo](/home/tarjeta) con el nombre de tu negocio, [crear la tarjeta gratis](/alta) o ver [Fiddle frente a todas las alternativas](/home/${HUB_SLUG}).` },
  ],
});

const HUB_SLUG = "alternativas";

const HUB = {
  comprobado: COMPROBADAS,
  slug: HUB_SLUG,
  nombre: "Todas",
  titulo: "Alternativas para la tarjeta de fidelización digital: comparativa 2026",
  descripcion: `Fiddle frente a ${HERRAMIENTAS.length} herramientas de tarjetas de fidelización en Apple Wallet y Google Wallet: quién tiene plan gratis para siempre. Datos de sus webs, diciembre de 2026.`.slice(0, 200),
  bloques: [
    { p: "Hay muchas herramientas para pasar la tarjeta de puntos de cartón al móvil. Casi todas se pagan desde el primer mes, tras una prueba de unos días. Hemos mirado la página de precios de cada una para ver cómo se empieza." },
    { h2: "¿Quién tiene plan gratis para siempre?" },
    {
      tabla: {
        cabecera: ["", "Plan gratis"],
        filas: [["Fiddle", F.gratis], ...HERRAMIENTAS.map((h) => [h.nombre, h.resumen])],
      },
    },
    { fuente: `Datos de la web de cada herramienta, consultadas ${COMPROBADAS}. Pueden haber cambiado desde entonces.` },
    { h2: "Fiddle frente a cada una" },
    { lista: HERRAMIENTAS.map((h) => `[Alternativa a ${h.nombre}](/home/${slugDe(h)})`) },
    { h2: "Qué te da Fiddle" },
    { lista: LO_DE_FIDDLE },
    { h2: "Precio de Fiddle" },
    { p: precios },
    { p: "Si estás eligiendo, lee también [la comparativa para cafeterías del blog](/home/blog/mejores-apps-tarjeta-fidelizacion-cafeterias) o [prueba la demo](/home/tarjeta)." },
  ],
};

// La página oficial de precios (/home/precios): la buscan los asistentes cuando les
// preguntan «cuánto cuesta Fiddle». Sin ella, uno citaba los precios de un directorio y
// decía no encontrar los nuestros. Sale de datos.js, como la portada.
export const PRECIOS = {
  slug: "precios",
  nombre: "Precios",
  titulo: "Precios de Fiddle: Gratis, Básico y Pro",
  descripcion: `Cuánto cuesta Fiddle, la tarjeta de fidelización en Apple Wallet y Google Wallet: gratis para siempre hasta ${TARJETAS_GRATIS} tarjetas, Básico ${basico.precio} €/mes y Pro ${pro.precio} €/mes, sin IVA.`.slice(0, 200),
  bloques: [
    { p: `Fiddle tiene tres planes. El ${gratis.nombre} no caduca y lleva todas las funciones hasta ${TARJETAS_GRATIS} tarjetas en uso. Los de pago no tienen límite de tarjetas. Todos los precios son sin IVA y sin permanencia.` },
    {
      tabla: {
        cabecera: ["", "Precio", "Para quién"],
        filas: PLANES.map((p) => [
          p.nombre,
          p.precio ? `${p.precio} €/mes, o ${p.anual} €/año (${mensualDelAnual(p)} €/mes)` : "0 €, para siempre",
          p.lema,
        ]),
      },
    },
    ...PLANES.flatMap((p) => [{ h2: `Qué incluye el plan ${p.nombre}` }, { lista: incluyeDe(p, { aMedida: especialesActivos() }) }, ...(p.nota ? [{ p: p.nota }] : [])]),
    { h2: "Cómo se empieza" },
    { p: `El plan ${gratis.nombre} te lo das de alta tú, [desde la web](/alta), en unos minutos y sin tarjeta bancaria. Los de pago se piden por WhatsApp: ${conDiseno("vamos a tu tienda")}, en Valencia, y te dejamos la tarjeta montada. En otra ciudad, la preparamos contigo por WhatsApp.` },
    { h2: "Lo que no se paga" },
    { lista: [
      "Ni alta ni permanencia: se cambia de plan o se deja cuando quieras.",
      "Ni aparatos ni TPV: la caja es cualquier móvil de la tienda.",
      "Ni la app del cliente: guarda la tarjeta en Apple Wallet o Google Wallet.",
      "Ni los avisos: llegan a la tarjeta, sin SMS.",
    ] },
    { p: `¿Lo comparas con otras herramientas? Mira [Fiddle frente a las alternativas](/home/${HUB_SLUG}).` },
  ],
};

/** El índice primero y luego una por herramienta. */
export const ALTERNATIVAS = [HUB, ...HERRAMIENTAS.map(pagina)];

export const alternativaPorSlug = (slug) => ALTERNATIVAS.find((p) => p.slug === slug) ?? null;
