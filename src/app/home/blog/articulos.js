import { PLANES, TARJETAS_GRATIS, mensualDelAnual } from "../datos";

// ============================================================================
// EL BLOG (/home/blog): los artículos, como datos
// ----------------------------------------------------------------------------
// Cada artículo responde a algo que una cafetería busca en Google o le pregunta a
// un asistente. Se escriben como texto de consulta: claros, en frases completas y
// sin coloquialismos. Lo que dicen de Fiddle tiene que ser lo que la app hace hoy;
// lo que dicen de otros, lo que pone su web (con la fecha en que se miró). Nunca
// reseñas ni cifras inventadas, ni clientes con nombre (salvo La Delicantería en
// «¿Funcionan las tarjetas…?», con sus cifras reales: lo decidió Víctor el 18-12-2026).
// En pantalla no se dice «sello» (CLAUDE.md): «puntos», «tarjeta de cartón».
//
// Un artículo es { slug, titulo, descripcion, fecha, bloques } y, si tiene, `portada`
// ({ src, alt, ancho, alto }: sale en el blog, en «Del blog» y arriba del artículo). Los bloques:
//   { h2 }  { h3 }  { p }  { lista: [..] }  { pasos: [..] }  { tabla: { cabecera, filas } }
//   { aviso }  { fuente }  { caja: [p, p…] }  { imagen: { src, alt, ancho, alto } }
// Las imágenes van en public/marcas/blog/<slug>/ (marcas/ no pasa por el middleware).
// En un texto, [palabras](/ruta) es un enlace. El primero de ARTICULOS es el más nuevo.
// ============================================================================

const gratis = PLANES.find((p) => !p.precio);
const basico = PLANES.find((p) => p.id === "basico");
const pro = PLANES.find((p) => p.id === "pro");
const precioFiddle = `Gratis hasta ${TARJETAS_GRATIS} tarjetas; de pago desde ${basico.precio} €/mes`;

// La fecha en que se consultaron las webs de las demás. Si se actualiza la tabla,
// se cambia aquí y se vuelven a mirar TODAS.
const CONSULTADO = "3 de diciembre de 2026";

