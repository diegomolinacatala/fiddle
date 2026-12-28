import { randomBytes, randomUUID } from "crypto";
import { sellosDeAlta, textoRegalo } from "./regalo";
import {
  getNegocio, crearCliente, listClientes, tocarClientesDeNegocio,
  pushTokens, destinosDeAviso, borrarDispositivosPorToken, borrarDispositivos, addEvento, contarTarjetas,
} from "./store";
import { quedaCupo } from "./planes";
import { hayApple, configsDeTienda } from "./apple/config";
import { enviarAvisos } from "./apple/apns";
import { hayGoogle, rutaGuardarGoogle, actualizarEnGoogle, mensajeEnGoogle, tiendaEnGoogle } from "./googlewallet";
import { enviarPush } from "./push/enviar";
import { TIPO_WEB } from "./push/suscripcion";
import { avisoDeCambio, avisoDePromo, avisoDeMensaje, avisoPush } from "./avisos";
import { appUrl } from "./url";
import { VERSION_AVISO } from "./legal";
import { estadoDePrograma, tipoDe, debeDePrograma } from "./tipos/motor";
import { todas } from "./aLaVez";

// ============================================================================
// WALLET — fachada única para emitir pases y avisar de cambios
// ----------------------------------------------------------------------------
// Las rutas NO saben qué hay debajo. El PASE (lo que se descarga en el iPhone)
// se elige solo según las variables:
//   "apple"  firma propia + web service + APNs (cuenta Apple Developer)
//   "demo"   nada configurado: el estado vive en el store, sin pase real
//
// Y los AVISOS van por todos los canales a la vez, cada uno a quien lo tenga:
//   iPhone        APNs -> el iPhone baja el pase nuevo (y avisa si cambia un campo)
//   Android web   aviso del navegador a quien lo activó en su tarjeta (/p/<serial>)
//   Google Wallet se reescribe el objeto; Google avisa y lo empuja al teléfono
//
// Ningún canal tumba la acción: el estado ya está guardado cuando se avisa.
// ============================================================================

/** @returns {"apple"|"demo"} */
export function proveedorWallet() {
  return hayApple() ? "apple" : "demo";
}

/**
 * La tienda ya no puede dar más tarjetas: llegó al límite de su plan y al margen.
 * Quien llama decide qué ve cada uno: el cliente, la lista de espera por correo; el
 * dueño, que su plan está lleno. Las tarjetas que ya existen siguen funcionando.
 */
export class TiendaLlena extends Error {
  constructor(slug) {
    super(`${slug}: sin tarjetas libres en su plan`);
    this.name = "TiendaLlena";
  }
}

/**
 * Crea un cliente nuevo con su pase (el "tap NFC").
 * El serial es NUESTRO (uuid): va en el QR desde el primer momento.
 * `origen` ("tap" | "manager" | "amigo") queda guardado: el CRM lo usa para saber por
 * dónde entra la gente. `nombre`, el que da el cliente al sacarla desde el tap.
 * `tienda`: la de ese slug, si quien llama ya la ha leído (el tap: es lo que espera el
 * cliente en el mostrador, y leerla dos veces era un viaje más a la base).
 * @returns {Promise<{cliente:object, negocio:object, proveedor:string, urlPase:string, googleSaveUrl:string|null}>}
 */
