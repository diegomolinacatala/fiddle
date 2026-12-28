import { createHmac } from "node:crypto";
import { registrarIntento, contarIntentos } from "./store";

// ============================================================================
// LÍMITES DE USO (persistidos: en serverless la memoria no sobrevive)
// ----------------------------------------------------------------------------
// LOGIN  Un PIN de 4 cifras son 10.000 combinaciones: sin límite se adivina en
//        minutos. 10 fallos por IP+negocio y 100 por negocio en 15 min.
// TAP    /api/tap es público y cada alta (el POST con el nombre) crea un cliente
//        que luego se firma como pase (CPU). 30 altas por IP en 10 min: de sobra
//        para una tienda con wifi compartida, corta un bucle de peticiones.
// LOG    /api/wallet/v1/log es público por protocolo: 60 por IP en 10 min.
// DUENO  /api/dueno/v1/devices/... es público por protocolo y recorre todas las tiendas:
//        120 por IP en 10 min (un iPhone pregunta pocas veces, aunque llegue por la wifi de una tienda).
// PUSH   /api/push/<serial> es público (lo usa la tarjeta del cliente) y cada
//        alta guarda una fila y manda un aviso: 20 por IP en 10 min.
// GOOGLE /api/google/guardar/<serial> firma un JWT y llama a la API de Google
//        (gasta cuota de la tienda): 30 por IP en 10 min.
// INVITACION /api/invitacion es público (lo abre el dueño antes de tener
//        contraseña) y cada alta calcula dos scrypt: 20 por IP en 10 min.
// INTERESADO /api/interesados es público y cada envío guarda una fila: 10 por IP
//        en 10 min, de sobra para una persona y corta a quien llene la lista.
//
// La tarjeta en vivo (/api/tarjeta) se consulta cada pocos segundos por diseño:
// apuntar cada consulta en la base costaría más que la consulta. Para eso está
// `limiteEnMemoria`, por instancia del servidor: no es exacto en serverless, pero
// corta un bucle sin tocar la base.
// ============================================================================

export const LIMITES = {
  loginIp: { max: 10, ventanaMs: 15 * 60 * 1000 },
  loginNegocio: { max: 100, ventanaMs: 15 * 60 * 1000 },
  tap: { max: 30, ventanaMs: 10 * 60 * 1000 },
  log: { max: 60, ventanaMs: 10 * 60 * 1000 },
  dueno: { max: 120, ventanaMs: 10 * 60 * 1000 },
  push: { max: 20, ventanaMs: 10 * 60 * 1000 },
  google: { max: 30, ventanaMs: 10 * 60 * 1000 },
  invitacion: { max: 20, ventanaMs: 10 * 60 * 1000 },
  interesado: { max: 10, ventanaMs: 10 * 60 * 1000 },
  // La lista de espera de una tienda llena (lib/listaDeEspera.js) y el alta sola
  // desde la web (lib/alta.js): pocos por conexión, que nadie llene la base.
  espera: { max: 10, ventanaMs: 10 * 60 * 1000 },
  alta: { max: 3, ventanaMs: 60 * 60 * 1000 },
  // Códigos por correo (lib/codigos.js): cada uno es un correo de Resend. Pocos por
  // conexión: de sobra para quien no lo recibe y pide otro, corta a quien llene buzones.
  codigo: { max: 6, ventanaMs: 15 * 60 * 1000 },
  // Lo que Claude cambia o manda en una tienda (lib/conector), por tienda y no por conexión: de
  // sobra para trabajar una tarde y corta a un modelo que se quede dando vueltas.
  conector: { max: 30, ventanaMs: 60 * 60 * 1000 },
  // El PIN de la caja (lib/quien.js): 4 cifras son 10.000 combinaciones. 5 fallos
  // por persona e IP, y 30 por persona desde donde sea, cada 15 minutos.
  pinIp: { max: 5, ventanaMs: 15 * 60 * 1000 },
  pinPersona: { max: 30, ventanaMs: 15 * 60 * 1000 },
};
export const MAX_POR_IP = LIMITES.loginIp.max;
export const MAX_FALLOS_PIN = LIMITES.pinIp.max;