const COMPARATIVA = {
  slug: "mejores-apps-tarjeta-fidelizacion-cafeterias",
  titulo: "Las mejores apps de tarjeta de fidelización para cafeterías en España (2026)",
  descripcion:
    "Comparamos Fiddle, Loyalita, LoyiCard, Loopy Loyalty, Stamp Me y Boomerangme: precio, si el cliente necesita una app, Apple Wallet y Google Wallet, idioma y periodo de prueba.",
  fecha: "2026-12-03",
  bloques: [
    { aviso: "Este artículo está publicado por Fiddle, una de las herramientas comparadas. Hemos procurado ser justos: los datos de las demás proceden de sus webs oficiales y cualquiera puede comprobarlos." },
    { p: "Una cafetería que quiere dejar la tarjeta de cartón tiene hoy muchas opciones. Casi todas prometen lo mismo, pero difieren en lo que más importa en el mostrador: si el cliente tiene que descargar algo, cuánto cuesta al mes y si la herramienta está pensada para un negocio pequeño o para una cadena." },
    { h2: "Cómo hemos hecho la comparativa" },
    { p: `Hemos revisado la página de precios y la información de producto de cada herramienta el ${CONSULTADO}. Indicamos el precio de entrada de cada una; los planes superiores suelen añadir más tarjetas, más locales o más usuarios. Los precios pueden cambiar, así que conviene confirmarlos en cada web antes de decidir.` },
    { h2: "Resumen" },
    {
      tabla: {
        cabecera: ["", "Precio de entrada", "¿App para el cliente?", "Apple y Google Wallet", "Idioma", "Prueba"],
        filas: [
          ["Fiddle", precioFiddle, "No", "Sí", "Español", "Plan gratuito permanente"],
          ["Loyalita", "25 €/mes", "No", "Sí", "Español", "14 días"],
          ["LoyiCard", "30 €/mes (sin IVA)", "No", "Tarjeta en el wallet del móvil", "Español", "14 días"],
          ["Loopy Loyalty", "25 $/mes", "No", "Sí", "Inglés", "15 días"],
          ["Stamp Me", "49 $/mes", "Su propia app", "No lo indica", "Inglés", "30 días"],
          ["Boomerangme", "Desde 199 $/mes (164 $ en pago anual)", "No consta", "No lo indica en su página de precios", "Inglés", "14 días"],
        ],
      },
    },
    { fuente: `Fuente: páginas de precios oficiales de cada herramienta, consultadas el ${CONSULTADO}. Los precios en dólares son los que publican sus webs.` },

    { h2: "Fiddle" },
    { p: "Fiddle está hecha para cafeterías y pequeños comercios en España. El cliente escanea un código QR en el mostrador y guarda la tarjeta en Apple Wallet o en Google Wallet, sin descargar ninguna aplicación ni registrarse. La cafetería suma los puntos desde su propio móvil." },
    { p: "Su diferencia principal es el panel: agrupa a los clientes según su ritmo de visitas y muestra quién vuelve, quién se está alejando y a quién le falta poco para el premio, con estadísticas pensadas para que se entiendan sin ayuda. Las promociones llegan como un aviso en la propia tarjeta." },
    { lista: [
      `${gratis.nombre}: 0 €, sin límite de tiempo, hasta ${TARJETAS_GRATIS} tarjetas en uso y con todas las funciones.`,
      `${basico.nombre}: ${basico.precio} €/mes (o ${basico.anual} € al año, ${mensualDelAnual(basico)} €/mes), sin límite de tarjetas.`,
      `${pro.nombre}: ${pro.precio} €/mes (o ${pro.anual} € al año, ${mensualDelAnual(pro)} €/mes), sin límite y con todas las funciones.`,
    ] },
    { p: "Es la opción más indicada para una cafetería independiente que quiere empezar sin coste y no necesita integración con un TPV concreto. Al ser una herramienta reciente, todavía no tiene la trayectoria de las más veteranas de esta lista. Qué lleva cada plan, en [los precios de Fiddle](/home/precios)." },

    { h2: "Loyalita" },
    { p: "Loyalita es una plataforma española con tarjetas en Apple Wallet y Google Wallet que el cliente guarda sin descargar nada. Además de la tarjeta de puntos, ofrece cashback, descuentos, niveles de socio, avisos por cercanía y programas de recomendación, y afirma tener más de 3.500 clientes activos. Su plan Starter cuesta 25 €/mes con clientes ilimitados; el Pro, 49 €/mes." },
    { p: "Es una buena opción para negocios que quieren varios tipos de programa (puntos, cashback, niveles) en la misma herramienta." },

    { h2: "LoyiCard" },
    { p: "LoyiCard es otra solución española basada en la tarjeta del wallet del móvil. Permite programas de puntos, saldo y otros formatos, y tiene una aplicación para que el personal sume puntos. Sus planes van de 30 €/mes (Starter) a 60 €/mes (Advanced), IVA no incluido, con dos meses gratis en el pago anual." },
    { p: "Encaja con negocios que valoran tener un proveedor en España y opciones de integración con su TPV o su CRM." },

    { h2: "Loopy Loyalty" },
    { p: "Loopy Loyalty es una de las herramientas internacionales más conocidas para tarjetas de puntos digitales. Sus tarjetas funcionan en Apple Wallet y Google Wallet, y el personal usa su aplicación para sumar puntos. Los planes empiezan en 25 $/mes (Starter, un diseño de tarjeta y un local) y llegan a 95 $/mes." },
    { p: "Su interfaz está en inglés, lo que puede pesar si el equipo de la cafetería prefiere trabajar en español." },

    { h2: "Stamp Me" },
    { p: "Stamp Me es una aplicación de fidelización muy extendida en Australia y el Reino Unido. Según su web, el programa funciona a través de su propia aplicación; su página de precios no menciona Apple Wallet ni Google Wallet. Los planes empiezan en 49 $/mes (Lite) y ofrece 30 días de prueba." },
    { p: "Tiene sentido para un negocio cuyos clientes ya usan la aplicación de Stamp Me, algo poco habitual en España." },

    { h2: "Boomerangme" },
    { p: "Boomerangme es una plataforma completa de marketing de fidelización, con planes para empresas, agencias y franquicias. Su precio de entrada es de 199 $/mes (164 $/mes en pago anual), con 14 días de prueba." },
    { p: "Está pensada para negocios con varios locales o con un equipo de marketing; para una sola cafetería suele ser más de lo necesario." },

    { h2: "Cómo elegir" },
    { lista: [
      "Que el cliente no tenga que descargar una aplicación: cada paso de más en el mostrador reduce el número de personas que se apuntan.",
      "Que funcione en iPhone y en Android, es decir, en Apple Wallet y en Google Wallet.",
      "Que la caja sea un móvil normal, sin aparatos ni cambios en el TPV.",
      "Que el panel diga quién vuelve y quién ha dejado de venir, no solo cuántos puntos se han dado.",
      "Que el precio sea claro, sin permanencia, y que se pueda probar antes de pagar.",
      "Que esté en español, si el equipo va a usarlo a diario.",
    ] },
    { h2: "Conclusión" },
    { p: "Para una cafetería independiente en España, lo más práctico es una tarjeta en Apple Wallet y Google Wallet, sin aplicación para el cliente y con el panel en español. Fiddle, Loyalita y LoyiCard cumplen esas condiciones; Según sus webs, Fiddle es la única de la lista con un plan gratuito permanente. Para cadenas con equipo de marketing, Boomerangme ofrece más herramientas a un precio mayor." },
    { p: "Si quieres ver cómo quedaría la tarjeta de tu cafetería, puedes [probar la demo de Fiddle](/home/tarjeta) en un minuto." },
  ],
};

