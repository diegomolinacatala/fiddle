import { camposDelPase, comoFunciona } from "../apple/pase";
import { puntosDe, estadoDe } from "../resumen";
import { describirBanda, totalGuardados } from "../cartillas";
import { rutaLogo, rutaLogoAnchoGoogle, rutaBanda, versionDe } from "../rutasImagen";
import { logoAnchoDe } from "../logo";
import { enlacesDeContacto } from "../contacto";
import { conAbierto, promoDe, tiene } from "../planes";
import { puedeInvitar } from "../amigos";
import { tipoDe, camposDePrograma, vistaDePrograma } from "../tipos/motor";
import { aPantallaCompleta, conPosterClasico, versionDeTarjeta, vistaDeTarjeta } from "../poster/clasicas";

// ============================================================================
// GOOGLE WALLET — contenido del pase (LoyaltyClass + LoyaltyObject)
// ----------------------------------------------------------------------------
// Funciones PURAS, como `construirPassJson` en Apple. La CLASE es la tienda
// (nombre, logo, color, cómo funciona); el OBJETO es la tarjeta de un cliente
// (sellos, banda, código). Una clase por tienda, un objeto por cliente.
//
// Los textos NO se inventan aquí: salen de `camposDelPase()` y `puntosDe()`, los
// mismos que llenan el pase de Apple y la vista previa del manager. Y la banda
// es la misma imagen, rasterizada al formato ancho de Google (1032x336).
//
// Clase y objeto se mandan ENTEROS (PUT), no a trozos: así lo que ya no aplica
// (una promo retirada, el mensaje de una campaña cuando el cliente ya vino)
// desaparece solo, sin tener que acordarse de borrarlo.
//
// Los MENSAJES son lo único delicado. Para que el teléfono SUENE hay que
// añadirlos con addMessage (tipo TEXT_AND_NOTIFY); si además fueran en el PUT
// saldrían repetidos. Por eso `sin: "<id>"` construye la versión sin ese, que
// es la que se manda justo antes de su addMessage (y `conMensajes: false`, sin
// ninguno).
//
// Los mensajes van en el OBJETO, nunca en la clase: la promo y el "Para ti" son
// promos, y quien dijo que no (`promos_no`) no recibe ninguna. Un mensaje de la
// clase llegaría a todas las tarjetas de la tienda.
//
// LOS TIPOS NUEVOS (lib/tipos) son también tarjetas de fidelización, con el nombre del
// tipo como programa y los campos que da el tipo. Google no tiene póster: el dibujo va en
// la imagen grande (1032×812) y el color de la clase es el fondo del diseño, para que la
// imagen se funda con la tarjeta.
// ============================================================================

export const TIPO_GOOGLE = "google";
const IDIOMA = "es-ES";

export const idClase = (issuerId, slug) => `${issuerId}.${slug}`;
export const idObjeto = (issuerId, serial) => `${issuerId}.${serial}`;
/**
 * La clase de las tarjetas de una tienda. Las que se regalan (`suelta`) van en otra: dejan
 * que las tengan varias personas a la vez, y eso en Google es de la clase entera.
 */
export function claseDe(issuerId, negocio) {
  const tipo = tipoDe(negocio);
  return tipo?.suelta ? `${idClase(issuerId, negocio.slug)}.${tipo.clave}` : idClase(issuerId, negocio.slug);
}

const texto = (valor) => ({ defaultValue: { language: IDIOMA, value: String(valor) } });
const hueco = ({ label, balance }) => ({ label, balance: { string: balance } });
const imagen = (uri, descripcion) => ({ sourceUri: { uri }, contentDescription: texto(descripcion) });

/** Google solo acepta #rrggbb o #rgb. */
const colorHex = (c, porDefecto) => (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "")) ? c : porDefecto);

/**
 * El ÚNICO color que Google deja elegir: el fondo de la tarjeta (el texto lo
 * pone Google, blanco o negro según ese fondo). De partida, el color de la
 * tienda; se puede pedir el fondo de la tarjeta de Apple u otro cualquiera.
 */
