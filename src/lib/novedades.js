// «Esta pantalla ha cambiado» (18-12-2026, lo pidió Víctor al rehacer la ficha de la caja
// y el editor: quien ya las usaba se las encontraba distintas sin que nadie se lo dijera).
//
// Como lo hacen otras apps: una ventana con un dibujo y unas pocas líneas de qué hay nuevo,
// que se lee o se cierra sin más. Cada línea se abre para saber más y, si lleva `ir`,
// lleva a su sitio. Sale UNA vez a quien ya usaba la pantalla; después queda un destello
// en la cabecera (tres días, `DIAS_DESTELLO`) para volver a verla: el compañero del otro turno, o el
// dueño que la cerró sin leer.
//
// Se apunta como los recorridos de bienvenida, por usuario y en la misma tabla
// (`tutoriales`, con la clave de aquí en `recorrido`): sin tabla nueva. Quien todavía
// no ha visto el recorrido no conoció lo de antes: al cerrarlo, la novedad queda vista
// con él (/api/tutorial) y nunca le sale sola.
//
// Sin imports del servidor: lo leen la pantalla (app/Novedad.js) y lib/tutorial.js.
//
// Otra tanda de cambios en la misma pantalla = otra `clave` (la vieja se queda en la
// base, sin estorbar) y otros textos. Una pantalla nueva = una entrada,
// su dibujo en app/Novedad.js y pintarla donde su página ya sabe si se vio (`vistoDe`).
// `ir` es la ruta dentro de la tienda («avisos» → /<slug>/avisos).
// `deCartilla`: cuenta pantallas de la tarjeta de puntos (su editor, su ficha en la caja). Con
// uno de los tipos de lib/tipos esas pantallas son otras: ahí no sale (`novedadPara`).
export const NOVEDADES = {
  manager: {
    clave: "manager:2026-12",
    deCartilla: true,
    dibujo: "tarjeta",
    titulo: "Tu panel tiene cosas nuevas",
    cambios: [
      {
        titulo: "Editar la tarjeta es más fácil",
        texto: "Cinco pestañas al lado de tu tarjeta: Premios, Puntos, Color, Marca y Más. Tocas un trozo de la tarjeta y te lleva a la suya.",
        ir: "manager", irTexto: "Ir a Tienda",
      },
      {
        titulo: "Más dibujos para tus puntos",
        texto: "Té de burbujas, zumo, cóctel, pan, donut, magdalena, taco, patatas, ramen, sushi… y los de siempre, redibujados. Están en Editar → Premios.",
      },
      {
        titulo: "Los avisos van solos",
        texto: "Cuatro metas, cada una con su interruptor: que recojan sus premios, que completen la tarjeta, que vuelvan y recuperar a quien deja de venir. El cuándo lo elige fiddle.",
        ir: "avisos", irTexto: "Ir a Avisos",
      },
      {
        titulo: "Cada envío, con su objetivo",
        texto: "Al mandar un aviso eliges para qué es: llenar la tienda hasta el cierre, animar el fin de semana, recuperar clientes o la temporada. En Enviados ves cada uno con el suyo.",
        ir: "avisos", irTexto: "Ir a Avisos",
      },
      {
        titulo: "Lo de hoy, de un vistazo",
        texto: "Arriba de Tienda, una línea con las visitas, las altas y los premios de hoy, y lo normal a esta hora. Al tocarla, abre la actividad del día.",
        ir: "manager", irTexto: "Ir a Tienda",
      },
      {
        titulo: "Menos letra en pantalla",
        texto: "Las explicaciones están tras la (?) de cada cosa, y Ajustes va en grupos: Tienda, Plan, Accesos y Privacidad.",
        ir: "ajustes", irTexto: "Ir a Ajustes",
      },
    ],
  },
  caja: {
    clave: "caja:2026-12",
    deCartilla: true,
    dibujo: "ficha",
    titulo: "La caja ha cambiado",
    cambios: [
      {
        titulo: "La pantalla de inicio, más corta",
        texto: "El botón de escanear, grande; debajo, el código de 3 letras con «Abrir». «Hoy en la caja» ya no está aquí: lo ve el dueño en su panel.",
      },
      {
        titulo: "Un bloque por cada tarjeta de puntos",
        texto: "En la ficha del cliente, cada una lleva lo suyo junto: sumar, el «−» para corregir, el premio listo y los que tiene guardados.",
      },
      {
        titulo: "El nombre se escribe arriba",
        texto: "Tocas donde pone «Añadir nombre» (o el nombre que ya tiene) y escribes. Se guarda solo al salir del campo.",
      },
      {
        titulo: "Ajustes de este móvil",
        texto: "Aquí abajo: que la ficha vuelva sola al escáner y el modo oscuro. Son de cada móvil, no de la tienda.",
      },
    ],
  },
};

/**
 * Lo que dice `vistoDe` (lib/tutorial.js), para ESA tienda: la novedad que no va con su tarjeta
 * cuenta como vista y sin destello, así ni sale sola ni enseña su botón. No se apunta nada: si
 * la tienda vuelve a los puntos, le sale entonces.
 * @param {{recorrido: boolean, novedad: boolean, destello: boolean}} visto
 * @param {string} pantalla
 * @param {boolean} programa  conPrograma(negocio); llega dicho para que el navegador no cargue los tipos
 */
export const novedadPara = (visto, pantalla, programa) =>
  (programa && NOVEDADES[pantalla]?.deCartilla ? { ...visto, novedad: true, destello: false } : visto);

/** Las claves que se pueden apuntar como vistas. */
export const CLAVES_DE_NOVEDAD = Object.values(NOVEDADES).map((n) => n.clave);

// El destello no se queda meses (19-12-2026, lo pidió Víctor): TRES DÍAS. Para el dueño, desde
// que vio la ventana (el servidor sabe cuándo: `tutoriales.visto`). En la caja nadie la abre sola,
// así que mientras no se ha visto cuenta cada MÓVIL desde la primera vez que enseñó el destello
// (localStorage, solo una fecha); una vez vista, tres días más para el compañero del otro turno.
export const DIAS_DESTELLO = 3;
const MS_DESTELLO = DIAS_DESTELLO * 24 * 60 * 60 * 1000;

/** ¿Sigue a la vista el destello? `desde`: cuándo se vio (o cuándo empezó a enseñarse); sin fecha, aún no ha empezado a contar. */
export const destelloVigente = (desde, ahora = Date.now()) => {
  if (!desde) return true;
  const t = typeof desde === "number" ? desde : Date.parse(desde);
  return !Number.isFinite(t) || ahora - t < MS_DESTELLO;
};