const FIDELIZAR = {
  slug: "como-fidelizar-clientes-cafeteria",
  titulo: "Cómo fidelizar a los clientes de una cafetería: siete ideas que funcionan",
  descripcion:
    "Siete formas concretas de conseguir que los clientes de una cafetería vuelvan más a menudo: desde la tarjeta de puntos hasta saber a quién avisar y cuándo.",
  fecha: "2026-12-03",
  bloques: [
    { p: "En una cafetería, buena parte de la facturación suele proceder de clientes que vuelven. Conseguir un cliente nuevo cuesta tiempo y dinero; lograr que alguien que ya conoce el local venga una vez más a la semana suele ser bastante más sencillo. Estas son siete ideas que cualquier cafetería puede aplicar." },
    { h2: "1. Un programa de puntos sencillo" },
    { p: "El clásico «al décimo café, uno gratis» sigue funcionando porque se entiende al instante. La clave está en que el premio sea alcanzable y se refiera a algo que el cliente ya compra. Si quieres profundizar, hemos escrito una guía sobre [qué premio poner](/home/blog/que-premio-poner-tarjeta-fidelizacion)." },
    { h2: "2. Que la tarjeta no se pierda" },
    { p: "Una tarjeta de cartón se olvida en casa, se pierde o se moja. Cada vez que ocurre, el cliente empieza de cero y el programa pierde sentido. Una tarjeta guardada en el móvil, en Apple Wallet o Google Wallet, siempre está a mano." },
    { h2: "3. Apuntarse en segundos" },
    { p: "Si para unirse al programa hay que descargar una aplicación, crear una cuenta o rellenar un formulario, la mayoría de los clientes no lo hará con la cola detrás. Lo ideal es escanear un código QR en el mostrador y tener la tarjeta guardada en unos segundos." },
    { h2: "4. Conocer el ritmo de cada cliente" },
    { p: "No todos los clientes vienen con la misma frecuencia. Quien viene a diario y lleva una semana sin aparecer probablemente se ha ido a otro sitio; quien viene una vez al mes y lleva una semana sin venir no ha cambiado nada. Medir la ausencia según el ritmo habitual de cada uno permite detectar a tiempo a quien se está alejando." },
    { h2: "5. Avisar en el momento oportuno" },
    { p: "Un mensaje a quien lleva semanas sin venir, a quien le falta un punto para el premio o a quien tiene un premio sin recoger funciona mejor que una promoción enviada a todos. Con una tarjeta en el móvil, el aviso llega a la propia tarjeta, sin necesidad de pedir el teléfono ni el correo." },
    { h2: "6. Cuidar el primer y el segundo café" },
    { p: "El paso más difícil es que un cliente nuevo vuelva por segunda vez. Un pequeño detalle en la primera visita, como un punto de bienvenida, o un aviso unos días después pueden marcar la diferencia." },
    { h2: "7. Medir para decidir" },
    { p: "Saber cuántos clientes vuelven, cuánto tardan en hacerlo y qué días y horas tienen menos movimiento ayuda a tomar decisiones con datos: cuándo lanzar una promoción, a quién dirigirla o si el premio es demasiado difícil de conseguir." },
    { h2: "En resumen" },
    { p: "Fidelizar no requiere grandes presupuestos, sino constancia y herramientas que no compliquen el trabajo en el mostrador. Si quieres ver cómo se aplican estas ideas con una tarjeta en el móvil, [prueba la demo de Fiddle](/home/tarjeta)." },
  ],
};