export async function emitirPase(slug, { origen = null, nombre = null, tienda = null } = {}) {
  const negocio = tienda?.slug === slug ? tienda : await getNegocio(slug);
  if (!negocio) throw new Error(`Negocio desconocido: ${slug}`);
  // El límite de tarjetas de su plan, con su margen (lib/planes.js). Solo se
  // cuenta si el plan tiene límite: a las demás no les cuesta ni una consulta.
  if (negocio.cupo && !quedaCupo(negocio, await contarTarjetas(slug))) throw new TiendaLlena(slug);

  const proveedor = proveedorWallet();
  const serial = randomUUID();
  const authToken = randomBytes(24).toString("hex"); // autentica al iPhone ante el web service

  // `avisoVersion`: qué aviso de privacidad había al darse de alta (docs/RGPD.md, 2.6).
  // Nace con los puntos de regalo de la tienda (lib/regalo.js): 2/8 en vez de 0/6.
  const regalo = sellosDeAlta(negocio);
  // En un tipo de tarjeta nuevo (lib/tipos), con su estado de partida: el saldo de bienvenida,
  // el bono sin vender… Guardado, no calculado: si la tienda cambia el regalo, el suyo no cambia.
  const programa = tipoDe(negocio) ? { [negocio.tipo]: estadoDePrograma(null, negocio) } : null;
  const cliente = await crearCliente({ serial, negocio: slug, authToken, origen, nombre, avisoVersion: VERSION_AVISO, sellos: regalo, programa });
  // El alta abre el historial del cliente: sin ella, su ficha empieza en el aire.
  const emitido = origen === "manager" ? "Pase emitido en el mostrador" : "Pase emitido";
  await addEvento(serial, "alta", regalo ? `${emitido}, con ${textoRegalo(regalo)}` : emitido, {
    negocio: slug,
    actor: origen === "amigo" ? "cliente" : origen || "cliente",
  });
  const urlPase = `${appUrl()}/p/${serial}`;
  const rutaGoogle = rutaGuardarGoogle(serial);

  return {
    cliente,
    negocio,
    proveedor,
    urlPase,
    googleSaveUrl: rutaGoogle ? `${appUrl()}${rutaGoogle}` : null,
  };
}

// Avisa a los iPhone de una tienda y limpia los tokens que Apple ya no acepta.
// Cada aviso sale con el certificado de SU Pass Type ID (es el topic de APNs):
// los pases de antes de que la tienda tuviera uno propio siguen en el general.
async function avisarApple(filtro, slug) {
  const total = { enviados: 0, tokens: 0, errores: [] };
  await todas(configsDeTienda(slug).map(async (config) => {
    const tokens = await pushTokens({ ...filtro, passType: config.passTypeId });
    if (!tokens.length) return;
    const r = await enviarAvisos(tokens, config);
    await borrarDispositivosPorToken(r.invalidos);
    if (r.errores.length) {
      console.error(`[apns] avisos con error (${config.passTypeId}):`, JSON.stringify(r.errores.slice(0, 5)));
    }
    total.enviados += r.enviados;
    total.tokens += tokens.length;
    total.errores.push(...r.errores);
  }));
  return total;
}

/**
 * Avisos del navegador. `aviso(serial)` da el texto de cada uno (o null para
 * saltarlo). Nunca lanza.
 * @returns {Promise<number>} cuántos navegadores lo recibieron
 */
async function avisarNavegadores(filtro, negocio, aviso) {
  try {
    const registrados = await destinosDeAviso({ ...filtro, passType: TIPO_WEB });
    const destinos = registrados
      .map((d) => ({ token: d.token, a: aviso(d.serial), serial: d.serial }))
      .filter((d) => d.a)
      .map((d) => ({ token: d.token, payload: avisoPush(d.a, negocio, d.serial) }));
    if (!destinos.length) return 0;
    const r = await enviarPush(destinos);
    if (r.errores.length) console.error("[push] avisos con error:", JSON.stringify(r.errores.slice(0, 5)));
    // El navegador ya no quiere avisos (desinstaló, borró datos): fuera, por id.
    const muertos = new Set(r.caducados);
    await borrarDispositivos([...new Set(registrados.filter((d) => muertos.has(d.token)).map((d) => d.dispositivo))])
      .catch((e) => console.error("[push] no se pudieron borrar suscripciones caducadas:", e));
    return r.enviados;
  } catch (e) {
    console.error("[push] avisos fallidos:", e);
    return 0;
  }
}

/** ¿Han gastado dinero que el cliente había pagado (un saldo, una tarjeta regalo)? */
function pagoConSaldo(antes, despues, negocio) {
  const tipo = tipoDe(negocio);
  if (!antes || !tipo?.prepago || !tipo.dinero || despues.borrado_en || despues.fusionado_en) return false;
  return debeDePrograma(despues, negocio).centimos < debeDePrograma(antes, negocio).centimos;
}