export function fondoGoogle(tema) {
  if (tema?.google === "tarjeta") return colorHex(tema.cardBg, "#1b1e23");
  if (/^#[0-9a-f]{6}$/i.test(String(tema?.google || ""))) return tema.google;
  return colorHex(tema?.accent, "#1b1e23");
}

/** Huella corta de un texto (FNV-1a en base 36), como la de rutasImagen. */
function huella(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/**
 * La imagen grande de Google de una tarjeta a pantalla completa. `v` es la revisión de su
 * estado; `d`, la huella de lo que se dibuja: sin ella, cambiar de diseño o caducar el
 * saldo no cambiaría la dirección y Google enseñaría la imagen vieja.
 */
export function rutaImagenGrande(cliente, negocio) {
  const d = huella(`${versionDe(negocio)}${JSON.stringify(vistaDeTarjeta(cliente, negocio))}`);
  return `/api/poster/${cliente.serial}/google?v=${versionDeTarjeta(cliente, negocio)}&d=${d}`;
}

/**
 * @param {object} negocio  getNegocio()
 * @param {{issuerId:string, appUrl:string, color?:string|null}} opciones
 *   `color`: el fondo del diseño, en una tarjeta a pantalla completa. Lo da api.js: la paleta vive en
 *   lib/poster, que es solo de servidor, y este módulo también corre en el navegador
 */
export function construirClase(negocio, { issuerId, appUrl, color = null }) {
  const tipo = tipoDe(negocio);
  const como = tipo ? comoFunciona(negocio) : negocio.tema?.atras;
  const clase = {
    id: claseDe(issuerId, negocio),
    issuerName: negocio.nombre,
    programName: tipo ? tipo.nombre : negocio.nombre,
    programLogo: imagen(`${appUrl}${rutaLogo(negocio)}`, negocio.nombre),
    // Con logo ancho, Google lo pone arriba en vez del círculo (lib/logo.js).
    ...(logoAnchoDe(negocio.tema) ? { wideProgramLogo: imagen(`${appUrl}${rutaLogoAnchoGoogle(negocio)}`, negocio.nombre) } : {}),
    hexBackgroundColor: aPantallaCompleta(negocio) ? colorHex(color, fondoGoogle(negocio.tema)) : fondoGoogle(negocio.tema),
    reviewStatus: "UNDER_REVIEW",
    countryCode: "ES",
    // Un cliente, todos sus teléfonos. Pasarse la tarjeta a otro no tiene sentido, salvo
    // la que se compra para regalarla.
    multipleDevicesAndHoldersAllowedStatus: tipo?.suelta ? "MULTIPLE_HOLDERS" : "ONE_USER_ALL_DEVICES",
    accountIdLabel: "Código",
    textModulesData: [
      // "Abierto hasta las 18:30": en Apple va dibujado en la banda; Google no deja
      // cambiar su imagen cada hora, así que va el PRIMERO de los detalles. Es de la
      // clase: el reloj lo cambia con una sola llamada para todas las tarjetas.
      ...(conAbierto(negocio) && negocio.estadoPase ? [{ id: "estado", header: "Ahora", body: negocio.estadoPase }] : []),
      ...(como ? [{ id: "como", header: "Cómo funciona", body: como }] : []),
    ],
    // Tiendas físicas: Google enseña la tarjeta al acercarse (como las ubicaciones de Apple).
    merchantLocations: (tiene(negocio, "ubicacion") ? negocio.ubicaciones || [] : [])
      .filter((u) => Number.isFinite(u?.lat) && Number.isFinite(u?.lng))
      .slice(0, 10)
      .map((u) => ({ latitude: u.lat, longitude: u.lng })),
  };
  // Los que ha elegido la tienda, teléfono, web e Instagram: en Google son botones bajo la tarjeta.
  const enlaces = enlacesDeContacto(negocio.contacto);
  if (enlaces.length) {
    clase.linksModuleData = { uris: enlaces.map((e) => ({ id: e.id, uri: e.uri, description: e.boton || `${e.etiqueta}: ${e.texto}` })) };
  }
  return clase;
}

const IMPORTE = /^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{2}))?\s?€$/;
/**
 * Un campo de un tipo nuevo como hueco de puntos. Un importe («12,85 €») va como dinero, en
 * millonésimas: Google lo escribe como toca en cada idioma y lo trata como un saldo.
 */
function huecoDeCampo({ label, value }) {
  const m = IMPORTE.exec(String(value));
  if (!m) return hueco({ label: enFrase(label), balance: String(value) });
  const centimos = Number(m[1].replaceAll(".", "")) * 100 + Number(m[2] || 0);
  return { label: enFrase(label), balance: { money: { micros: String(centimos * 10_000), currencyCode: "EUR" } } };
}

// Lo que admite Google en un módulo de texto.
const modulo = ({ key, label, value }) => ({
  id: String(key).replace(/[^\w-]/g, "-"), header: enFrase(label).slice(0, 35), body: String(value).slice(0, 500),
});

/**
 * Los dos huecos de puntos. En Google el primero es lo grande de la tarjeta: va lo que el
 * dibujo enseña en grande (`titular`), esté donde esté en Apple («Puntos 340», «Socio
 * Activo»). En el segundo, el campo que suena allí si no es ese mismo; si no, el que quede.
 */