const CARTON = {
  slug: "tarjeta-de-carton-o-digital",
  titulo: "Tarjeta de fidelización de cartón o digital: qué conviene a una cafetería",
  descripcion:
    "Ventajas e inconvenientes de la tarjeta de cartón, de una aplicación propia y de la tarjeta en Apple Wallet y Google Wallet, con lo que cuesta cada opción.",
  fecha: "2026-12-03",
  bloques: [
    { p: "La tarjeta de cartón ha acompañado a las cafeterías durante décadas. Es barata y todo el mundo la entiende, pero tiene límites que hoy se pueden resolver sin complicaciones. Estas son las tres opciones más habituales y lo que aporta cada una." },
    { h2: "La tarjeta de cartón" },
    { p: "Su gran ventaja es la sencillez: se imprime, se marca en cada visita y no requiere tecnología. Sus inconvenientes son conocidos: se pierde, se olvida, es fácil de falsificar y no ofrece ninguna información sobre los clientes. La cafetería no sabe quién vuelve ni puede comunicarse con nadie." },
    { h2: "Una aplicación propia" },
    { p: "Algunas cadenas desarrollan su propia aplicación con puntos y pedidos. Funciona bien cuando la marca tiene muchos locales y clientes muy fieles, pero exige una inversión elevada en desarrollo y mantenimiento, y una parte importante de los clientes nunca llega a instalarla. Para una cafetería independiente rara vez compensa." },
    { h2: "La tarjeta en el móvil (Apple Wallet y Google Wallet)" },
    { p: "Es una tarjeta de puntos que el cliente guarda en la aplicación de tarjetas que ya trae su móvil. Se añade escaneando un código QR, sin instalar nada. La cafetería suma los puntos desde su propio teléfono, y la tarjeta del cliente se actualiza al instante." },
    { lista: [
      "No se pierde ni se olvida: está en el móvil, junto a las tarjetas de embarque y las entradas.",
      "La cafetería sabe quién vuelve, cada cuánto y quién ha dejado de venir.",
      "Permite enviar avisos que aparecen en la propia tarjeta.",
      "No se puede falsificar: los puntos los suma la caja al escanear.",
    ] },
    { h2: "Comparativa" },
    {
      tabla: {
        cabecera: ["", "Cartón", "App propia", "Tarjeta en el móvil"],
        filas: [
          ["Qué hace el cliente", "Llevarla encima", "Instalar la app y registrarse", "Escanear un QR"],
          ["¿Se pierde?", "A menudo", "No", "No"],
          ["¿Sabes quién vuelve?", "No", "Sí", "Sí"],
          ["¿Puedes avisar al cliente?", "No", "Si la tiene instalada", "Sí, en la tarjeta"],
          ["Coste", "Imprenta", "Miles de euros", "Gratis o una cuota mensual"],
        ],
      },
    },
    { h2: "¿Cuál elegir?" },
    { p: "Para la mayoría de cafeterías, la tarjeta en el móvil ofrece lo mejor de las otras dos opciones: la sencillez del cartón y la información de una aplicación, sin su coste. Si quieres compararla con más detalle, consulta nuestra [guía práctica](/home/guia) o la [comparativa de herramientas](/home/blog/mejores-apps-tarjeta-fidelizacion-cafeterias)." },
  ],
};

