// ============================================================================
// APPLE WALLET — contenido del pase (pass.json)
// ----------------------------------------------------------------------------
// Función PURA: estado del cliente + config del negocio -> pass.json. Es la única
// fuente de verdad del aspecto del pase en Apple Wallet. Cada vez que el iPhone
// pide el pase actualizado, se reconstruye desde aquí.
//
// Estilos:  negocio "sellos"     -> storeCard (tarjeta de fidelización)
//           negocio "descuento"  -> coupon    (queda "anulado" al usarse)
//           (la cartilla lleva además posterGeneric si la tienda eligió un diseño a
//           pantalla completa: lib/poster/clasicas.js)
//           los demás tipos      -> posterGeneric (a pantalla completa, iOS 27) Y
//           (lib/tipos)             storeCard en el mismo pase: el iPhone que no
//                                   conoce el póster usa la de siempre
//
// Los campos con `changeMessage` son los que generan la notificación en la
// pantalla de bloqueo cuando cambian (p.ej. "Tienes 5 de 8 sellos").
// ============================================================================

import { cartillasDe, cuentaCorta, totalGuardados, gratisTexto } from "../cartillas";
import { enlacesDeContacto } from "../contacto";
import { LLAMAR, TIPOS_DE_BOTON, botonesDe, uriDeBoton } from "../botones";
import { colorDelPase } from "./dibujo";
import { promoDe, tiene } from "../planes";
import { logoAnchoDe } from "../logo";
import { regaloVisible, recienEmpezada, textoRegalo } from "../regalo";
import { conPosterClasico } from "../poster/clasicas";
import { fraseDeInvitar, puedeInvitar } from "../amigos";
import { tipoDe, camposDePrograma, fraseDePrograma, contexto } from "../tipos/motor";

const MAX_UBICACIONES = 10; // límite de Apple

/** "#ff5c8a" -> "rgb(255, 92, 138)" (formato que exige pass.json). */
export function hexARgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`Color no válido: ${hex}`);
  return `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`;
}

export const cuponUsado = (cliente) => (cliente.premios || 0) > 0;

/** Nivel de fidelidad (lo usa el estilo "barber"). */
export function nivelDe(premios) {
  if (premios >= 3) return "Oro";
  if (premios >= 1) return "Plata";
  return "Bronce";
}

function camposSellos(cliente, negocio) {
  const faltan = Math.max(0, negocio.meta - cliente.sellos);
  const completa = faltan === 0;

  // Arriba a la derecha, lo que el cliente TIENE: los premios guardados (casi
  // siempre 0). Los canjeados de toda la vida se siguen contando (CRM, ficha),
  // pero no van en la tarjeta: un "PREMIOS 7" que a veces era lo guardado y a
  // veces lo gastado no se entendía.
  //
  // Sin changeMessage: al guardar un premio la cartilla vuelve a empezar y ya
  // avisa PREMIO; y al canjearlo, un "Premios guardados: 0" en la pantalla de
  // bloqueo sobra.
  const guardados = totalGuardados(cliente);
  const header = negocio.tema.estilo === "barber" && guardados === 0
    ? [{ key: "nivel", label: "NIVEL", value: nivelDe(cliente.premios || 0), changeMessage: "Subes a nivel %@" }]
    // "GUARDADOS" a secas: "PREMIOS GUARDADOS" no cabe en la cabecera del iPhone.
    : [{ key: "guardados", label: "GUARDADOS", value: guardados }];

  // NO hay campo "SELLOS 5 de 8": eso ya lo dicen los círculos de la banda, y
  // gastaba una columna de las pocas que hay (ver camposDelPase).
  //
  // Ojo: el aviso en la pantalla de bloqueo lo dispara un CAMPO que cambia, no
  // la banda (la imagen se actualiza en silencio). Como "PREMIO" cambia con
  // cada sello —"Faltan 3 · café gratis" -> "Faltan 2 · café gratis"— es él
  // quien lleva ahora el changeMessage, y de paso el aviso se lee mejor.
  // Recién sacada con los puntos de regalo de la tienda (lib/regalo.js): la etiqueta
  // lo dice («2 PUNTOS DE REGALO · Faltan 6 · café gratis»). Con el primer punto de
  // verdad vuelve a «PREMIO»; el lacito de la banda sigue hasta el premio.
  const regalo = !completa && recienEmpezada(negocio, cliente) ? regaloVisible(negocio, cliente) : 0;
  const premio = {
    key: "premio",
    label: completa ? "PREMIO LISTO" : regalo ? textoRegalo(regalo).toUpperCase() : "PREMIO",
    value: completa ? `¡${negocio.premio}!` : `Faltan ${faltan} · ${negocio.premio}`,
    changeMessage: "%@",
  };

  if (negocio.cartillas) return { headerFields: header, primaryFields: [], secondaryFields: camposCartillas(cliente, negocio) };
  return { headerFields: header, primaryFields: [], secondaryFields: [premio] };
}