/**
 * Avisa a los teléfonos de que la tarjeta de UN cliente cambió. Llamar DESPUÉS
 * de guardar (saveCliente marca `actualizado`). Nunca lanza.
 *
 * `antes`: el estado previo. Con él se sabe QUÉ pasó (un sello, un canje) y se
 * decide si merece sonar en Android; sin él (un cambio de nombre), la tarjeta
 * se pone al día en silencio.
 *
 * @returns {Promise<{proveedor:string, avisados:number, web:number, google:number, error?:string}>}
 */
export async function notificarCliente(cliente, negocio, { antes = null } = {}) {
  const proveedor = proveedorWallet();
  const aviso = avisoDeCambio(antes, cliente, negocio);

  // Los tres canales a la vez y ninguno lanza. El iPhone iba detrás de los otros dos: con Google
  // lento, la tarjeta tardaba en cambiar y la caja, en poder tocar al siguiente.
  const [web, google, apple] = await Promise.all([
    aviso ? avisarNavegadores({ seriales: [cliente.serial] }, negocio, () => aviso) : 0,
    // En Google, en silencio: los avisos de cambio y los mensajes comparten el
    // tope de 3 al día por tarjeta, y un sello (el cliente está en la caja) no
    // puede gastar los avisos de la promo o de una campaña. Salvo un pago con dinero
    // suyo: es lo que le dice que alguien está usando su tarjeta.
    actualizarEnGoogle(cliente, negocio, ...(pagoConSaldo(antes, cliente, negocio) ? [{ notificar: true }] : [])),
    proveedor === "apple" ? avisarApple({ seriales: [cliente.serial] }, cliente.negocio).catch((e) => {
      console.error(`[wallet] aviso fallido para ${cliente.serial}:`, e);
      return { enviados: 0, error: String(e?.message || e) };
    }) : { enviados: 0 },
  ]);
  return { proveedor, avisados: apple.enviados, web, google, ...(apple.error ? { error: apple.error } : {}) };
}

/**
 * Avisa a una LISTA de clientes (una campaña a un grupo). A diferencia de
 * `notificarNegocio`, aquí no se toca a nadie más: el resto de la tienda ni se
 * entera. Llamar DESPUÉS de escribir el mensaje (eso marca `actualizado`).
 *
 * `negocio` y `texto` hacen falta para Android: Apple pinta el mensaje desde el
 * pase, pero al navegador y a Google hay que decirles qué poner. Sin texto (se
 * retira la campaña) Android no suena: solo se limpia la tarjeta de Google.
 * `promo`: el texto es la promo de la tienda, que ya va en la tarjeta como «Promo»: si
 * llegara como «Para ti», en Google saldría escrita dos veces.
 *
 * Nunca lanza: el mensaje ya está guardado y el pase lo recogerá en la próxima
 * sincronización aunque el empujón falle.
 *
 * @param {string[]} seriales
 * @param {{negocio?:object, texto?:string|null, promo?:boolean}} [opciones]
 * @returns {Promise<{proveedor:string, avisados:number, total:number, web:number, google:number, error?:string}>}
 */
export async function avisarSeriales(seriales, { negocio = null, texto = null, promo = false } = {}) {
  const proveedor = proveedorWallet();
  if (!seriales.length) return { proveedor, avisados: 0, total: 0, web: 0, google: 0 };

  let web = 0;
  let google = 0;
  if (negocio) {
    const lista = new Set(seriales);
    // Los clientes enteros, para reescribir sus tarjetas de Google y, con texto,
    // para no mandárselo a quien dijo que no a las promos (quien llama ya los
    // quitó; esto es la red, como en guardarMensajes).
    const clientes = hayGoogle() || texto
      ? (await listClientes(negocio.slug).catch(() => [])).filter((c) => lista.has(c.serial))
      : [];
    const sinPromos = new Set(clientes.filter((c) => c.promos_no).map((c) => c.serial));
    const aviso = promo ? avisoDePromo : avisoDeMensaje;
    [web, google] = await Promise.all([
      texto ? avisarNavegadores({ seriales }, negocio, (serial) => (sinPromos.has(serial) ? null : aviso(negocio, texto))) : 0,
      mensajeEnGoogle(hayGoogle() ? clientes : [], negocio, texto, { promo }),
    ]);
  }

  try {
    if (proveedor === "apple") {
      const r = await avisarApple({ seriales }, negocio?.slug);
      return { proveedor, avisados: r.enviados, total: r.tokens, web, google };
    }
    // Sin Apple no hay empujón por cliente: el pase se pondrá al día al abrirlo.
    return { proveedor, avisados: 0, total: seriales.length, web, google };
  } catch (e) {
    console.error("[wallet] avisos de campaña fallidos:", e);
    return { proveedor, avisados: 0, total: seriales.length, web, google, error: String(e?.message || e) };
  }
}