const PREMIO = {
  slug: "que-premio-poner-tarjeta-fidelizacion",
  titulo: "Qué premio poner en la tarjeta de fidelización de una cafetería",
  descripcion:
    "Cómo elegir el premio y el número de puntos de la tarjeta de fidelización de una cafetería para que los clientes se apunten y lleguen a canjearlo.",
  fecha: "2026-12-03",
  bloques: [
    { p: "El premio es lo primero que ve el cliente y lo que decide si merece la pena apuntarse. Un buen premio es fácil de entender, apetece y se consigue en un plazo razonable. Estas pautas ayudan a acertar." },
    { h2: "Que sea algo que el cliente ya compra" },
    { p: "Un café, un té, una tostada o una pieza de bollería funcionan mejor que un regalo ajeno a la carta. El cliente entiende al instante lo que gana y la cafetería no tiene que gestionar productos distintos." },
    { h2: "Cuántos puntos pedir" },
    { p: "Para un producto que se compra a diario, entre seis y diez visitas suele ser un buen equilibrio: el premio se siente cercano y el programa sigue siendo rentable. Si se necesitan veinte visitas, muchos clientes ni siquiera empiezan." },
    { h2: "Una o dos tarjetas" },
    { p: "Si la cafetería tiene dos productos fuertes, por ejemplo el café y la bollería, puede tener dos cartillas en la misma tarjeta, cada una con su propio premio. Así cada cliente avanza en lo que realmente consume." },
    { h2: "Poder guardar el premio" },
    { p: "No todo el mundo quiere el premio en el momento en que completa la tarjeta. Ofrecer la posibilidad de guardarlo para otra visita evita que se pierda y da un motivo más para volver." },
    { h2: "Recordar que falta poco" },
    { p: "Un aviso cuando al cliente le falta un punto, o cuando tiene un premio sin recoger, es una de las formas más eficaces de que vuelva. Con una tarjeta en el móvil, ese aviso aparece en la propia tarjeta." },
    { h2: "Ejemplos" },
    { lista: [
      "Al décimo café, uno gratis.",
      "A la octava visita, una tostada o una pieza de bollería.",
      "Dos cartillas: una para el café y otra para la bollería, cada una con su premio.",
    ] },
    { p: "En la [demo de Fiddle](/home/tarjeta) puedes probar distintos premios y ver cómo quedaría la tarjeta de tu cafetería." },
  ],
};

const IMG = "/marcas/blog/funcionan-las-tarjetas-de-fidelizacion";