function huecosDeTipo({ cabecera, principales }, { titular }) {
  // La cabecera de Apple a veces repite un principal: entonces no cuenta.
  const suelta = cabecera && !principales.some((f) => f.value === cabecera.value) ? [{ key: "cabecera", ...cabecera }] : [];
  const todos = [...principales, ...suelta], cifra = String(titular);
  const uno = todos.find((f) => String(f.value) === cifra) || principales.find((f) => String(f.value).startsWith(`${cifra} `)) || principales[0];
  const resto = todos.filter((f) => f !== uno);
  const dos = resto.find((f) => f.changeMessage) || resto[0] || null;
  return { uno, dos, otros: resto.filter((f) => f !== dos) };
}

/**
 * Lo propio de una tarjeta de un tipo nuevo: los dos huecos de puntos, la imagen y los
 * textos (lo que no cupo en los huecos, incluido). Los mensajes no pisan nada: van en `messages`.
 */
function cuerpoDeTipo(cliente, negocio, { appUrl, pin }) {
  if (cliente.borrado_en || cliente.fusionado_en) {
    const { auxiliaryFields: [aviso], backFields: [como] } = camposDelPase(cliente, negocio);
    return { loyaltyPoints: hueco({ label: "Tarjeta", balance: "Anulada" }), textModulesData: [aviso, como].map(modulo) };
  }
  const campos = camposDePrograma(cliente, negocio), v = vistaDePrograma(cliente, negocio);
  const { pie, reverso = [] } = campos;
  const { uno, dos, otros } = huecosDeTipo(campos, v);
  return {
    loyaltyPoints: huecoDeCampo(uno),
    ...(dos ? { secondaryLoyaltyPoints: huecoDeCampo(dos) } : {}),
    heroImage: imagen(`${appUrl}${rutaImagenGrande(cliente, negocio)}`, [enFrase(v.etiqueta), [v.titular, v.unidad].filter(Boolean).join(" ")].join(": ")),
    textModulesData: [
      ...(pie ? [{ key: "aviso", ...pie }] : []),
      ...otros,
      ...(pin ? [{ key: "pin", label: "PIN de tu tarjeta", value: pin }] : []),
      ...reverso,
    ].map(modulo),
  };
}

/**
 * @param {object} cliente  getCliente()
 * @param {object} negocio  getNegocio()
 * @param {{issuerId:string, appUrl:string, web?:string, enlaceDatos?:string|null, pin?:string|null}} opciones
 *   `web`: la de los enlaces que toca el cliente (urlWeb); el QR y las imágenes, con `appUrl`.
 *   `enlaceDatos`: "Tu tarjeta y tus datos" con su llave (lib/gestion.js, servidor)
 *   `enlaceAmigos`: la página desde la que invita a un amigo (lib/llaveDeAmigo.js, servidor)
 *   `pin`: el de una tarjeta con dinero pagado (lib/pinTarjeta.js, servidor)
 * @param {{conMensajes?: boolean, sin?: string|null}} [modo]
 */
export function construirObjeto(cliente, negocio, { issuerId, appUrl, web = appUrl, enlaceDatos = null, enlaceAmigos = null, pin = null }, { conMensajes = true, sin = null } = {}) {
  const e = estadoDe(cliente, negocio);
  const codigo = cliente.codigo || String(cliente.serial).slice(0, 3).toUpperCase();
  const cuerpo = tipoDe(negocio) ? cuerpoDeTipo(cliente, negocio, { appUrl, pin }) : cuerpoDeSiempre(cliente, negocio, e, appUrl);

  const objeto = {
    id: idObjeto(issuerId, cliente.serial),
    classId: claseDe(issuerId, negocio),
    // Un cupón usado pasa a "caducados", como el pase anulado de Apple.
    // Y una tarjeta borrada (o pasada a otra): Google la aparta igual.
    state: e.usado || cliente.borrado_en || cliente.fusionado_en ? "INACTIVE" : "ACTIVE",
    accountId: codigo,
    // SIN accountName, como en Apple: el nombre lo sabe él y lo ve la caja. En
    // Google, además, se quedaría en una copia que guarda Google. Como el objeto
    // va entero (PUT), el próximo cambio lo borra de las tarjetas que lo llevaban.
    barcode: { type: "QR_CODE", value: `${appUrl}/w/${cliente.serial}`, alternateText: codigo },
    ...cuerpo,
    linksModuleData: {
      uris: [
        // «Invita a un amigo» (lib/amigos.js), a quien ya ha venido. Sin la llave (la vista previa), a la tarjeta.
        ...(puedeInvitar(cliente, negocio) ? [{ id: "amigos", uri: enlaceAmigos || `${web}/p/${cliente.serial}`, description: "Invita a un amigo" }] : []),
        { id: "tarjeta", uri: `${web}/p/${cliente.serial}`, description: "Ver la tarjeta en el navegador" },
        // Dejar las promos, descargar sus datos o borrar la tarjeta (docs/RGPD.md, 3.5).
        { id: "datos", uri: enlaceDatos || `${web}/p/${cliente.serial}/datos`, description: "Tu tarjeta y tus datos" },
        // El aviso de privacidad, como al final del reverso de Apple.
        { id: "privacidad", uri: `${web}/privacidad?b=${negocio.slug}`, description: "Privacidad" },
      ],
    },
  };

  // La promo de la tienda y el mensaje de una campaña (que vive en la tarjeta
  // hasta que el cliente vuelve, ver registrarVisita): como "PROMO" y "PARA TI"
  // en Apple. Solo a quien no dijo que no a las promos.
  const mensajes = conMensajes && !cliente.promos_no && !cliente.borrado_en
    ? [
        ...(promoDe(negocio) ? [{ id: "promo", header: "Promo", body: promoDe(negocio), messageType: "TEXT" }] : []),
        ...(cliente.mensaje ? [{ id: "para-ti", header: "Para ti", body: cliente.mensaje, messageType: "TEXT" }] : []),
      ].filter((m) => m.id !== sin)
    : [];
  if (mensajes.length) objeto.messages = mensajes;
  return objeto;
}