/**
 * Con dos cartillas, un campo por cartilla: "COOKIES · Faltan 3". El premio
 * entero ("cookie gratis") no cabe dos veces en la fila; va en el reverso y
 * sale en cuanto la cartilla se completa. Cada campo lleva su changeMessage
 * con el nombre delante, para que el aviso diga de qué cartilla es.
 *
 * Con premios guardados de esa cartilla, su campo dice cuántos tiene gratis
 * ("COOKIES · 2 gratis") en vez de cuánto falta, que ya lo dicen sus casillas.
 * Es lo que pidió La Delicantería (15-10-2026): el GUARDADOS de la cabecera es
 * la suma de las dos y no dice si es un café o una cookie. Al guardar suena
 * ("Cafés: 1 gratis"); a cambio, mientras le quede uno guardado, sellar esa
 * cartilla no suena: el campo no cambia.
 */
function camposCartillas(cliente, negocio) {
  return cartillasDe(cliente, negocio).map((c) => ({
    key: c.indice === 0 ? "premio" : `premio${c.indice + 1}`,
    label: c.nombre.toUpperCase(),
    value: c.completa ? `¡${c.premio}!` : c.guardados > 0 ? gratisTexto(c.guardados) : `Faltan ${c.faltan}`,
    changeMessage: `${c.nombre}: %@`,
  }));
}

/**
 * Lo que el cliente puede pedir en caja, en UN campo y corto (deja sitio al
 * mensaje): «TU PREMIO ¡café gratis!» o, con varios, «TUS PREMIOS 2 gratis» (cuáles,
 * en el reverso). Cuenta las cartillas llenas y los premios guardados. null si no
 * tiene ninguno (ver camposDelPase). `key` es la del campo: la pone quien lo coloca.
 */
export function filaDePremios(cliente, negocio, key = "premio") {
  const premios = cartillasDe(cliente, negocio)
    .map((c) => ({ premio: c.premio, n: (c.completa ? 1 : 0) + c.guardados }))
    .filter((p) => p.n > 0);
  const total = premios.reduce((t, p) => t + p.n, 0);
  if (!total) return null;
  if (total === 1) return { key, label: "TU PREMIO", value: `¡${premios[0].premio}!`, changeMessage: "%@" };
  return { key, label: "TUS PREMIOS", value: gratisTexto(total), changeMessage: "Tienes %@" };
}

function camposCupon(cliente, negocio) {
  const usado = cuponUsado(cliente);
  return {
    headerFields: [],
    primaryFields: [{ key: "descuento", label: "DESCUENTO", value: negocio.premio }],
    secondaryFields: [
      { key: "estado", label: "ESTADO", value: usado ? "Usado" : "Válido · un uso", changeMessage: "Cupón: %@" },
    ],
  };
}

/** Ubicaciones válidas del negocio en formato Apple (máx. 10). */
export function ubicacionesApple(negocio) {
  // El aviso al pasar cerca va según el plan (lib/planes.js); las ubicaciones se guardan igual.
  if (!tiene(negocio, "ubicacion")) return [];
  return (negocio.ubicaciones || [])
    .filter((u) => Number.isFinite(u?.lat) && Number.isFinite(u?.lng))
    .slice(0, MAX_UBICACIONES)
    .map((u) => ({
      latitude: u.lat,
      longitude: u.lng,
      relevantText: u.texto || `Estás cerca de ${negocio.nombre}. Enseña tu tarjeta en caja.`,
    }));
}