/**
 * Avisa a TODOS los pases de un negocio (promo, cambio de premio/meta/ubicación).
 *
 * `promoNueva`: el texto de una promo recién lanzada. Es lo único que hace sonar
 * Android (en iPhone suena solo, porque cambia un campo del pase). Guardar la
 * cartilla o retirar una promo pone las tarjetas al día sin molestar a nadie.
 * `cartilla`: cambiaron sellos o premio, así que las tarjetas de Google se
 * reescriben una a una (su "5/8" pasa a "5/10"). `promo`: la promo cambió (o se
 * quitó): en Google vive en cada tarjeta, así que también se reescriben.
 *
 * @param {{promoNueva?:string|null, cartilla?:boolean, promo?:boolean}} [opciones]
 * @returns {Promise<{proveedor:string, total:number, enviadas:number, fallidas:object[], web:number, google:number}>}
 */
/**
 * Pone al día en silencio los pases de Apple de una tienda: los marca como
 * cambiados y avisa a sus iPhone, que vuelven a pedirlos. Sin tocar Android ni
 * la tarjeta web (esa ya calcula "Abierto" sola). Lo usa el reloj para el
 * estado ABIERTO / CERRADO de la cabecera. Nunca lanza.
 */
export async function refrescarPasesApple(negocio) {
  if (proveedorWallet() !== "apple") return { enviados: 0, tokens: 0 };
  try {
    await tocarClientesDeNegocio(negocio.slug);
    return await avisarApple({ negocio: negocio.slug }, negocio.slug);
  } catch (e) {
    console.error(`[wallet] no se pudieron refrescar los pases de ${negocio.slug}:`, e);
    return { enviados: 0, tokens: 0, error: String(e?.message || e) };
  }
}

export async function notificarNegocio(negocio, { promoNueva = null, cartilla = false, promo = false } = {}) {
  const proveedor = proveedorWallet();

  // Quien dijo que no a las promos no recibe la de la tienda por ningún canal
  // (en Apple lo hace camposDelPase: su pase no la lleva).
  const android = async () => {
    const necesitaClientes = promoNueva || ((cartilla || promo) && hayGoogle());
    const clientes = necesitaClientes ? await listClientes(negocio.slug).catch(() => []) : null;
    const sinPromos = new Set((clientes || []).filter((c) => c.promos_no).map((c) => c.serial));
    return Promise.all([
      promoNueva
        ? avisarNavegadores({ negocio: negocio.slug }, negocio, (serial) => (sinPromos.has(serial) ? null : avisoDePromo(negocio, promoNueva)))
        : 0,
      tiendaEnGoogle(negocio, { promoNueva, clientes: hayGoogle() ? clientes : null }),
    ]);
  };

  if (proveedor === "apple") {
    await tocarClientesDeNegocio(negocio.slug);
    const [apple, [web, google]] = await Promise.all([
      avisarApple({ negocio: negocio.slug }, negocio.slug).catch((e) => {
        console.error(`[wallet] avisos del negocio ${negocio.slug} fallidos:`, e);
        return { enviados: 0, tokens: 0, errores: [{ error: String(e?.message || e) }] };
      }),
      android(),
    ]);
    return { proveedor, total: apple.tokens, enviadas: apple.enviados, fallidas: apple.errores, web, google };
  }

  const [clientes, [web, google]] = await Promise.all([listClientes(negocio.slug), android()]);
  return { proveedor, total: clientes.length, enviadas: 0, fallidas: [], web, google };
}
