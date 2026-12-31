import { especialesActivos } from "@/lib/tipos/disponibles";
import { conDiseno } from "./paginas";
import { CORREO, TARJETAS_GRATIS, TELEFONO_VISIBLE } from "./datos";
import { SEGUNDOS_DESHACER } from "@/lib/acciones";
import { SEGUNDOS_SIN_TOCAR } from "@/lib/sinTocar";
import { HORAS_PIN } from "@/lib/plantilla";
import { DIAS_BAJA_TIENDA, MESES_ESPERA, MESES_SIN_USO } from "@/lib/legal";

// ============================================================================
// EL CENTRO DE AYUDA (/home/ayuda y /home/ayuda/<slug>, 20-12-2026)
// ----------------------------------------------------------------------------
// Cómo se usa fiddle, paso a paso, para el dueño de una tienda. Lo pidieron los
// asistentes (ChatGPT, 20-12-2026): preferían otra herramienta por tener «documentación
// más detallada en la web». Cada página cuenta lo que HACE el código: las cifras salen
// de sus constantes y, si una pantalla cambia de sitio, cambia aquí también.
// Mismos bloques que el blog (blog/Articulo.js) y nada de «sello»: son puntos.
// ============================================================================

// Con las tarjetas especiales, la pestaña «Puntos» del editor se llama «Estilo» (EditorTarjeta.js).
const ESPECIALES = especialesActivos(), PUNTOS = ESPECIALES ? "Estilo" : "Puntos";

export const ACTUALIZADO = "20 de diciembre de 2026";