// ----------------------------------------------------------------------------
// LOS TIPOS NUEVOS (cashback, saldo, niveles…, lib/tipos)
// Los textos los da el tipo; aquí solo se colocan, una vez por estilo: el póster de
// iOS 27 y la storeCard de respaldo.
//
// QUÉ SUENA. iOS avisa cuando CAMBIA el valor de un campo que YA ESTABA (misma clave) y el
// pase nuevo trae su `changeMessage`. Si cambian dos a la vez, no se sabe cuál sale. Así que
// hay dos que pueden sonar, están SIEMPRE los dos, con la misma clave en los dos estilos, y
// cada cosa que pasa mueve uno solo:
//   · El del tipo («Tu saldo ahora es 12,85 €»): con lo que hace la caja. Aquí un mensaje NO
//     lo tapa, al revés que en la cartilla de puntos: en una tarjeta con dinero, el aviso de
//     cada pago es lo que le dice al cliente que alguien está gastando de la suya.
//   · `aviso`, el pie: sin mensaje dice para qué sirve la tarjeta, callado; con uno, el
//     PARA TI o, si no hay, la PROMO, y suena.
// Cuando el cliente viene, su PARA TI se borra (registrarVisita) y el pie cambia a la vez que
// el saldo. Si vuelve a lo de siempre no suena, porque eso va sin `changeMessage`. Si debajo
// había una promo sonarían los dos: por eso, si lo último que le ha pasado a la tarjeta es
// una visita, la promo va callada. Al lanzarla, `actualizado` se mueve en todas las tarjetas
// (tocarClientesDeNegocio) y suena.
// Y hay cosas que cambian solas: la racha se rompe el lunes, el saldo caduca. El iPhone no se
// entera hasta que baja el pase por OTRA cosa, casi siempre la promo que iba a traer de vuelta
// justo a ese cliente: sonaría «Empieza otra racha» en su lugar. Eso va callado (cambioSolo).
// ----------------------------------------------------------------------------
const MISMO_MOMENTO = 60_000;
const acabaDeVenir = (c) => Math.abs(Date.parse(c.actualizado) - Date.parse(c.ultima_visita)) < MISMO_MOMENTO;

/** «Cómo funciona»: el de una cartilla es suyo; el de un tipo nuevo, lo que la tienda escribió para ESE tipo o, si no, la frase que sale de su config. */
export const comoFunciona = (negocio) => (!tipoDe(negocio) ? negocio.tema?.atras || "" : negocio.tema?.atrasDe === negocio.tipo && negocio.tema.atras) || fraseDePrograma(negocio);

/** ¿Dice ese campo algo distinto que la última vez que vino, sin que la caja haya tocado nada? */
function cambioSolo(cliente, negocio, campo) {
  const ultima = Math.max(Date.parse(cliente.ultima_visita) || 0, Date.parse(cliente.creado) || 0);
  if (!ultima) return false; // la muestra de la vista previa
  const entonces = camposDePrograma(cliente, negocio, contexto(negocio, ultima)).principales.find((f) => f.key === campo.key);
  return entonces?.value !== campo.value;
}

/** El pie de la tarjeta: el mensaje para el cliente o, sin él, lo que dice su tipo. */
function campoAviso(cliente, pie, { paraTi, promo }) {
  if (paraTi) return { key: "aviso", label: "PARA TI", value: paraTi, changeMessage: "%@" };
  if (promo) return { key: "aviso", label: "PROMO", value: promo, ...(acabaDeVenir(cliente) ? {} : { changeMessage: "%@" }) };
  return { key: "aviso", ...pie };
}

