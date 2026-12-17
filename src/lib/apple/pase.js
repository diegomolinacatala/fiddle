// ============================================================================
// APPLE WALLET — contenido del pase (pass.json)
// ----------------------------------------------------------------------------
// Función PURA: estado del cliente + config del negocio -> pass.json. Es la única
// fuente de verdad del aspecto del pase en Apple Wallet. Cada vez que el iPhone
// pide el pase actualizado, se reconstruye desde aquí.
//
// Estilos:  negocio "sellos"     -> storeCard (tarjeta de fidelización)
//           negocio "descuento"  -> coupon    (queda "anulado" al usarse)
//
// Los campos con `changeMessage` son los que generan la notificación en la
// pantalla de bloqueo cuando cambian (p.ej. "Tienes 5 de 8 sellos").
// ============================================================================

import { cartillasDe, totalGuardados, gratisTexto } from "../cartillas";
import { enlacesDeContacto } from "../contacto";
import { colorDelPase } from "./dibujo";
import { promoDe, tiene } from "../planes";
import { logoAnchoDe } from "../logo";
import { regaloVisible, recienEmpezada, textoRegalo } from "../regalo";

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

/**
 * Campos del pase (cara y reverso) para un cliente. Exportado aparte de
 * `construirPassJson` para que la VISTA PREVIA del manager pinte exactamente lo
 * mismo que acaba dentro del .pkpass, sin poder desviarse.
 * @returns {{headerFields:object[], primaryFields:object[], secondaryFields:object[], auxiliaryFields:object[], backFields:object[]}}
 */
export function camposDelPase(cliente, negocio, { soloCuentas = false } = {}) {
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
 * @returns {object} pass.json
 */
export function construirPassJson(cliente, negocio, { passTypeId, teamId, appUrl, web = appUrl, enlaceDatos = null }) {
  if (!cliente?.auth_token || cliente.auth_token.length < 16) {
    throw new Error("El cliente no tiene authenticationToken válido (mín. 16 caracteres)");
  }
  const t = negocio.tema;
  const esCupon = negocio.tipo === "descuento";
  const { backFields, ...cara } = camposDelPase(cliente, negocio);

  const pase = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    teamIdentifier: teamId,
    serialNumber: cliente.serial,
    organizationName: negocio.nombre,
    description: esCupon ? `Cupón de ${negocio.nombre}` : `Tarjeta de fidelización de ${negocio.nombre}`,
    // Con logo ancho no va el nombre al lado: el logo ya lo dice (lib/logo.js).
    ...(logoAnchoDe(t) ? {} : { logoText: negocio.nombre }),
    backgroundColor: hexARgb(t.cardBg),
    foregroundColor: hexARgb(t.ink),
    labelColor: hexARgb(colorDelPase(t)),
    // Actualizaciones: el iPhone se registra aquí y pide el pase nuevo tras cada aviso.
    webServiceURL: `${appUrl}/api/wallet`,
    authenticationToken: cliente.auth_token,
    // Dificulta pasarse el pase por AirDrop/Mensajes (anti-fraude básico).
    sharingProhibited: true,
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: `${appUrl}/w/${cliente.serial}`,
        messageEncoding: "iso-8859-1",
        // Debajo del QR: la clave corta que se dice en voz alta en el mostrador.
        altText: codigoDe(cliente),
      },
    ],
    // Al final del reverso: su página para dejar las promos, descargar sus datos o
    // borrar la tarjeta (con su llave tras el #: no viaja al servidor ni a los
    // logs), y el aviso de privacidad. iOS abre el enlace del attributedValue.
    [esCupon ? "coupon" : "storeCard"]: {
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
    },
  };

  const ubicaciones = ubicacionesApple(negocio);
  if (ubicaciones.length) pase.locations = ubicaciones;
  // Anulado: iOS lo aparta a "pases caducados". Una tarjeta fusionada en otra
  // también, para que no queden dos vivas de la misma tienda.
  // Y una que se pidió borrar.
  if ((esCupon && cuponUsado(cliente)) || cliente.fusionado_en || cliente.borrado_en) pase.voided = true;

  return pase;
}
