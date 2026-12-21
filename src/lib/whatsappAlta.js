// ============================================================================
// ESCRIBIR POR WHATSAPP A QUIEN SE DIO DE ALTA SOLA (21-12-2026)
// ----------------------------------------------------------------------------
// En diciembre se dieron de alta solas unas quince cafeterías desde /alta y casi
// ninguna llegó a dar una tarjeta a un cliente de verdad: cuatro no eligieron ni
// su contraseña y las demás se quedaron en su propia tarjeta de prueba. Lo que
// más mueve eso es que una persona le escriba a tiempo, y ya tenemos WhatsApp
// Business. Esto arma el enlace `wa.me` al teléfono que dejó en el alta, con el
// mensaje que toca según cómo va su tienda: lo abre Víctor o Diego desde el admin
// (o desde el correo del alta), lo lee y lo manda él. Nunca sale solo.
//
// Puro: lo usan el admin (en el navegador) y el correo del alta (en el servidor).
// ============================================================================

/**
 * Las cifras que pide wa.me (sin «+» ni espacios), o null si no hay número.
 * Las altas desde el 11-12-2026 llevan su prefijo («+34 612…»); las de antes, a
 * veces no: un móvil español de 9 cifras se toma como +34.
 */
export function numeroWhatsApp(telefono) {
  if (typeof telefono !== "string") return null;
  const t = telefono.trim();
  let cifras = t.replace(/\D/g, "");
  if (t.startsWith("00")) cifras = cifras.slice(2);
  else if (!t.startsWith("+") && /^[67]\d{8}$/.test(cifras)) cifras = `34${cifras}`;
  return cifras.length >= 10 && cifras.length <= 15 ? cifras : null;
}

/** El enlace que abre la conversación con el texto ya escrito (null sin número). */
export function enlaceWhatsAppA(telefono, texto) {
  const n = numeroWhatsApp(telefono);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null;
}

/** Solo el nombre de pila: «Hola Ana», no «Hola Ana María García López». */
const pila = (nombre) => (typeof nombre === "string" && nombre.trim() ? nombre.trim().split(/\s+/)[0] : "");

/** Quién firma: lo elige el admin (cada uno escribe desde el mismo WhatsApp Business). */
export const FIRMAS = ["Víctor", "Diego"];

/**
 * Los mensajes, de la primera hora a cuando ya tiene clientes. `texto` recibe
 * `{ nombre, tienda, firma, tarjetas }`. Cortos y con UNA pregunta: es un
 * WhatsApp, no un correo. Nada que prometa lo que la app no hace.
 */
export const MENSAJES = [
  {
    id: "sinEntrar",
    nombre: "No eligió su contraseña",
    texto: ({ nombre, tienda, firma }) =>
      `Hola${nombre ? ` ${nombre}` : ""}, soy ${firma}, de fiddle. Vi que empezaste a abrir ${tienda} pero no llegaste a elegir tu contraseña. ¿Te mando por aquí un enlace nuevo para terminarlo? Son dos minutos.`,
  },
  {
    id: "bienvenida",
    nombre: "Recién llegada",
    texto: ({ nombre, tienda, firma }) =>
      `Hola${nombre ? ` ${nombre}` : ""}, soy ${firma}, de fiddle. Gracias por dar de alta ${tienda}. Si quieres, te ayudo a dejarla lista hoy: en cinco minutos tienes el QR en el mostrador y tu tarjeta en el móvil. ¿Te lo cuento por aquí o te llamo?`,
  },
  {
    id: "sinQr",
    nombre: "Sin QR en el mostrador",
    texto: ({ nombre, tienda, firma }) =>
      `Hola${nombre ? ` ${nombre}` : ""}, soy ${firma}, de fiddle. ¿Qué tal con ${tienda}? Lo que falta para que tus clientes la guarden es el QR del mostrador. ¿Te lo mando por aquí listo para imprimir?`,
  },
  {
    id: "sinClientes",
    nombre: "QR puesto, sin clientes",
    texto: ({ nombre, tienda, firma }) =>
      `Hola${nombre ? ` ${nombre}` : ""}, soy ${firma}, de fiddle. ¿Cómo van los primeros días de la tarjeta de ${tienda}? Lo que mejor funciona es ofrecerla al cobrar: «¿te pongo la tarjeta de puntos en el móvil? Es escanear esto». Los primeros veinte son los que cuestan. ¿Te ayudo con algo?`,
  },
  {
    id: "conClientes",
    nombre: "Ya tiene clientes",
    texto: ({ nombre, tienda, firma, tarjetas }) =>
      `Hola${nombre ? ` ${nombre}` : ""}, soy ${firma}, de fiddle. ¡${tienda} ya tiene ${tarjetas} clientes con su tarjeta! ¿Cómo lo ves? Si hay algo que te estorbe o que echas en falta, dímelo y lo miramos.`,
  },
];

/** A partir de cuántas tarjetas tiene clientes: la primera suele ser la del dueño probándola. */
export const TARJETAS_CON_CLIENTES = 3;

/**
 * El mensaje que toca según cómo va: `entra` (ya eligió su contraseña), `qr`
 * (hizo ese primer paso) y `tarjetas` (las de la tienda).
 */
export function mensajeQueToca({ entra, qr, tarjetas = 0 }) {
  if (!entra) return "sinEntrar";
  if (tarjetas >= TARJETAS_CON_CLIENTES) return "conClientes";
  if (qr) return "sinClientes";
  // Entró hace nada y aún no ha tocado el QR: la bienvenida. El aviso de «sin QR»
  // lo elige a mano quien escribe cuando ya pasó un día.
  return "bienvenida";
}

/** El texto de un mensaje con los datos de la tienda. */
export function textoDeMensaje(id, { alta = {}, tienda, firma = FIRMAS[0], tarjetas = 0 } = {}) {
  const m = MENSAJES.find((x) => x.id === id) ?? MENSAJES[1];
  return m.texto({ nombre: pila(alta.nombre), tienda, firma, tarjetas });
}