const PAGINAS = [
  {
    slug: "empezar",
    grupo: "Empezar",
    titulo: "Cómo empezar con Fiddle: de cero a la primera tarjeta",
    descripcion: "Darse de alta, elegir las contraseñas, diseñar la tarjeta y poner el QR en el mostrador. Unos diez minutos y sin instalar nada.",
    bloques: [
      { p: "Fiddle se usa desde el navegador del móvil o del ordenador: no hay nada que instalar ni para la tienda ni para sus clientes. Estos son los pasos desde que te das de alta hasta que el primer cliente tiene su tarjeta." },
      { h2: "1. Date de alta" },
      { p: `En [la página de alta](/alta) pones el nombre de la tienda, tu nombre, tu correo, un teléfono y marcas el local en el mapa. La tienda nace en el plan Gratis, que no caduca y lleva todo hasta ${TARJETAS_GRATIS} tarjetas en uso. Si antes has probado [el diseñador de la web](/home/tarjeta), la tienda empieza con ese diseño.` },
      { h2: "2. Elige tus contraseñas" },
      { p: "Justo después eliges dos accesos: el tuyo (el del dueño, con tu correo) y el de la caja (un usuario y una contraseña para el móvil del mostrador). Aconsejamos una frase de al menos 10 caracteres, como «un café por favor»: es más larga y más fácil de recordar que una contraseña con símbolos." },
      { h2: "3. Los primeros pasos" },
      { p: "Al entrar, la pestaña Tienda te guía con cuatro pasos. Solo los dos primeros hacen falta para empezar:" },
      {
        pasos: [
          "Diseña la tarjeta: el logo, los colores, el icono de los puntos y el premio. Ver [cómo diseñar la tarjeta](/home/ayuda/disenar-la-tarjeta).",
          "Pon el QR en el mostrador: desde Tienda → «QR y tag del mostrador» lo descargas o lo imprimes en una hoja lista para el mostrador (apaisada, vertical o un triángulo que se dobla, en PDF).",
          "Pruébala en tu móvil: escanea tu propio QR, guárdate la tarjeta y súmate un punto desde la caja. Verás cómo le llega el aviso al cliente.",
          "Pon el horario: con él la tarjeta puede decir «Abierto hasta las 14:00» y los avisos salen a horas razonables.",
        ],
      },
      { aviso: "Los pasos guían, no bloquean: el QR da tarjetas de verdad desde el primer minuto. Las tarjetas que saques para probar son tarjetas normales; si molestan, se borran desde la ficha del cliente." },
      { h2: "4. Abre la caja en el móvil del mostrador" },
      { p: "En el móvil que vaya a estar en el mostrador, entra con el usuario de la caja. Desde ahí se escanean las tarjetas y se suman los puntos. Ver [cómo funciona la caja](/home/ayuda/la-caja)." },
      { h2: "¿Te lo montamos nosotros?" },
      { p: `En los planes de pago, sí. En Valencia ${conDiseno("vamos a la tienda")}, la dejamos montada y se la explicamos al equipo; en otra ciudad, la preparamos contigo por WhatsApp. Escríbenos: [soporte y contacto](/home/ayuda/soporte).` },
    ],
  },
  {
    slug: "disenar-la-tarjeta",
    grupo: "Empezar",
    titulo: "Diseñar la tarjeta: logo, colores, puntos y premio",
    descripcion: "Cómo funciona el editor de la tarjeta de Fiddle: lo que ves es lo que le llega al cliente, en Apple Wallet y en Google Wallet a la vez.",
    bloques: [
      { p: `La tarjeta se diseña en Tienda → «Editar tarjeta». A un lado está la tarjeta tal como la verá el cliente, en Apple Wallet y en Google Wallet a la vez; al otro, cinco pestañas: Premios, ${PUNTOS}, Color, Marca y Más. Tocar un trozo de la tarjeta (el logo, la banda de los puntos, el premio) lleva directo a su pestaña.` },
      { aviso: "La vista previa se dibuja con las mismas funciones que firman la tarjeta de verdad: no es una maqueta. Lo que ves es lo que le llega al cliente." },
      { h2: "Premios" },
      { p: "Cuántos puntos hacen falta y qué se gana: «café gratis», «un cruasán», «10 % de descuento». Puede haber hasta tres cartillas en la misma tarjeta, por ejemplo una de cafés y otra de bollería, cada una con su premio. También se pueden regalar puntos al empezar: la tarjeta nueva no empieza en 0 de 6 sino, por ejemplo, en 2 de 8. Son las mismas visitas hasta el premio, pero con camino hecho el cliente vuelve más." },
      { h2: PUNTOS },
      ...(ESPECIALES ? [{ p: `Aquí se elige la clase de tarjeta. La clásica se cambia pieza a pieza. Las especiales ya están dibujadas y ocupan la tarjeta entera: eliges una, su color, y sale con tu nombre, tu icono y tu premio. Y si te imaginas otra, ${conDiseno("te la dibujamos")}: va incluida en el plan Pro.` }] : []),
      { p: "Cómo se dibuja la cuenta en la banda de la tarjeta: casillas, el icono que se va llenando, porciones, una pizza, una barra, anillos o la cifra grande. El icono se elige entre unos 40 dibujados (taza, cruasán, helado, tijeras…) o se sube uno propio." },
      { h2: "Color y Marca" },
      { p: "Paletas pensadas para que todo se lea bien, fondo liso o en degradado, y tu logo, cuadrado o ancho. Lo que subes (logo, icono o una foto para la banda) se encuadra antes, como la foto de un perfil: arrastras, acercas y ves debajo cómo quedará." },
      { h2: "Más" },
      { p: "Lo que sale en la información de la tarjeta (la «i» de Apple Wallet y el detalle de Google Wallet): cómo funciona, tu teléfono, tu web y tu Instagram. Los dos recuadros de debajo de la tarjeta son para poner botones: reservar, pedir, llamar… Salen en los iPhone con iOS 27." },
      { h2: "Guardar" },
      { p: "Antes de guardar te lo pregunta, porque guardar pone al día la tarjeta de todos tus clientes en sus móviles. Se hace en silencio: no les suena ningún aviso por un cambio de diseño." },
      { p: "¿Quieres verlo antes de darte de alta? [Diseña tu tarjeta en la web](/home/tarjeta), sin registrarte." },
    ],
  },
  {
    slug: "como-la-guarda-el-cliente",
    grupo: "Empezar",
    titulo: "Cómo guarda el cliente la tarjeta (sin descargar ninguna app)",
    descripcion: "El cliente escanea el QR del mostrador y guarda la tarjeta en Apple Wallet o Google Wallet. Qué ve en iPhone y en Android, y qué pasa si vuelve a escanear.",
    bloques: [
      { p: "El cliente no descarga ninguna aplicación ni crea ninguna cuenta. Escanea el QR del mostrador con la cámara del móvil (o acerca el móvil al tag NFC, si la tienda tiene uno) y la tarjeta se abre lista para guardar." },
      {
        tabla: {
          cabecera: ["Móvil", "Dónde la guarda", "Cómo le llegan los avisos"],
          filas: [
            ["iPhone", "Apple Wallet, que ya viene en el iPhone", "En la pantalla de bloqueo, desde la propia tarjeta"],
            ["Android", "Google Wallet", "En la pantalla de bloqueo, desde la propia tarjeta"],
            ["Android sin Google Wallet", "La tarjeta web, que se instala en la pantalla de inicio", "Avisos del navegador, si los activa"],
          ],
        },
      },
      { h2: "¿Se le pide el nombre?" },
      { p: "Tú decides, en Ajustes → «Pedir el nombre al escanear». Apagado (lo normal), el cliente escanea y va directo a guardar la tarjeta: un paso menos en el mostrador. Encendido, se le pide solo el nombre, para que en la caja sepas a quién atiendes. Nunca se le pide el correo ni el teléfono." },
      { h2: "Si vuelve a escanear" },
      { p: "Quien ya tiene tarjeta y vuelve a escanear el QR desde el mismo móvil recibe la misma tarjeta, con sus puntos: no se le crea otra. En iPhone, si la quitó del Wallet y la vuelve a añadir, recupera sus puntos." },
      { h2: "Qué ve el cliente" },
      { p: "Su tarjeta con tus colores, su cuenta de puntos, el premio y un QR con un código de 3 caracteres debajo, que es lo que lee la caja. Su nombre no va en la tarjeta: lo sabe él y lo ve la caja." },
      { p: "Más detalle sobre las diferencias: [Apple Wallet y Google Wallet](/home/ayuda/apple-wallet-y-google-wallet)." },
    ],
  },
  {
    slug: "la-caja",
    grupo: "En el mostrador",
    titulo: "La caja: escanear la tarjeta y sumar puntos",
    descripcion: "Cómo se suma un punto desde el móvil del mostrador, qué hacer si el QR no se lee, cómo corregir un error y qué pasa si nadie toca la pantalla.",
    bloques: [
      { p: "La caja es el móvil de la tienda (cualquier móvil sirve, y puede haber varios). Se entra con el usuario y la contraseña de la caja, y la sesión dura 30 días y se alarga sola con el uso: el móvil fijo del mostrador no te la pide cada día." },
      { h2: "Sumar un punto" },
      {
        pasos: [
          "Toca el botón grande de escanear y enfoca el QR de la tarjeta del cliente.",
          "Se abre su ficha: cuántos puntos lleva, cuántas visitas y cuándo fue su último punto.",
          "Toca sumar en su cartilla. El punto se ve al momento en la caja y le llega a su tarjeta en el móvil en unos segundos.",
        ],
      },
      { p: "Si la cámara no lee el QR (pantalla rota, poco brillo), teclea el código de 3 caracteres que sale debajo del QR en su tarjeta y pulsa «Abrir»." },
      { h2: "Corregir un error" },
      { p: "Cada cartilla tiene un «−» pequeño para quitar un punto sumado de más. Y si te has liado con varias cosas en la misma ficha, «Deshacer cambios» deja la tarjeta como estaba al escanearla. Se desliza en vez de pulsarse, para que no se toque sin querer." },
      { h2: "Varias cartillas" },
      { p: "Si la tarjeta tiene dos o tres cartillas (por ejemplo, cafés y bollería), cada una tiene su fila en la ficha, con su cuenta y su premio. Ver [los premios](/home/ayuda/premios)." },
      { h2: "Vuelve sola al escáner" },
      { p: `Si nadie toca la ficha durante ${SEGUNDOS_SIN_TOCAR} segundos, la caja vuelve sola al escáner, lista para el siguiente cliente. Antes de irse guarda lo pendiente, y los últimos segundos se ven en una pastilla arriba. Se apaga en los ajustes rápidos de ese móvil («Volver solo»), donde también está el modo oscuro.` },
      { h2: "Con equipo" },
      { p: "Si cada empleado suma desde su móvil y quieres saber quién dio cada punto, mira [el equipo y el PIN](/home/ayuda/equipo-y-pin)." },
    ],
  },
  {
    slug: "premios",
    grupo: "En el mostrador",
    titulo: "Los premios: darlo ahora o guardarlo para otro día",
    descripcion: "Qué pasa cuando un cliente llena la cartilla: el premio ahora o guardado, cómo se ve en su tarjeta y cómo deshacer un premio dado sin querer.",
    bloques: [
      { p: "Cuando un cliente llena la cartilla, la caja pregunta: «¿lo quiere ahora o se lo guardas?»." },
      {
        lista: [
          "Dar ahora: el premio se entrega y la cartilla vuelve a empezar.",
          "Guardar: la cartilla vuelve a empezar y el premio queda guardado en su tarjeta para otro día. Puede ir sumando puntos mientras tanto.",
          "Usar un guardado: en la ficha salen sus premios guardados, cada uno con su botón «Usar».",
        ],
      },
      { h2: "En la tarjeta del cliente" },
      { p: "La tarjeta dice qué premio tiene, no solo cuántos: «TU PREMIO ¡café gratis!». Con dos cartillas, los premios guardados se dibujan bajo la cuenta de su cartilla (las tazas, las galletas), y la lista entera está en la información de la tarjeta." },
      { h2: "Un premio dado sin querer" },
      { p: `Dar, guardar o usar un premio se puede deshacer durante ${SEGUNDOS_DESHACER} segundos, como el «deshacer envío» del correo. Si lo deshaces, es como si no hubiera pasado: no queda en las cuentas ni le llega ningún aviso al cliente.` },
      { h2: "Avisar de los premios sin recoger" },
      { p: "Una de las metas de los avisos automáticos es que recojan sus premios: a quien tiene uno esperando le llega un recordatorio. Ver [los avisos](/home/ayuda/avisos)." },
    ],
  },
  {
    slug: "avisos",
    grupo: "Clientes y avisos",
    titulo: "Avisos y promociones en la tarjeta del móvil",
    descripcion: "Cómo mandar una promoción a todos o a un grupo, cómo funcionan los avisos automáticos de Fiddle y a quién le llegan.",
    bloques: [
      { p: "Los avisos llegan a la propia tarjeta y salen en la pantalla de bloqueo del cliente, sin app y sin SMS. Todo está en la pestaña Avisos." },
      { aviso: "Solo le llegan a quien tiene la tarjeta guardada en el móvil (Apple Wallet, Google Wallet o la tarjeta web con avisos activados). La pantalla te dice a cuántos llegará antes de enviar." },
      { h2: "Automáticos: cuatro metas" },
      { p: "En vez de configurar reglas, eliges qué quieres conseguir y enciendes su interruptor:" },
      {
        lista: [
          "Que recojan sus premios: a quien tiene un premio esperando.",
          "Que completen la cartilla: a quien le falta poco para el premio.",
          "Que vuelvan una segunda vez: a quien vino una vez y no ha vuelto.",
          "Recuperar a quien deja de venir: medido con el ritmo de cada cliente. Quien viene a diario y falta una semana no se ha ido; quien viene cada mes, tampoco.",
        ],
      },
      { p: "Fiddle decide el resto: cada aviso sale a la hora en que ese cliente suele venir, como mucho uno al día y con pausa entre avisos, para no cansar. El texto lo puedes cambiar con el lápiz y volver al nuestro de un toque." },
      { h2: "Enviar una promoción" },
      {
        pasos: [
          "En Avisos → Enviar, escribe el mensaje.",
          "Elige a quién: a todos, a todos «solo ese día» (el mensaje se quita solo al cerrar) o a un grupo de clientes (los que se alejan, los que están a un punto del premio…).",
          "Envíalo ahora o elige una hora de hoy o de mañana.",
        ],
      },
      { p: "En la tarjeta, el mensaje sale bajo la banda de los puntos y también entero en su información. Una promoción para todos se queda hasta que la quitas; uno personal se va en la siguiente visita del cliente." },
      { h2: "Aviso al pasar cerca" },
      { p: "Con la ubicación de la tienda puesta (Tienda → Ubicación), la tarjeta puede salir en la pantalla de bloqueo cuando el cliente pasa cerca, con un mensaje tuyo. En iPhone caben hasta 10 ubicaciones." },
      { h2: "Quien no quiere promociones" },
      { p: "Cada cliente puede apagar las promociones desde su propia tarjeta. A partir de ahí no le llega ninguna por ningún canal; los avisos de sus puntos y premios, sí. Ver [privacidad y RGPD](/home/ayuda/privacidad-y-rgpd)." },
      { h2: "Límites de cada móvil" },
      { p: "Google Wallet deja como mucho 3 avisos al día por tarjeta. Apple Wallet avisa cuando cambia algo de la tarjeta, por eso el mensaje va siempre en el mismo sitio de la tarjeta: así suena siempre." },
    ],
  },
  {
    slug: "apple-wallet-y-google-wallet",
    grupo: "Clientes y avisos",
    titulo: "Apple Wallet, Google Wallet y la tarjeta web: diferencias",
    descripcion: "Qué cambia entre la tarjeta de Fiddle en iPhone, en Android con Google Wallet y la tarjeta web: aspecto, avisos y cómo se ponen al día.",
    bloques: [
      { p: "Fiddle da la misma tarjeta en los tres sitios, con los mismos puntos, el mismo QR y el mismo código. Cambia lo que deja cada plataforma." },
      {
        tabla: {
          cabecera: ["", "Apple Wallet (iPhone)", "Google Wallet (Android)", "Tarjeta web (Android)"],
          filas: [
            ["Hay que instalar algo", "No, viene en el iPhone", "No, viene en la mayoría de Android", "No, se abre en el navegador"],
            ["Aspecto", "Tus colores, tu logo y la banda de puntos dibujada", "Un color de fondo, tu logo y la cuenta de cada cartilla", "Igual que la de Apple"],
            ["Se pone al día", "Sola, en segundos", "Sola, en segundos", "Sola, mientras está abierta"],
            ["Avisos en la pantalla de bloqueo", "Sí", "Sí, hasta 3 al día por tarjeta", "Sí, si el cliente los activa"],
            ["Aviso al pasar cerca", "Sí, hasta 10 ubicaciones", "Sí", "No"],
          ],
        },
      },
      { h2: "La información de la tarjeta" },
      { p: "En Apple Wallet no hay «parte de detrás»: se toca la «i» y sale la información, con cómo funciona, tu contacto y los mensajes enteros. En Google Wallet, lo mismo sale al abrir el detalle de la tarjeta. El editor te enseña las dos a la vez." },
      { h2: "Si el cliente cambia de idea" },
      { p: "Quitar la tarjeta del Wallet no borra sus puntos: si la vuelve a añadir, siguen ahí. Para borrarla de verdad, el cliente lo hace desde su tarjeta, en «Tu tarjeta y tus datos»." },
    ],
  },
  {
    slug: "clientes-y-estadisticas",
    grupo: "Clientes y avisos",
    titulo: "Tus clientes y las estadísticas: quién vuelve y quién se aleja",
    descripcion: "La pestaña Clientes de Fiddle: la lista, los grupos por ritmo de visita, el resumen, la actividad de la caja y cómo exportar.",
    bloques: [
      { p: "La pestaña Clientes responde a una pregunta: ¿la tarjeta está haciendo que vuelvan? Se pone al día sola con la pantalla abierta." },
      { h2: "Cada cliente, con su ritmo" },
      { p: "Fiddle no mide a todos con los mismos días. Quien viene a diario y lleva una semana sin aparecer está tan perdido como quien viene una vez al mes y lleva cuatro. Por eso cada cliente sale en un estado según su propio ritmo: nuevo, a su ritmo, en riesgo, dormido…" },
      { aviso: "Una visita es un rato en el mostrador, no un punto: siete cafés de golpe cuentan como una visita." },
      { h2: "Grupos" },
      { p: "Además del estado, hay grupos que se solapan a propósito: a un punto del premio, con un premio sin recoger, los que se alejan… Estar a un punto del premio y llevar semanas sin venir es la misma persona, y las dos cosas merecen un aviso. Cada grupo se puede usar para [enviar un aviso](/home/ayuda/avisos)." },
      { h2: "El Resumen" },
      { p: "Cada bloque es una pregunta con su respuesta en una frase y la gráfica que lo demuestra: cuántos sacaron la tarjeta y cuántos se la quedaron, cuánto tardan en volver, cuántos siguen viniendo, los premios por dar y a qué horas viene la gente. Lo que aún no tiene datos suficientes no se inventa: sale en «Lo que verás con más días», con cuándo estará." },
      { h2: "Actividad" },
      { p: "Lo que pasó en la caja un día, una semana, un mes o unas fechas: cada punto y cada premio con su hora. Sirve para cuadrarlo con los tickets." },
      { h2: "Exportar" },
      { p: "Junto a la lista, «Exportar» descarga en CSV (se abre con Excel) los clientes que estás viendo." },
    ],
  },
  {
    slug: "equipo-y-pin",
    grupo: "En el mostrador",
    titulo: "El equipo en la caja: quién da cada punto, con su PIN",
    descripcion: "Cómo dar de alta al equipo en Fiddle, cómo se identifica cada empleado en la caja con su PIN y qué ve el dueño.",
    bloques: [
      { p: "La cuenta de la caja es una por tienda. Si quieres saber quién dio cada punto y cada premio, cada persona del equipo se identifica en la caja con su nombre y un PIN. Se lleva en la pestaña Plantilla." },
      { aviso: "Con un móvil fijo en el mostrador que usa todo el mundo, normalmente no hace falta. Si no ves la pestaña Plantilla y la quieres, escríbenos y te la activamos." },
      { h2: "Dar de alta al equipo" },
      { p: "En Plantilla → Equipo pones el nombre o el apodo de cada uno. Nada más: ni turnos, ni correos. Dar de baja a alguien no borra nada: lo que hizo sigue con su nombre." },
      { h2: "El PIN" },
      {
        lista: [
          "La primera vez que alguien se elige en la caja, escoge su PIN, de 4 a 6 cifras. Nadie más puede verlo, ni el dueño.",
          `En ese móvil no se le vuelve a pedir mientras use la caja; tras ${HORAS_PIN} horas sin usarla, sí.`,
          "Cinco fallos seguidos bloquean el PIN 15 minutos.",
          "Si alguien olvida su PIN, el dueño se lo quita en Plantilla → Equipo y la persona elige otro la próxima vez.",
        ],
      },
      { h2: "Qué ve el dueño" },
      { p: "En Plantilla, cuánto da cada uno comparado con lo normal en sus mismas franjas (así, quien cubre las tardes flojas no sale perjudicado), y el registro de movimientos con nombre. Sin podios." },
    ],
  },
  {
    slug: "limite-plan-gratis",
    grupo: "Cuenta y planes",
    titulo: `El plan Gratis: qué cuenta en las ${TARJETAS_GRATIS} tarjetas y qué pasa al llegar`,
    descripcion: `Cómo se cuentan las ${TARJETAS_GRATIS} tarjetas en uso del plan Gratis de Fiddle, cuándo te avisamos y qué pasa con los clientes nuevos al llegar.`,
    bloques: [
      { p: `El plan Gratis de Fiddle no caduca y lleva todas las funciones, avisos incluidos, hasta ${TARJETAS_GRATIS} tarjetas en uso. Los planes de pago no tienen límite. Precios y diferencias, en [los precios de Fiddle](/home/precios).` },
      { h2: "Qué cuenta como tarjeta en uso" },
      {
        lista: [
          "Cuenta: cada tarjeta de un cliente, venga o no venga, mientras tenga puntos o la haya guardado alguna vez.",
          "No cuenta: la de quien escaneó, no la guardó ni la usó, y no volvió. Quien escanea y se va no le quita sitio a nadie.",
          "No cuentan: las borradas y las que se juntaron con otra del mismo móvil.",
        ],
      },
      { h2: "Te avisamos antes" },
      { p: "Al 90 % sale un aviso en Ajustes → Tu plan, y la cuenta («38/50») está siempre junto al nombre de tu tienda. Desde el 80 %, la caja también la enseña, discreta." },
      { h2: "Al llegar" },
      { p: `Las tarjetas que ya existen siguen funcionando siempre, con sus puntos y sus premios, aunque no pagues nunca. Lo que cambia es que los clientes nuevos no pueden sacar la suya: en su lugar pueden dejar su correo en una lista de espera. Si pasas a un plan de pago, les llega un correo con el enlace de tu tienda, por orden de llegada. Si no, el correo se borra a los ${MESES_ESPERA} meses.` },
    ],
  },
  {
    slug: "planes-y-facturacion",
    grupo: "Cuenta y planes",
    titulo: "Planes y facturación: contratar, cambiar, cancelar y facturas",
    descripcion: "Cómo se paga Fiddle, dónde están las facturas, cómo cambiar o cancelar el plan y qué pasa si falla un pago. Sin permanencia.",
    bloques: [
      { p: "Fiddle tiene tres planes: Gratis, Básico y Pro. Los de pago se pagan al mes o al año (el anual sale a dos meses gratis), sin permanencia. Los precios son sin IVA. Ver [los precios](/home/precios)." },
      { h2: "Pagar y facturas" },
      { p: "Se paga por adelantado con Stripe, con tarjeta u otro método de los que ofrece al pagar. Fiddle no ve ni guarda tus datos de pago. Las facturas están siempre en Ajustes → Tu plan → «Gestionar suscripción y facturas». La suscripción se renueva sola por el mismo periodo." },
      { h2: "Cancelar" },
      { p: "Cuando quieras, desde Ajustes → Tu plan → «Gestionar suscripción y facturas». Sigues con tu plan hasta el final del periodo pagado y luego pasas a Gratis. No se borra nada: las tarjetas de tus clientes siguen funcionando con sus puntos." },
      { h2: "Cambiar de plan" },
      { p: "Para pasar de un plan de pago a otro, o de mensual a anual, escríbenos y lo cambiamos." },
      { h2: "Si falla un pago" },
      { p: "Stripe lo vuelve a intentar varias veces. Si al final no se puede cobrar, la tienda pasa a Gratis sin perder nada; lo que Gratis no incluye deja de verse y vuelve tal cual si contratas otra vez." },
      { h2: "Cambios de precio" },
      { p: "Si subimos un precio, te avisamos con al menos 30 días y vale desde tu siguiente renovación. Si no estás de acuerdo, cancelas antes y no se te aplica." },
      { p: "Todo esto, con su letra, en [las condiciones de contratación](/condiciones)." },
    ],
  },
  {
    slug: "accesos-y-contrasenas",
    grupo: "Cuenta y planes",
    titulo: "Accesos y contraseñas: el del dueño y el de la caja",
    descripcion: "Cómo se entra en Fiddle, cómo cambiar la contraseña, qué hacer si la olvidas y cómo sacar a alguien de la caja.",
    bloques: [
      { p: "Cada tienda tiene dos accesos: el del dueño, que lo ve todo, y el de la caja, que solo escanea, suma puntos y da premios." },
      {
        tabla: {
          cabecera: ["", "Dueño", "Caja"],
          filas: [
            ["Se entra con", "Tu correo y tu contraseña", "El usuario y la contraseña que elegiste para la caja"],
            ["Ve", "Tienda, Clientes, Avisos, Plantilla y Ajustes", "El escáner y la ficha del cliente"],
            ["La sesión dura", "30 días, y se alarga con el uso", "30 días, y se alarga con el uso"],
          ],
        },
      },
      { h2: "Cambiar tu contraseña" },
      { p: "En Ajustes → «Cambiar mi contraseña»: la actual y la nueva dos veces. Mínimo 10 caracteres; una frase vale más que una palabra con símbolos. La contraseña de la caja se cambia también desde Ajustes." },
      { h2: "Si la olvidas" },
      { p: "En la pantalla de entrar, «¿Has olvidado tu contraseña?» te manda un código a tu correo para elegir otra." },
      { h2: "Sacar a alguien" },
      { p: "Cambiar una contraseña cierra las sesiones abiertas con ella (por ejemplo, un móvil de la caja que se ha perdido). Y en Ajustes, «Cerrar todas las sesiones» saca a todos los móviles sin cambiar las contraseñas." },
      { aviso: "Nunca te pediremos tu contraseña por WhatsApp ni por correo." },
    ],
  },
  {
    slug: "privacidad-y-rgpd",
    grupo: "Datos y soporte",
    titulo: "Privacidad y RGPD: qué datos guarda Fiddle y quién decide",
    descripcion: "Qué datos de tus clientes guarda Fiddle, cómo se protegen, qué puede hacer cada cliente con su tarjeta y cuánto tiempo se guarda todo.",
    bloques: [
      { p: "Tu tienda es la responsable de los datos de sus clientes y Fiddle los trata solo por tu encargo, para prestar el servicio (art. 28 del RGPD). No los usamos para nada propio y no los vendemos." },
      { h2: "Qué se guarda" },
      {
        lista: [
          "De cada tarjeta: sus puntos, premios y visitas, y si la tiene en el móvil.",
          "El nombre, solo si la tienda lo pide al escanear, y una nota si la tienda la escribe. Los dos van cifrados.",
          "Nunca el correo ni el teléfono del cliente. Su nombre no va en la tarjeta del Wallet.",
          "En la web de Fiddle no hay cookies de publicidad.",
        ],
      },
      { h2: "Lo que puede hacer cada cliente" },
      { p: "Desde su propia tarjeta, en «Tu tarjeta y tus datos», cada cliente puede:" },
      {
        lista: [
          "Apagar las promociones de la tienda (los avisos de sus puntos y premios le siguen llegando).",
          "Descargar todo lo que guardamos de él: su tarjeta, su historial y los avisos que le llegaron.",
          "Borrar su tarjeta. Se vacía al momento y la tarjeta de su móvil queda anulada.",
        ],
      },
      { h2: "Cuánto se guarda" },
      {
        lista: [
          `Una tarjeta sin ninguna actividad en ${MESES_SIN_USO} meses se borra sola.`,
          `Si una tienda se da de baja, sus datos y los de sus clientes se borran a los ${DIAS_BAJA_TIENDA} días.`,
        ],
      },
      { h2: "Quién más los trata" },
      { p: "Los proveedores que hacen falta para que funcione (la base de datos, el servidor, Apple y Google para las tarjetas) están en [la página de privacidad](/privacidad), con dónde están y con qué garantía. Es la misma página que ven tus clientes." },
      { p: "Si un cliente te pide algo sobre sus datos que no pueda hacer él solo, escríbenos y te ayudamos." },
    ],
  },
  {
    slug: "problemas-frecuentes",
    grupo: "Datos y soporte",
    titulo: "Problemas frecuentes y cómo resolverlos",
    descripcion: "Soluciones a lo que más se pregunta en Fiddle: la tarjeta no se pone al día, no llega un aviso, la cámara no lee el QR, un punto de más.",
    bloques: [
      { h2: "La tarjeta del cliente no enseña el punto nuevo" },
      { p: "Se pone al día sola en unos segundos, pero necesita conexión. Si tarda, que el cliente abra la tarjeta en el Wallet: al abrirla se actualiza. En la caja el punto ya está guardado aunque el móvil del cliente vaya con retraso." },
      { h2: "A un cliente no le llega un aviso" },
      {
        lista: [
          "¿Tiene la tarjeta guardada en el móvil? Los avisos solo llegan a quien la tiene en Apple Wallet, Google Wallet o la tarjeta web con avisos activados.",
          "¿Apagó las promociones? Entonces solo le llegan los avisos de sus puntos y premios.",
          "En Google Wallet hay un máximo de 3 avisos al día por tarjeta.",
          "En el móvil, los avisos de Wallet pueden estar desactivados en los ajustes de la tarjeta.",
        ],
      },
      { h2: "La cámara de la caja no lee el QR" },
      { p: "Teclea el código de 3 caracteres que sale debajo del QR en la tarjeta del cliente y pulsa «Abrir». Si pasa a menudo, sube el brillo de la pantalla del cliente o limpia la cámara." },
      { h2: "He sumado un punto de más" },
      { p: "En la ficha, el «−» de esa cartilla quita un punto. Si fue un premio, se deshace en los segundos siguientes; si ya pasó, «Deshacer cambios» deja la tarjeta como al escanearla. Ver [la caja](/home/ayuda/la-caja)." },
      { h2: "Un cliente escaneó dos veces y tiene dos tarjetas" },
      { p: "Desde el mismo móvil se le da la misma tarjeta. Si en un iPhone llegó a guardar dos de la misma tienda, se juntan solas en una con todos sus puntos." },
      { h2: "La caja me pide la contraseña" },
      { p: "La sesión dura 30 días y se alarga con el uso, así que solo pasa si alguien cambió la contraseña o cerró las sesiones desde Ajustes, o tras mucho tiempo sin abrir la caja. Ver [accesos y contraseñas](/home/ayuda/accesos-y-contrasenas)." },
      { h2: "Los clientes nuevos no pueden sacar la tarjeta" },
      { p: `Probablemente la tienda ha llegado a las ${TARJETAS_GRATIS} tarjetas en uso del plan Gratis. Ver [el plan Gratis](/home/ayuda/limite-plan-gratis).` },
      { p: "¿No está aquí? [Escríbenos](/home/ayuda/soporte)." },
    ],
  },
  {
    slug: "soporte",
    grupo: "Datos y soporte",
    titulo: "Soporte y contacto: habla con nosotros",
    descripcion: "Cómo contactar con Fiddle: WhatsApp, correo y, en Valencia, en persona. Hablas directamente con quienes lo hacen.",
    bloques: [
      { p: "Fiddle lo hacemos dos personas en Valencia. Cuando escribes, contestamos nosotros: los mismos que hacemos la tarjeta." },
      {
        tabla: {
          cabecera: ["Canal", "Para qué"],
          filas: [
            ["WhatsApp: " + TELEFONO_VISIBLE, "Lo más rápido: dudas, algo que no funciona, pedir un plan de pago"],
            ["Correo: " + CORREO, "Facturas, temas de datos y lo que prefieras por escrito"],
            ["En persona (Valencia)", "En los planes de pago vamos a la tienda, la dejamos montada y se la explicamos al equipo"],
          ],
        },
      },
      { h2: "Antes de escribir" },
      { p: "Muchas dudas están en [los problemas frecuentes](/home/ayuda/problemas-frecuentes). Si escribes por algo que no funciona, dinos el nombre de la tienda y, si es de un cliente, el código de 3 caracteres de su tarjeta (nunca hace falta su nombre)." },
      { h2: "Lo que cuentan las tiendas" },
      { p: "Muchas de las funciones de Fiddle salieron de lo que nos pidió una tienda: que la caja vuelva sola al escáner, que el premio guardado diga qué es, poder deshacer un premio. Si echas algo de menos, cuéntanoslo." },
    ],
  },
];

const GRUPOS = ["Empezar", "En el mostrador", "Clientes y avisos", "Cuenta y planes", "Datos y soporte"];

export const HUB_AYUDA = {
  titulo: "Centro de ayuda de Fiddle",
  descripcion: "Cómo se usa Fiddle paso a paso: el alta, el diseño de la tarjeta, la caja, los premios, los avisos, los clientes, los planes y la privacidad.",
};

export const AYUDA = PAGINAS;
export const GRUPOS_AYUDA = GRUPOS.map((nombre) => ({ nombre, paginas: PAGINAS.filter((p) => p.grupo === nombre) }));
export const ayudaPorSlug = (slug) => PAGINAS.find((p) => p.slug === slug) ?? null;
