// ============================================================================
// LO QUE DICE LA WEB DE FIDDLE (/home)
// ----------------------------------------------------------------------------
// Precios y contacto viven aquí y en ningún otro sitio: si cambia una cifra o un
// teléfono, se cambia una vez y sale igual en la cabecera, en cada plan y al pie.
// ============================================================================

export const WHATSAPP = "34607025018"; // sin «+» ni espacios: es lo que pide wa.me
export const TELEFONO_VISIBLE = "607 02 50 18";
export const CORREO = "esfiddle@gmail.com"; // el de la empresa (13-10-2026)

const ASUNTO = "fiddle para mi cafetería";
const CUERPO = "Hola, me interesa fiddle para mi cafetería.";

/** Abre WhatsApp (app en el móvil, web en el ordenador) con el mensaje ya escrito. */
export const enlaceWhatsApp = (texto = CUERPO) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
/** Para pedir una tarjeta hecha a medida (app/AMedida.js). `de`: quién escribe, si ya tiene tienda, y su `plan` (el id). */
export const enlaceAMedida = (de = null, plan = null) => {
  const suyo = PLANES.find((p) => p.id === plan)?.nombre;
  return enlaceWhatsApp(`Hola${de ? `, soy de ${de}${suyo ? ` (plan ${suyo})` : ""}` : ""}. Quiero una tarjeta hecha a medida. Me la imagino así: `);
};

