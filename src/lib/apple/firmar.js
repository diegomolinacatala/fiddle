import { PKPass } from "passkit-generator";
import { configApple } from "./config";
import { construirPassJson, llevaPin } from "./pase";
import { imagenesDelPase, posterDelPase } from "./imagenes";
import { appUrl, urlWeb } from "../url";
import { estadoDeTienda } from "../horario";
import { enlaceGestion } from "../gestion";
import { enlaceDeInvitar } from "../llaveDeAmigo";
import { relojVivo } from "../relojAvisos";
import { instalarFirmaNativa } from "./firmaNativa";
import { empaquetar } from "./zip";
import { tipoDe } from "../tipos/motor";
import { conPosterClasico } from "../poster/clasicas";
import { pinDeTarjeta } from "../pinTarjeta";

// ============================================================================
// APPLE WALLET — firma del .pkpass
// ----------------------------------------------------------------------------
// pass.json + imágenes -> manifest (SHA-1 de cada fichero) -> firma PKCS#7 con el
// certificado del Pass Type ID + intermedio WWDR -> zip. Lo hace passkit-generator, con el
// crypto de Node debajo (firmaNativa.js) y nuestro zip (zip.js).
// ============================================================================

export const MIME_PKPASS = "application/vnd.apple.pkpass";

// El RSA y los resúmenes de la firma, con OpenSSL, y la clave descifrada una sola vez (firmaNativa.js).
instalarFirmaNativa();

/**
 * passkit-generator no falla cuando algo del pass.json no le gusta: lo tira en silencio (una
 * clave que no conoce, un campo repetido) o tira el JSON ENTERO y luego se queja de que falta
 * el estilo. Con dos estilos y claves de iOS 27 hay más donde tropezar: aquí se compara lo
 * que se pidió con lo que ha quedado. Si falta algo gordo, error; un campo de menos se
 * apunta y el pase sale, que para el cliente es mejor que ninguno.
 */
function comprobarPase(pase, pedido) {
  const queda = pase.props;
  const faltan = Object.keys(pedido).filter((k) => queda[k] === undefined);
  if (faltan.length) throw new Error(`El pase no lleva ${faltan.join(", ")}: passkit-generator no lo ha aceptado`);
  for (const estilo of ["storeCard", "posterGeneric"]) {
    for (const [zona, campos] of Object.entries(pedido[estilo])) {
      const claves = new Set((queda[estilo][zona] || []).map((f) => f.key));
      const perdidos = campos.filter((f) => !claves.has(f.key)).map((f) => f.key);
      if (perdidos.length) console.error(`[pase] ${estilo}.${zona} ha perdido: ${perdidos.join(", ")}`);
    }
  }
}

/**
 * Genera el .pkpass firmado de un cliente.
 * @param {object} cliente  fila de clientes (con auth_token)
 * @param {object} negocio  negocio compuesto (getNegocio)
 * @param {ReturnType<typeof configApple>} [config]  por defecto, la de la tienda
 *   (su Pass Type ID propio o el general). El web service pasa la del pase ya
 *   instalado, que no puede cambiar.
 * @returns {Promise<Buffer>}
 */
export async function generarPkpass(cliente, negocio, config = configApple(negocio.slug)) {
  if (!config) throw new Error("Apple Wallet no está configurado (faltan variables APPLE_*)");

  // Un tipo nuevo (lib/tipos), o una cartilla de siempre con un diseño elegido: su dibujo a pantalla
  // completa, los colores de ese diseño y, si guarda dinero que el cliente ha pagado, el PIN que le
  // puede pedir la caja.
  const aPantallaCompleta = Boolean(tipoDe(negocio)) || conPosterClasico(negocio);
  const poster = aPantallaCompleta ? await posterDelPase(cliente, negocio) : null;
  const pin = llevaPin(negocio) ? pinDeTarjeta(cliente) : null;

  // "● Abierto hasta las 14:00" en lo alto de la banda, con la hora de la tienda
  // al firmar. Solo con el reloj en marcha: es el que hace que el iPhone vuelva a
  // pedir el pase al abrir y al cerrar. Sin él, diría "Abierto" toda la noche.
  // A pantalla completa no la lleva: su banda es la del diseño.
  const estado = !aPantallaCompleta && negocio.horario && (await relojVivo()) ? estadoDeTienda(negocio, Date.now()) : null;
  const passJson = construirPassJson(cliente, negocio, {
    passTypeId: config.passTypeId,
    teamId: config.teamId,
    appUrl: appUrl(),
    web: urlWeb(),
    enlaceDatos: enlaceGestion(urlWeb(), cliente),
    enlaceAmigos: enlaceDeInvitar(urlWeb(), cliente, negocio),
    colores: poster?.paleta, pin,
  });
  const imagenes = await imagenesDelPase(negocio, cliente, { estado, poster });

  const pase = new PKPass(
    { ...imagenes, "pass.json": Buffer.from(JSON.stringify(passJson)) },
    {
      wwdr: config.wwdr,
      signerCert: config.cert,
      signerKey: config.key,
      signerKeyPassphrase: config.passphrase,
    },
  );
  if (aPantallaCompleta) comprobarPase(pase, passJson);
  return empaquetar(pase);
}