const clavesPin = (slug, id, ip) => ({ ip: `pin:${slug}:${id}:${huellaIp(ip)}`, persona: `pin:${slug}:${id}:*` });

/** @returns {Promise<boolean>} true si hay que rechazar el PIN sin mirarlo. */
export async function pinBloqueado(slug, id, ip, ahora = Date.now()) {
  const k = clavesPin(slug, id, ip);
  const [porIp, porPersona] = await Promise.all([
    supera(k.ip, LIMITES.pinIp, ahora),
    supera(k.persona, LIMITES.pinPersona, ahora),
  ]);
  return porIp || porPersona;
}

export async function anotarFalloPin(slug, id, ip) {
  const k = clavesPin(slug, id, ip);
  await Promise.all([registrarIntento(k.ip), registrarIntento(k.persona)]);
}

async function supera(clave, { max, ventanaMs }, ahora) {
  return (await contarIntentos(clave, ahora - ventanaMs)) >= max;
}

// Para contar basta con saber que es "la misma IP", no cuál: en la base va una
// huella. Con clave (AUTH_SECRET), porque IPv4 solo hay 4.000 millones y un hash
// suelto se revierte probándolas todas.
function huellaIp(ip) {
  if (!ip) return "?";
  const secreto = process.env.AUTH_SECRET || "huella-ip-demo";
  return createHmac("sha256", secreto).update(ip).digest("hex").slice(0, 16);
}

const clavesLogin = (slug, ip) => ({ ip: `login:${slug}:${huellaIp(ip)}`, negocio: `login:${slug}:*` });

/** @returns {Promise<boolean>} true si hay que rechazar el intento sin mirar el PIN. */
export async function loginBloqueado(slug, ip, ahora = Date.now()) {
  const k = clavesLogin(slug, ip);
  const [porIp, porNegocio] = await Promise.all([
    supera(k.ip, LIMITES.loginIp, ahora),
    supera(k.negocio, LIMITES.loginNegocio, ahora),
  ]);
  return porIp || porNegocio;
}

export async function anotarFalloLogin(slug, ip) {
  const k = clavesLogin(slug, ip);
  await Promise.all([registrarIntento(k.ip), registrarIntento(k.negocio)]);
}

/**
 * Cuenta un uso de un recurso público y dice si se pasó del límite.
 * @param {"tap"|"log"|"dueno"|"push"|"google"|"invitacion"|"interesado"|"espera"|"alta"|"conector"} recurso
 * @returns {Promise<boolean>} true si hay que rechazar (429)
 */
export async function usoExcedido(recurso, ip, ahora = Date.now()) {
  const clave = `${recurso}:${huellaIp(ip)}`;
  if (await supera(clave, LIMITES[recurso], ahora)) return true;
  await registrarIntento(clave);
  return false;
}

const MAX_CLAVES_MEMORIA = 5000;
const usosEnMemoria = new Map(); // clave -> { desde, n }

/**
 * Límite barato, en memoria de esta instancia: true si hay que rechazar.
 * Ventana fija: al pasar `ventanaMs` desde la primera petición, vuelve a cero.
 */
export function limiteEnMemoria(clave, { max, ventanaMs }, ahora = Date.now()) {
  const actual = usosEnMemoria.get(clave);
  if (!actual || ahora - actual.desde > ventanaMs) {
    if (usosEnMemoria.size >= MAX_CLAVES_MEMORIA) usosEnMemoria.delete(usosEnMemoria.keys().next().value);
    usosEnMemoria.set(clave, { desde: ahora, n: 1 });
    return false;
  }
  actual.n += 1;
  return actual.n > max;
}

/**
 * IP del cliente tras el proxy de Vercel (primer valor de x-forwarded-for).
 * Se fía de esa cabecera porque en Vercel la pone su borde; detrás de otro proxy
 * (o sin ninguno) habría que revisarlo, o los límites se saltan cambiándola.
 */
export function ipDe(request) {
  const xff = request.headers.get("x-forwarded-for");
  return (xff ? xff.split(",")[0] : request.headers.get("x-real-ip") || "").trim() || null;
}