/** Lo que dice la tarjeta de un tipo nuevo, sin colocar todavía en ningún estilo. */
function partesDeTipo(cliente, negocio, { soloCuentas = false, pin = null } = {}) {
  // Anulada: una sola frase, en la clave que está siempre para que suene al llegar.
  if (cliente.borrado_en || cliente.fusionado_en) {
    const anulada = cliente.borrado_en
      ? { aviso: { label: "TARJETA BORRADA", value: "Tus datos se han borrado" }, como: { label: "Puedes quitarla", value: `Borramos esta tarjeta de ${negocio.nombre} y sus datos, como pediste. Ya puedes quitarla del Wallet.` } }
      : { aviso: { label: "TARJETA ANTIGUA", value: "Usa la nueva que añadiste" }, como: { label: "Puedes borrarla", value: "Todo lo que tenías aquí está en la tarjeta nueva que añadiste. No pierdes nada al borrarla." } };
    return { cabecera: [], principales: [], suena: null, aviso: { key: "aviso", ...anulada.aviso, changeMessage: "%@" }, reverso: [{ key: "como", ...anulada.como }] };
  }
  const { cabecera, principales, pie, reverso = [] } = camposDePrograma(cliente, negocio);
  // Uno solo puede sonar. Si el tipo marca dos, vale el primero.
  const callado = ({ changeMessage, ...f }) => { void changeMessage; return f; };
  const elDelTipo = principales.find((f) => f.changeMessage) || principales[0];
  const sonoro = cambioSolo(cliente, negocio, elDelTipo) ? callado(elDelTipo) : elDelTipo;
  const quierePromos = !cliente.promos_no;
  const mensajes = { paraTi: quierePromos ? cliente.mensaje || null : null, promo: quierePromos ? promoDe(negocio) : null };
  return {
    cabecera: cabecera ? [{ key: "cabecera", ...cabecera }] : [],
    principales: principales.map((f) => (f === elDelTipo ? sonoro : callado(f))),
    suena: sonoro,
    aviso: campoAviso(cliente, pie, soloCuentas ? {} : mensajes),
    reverso: [
      // Enteros aquí: en la cara un mensaje largo se corta.
      ...(mensajes.paraTi ? [{ key: "parati", label: "Para ti", value: mensajes.paraTi }] : []),
      ...(mensajes.promo ? [{ key: "promo", label: "Promo", value: mensajes.promo }] : []),
      // El que la caja pide para un pago grande (lib/pinTarjeta.js). Arriba: se busca con prisa.
      ...(pin ? [{ key: "pin", label: "PIN de tu tarjeta", value: String(pin) }] : []),
      ...reverso,
      { key: "como", label: "Cómo funciona", value: comoFunciona(negocio) },
      ...enlacesDeContacto(negocio.contacto).map((e) => ({
        key: `contacto-${e.id}`, label: e.etiqueta, value: e.texto, attributedValue: `<a href="${e.uri}">${e.texto}</a>`,
      })),
      { key: "codigo", label: "Tu código", value: codigoDe(cliente) },
    ],
  };
}

/**
 * La storeCard de un tipo nuevo. Con banda, iOS junta secundarios y auxiliares en UNA fila:
 * caben dos, el que suena y el aviso. Si el tipo tiene otro dato principal va lo primero del
 * reverso; la cifra grande ya la dibuja la banda.
 */
function camposDeRespaldo(cliente, negocio, opciones) {
  const { cabecera, principales, suena, aviso, reverso } = partesDeTipo(cliente, negocio, opciones);
  const otros = principales.filter((f) => f.key !== suena?.key).map((f) => ({ ...f, label: enFrase(f.label) }));
  return {
    headerFields: cabecera, primaryFields: [],
    secondaryFields: suena ? [suena] : [], auxiliaryFields: [aviso],
    backFields: [...otros, ...reverso],
  };
}

/**
 * Los campos del póster de iOS 27 (docs de medidas en lib/poster/medidas.js): uno en la
 * cabecera, los principales (dos como mucho) y UN pie. Un segundo pie no se ve.
 * @returns {{headerFields:object[], primaryFields:object[], footerFields:object[], backFields:object[]}}
 */
export function camposDelPoster(cliente, negocio, opciones = {}) {
  if (!tipoDe(negocio)) return camposClasicosDelPoster(cliente, negocio, opciones);
  const { cabecera, principales, aviso, reverso } = partesDeTipo(cliente, negocio, opciones);
  return { headerFields: cabecera, primaryFields: principales.slice(0, 2), footerFields: [aviso], backFields: reverso };
}

/**
 * Lo mismo para una cartilla de puntos que va a pantalla completa (lib/poster/clasicas.js).
 * Son los campos de SIEMPRE, con su clave, su texto y su `changeMessage`: suena lo que sonaba. Solo
 * cambian de sitio: un mensaje largo (PARA TI, PROMO) no cabe arriba y va al pie, y entonces la cuenta
 * vuelve a su hueco, callada. En la cabecera, los puntos: lo dibujado no lo lee VoiceOver.
 */