/** Abre la app de correo del teléfono (o la que tenga el ordenador) con el correo empezado. */
export const enlaceCorreo = (asunto = ASUNTO, cuerpo = CUERPO) =>
  `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;

/**
 * Lo mismo en Gmail web. En un ordenador sin app de correo configurada, un
 * mailto: no hace nada al pulsarlo; Gmail abre el correo ya escrito.
 */
export const enlaceGmail = (asunto = ASUNTO, cuerpo = CUERPO) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(CORREO)}&su=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;

// Los planes (24-11-2026): Gratis, Básico y Pro; Esencial y Plus ya no existen. Las frases
// dicen lo que la app hace hoy; nada de promesas que la tienda no vaya a encontrar al entrar.
//
// Lo que la app deja usar a cada plan lo decide el admin en /admin → Planes
// (lib/planes.js) y esta página NO lo lee: si cambia allí, se cambia aquí a mano.
//
// Gratis lo tiene todo con tope de tarjetas EN USO: las que nadie guardó ni usó no
// cuentan. Al llegar al tope, los clientes nuevos se apuntan a una lista de espera y
// reciben su tarjeta cuando la tienda pasa a un plan de pago. Se da de alta sola, en /alta.
// Los de pago, sin límite, se piden por WhatsApp (aún no se pagan solos):
// - Básico: 29 € al mes o 290 € al año (2 meses gratis). Promociones y estadísticas.
// - Pro: 49 € al mes o 490 € al año (2 meses gratis). Todo.
export const TARJETAS_GRATIS = 50;
export const RUTA_ALTA = "/alta";

export const PLANES = [
  {
    id: "gratis",
    nombre: "Gratis",
    precio: 0,
    periodo: "para siempre",
    lema: `Con todo, hasta ${TARJETAS_GRATIS} tarjetas.`,
    boton: "Empezar gratis",
    enlace: RUTA_ALTA,
    incluye: [
      `Hasta ${TARJETAS_GRATIS} tarjetas en uso, en Apple Wallet y Android`,
      "Con tu logo, tus colores y tu premio",
      "La caja en el móvil de la tienda",
      "Tu QR para el mostrador",
      "Estadísticas, grupos y avisos a cada grupo",
      "Promociones, avisos automáticos y programados",
      "«Abierto hasta…» y aviso al pasar cerca de tu tienda",
      "Tu equipo en la caja, cada uno con su PIN",
      "Lo montas tú, desde tu panel",
    ],
    nota: `Si llegas a las ${TARJETAS_GRATIS}, tus clientes nuevos se apuntan a una lista de espera y les llega la tarjeta cuando pases a un plan de pago.`,
  },
  {
    id: "basico",
    nombre: "Básico",
    precio: 29,
    anual: 290,
    periodo: "al mes",
    lema: "Sin límite, con promociones.",
    incluye: [
      "Tarjetas sin límite, en Apple Wallet y Android",
      "Con tu logo, tus colores y tu premio",
      "La caja en el móvil de la tienda",
      "Tu QR para el mostrador",
      "Promociones al momento, a todos tus clientes a la vez",
      "Las estadísticas de tus clientes",
      "Te la dejamos montada",
    ],
  },
  {
    id: "pro",
    nombre: "Pro",
    precio: 49,
    anual: 490,
    periodo: "al mes",
    lema: "Sin límite y con todo.",
    destacado: true,
    etiqueta: "Todo incluido",
    incluye: [
      "Todo lo del Básico",
      "Tus clientes por grupos, y avisos a cada grupo",
      "Avisos automáticos y programados",
      "«Abierto hasta…» y aviso al pasar cerca de tu tienda",
      "Tu equipo en la caja, cada uno con su PIN",
    ],
  },
];

// La tarjeta a medida va incluida en Pro (28-12-2026, lo decidió Víctor): UNA por tienda. En los demás
// planes se pide igual y se le da precio. Es un trabajo nuestro, no una función de la app: por eso no
// está en FUNCIONES (lib/planes.js) ni en `incluye`, y solo se cuenta donde se ofrece (`aMedida`:
// especialesActivos, lib/tipos/disponibles.js, que esto lo lee también el navegador).
export const A_MEDIDA = "Tu tarjeta, dibujada a medida";
/** Lo que lleva un plan, línea a línea: lo que pinta la web. */
export const incluyeDe = (plan, { aMedida = false } = {}) => (aMedida && plan.id === "pro" ? [plan.incluye[0], A_MEDIDA, ...plan.incluye.slice(1)] : plan.incluye);

/** Un plan de pago, pagado por adelantado: lo que sale al mes. */
export const mensualDelAnual = (plan) => (plan.anual ? (plan.anual / 12).toFixed(2).replace(".", ",") : null);

/** El mensaje de WhatsApp con el plan elegido, para que la conversación empiece por ahí. */
export const mensajeDePlan = (plan) =>
  plan.anual
    ? `Hola, me interesa el plan ${plan.nombre} de fiddle (${plan.precio} € al mes, o ${plan.anual} € al año) para mi cafetería.`
    : `Hola, me interesa el plan ${plan.nombre} de fiddle para mi cafetería.`;

// Lo que se enseña de La Delicantería (Valencia), primer cliente. Jesús dio el visto
// bueno a que salga su nombre. Sacado de su base con consultas de solo lectura; los
// segundos, el 09-11-2026 (vueltos a mirar el 03-12-2026: igual), y las semanas, el
// 03-12-2026. Si se actualiza, todas las semanas a la vez y con la misma cuenta.
// - segundos: media del escaneo (evento «alta») a tenerla en el Wallet («instalado»)
//   sin el 5 % de cada punta. Sin recortar sale hora y media: unos pocos la guardan
//   en casa horas después. La mitad tarda 6 s y el 95 %, menos de un minuto.
// - semanas: visitas de cada semana (lunes a domingo, hora de Madrid), contadas como
//   `soloVisitas` del panel (de la misma tarjeta, a menos de 3 h del movimiento
//   anterior, es la misma visita). Solo semanas enteras: la del 05-10 no (abrieron el
//   martes 06) y la del 12-10 tampoco (el lunes fue festivo y casi no abrieron).
//   El 09-11 salían un 2-5 % menos para las mismas semanas: no se sabe con qué cuenta
//   exacta, y por eso se rehicieron todas.
export const DELICANTERIA = {
  segundos: 9,
  mitad: 6,
  semanas: [
    { semana: "19 oct", visitas: 362 },
    { semana: "26 oct", visitas: 447 },
    { semana: "2 nov", visitas: 474 },
    { semana: "9 nov", visitas: 473 },
    { semana: "16 nov", visitas: 519 },
    { semana: "23 nov", visitas: 528 },
  ],
};
