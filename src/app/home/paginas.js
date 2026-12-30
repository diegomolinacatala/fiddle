import { PLANES, TARJETAS_GRATIS } from "./datos";

// ============================================================================
// PÁGINAS POR CIUDAD, POR TIPO DE NEGOCIO Y POR LO QUE SE BUSCA (/home/<slug>)
// ----------------------------------------------------------------------------
// Lo que busca quien no sabe que existimos: «tarjeta de fidelización para
// panaderías», «… cafeterías en Valencia». Cada página con contenido propio de su
// ciudad o su negocio (qué premio, cada cuánto vienen): nada de la misma página con
// otra palabra, que Google castiga. Solo ciudades donde de verdad trabajamos y
// negocios parecidos a una cafetería. Mismo formato de bloques que el blog
// (blog/articulos.js) y mismas reglas: lo que la app hace hoy, sin clientes con
// nombre, sin «sello» en pantalla.
// ============================================================================

const gratis = PLANES.find((p) => !p.precio);
const dePago = PLANES.filter((p) => p.precio);
const precios = `Puedes empezar con el plan ${gratis.nombre}, sin coste y sin límite de tiempo, hasta ${TARJETAS_GRATIS} tarjetas en uso. Los planes de pago, sin límite de tarjetas, cuestan ${dePago.map((p) => `${p.precio} €/mes (${p.nombre})`).join(" y ")}. Qué lleva cada uno, en [los precios de Fiddle](/home/precios).`;

const COMO_FUNCIONA = {
  pasos: [
    "Diseñas la tarjeta con tu nombre, tus colores, el icono de los puntos y el premio.",
    "Pones el código QR en el mostrador. El cliente lo escanea y guarda la tarjeta en Apple Wallet o Google Wallet en unos segundos, sin descargar ninguna aplicación.",
    "En cada visita escaneas su tarjeta con el móvil de la tienda y sumas el punto. La tarjeta del cliente se actualiza al instante.",
    "Desde tu panel ves quién vuelve, quién se está alejando y a quién le falta poco para el premio, y puedes enviarles avisos que llegan a la propia tarjeta.",
  ],
};

const VALENCIA = {
  slug: "tarjeta-fidelizacion-cafeterias-valencia",
  titulo: "Tarjeta de fidelización para cafeterías en Valencia",
  descripcion:
    "Tarjeta de puntos digital para cafeterías de Valencia, en Apple Wallet y Google Wallet: sin aplicación para el cliente, gratis hasta 50 tarjetas y hecha en Valencia.",
  bloques: [
    { p: "Fiddle es una tarjeta de fidelización digital hecha en Valencia para cafeterías y pequeños comercios. Sustituye a la tarjeta de puntos de cartón por una tarjeta que el cliente guarda en el móvil, en Apple Wallet o en Google Wallet, y que no se pierde ni se olvida en casa." },
    { p: "Ya funciona en una cafetería de Valencia, donde los clientes la guardan en unos segundos al pagar." },
    { h2: "Cómo funciona" },
    COMO_FUNCIONA,
    { h2: "Por qué una tarjeta en el móvil" },
    { lista: [
      "El cliente no tiene que descargar ninguna aplicación ni registrarse.",
      "Funciona en iPhone y en Android.",
      "Cualquier móvil sirve como caja: no hace falta cambiar el TPV ni comprar aparatos.",
      "Sabes quién vuelve y quién ha dejado de venir, y puedes avisarle.",
    ] },
    { h2: "En persona, en Valencia" },
    { p: "Somos dos estudiantes de la Universitat Politècnica de València. En los planes de pago vamos a tu cafetería y te dejamos la tarjeta montada; si prefieres hacerlo por tu cuenta, el plan gratuito se activa desde la web en unos minutos." },
    { h2: "Precio" },
    { p: precios },
    { p: "Si quieres ver cómo quedaría la tarjeta de tu cafetería, [prueba la demo](/home/tarjeta) o lee nuestra [comparativa de herramientas](/home/blog/mejores-apps-tarjeta-fidelizacion-cafeterias)." },
  ],
};

const CASTELLON = {
  slug: "tarjeta-fidelizacion-cafeterias-castellon",
  titulo: "Tarjeta de fidelización para cafeterías en Castellón",
  descripcion:
    "Tarjeta de puntos digital para cafeterías de Castellón, en Apple Wallet y Google Wallet: el cliente la guarda con un escaneo y la cafetería suma puntos desde su móvil.",
  bloques: [
    { p: "Fiddle es una tarjeta de fidelización digital para cafeterías y pequeños comercios de la Comunitat Valenciana, también en Castelló de la Plana. El cliente guarda la tarjeta en Apple Wallet o en Google Wallet escaneando un código QR, sin descargar nada, y la cafetería suma los puntos desde su propio móvil." },
    { h2: "Cómo funciona" },
    COMO_FUNCIONA,
    { h2: "Qué gana tu cafetería" },
    { lista: [
      "Una tarjeta que no se pierde y que el cliente lleva siempre encima.",
      "Datos reales: quién viene, cada cuánto y quién se está alejando.",
      "Avisos en la propia tarjeta para recordar un premio pendiente o una promoción.",
      "Tu imagen: tu logo, tus colores y tu premio.",
    ] },
    { h2: "Empezar desde Castellón" },
    { p: "Somos de Valencia y trabajamos también con cafeterías de Castellón. El plan gratuito se activa desde la web en unos minutos, y en los planes de pago te la dejamos montada." },
    { h2: "Precio" },
    { p: precios },
    { p: "Puedes [probar la demo](/home/tarjeta) con el nombre de tu cafetería antes de decidir." },
  ],
};