function camposClasicosDelPoster(cliente, negocio, opciones) {
  const de = camposDelPase(cliente, negocio, opciones), { headerFields, backFields } = de;
  const todos = [...de.primaryFields, ...de.secondaryFields, ...de.auxiliaryFields];
  if (cliente.borrado_en || cliente.fusionado_en) return { headerFields, primaryFields: todos, footerFields: [], backFields };
  const mensaje = todos.find((f) => f.label === "PARA TI" || f.label === "PROMO"), resto = todos.filter((f) => f !== mensaje);
  const cuentas = mensaje && !resto.length
    ? camposDelPase(cliente, negocio, { ...opciones, soloCuentas: true }).secondaryFields.map((f, i) => ({ key: `cuenta${i + 1}`, label: f.label, value: f.value }))
    : resto;
  const premio = cartillasDe(cliente, negocio).some((c) => c.completa || c.guardados > 0);
  // La tercera cartilla va al pie, que en el póster sale sin su etiqueta: el nombre, dentro. Suena igual.
  const tercera = cuentas[2] && { ...cuentas[2], value: `${negocio.cartillas?.[2]?.nombre}: ${cuentas[2].value}`, ...(cuentas[2].changeMessage ? { changeMessage: "%@" } : {}) };
  const pie = mensaje || tercera || { key: "pie", label: "CÓMO SE USA", value: premio ? "Pídelo en la caja" : "Enseña el código en la caja" };
  return {
    headerFields: negocio.cartillas ? headerFields : [{ key: "puntos", label: "PUNTOS", value: cuentaCorta(cliente, negocio).replace("/", " de ") }],
    primaryFields: cuentas.slice(0, 2), footerFields: [pie], backFields,
  };
}