const FUNCIONAN = {
  slug: "funcionan-las-tarjetas-de-fidelizacion",
  titulo: "¿Funcionan de verdad las tarjetas de fidelización? Lo que dice la investigación y nuestros datos",
  descripcion:
    "La mayoría de los premios se los llevan clientes que vendrían igual. Qué dice el libro How Brands Grow, qué vemos en una cafetería real y cómo saber si tu tarjeta funciona.",
  fecha: "2026-12-18",
  portada: { src: `${IMG}/portada.webp`, og: `${IMG}/portada-og.png`, alt: "Una taza de café y un móvil con una tarjeta de puntos en la cartera del teléfono", ancho: 2400, alto: 1350 },
  bloques: [
    { p: "Las tarjetas de fidelización funcionan, pero no siempre como creen los dueños de las cafeterías. La mayoría de los cafés gratis de una tarjeta de puntos se los llevan clientes que habrían venido igual. El valor de verdad está en otro sitio: conseguir que las caras nuevas vuelvan una segunda vez y que se acuerden de ti entre visita y visita." },
    { aviso: "Fiddle vende tarjetas de fidelización, así que tendríamos todos los motivos para decirte que son mágicas. En lugar de eso, te contamos qué dice la investigación más conocida sobre cómo se comportan los clientes, qué significa para una cafetería de barrio y cómo comprobar si tu tarjeta se paga sola." },

    { h2: "Qué dice la investigación" },
    { p: "El escéptico más influyente de los programas de fidelización es Byron Sharp, autor de How Brands Grow (2010), un libro basado en décadas de datos de compra del Ehrenberg-Bass Institute. Sus principales conclusiones:" },
    { lista: [
      "Los negocios crecen ganando más clientes, no haciendo más fieles a los que ya tienen. Lo que separa a las marcas grandes de las pequeñas es sobre todo cuánta gente les compra; mucho menos, con qué frecuencia compra cada uno.",
      "La mayoría de los clientes vienen poco. El 20 % que más compra suele aportar alrededor del 60 % de las ventas, no el 80 % que se suele dar por hecho. El otro 40 % viene de una larga cola de clientes ocasionales.",
      "Hasta los mejores clientes van a otros sitios. Los clientes fieles también compran a la competencia: la fidelidad se reparte, no es exclusiva.",
      "Los programas de fidelización premian sobre todo a quien compraría igual. Quienes se apuntan son sobre todo clientes que ya compran mucho, así que el programa les paga por algo que ya hacían. El efecto medido suele ser pequeño.",
    ] },
    { p: "Estos patrones se han encontrado una y otra vez, en muchos sectores y países. Los consejos que se sacan de ellos se discuten más, y la mayoría de los datos vienen de marcas de supermercado, bancos y aerolíneas, no de cafeterías de barrio." },

    { h3: "Lo que vemos en nuestros propios datos" },
    { p: "Lo comprobamos con La Delicantería, en Valencia, que usa Fiddle desde octubre de 2026: 861 clientes con tarjeta y unas 4.200 visitas con puntos." },
    { imagen: { src: `${IMG}/regla-60-20.webp`, alt: "El 20 % de clientes con tarjeta que más viene hace el 60 % de las visitas y se lleva el 88 % de los premios", ancho: 2400, alto: 1200 } },
    { lista: [
      "La regla del 60/20 se cumple casi exactamente. El 20 % de clientes con tarjeta que más viene hizo el 60 % de las visitas.",
      "Los premios están todavía más concentrados. Ese mismo 20 % se llevó el 88 % de los premios gratis.",
      "La mayoría viene poco. La mitad ha venido tres veces o menos, y uno de cada tres solo ha venido una vez.",
    ] },
    { p: "En parte es inevitable: para conseguir un premio hacen falta varios puntos, así que quienes más vienen se llevan la mayoría. Lo que estos datos no pueden decir es cuántas de esas visitas provocó la tarjeta. Para eso hace falta otro tipo de prueba, que explicamos más abajo." },

    { h2: "Por qué una cafetería no es una marca de cereales" },
    { p: "Las lecciones de Sharp sirven para una cafetería, pero tres diferencias cambian cuánto." },
    { lista: [
      "La zona es la que es. Una marca de cereales puede ganar compradores en todo el país. Una cafetería atiende sobre todo a quien vive, trabaja o pasa a unas pocas calles. Cuando la mayoría ya la conoce, conseguir que vuelvan más a menudo importa más que para una marca nacional.",
      "El premio es barato. Un café gratis cuesta una fracción de su precio en carta. Nada que ver con un supermercado que reparte descuentos en millones de compras, así que premiar a un habitual que habría venido igual cuesta poco.",
      "El café es un hábito, y los hábitos se forman pronto. Quien se acaba de mudar, ha empezado un trabajo nuevo o ha cambiado de camino está eligiendo cafetería. Quien se gana su segunda y su tercera visita suele quedarse con el hábito.",
    ] },

    { h2: "Cómo hacer que la tarjeta merezca la pena" },
    { p: "Juntando la investigación y las cuentas de una cafetería, sale otra forma de usar la tarjeta." },
    { pasos: [
      "Ofrécela en la primera visita, a todo el mundo. Si solo la piden los habituales, solo premias a los habituales. A quien más te interesa traer de vuelta es a quien viene por primera vez.",
      "Céntrate en la segunda visita. En La Delicantería, tres de cada cuatro clientes con tarjeta que volvieron en menos de un mes vinieron una tercera vez ese mismo mes. El hábito empieza en la segunda visita. Un pequeño regalo de bienvenida que se desbloquea en la segunda visita vale más que el décimo café gratis.",
      "Usa los avisos para recordar, no para descontar. Que se acuerden de ti en el momento justo importa más que una rebaja: una tarde de lluvia, un dulce de temporada nuevo, un lunes tranquilo. Un descuento acaba sobre todo en manos de quien iba a venir igual.",
      "Manda pocos avisos. Un canal directo al móvil de tus clientes solo vale mientras lo conserven. Un buen aviso al mes vale más que cuatro que nadie recuerda.",
    ] },
    { imagen: { src: `${IMG}/segunda-visita.webp`, alt: "Primera, segunda y tercera visita: tres de cada cuatro que vuelven una segunda vez vienen una tercera", ancho: 2400, alto: 1200 } },

    { h2: "Cómo saber si tu tarjeta funciona" },
    { p: "La pregunta honesta no es «¿vienen más los que tienen tarjeta?». Casi siempre sí, porque quienes se la hacen son tus clientes más habituales. La pregunta de verdad es cuántas visitas no habrían ocurrido sin la tarjeta. En marketing a esto se le llama incrementalidad." },
    { p: "La forma más sencilla de medirlo es un grupo de control, el mismo método con el que se prueban los medicamentos:" },
    { pasos: [
      "Antes de mandar un aviso, aparta al azar una parte de los clientes que lo recibirían, por ejemplo uno de cada cinco. A ellos no les llega.",
      "Manda el aviso al resto, como siempre.",
      "Dos semanas después, compara cuántas veces ha venido cada grupo.",
    ] },
    { imagen: { src: `${IMG}/grupo-de-control.webp`, alt: "Un grupo de control: cuatro clientes reciben el aviso, uno no, y dos semanas después se comparan sus visitas", ancho: 2400, alto: 1200 } },
    { p: "Como los grupos se eligieron al azar, la única diferencia real entre ellos es el aviso. Si el grupo que lo recibió vino bastante más, esa diferencia es lo que te ha traído el aviso de verdad. Si los dos grupos vinieron más o menos igual, el aviso fue un recordatorio simpático para gente que iba a venir de todas formas, y puedes dejar de pagarlo en cafés gratis." },
    { p: "Una sola prueba pequeña puede dar resultados engañosos, así que repítela unas cuantas veces antes de sacar conclusiones. No se trata de tener un número perfecto, sino uno honesto." },

    { h2: "Cómo lo vemos en Fiddle" },
    { p: "Creamos Fiddle porque una tarjeta de cartón no puede hacer casi nada de lo que, según la investigación, importa. No puede recordarle a nadie que existes entre visita y visita, ni decirte quién ha vuelto." },
    { p: "Una tarjeta en Apple Wallet o Google Wallet sí puede. Cualquier cliente se la añade en su primera visita en unos segundos, sin descargarse ninguna aplicación. Puedes mandar algún aviso a la pantalla de bloqueo de su móvil, y puedes ver quién viene a menudo, quién ha dejado de venir y a quién le falta un punto para su premio." },
    { p: "Preferimos enseñarte lo que tu tarjeta te trae de verdad antes que prometerte una cifra. Si usas Fiddle y quieres hacer una prueba con grupo de control en tu próximo aviso, escríbenos y te ayudamos a montarla." },
    { p: "Las tarjetas de fidelización no son magia. Bien usadas, son una línea directa y barata con la gente que vive y trabaja a tu alrededor, y una forma de ganarte esa segunda visita tan importante. Si quieres ver cómo quedaría la de tu cafetería, [prueba la demo](/home/tarjeta)." },
  ],
};

/** Los artículos, del más nuevo al más antiguo. */
export const ARTICULOS = [FUNCIONAN, COMPARATIVA, FIDELIZAR, CARTON, PREMIO];

export const articuloPorSlug = (slug) => ARTICULOS.find((a) => a.slug === slug) ?? null;

/** La fecha de un artículo, como se escribe en la web: «3 de diciembre de 2026». */
export const fechaLarga = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Todo el texto de un artículo, para contar el tiempo de lectura y para los tests. */
export function textoDe(articulo) {
  return articulo.bloques.flatMap((b) => [
    b.h2, b.h3, b.p, b.aviso, b.fuente,
    ...(b.lista || []), ...(b.pasos || []), ...(b.caja || []),
    ...(b.tabla ? [b.tabla.cabecera, ...b.tabla.filas].flat() : []),
  ]).filter(Boolean).join(" ");
}

/** Minutos de lectura (unas 220 palabras por minuto). */
export const minutosDe = (articulo) => Math.max(1, Math.round(textoDe(articulo).split(/\s+/).length / 220));