const PANADERIAS = {
  slug: "tarjeta-fidelizacion-panaderias",
  titulo: "Tarjeta de fidelización para panaderías",
  descripcion:
    "Tarjeta de puntos digital para panaderías y hornos, en Apple Wallet y Google Wallet: el cliente la guarda con un escaneo y el pan diario suma puntos.",
  bloques: [
    { p: "Una panadería tiene algo que pocos negocios tienen: clientes que vuelven casi todos los días. Una tarjeta de fidelización convierte esa costumbre en una razón más para elegir tu horno frente al de la esquina." },
    { h2: "Pensada para la compra diaria" },
    { p: "Con Fiddle, el cliente guarda la tarjeta en Apple Wallet o Google Wallet escaneando un código QR, sin descargar ninguna aplicación. Cada vez que compra, escaneas su tarjeta con el móvil de la tienda y sumas el punto. En una panadería con cola por la mañana, que todo se haga en un par de segundos es imprescindible." },
    { h2: "Qué premio poner" },
    { lista: [
      "Una barra de pan gratis cada diez compras.",
      "Una pieza de bollería cada ocho visitas.",
      "Dos cartillas en la misma tarjeta: una para el pan y otra para la bollería, cada una con su premio.",
    ] },
    { p: "Si quieres más ideas, consulta [qué premio poner en una tarjeta de fidelización](/home/blog/que-premio-poner-tarjeta-fidelizacion)." },
    { h2: "Saber quién ha dejado de venir" },
    { p: "Quien compra pan a diario y lleva una semana sin aparecer probablemente ha cambiado de panadería. Fiddle mide la ausencia de cada cliente según su ritmo habitual y te avisa a tiempo, para que puedas enviarle un mensaje que llega a su tarjeta." },
    { h2: "Cómo funciona" },
    COMO_FUNCIONA,
    { h2: "Precio" },
    { p: precios },
  ],
};

const HELADERIAS = {
  slug: "tarjeta-fidelizacion-heladerias",
  titulo: "Tarjeta de fidelización para heladerías",
  descripcion:
    "Tarjeta de puntos digital para heladerías, en Apple Wallet y Google Wallet: el cliente la guarda con un escaneo y la heladería le avisa cuando empieza la temporada.",
  bloques: [
    { p: "En una heladería, buena parte de los clientes vienen en verano y desaparecen en invierno. Una tarjeta de fidelización en el móvil ayuda a que vuelvan más veces durante la temporada y a recuperarlos cuando vuelve el buen tiempo." },
    { h2: "Una tarjeta que se queda en el móvil todo el año" },
    { p: "Con Fiddle, el cliente guarda la tarjeta en Apple Wallet o Google Wallet escaneando un código QR, sin descargar nada. A diferencia de una tarjeta de cartón, no se pierde durante los meses en que la heladería está cerrada o tiene menos movimiento." },
    { h2: "Avisos en el momento oportuno" },
    { p: "Puedes enviar un aviso a todos tus clientes cuando abres la temporada o lanzas un sabor nuevo, y el mensaje aparece en su tarjeta. Si lo activas, la tarjeta también puede recordarle tu heladería cuando pasa cerca." },
    { h2: "Qué premio poner" },
    { lista: [
      "Una bola gratis cada ocho helados.",
      "Una tarrina mediana al completar la tarjeta.",
      "Dos cartillas: una para los helados y otra para los cafés o los batidos.",
    ] },
    { h2: "Cómo funciona" },
    COMO_FUNCIONA,
    { h2: "Precio" },
    { p: precios },
    { p: "Puedes [probar la demo](/home/tarjeta) y elegir el icono del helado para ver cómo quedaría." },
  ],
};