const enFrase = (s) => { const t = String(s || "").toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

const TELEFONO = /^tel:\+?\d{3,15}$/;
/** La web en limpio (sin letras raras: passkit tira el pase entero por una dirección que no entiende), o null. */
const webLimpia = (uri) => { try { const u = new URL(uri); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };
/**
 * Los dos botones que iOS 27 pone bajo la tarjeta: los que ha elegido la tienda (lib/botones.js)
 * o, a pantalla completa, los de su contacto. El icono y el texto son de Apple, según `type`. Se
 * comprueban aquí porque una dirección mala no falla al instalar: hace que el iPhone rechace
 * las actualizaciones.
 */
export function accionesDestacadas(negocio, entera = true) {
  const vistos = {};
  return botonesDe(negocio.contacto, entera).flatMap((b) => {
    const uri = uriDeBoton(b), url = b.tipo === LLAMAR ? (TELEFONO.test(uri) ? uri : null) : webLimpia(uri);
    if (!url) return [];
    // Dos del mismo tipo (reservar pista y reservar clase) no pueden compartir identificador.
    const { id } = TIPOS_DE_BOTON[b.tipo];
    vistos[id] = (vistos[id] || 0) + 1;
    return [{ identifier: vistos[id] > 1 ? `${id}${vistos[id]}` : id, type: b.tipo, url }];
  });
}

/**
 * Campos del pase (cara y reverso) para un cliente. Exportado aparte de
 * `construirPassJson` para que la VISTA PREVIA del manager pinte exactamente lo
 * mismo que acaba dentro del .pkpass, sin poder desviarse.
 * `enlaceAmigos`: la página desde la que ESTE cliente invita (lib/llaveDeAmigo.js). Llega de
 * fuera como el PIN, porque la llave solo la hace el servidor; sin él, la fila va sin enlace.
 * @returns {{headerFields:object[], primaryFields:object[], secondaryFields:object[], auxiliaryFields:object[], backFields:object[]}}
 */
export function camposDelPase(cliente, negocio, { soloCuentas = false, pin = null, enlaceAmigos = null } = {}) {
  if (tipoDe(negocio)) return camposDeRespaldo(cliente, negocio, { soloCuentas, pin });
  // El cliente pidió borrarla (docs/RGPD.md, 3.3): sin datos y anulada. Es lo
  // que su iPhone baja tras el aviso, antes de que la fila desaparezca.
  if (cliente.borrado_en) {
    return {
      headerFields: [],
      primaryFields: [],
      secondaryFields: [{ key: "premio", label: "TARJETA BORRADA", value: "Tus datos se han borrado", changeMessage: "%@" }],
      auxiliaryFields: [],
      backFields: [{ key: "como", label: "Puedes quitarla", value: `Borramos esta tarjeta de ${negocio.nombre} y sus datos, como pediste. Ya puedes quitarla del Wallet.` }],
    };
  }
  // Tarjeta sustituida por otra en el mismo iPhone (lib/unaTarjeta.js): ya no
  // cuenta nada, solo dice dónde están los sellos.
  if (cliente.fusionado_en) {
    return {
      headerFields: [],
      primaryFields: [],
      secondaryFields: [{ key: "premio", label: "TARJETA ANTIGUA", value: "Tus puntos están en tu tarjeta nueva", changeMessage: "%@" }],
      auxiliaryFields: [],
      backFields: [{ key: "como", label: "Puedes borrarla", value: "Esta tarjeta se ha pasado a la nueva que añadiste. No pierdes nada al borrarla." }],
    };
  }
  const esCupon = negocio.tipo === "descuento";
  const campos = esCupon ? camposCupon(cliente, negocio) : camposSellos(cliente, negocio);

  // LA FILA DE DEBAJO DE LA BANDA (10-12-2026, lo pidió Víctor). Con banda, iOS
  // mete secundarios y auxiliares en UNA fila, así que lleva como mucho dos cosas:
  //   · Sin premio ni mensaje: cómo va cada cartilla («COOKIES Faltan 3», o «Faltan
  //     3 · café gratis» con una sola).
  //   · Un mensaje: PARA TI (el de una campaña o un aviso a él, `cliente.mensaje`,
  //     que se borra en su siguiente visita) o, si no, la PROMO de la tienda (la
  //     misma para todos, hasta que la quite). Los dos igual: la fila entera; lo
  //     que falta ya lo dice la banda.
  //   · Un premio (cartilla llena o guardado): «TU PREMIO ¡café gratis!», o «TUS
  //     PREMIOS 2 gratis» con varios. Corto a propósito.
  //   · Premio y mensaje: los dos, el premio a la izquierda.
  //
  // QUÉ SUENA. iOS solo avisa en la pantalla de bloqueo cuando CAMBIA el valor de
  // un campo que ya estaba; uno que aparece no suena. El mensaje va SIEMPRE en la
  // clave «premio», la que está en todos los casos, así que la promo y el PARA TI
  // suenan siempre: es lo que importa, le llegan en casa. El premio va en
  // «premio» si está solo (suena al llenar la cartilla) y en «listo» si hay
  // mensaje: si se llena con un mensaje puesto no suena, pero el cliente está en
  // la caja con la tarjeta delante. Mientras haya mensaje o premio, sellar
  // tampoco suena (la banda se pone al día igual, en silencio).
  //
  // La promo y el PARA TI quedan además enteros en el reverso (en la cara pueden
  // acabar en «…»). Los cupones no tienen "Faltan": ahí el mensaje va solo en su
  // columna. Quien dijo que no a las promos (`promos_no`) no ve ninguna de las
  // dos: lo que escribe la tienda es promo; lo que hace la caja, servicio.
  //
  // `soloCuentas`: los «Faltan» siempre, sin mensajes ni premios encima. Es lo que
  // usa Google, que tiene sus huecos de puntos y lleva los mensajes aparte.
  //
  // El nombre del cliente NO va en el pase: él ya se lo sabe y la tienda lo ve
  // en la caja.
  const quierePromos = !cliente.promos_no;
  const avisoPersonal = quierePromos ? cliente.mensaje || null : null;
  const promo = quierePromos ? promoDe(negocio) : null; // sin promociones en su plan, tampoco (lib/planes.js)
  let { secondaryFields } = campos;
  let auxiliaryFields = [];
  if (esCupon) {
    auxiliaryFields = avisoPersonal || promo
      ? [{ key: "promo", label: avisoPersonal ? "PARA TI" : "PROMO", value: avisoPersonal || promo, changeMessage: "%@" }]
      : [];
  } else if (!soloCuentas) {
    const mensaje = avisoPersonal || promo
      ? { key: "premio", label: avisoPersonal ? "PARA TI" : "PROMO", value: avisoPersonal || promo, changeMessage: "%@" }
      : null;
    const premio = filaDePremios(cliente, negocio, mensaje ? "listo" : "premio");
    if (premio || mensaje) secondaryFields = [premio, mensaje].filter(Boolean);
  }

  // Con dos cartillas la cara solo dice cuánto falta: qué se gana, aquí.
  const premios = negocio.cartillas && !esCupon
    ? [{ key: "premios", label: "Premios", value: negocio.cartillas.map((c) => `${c.meta} ${c.nombre.toLowerCase()}: ${c.premio}`).join("\n") }]
    : [];
  const guardados = esCupon ? [] : cartillasDe(cliente, negocio).filter((c) => c.guardados > 0);
  const backFields = [
    // Enteros aquí: en la cara un mensaje largo se corta ("…") y un premio los tapa.
    ...(avisoPersonal && !esCupon ? [{ key: "parati", label: "Para ti", value: avisoPersonal }] : []),
    ...(promo && !esCupon ? [{ key: "promo", label: "Promo", value: promo }] : []),
    ...(guardados.length
      ? [{
          // Otra clave que la de la cabecera: con dos campos «guardados» passkit
          // tiraba este («another field already owns this key») y no salía.
          key: "guardadosDetalle",
          label: "Premios guardados",
          value: `${guardados.map((c) => `${c.guardados} × ${c.premio}`).join("\n")}\nPídelo en caja cuando quieras.`,
        }]
      : []),
    // Los puntos con que empezó, mientras sigan en su cartilla (lib/regalo.js).
    ...(!esCupon && regaloVisible(negocio, cliente)
      ? [{ key: "regalo", label: "De regalo", value: `Empezaste con ${textoRegalo(regaloVisible(negocio, cliente))}. Ya los tienes en tu cartilla.` }]
      : []),
    { key: "como", label: "Cómo funciona", value: negocio.tema.atras },
    ...premios,
    // «Invita a un amigo» (lib/amigos.js), a quien ya ha venido.
    ...(puedeInvitar(cliente, negocio)
      ? [{ key: "amigos", label: "Invita a un amigo", value: fraseDeInvitar(negocio), ...(enlaceAmigos ? { attributedValue: `<a href="${enlaceAmigos}">${fraseDeInvitar(negocio)}</a>` } : {}) }]
      : []),
    // El contacto de la tienda, tocable: iOS abre el enlace del attributedValue.
    ...enlacesDeContacto(negocio.contacto).map((e) => ({
      key: e.id, label: e.etiqueta, value: e.texto, attributedValue: `<a href="${e.uri}">${e.texto}</a>`,
    })),
    { key: "codigo", label: "Tu código", value: codigoDe(cliente) },
  ];
  // "Tu tarjeta y tus datos" (dejar las promos, descargar, borrar) se añade en
  // construirPassJson: necesita la URL y la llave, que la vista previa no tiene.

  return { ...campos, secondaryFields, auxiliaryFields, backFields };
}

/**
 * ¿Lleva PIN la tarjeta de esta tienda? Solo si guarda dinero que el cliente ha PAGADO: el
 * cashback es un regalo, y pedir un número para gastarlo sobra (lib/pinTarjeta.js).
 */
export const llevaPin = (negocio) => { const t = tipoDe(negocio); return Boolean(t?.prepago && t.dinero) && negocio.programa?.pin !== 0; };

/** Clave corta del cliente ("K7M"). Los pases antiguos caen a los 3 primeros del serial. */
const codigoDe = (cliente) => cliente.codigo || String(cliente.serial || "").slice(0, 3).toUpperCase();

/**
 * @param {{serial:string, codigo?:string, sellos:number, premios:number, nombre:string|null, auth_token:string}} cliente
 * @param {{slug:string, nombre:string, tipo:string, tema:object, meta:number, premio:string, promo:string|null, ubicaciones?:object[]}} negocio
 * @param {{passTypeId:string, teamId:string, appUrl:string, web?:string, enlaceDatos?:string|null}} opciones
 *   `appUrl`: la del QR y el webServiceURL, que no cambia. `web`: la de los enlaces
 *   que toca el cliente en el reverso (urlWeb, www.fiddle.es en producción).
 *   `enlaceDatos`: su página "Tu tarjeta y tus datos" con la llave (lib/gestion.js,
 *   solo servidor: aquí no se puede, este módulo también corre en el navegador)
 *   `colores` y `pin`: solo en los tipos nuevos, y por lo mismo llegan de firmar.js. Los
 *   colores son los de la paleta del diseño ({fondo, tinta, suave}); el PIN, el de la tarjeta
 *   `enlaceAmigos`: la página desde la que invita a un amigo (lib/llaveDeAmigo.js)
 * @returns {object} pass.json
 */
export function construirPassJson(cliente, negocio, { passTypeId, teamId, appUrl, web = appUrl, enlaceDatos = null, colores = null, pin = null, enlaceAmigos = null }) {
  if (!cliente?.auth_token || cliente.auth_token.length < 16) {
    throw new Error("El cliente no tiene authenticationToken válido (mín. 16 caracteres)");
  }
  const t = negocio.tema;
  const esCupon = negocio.tipo === "descuento";
  const tipo = tipoDe(negocio), aPantallaCompleta = Boolean(tipo) || conPosterClasico(negocio);
  const anulada = Boolean(cliente.fusionado_en || cliente.borrado_en);
  const hex = (c, porDefecto) => hexARgb(/^#[0-9a-f]{6}$/i.test(String(c || "")) ? c : porDefecto);
  // Al final del reverso: su página para dejar las promos, descargar sus datos o
  // borrar la tarjeta (con su llave tras el #: no viaja al servidor ni a los
  // logs), y el aviso de privacidad. iOS abre el enlace del attributedValue.
  const conPieLegal = ({ backFields, ...cara }) => ({
    ...cara,
    backFields: [
      ...backFields,
      ...(cliente.borrado_en ? [] : [{
        key: "datos",
        label: "Tu tarjeta y tus datos",
        value: "Promos, descargar o borrar",
        attributedValue: `<a href="${enlaceDatos || `${web}/p/${cliente.serial}/datos`}">Promos, descargar o borrar</a>`,
      }]),
      { key: "privacidad", label: "Privacidad", value: `${web}/privacidad?b=${negocio.slug}` },
    ],
  });

  const pase = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    teamIdentifier: teamId,
    serialNumber: cliente.serial,
    organizationName: negocio.nombre,
    description: tipo ? `${tipo.nombre} de ${negocio.nombre}` : esCupon ? `Cupón de ${negocio.nombre}` : `Tarjeta de fidelización de ${negocio.nombre}`,
    // Con logo ancho no va el nombre al lado: el logo ya lo dice (lib/logo.js). A pantalla completa
    // tampoco: va dibujado en el arte y Wallet lo escribía otra vez encima (visto en un iPhone el
    // 26-12-2026). Vale para el pase entero, así que en la de respaldo lo lleva el logo (imagenes.js).
    ...(logoAnchoDe(t) || aPantallaCompleta ? {} : { logoText: negocio.nombre }),
    backgroundColor: hex(colores?.fondo, t.cardBg),
    foregroundColor: hex(colores?.tinta, t.ink),
    labelColor: hex(colores?.suave, colorDelPase(t)),
    // Actualizaciones: el iPhone se registra aquí y pide el pase nuevo tras cada aviso.
    webServiceURL: `${appUrl}/api/wallet`,
    authenticationToken: cliente.auth_token,
    // Dificulta pasarse el pase por AirDrop/Mensajes (anti-fraude básico). Menos una tarjeta
    // regalo: esa se compra para dársela a otro.
    ...(tipo?.suelta ? {} : { sharingProhibited: true }),
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: `${appUrl}/w/${cliente.serial}`,
        messageEncoding: "iso-8859-1",
        // Debajo del QR: la clave corta que se dice en voz alta en el mostrador.
        altText: codigoDe(cliente),
      },
    ],
    [esCupon ? "coupon" : "storeCard"]: conPieLegal(camposDelPase(cliente, negocio, { pin, enlaceAmigos })),
  };
  if (aPantallaCompleta) {
    pase.posterGeneric = conPieLegal(camposDelPoster(cliente, negocio, { pin, enlaceAmigos }));
  }
  const acciones = anulada ? [] : accionesDestacadas(negocio, aPantallaCompleta);
  if (acciones.length) pase.featuredActions = acciones;

  const ubicaciones = ubicacionesApple(negocio);
  if (ubicaciones.length) pase.locations = ubicaciones;
  // Anulado: iOS lo aparta a "pases caducados". Una tarjeta fusionada en otra
  // también, para que no queden dos vivas de la misma tienda.
  // Y una que se pidió borrar. Una tarjeta regalo gastada o un saldo a cero, no: se recargan
  // y el cliente quiere ver que ya no queda nada.
  if ((esCupon && cuponUsado(cliente)) || anulada) pase.voided = true;

  return pase;
}