/** Lo propio de una cartilla de puntos o un cupón: los puntos, la banda y los textos. */
function cuerpoDeSiempre(cliente, negocio, e, appUrl) {
  const puntos = puntosDe(cliente, negocio);
  // El texto del premio es el mismo campo que sale bajo la banda en Apple.
  // Con dos cartillas son dos campos ("Cookies", "Cafés") y van los dos.
  // Solo las cuentas: en Apple un premio, el PARA TI o la promo tapan los "Faltan",
  // pero en Google los mensajes van en su sitio (messages) y los textos son siempre
  // los de la cuenta.
  const { primaryFields, secondaryFields, backFields } = camposDelPase({ ...cliente, mensaje: null }, negocio, { soloCuentas: true });
  const principales = [
    // El cupón: QUÉ descuento es (en Apple, el campo grande de la cara).
    ...primaryFields,
    ...(negocio.cartillas ? secondaryFields : secondaryFields.slice(0, 1)),
  ];
  // Del reverso de Apple, lo que es de ESTE cliente o de esta tarjeta y en
  // Google no estaba: sus premios guardados (cuáles, no solo cuántos) y qué se
  // gana con cada cartilla. "Cómo funciona" y el contacto van en la clase; el
  // código, en accountId.
  const delReverso = backFields.filter((f) => f.key === "guardadosDetalle" || f.key === "premios" || (f.key === "como" && (cliente.borrado_en || cliente.fusionado_en)));

  return {
    loyaltyPoints: hueco(puntos[0]),
    // Con dos cartillas, el otro hueco es la segunda ("Cafés 5/8 · 1 gratis"):
    // cada una con sus premios guardados, que un total no dice de cuál son.
    // Con una, como la cabecera del pase de Apple: los premios guardados, aunque
    // sean 0. Los canjeados de toda la vida no salen en la tarjeta.
    ...(puntos[1]
      ? { secondaryLoyaltyPoints: hueco(puntos[1]) }
      : !e.esCupon && !cliente.borrado_en && !cliente.fusionado_en
        ? { secondaryLoyaltyPoints: { label: "Premios guardados", balance: { int: totalGuardados(cliente) } } }
        : {}),
    heroImage: imagen(
      `${appUrl}${conPosterClasico(negocio) && !cliente.borrado_en && !cliente.fusionado_en ? rutaImagenGrande(cliente, negocio) : rutaBanda(negocio, cliente)}`,
      e.esCupon ? (e.usado ? "Cupón usado" : "Cupón válido") : describirBanda(cliente, negocio),
    ),
    textModulesData: [...principales, ...delReverso].map((f) => ({ id: f.key, header: capitalizar(f.label), body: String(f.value) })),
  };
}

// "PREMIO LISTO" -> "Premio listo": Google no pone las cabeceras en mayúsculas.
const capitalizar = (s) => {
  const t = String(s || "").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
/** Lo mismo, solo si venía en mayúsculas: «PIN de tu tarjeta» se queda como está. */
const enFrase = (s) => { const t = String(s || ""); return t === t.toUpperCase() ? capitalizar(t) : t; };

/** Mensaje que hace sonar el teléfono (addMessage). Máximo 3 avisos por pase y día: lo pone Google. */
export const mensajeConAviso = (id, cabecera, cuerpo) => ({
  message: { id, header: cabecera, body: cuerpo, messageType: "TEXT_AND_NOTIFY" },
});