const PASTELERIAS = {
  slug: "tarjeta-fidelizacion-pastelerias",
  titulo: "Tarjeta de fidelización para pastelerías",
  descripcion:
    "Tarjeta de puntos digital para pastelerías y obradores, en Apple Wallet y Google Wallet: premios adaptados a compras menos frecuentes y avisos que llegan a la tarjeta.",
  bloques: [
    { p: "En una pastelería, el cliente no suele venir cada día, pero cada compra tiene más valor. Una tarjeta de fidelización bien planteada consigue que, cuando haya una celebración o un capricho, piense primero en tu obrador." },
    { h2: "Premios para compras menos frecuentes" },
    { p: "Con visitas más espaciadas, el premio tiene que estar más cerca: entre cinco y ocho compras suele ser razonable. Algunas ideas:" },
    { lista: [
      "Una pieza individual gratis cada seis compras.",
      "Un café con el dulce al completar la tarjeta.",
      "Dos cartillas: una para la pastelería y otra para el café, si tienes barra.",
    ] },
    { h2: "No perder al cliente entre visita y visita" },
    { p: "Fiddle aprende el ritmo de cada cliente: si alguien que viene cada dos semanas lleva un mes sin aparecer, lo verás en el panel y podrás enviarle un aviso que llega a su tarjeta del móvil." },
    { h2: "Cómo funciona" },
    COMO_FUNCIONA,
    { h2: "Precio" },
    { p: precios },
    { p: "Para elegir con calma, consulta nuestra [guía práctica](/home/guia) o [prueba la demo](/home/tarjeta)." },
  ],
};

// «app para tarjetas de fidelización», «app fidelización comercios»: Google ya nos
// enseñaba por ellas con la comparativa del blog, que es solo de cafeterías
// (Search Console, 26-12-2026). Aquí se contesta qué tipo de app conviene.
const APP = {
  slug: "app-tarjetas-fidelizacion",
  nombre: "App de tarjetas",
  titulo: "App de tarjetas de fidelización para comercios: qué opciones hay",
  descripcion:
    "Qué app de tarjetas de fidelización conviene a un comercio pequeño: app propia, app compartida, la del TPV o una tarjeta en Apple Wallet y Google Wallet, con lo que pide cada una al cliente.",
  bloques: [
    { p: "Cuando un comercio busca una app para sus tarjetas de fidelización, la primera pregunta no es cuál, sino de qué tipo. Hay cuatro, y lo que las separa es lo que tiene que hacer el cliente en el mostrador para empezar a sumar puntos." },
    { h2: "Los cuatro tipos" },
    {
      tabla: {
        cabecera: ["", "Qué hace el cliente", "Qué necesita la tienda", "Para quién"],
        filas: [
          ["App propia", "Descargarla y registrarse", "Encargarla y mantenerla en las dos tiendas de aplicaciones", "Cadenas con muchos locales"],
          ["App compartida entre comercios", "Descargar la app de la herramienta", "Darse de alta en ella", "Quien quiere aparecer junto a otros comercios"],
          ["La fidelización del TPV", "Depende del TPV: dar su teléfono o vincular su tarjeta de pago, por ejemplo", "Cobrar con ese TPV", "Quien ya lo tiene y no piensa cambiarlo"],
          ["Tarjeta en Apple Wallet y Google Wallet", "Escanear un QR y guardarla", "Un móvil para sumar los puntos", "Comercios pequeños con clientes que repiten"],
        ],
      },
    },
    { h2: "Por qué en un comercio pequeño pesa tanto la descarga" },
    { p: "Una app tiene sentido cuando el cliente la abre a menudo. Para una tienda de barrio, pedir que alguien busque una aplicación, la instale y cree una cuenta mientras hay cola es pedir mucho a cambio de un punto. Apple Wallet ya viene en el iPhone, y Google Wallet está en muchos móviles Android: la tarjeta queda guardada sin instalar otra app del comercio." },
    { h2: "Qué mirar antes de elegir" },
    { lista: [
      "Cuántos pasos da el cliente desde que se lo ofreces hasta que tiene su primer punto. Pruébalo tú, con tu móvil.",
      "Si funciona igual en iPhone y en Android.",
      "Si puedes avisar al cliente después, y si los avisos entran en el precio.",
      "Si te dice quién ha dejado de venir, no solo cuántos puntos has dado.",
      "Qué pasa con las tarjetas de tus clientes si dejas de pagar o llegas al límite del plan.",
      "Si te obliga a cambiar de TPV o a comprar un aparato.",
    ] },
    { h2: "Cómo lo hace Fiddle" },
    { p: "Fiddle es del cuarto tipo. No hay app que descargar, ni para el cliente ni para la tienda: el cliente guarda la tarjeta en Apple Wallet o Google Wallet y la tienda suma los puntos desde el navegador de cualquier móvil." },
    COMO_FUNCIONA,
    { h2: "Precio" },
    { p: precios },
    { p: "Puedes [probar la demo](/home/tarjeta) con el nombre de tu negocio. Si ya estás comparando nombres, tienes la [comparativa de apps para cafeterías](/home/blog/mejores-apps-tarjeta-fidelizacion-cafeterias)." },
  ],
};

/** Las páginas: primero las de ciudad, luego las de negocio y las de lo que se busca. */
export const PAGINAS = [VALENCIA, CASTELLON, PANADERIAS, HELADERIAS, PASTELERIAS, APP];

export const paginaPorSlug = (slug) => PAGINAS.find((p) => p.slug === slug) ?? null;

/** El nombre corto para un enlace («Valencia», «Panaderías»). */
export const nombreCorto = (pagina) =>
  pagina.nombre ?? pagina.titulo.replace(/^Tarjeta de fidelización para /, "").replace(/^cafeterías en /, "").replace(/^\w/, (c) => c.toUpperCase());
