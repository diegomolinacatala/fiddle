import { createHmac, timingSafeEqual } from "node:crypto";

// ============================================================================
// EL PIN DE UNA TARJETA CON DINERO (saldo, tarjeta regalo)
// ----------------------------------------------------------------------------
// Cuatro cifras que salen del token del pase (no se guardan en ningún sitio) y que el cliente
// lee en la información (ⓘ) de su tarjeta. La caja lo pide para gastar mucho de golpe.
// QUÉ PARA: gastar con una foto o una captura del QR. QUÉ NO: a quien se baje el pase con el
// serial (va en el QR), que también lo vería. Contra eso está el aviso que le llega al dueño
// de la tarjeta con cada pago, y que la caja ve su nombre.
// ============================================================================

export function pinDeTarjeta(cliente) {
  if (!cliente?.auth_token) return null;
  const h = createHmac("sha256", cliente.auth_token).update(`pin:${cliente.serial}`).digest();
  return String(h.readUInt32BE(0) % 10_000).padStart(4, "0");
}

export function pinCorrecto(cliente, pin) {
  const bueno = pinDeTarjeta(cliente);
  return Boolean(bueno) && /^\d{4}$/.test(String(pin ?? "")) && timingSafeEqual(Buffer.from(bueno), Buffer.from(String(pin)));
}
