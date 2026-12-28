import { createCipheriv, createDecipheriv, createHash } from "node:crypto";
import { secretoSesion } from "./auth";
import { puedeInvitar } from "./amigos";

// ============================================================================
// LA LLAVE DE QUIEN INVITA A UN AMIGO (lib/amigosServidor.js)
// ----------------------------------------------------------------------------
// No es el serial. El serial es la llave de la tarjeta (va en su QR) y este enlace se
// manda por WhatsApp. Es el serial CIFRADO con el secreto de las sesiones: solo el servidor lo
// lee, y así ni hay que guardarla ni escribir en la base al firmar cada pase. Si se cambia
// AUTH_SECRET, los enlaces ya compartidos dejan de prometer nada (dan una tarjeta normal) y cada
// pase lleva el nuevo en cuanto se vuelve a firmar.
//
// Aparte de amigosServidor.js porque el pase y Google solo necesitan esto.
// ============================================================================

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LLAVE = /^[\w-]{22}$/;

// Un uuid son justo 16 bytes, un bloque: sin modo ni relleno no hay nada que repetir ni que alargar.
function cifrador(crear) {
  const secreto = secretoSesion();
  if (!secreto) return null;
  const c = crear("aes-128-ecb", createHash("sha256").update(`amigos:${secreto}`).digest().subarray(0, 16), null);
  return c.setAutoPadding(false);
}

/** La llave de quien invita, para sus enlaces. null si la tarjeta no tiene un serial de los nuestros. */
export function llaveDeAmigo(serial) {
  const c = UUID.test(serial || "") ? cifrador(createCipheriv) : null;
  return c ? Buffer.concat([c.update(Buffer.from(serial.replaceAll("-", ""), "hex")), c.final()]).toString("base64url") : null;
}

/** De quién es una llave. Una inventada da un serial que no existe: quien llama lo busca. */
export function serialDeLlave(llave) {
  const d = LLAVE.test(llave || "") ? cifrador(createDecipheriv) : null;
  if (!d) return null;
  const hex = Buffer.concat([d.update(Buffer.from(llave, "base64url")), d.final()]).toString("hex");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** La página desde la que invita (/invita/<llave>), para su tarjeta. null si aún no puede. */
export function enlaceDeInvitar(web, cliente, negocio) {
  const llave = puedeInvitar(cliente, negocio) ? llaveDeAmigo(cliente.serial) : null;
  return llave ? `${web}/invita/${llave}` : null;
}

/** Lo que se comparte: la página de la tienda, que le da su tarjeta al amigo. */
export const enlaceDeAmigo = (web, slug, llave) => `${web}/${slug}?amigo=${llave}`;
