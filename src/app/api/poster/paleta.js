import { aPantallaCompleta } from "@/lib/poster/clasicas";

/**
 * Los colores con los que se dibuja la tarjeta de ese cliente (los que CaraPoster necesita
 * para lo de encima), o null si no va a pantalla completa.
 *
 * El motor de los dibujos (600 KB de letras) se carga SOLO si hace falta: /api/tarjeta se
 * pregunta cada tres segundos y casi todas las tiendas son de las de siempre. Por eso esto
 * va en su fichero, sin importar arte.js arriba.
 */
export async function paletaDeTarjeta(cliente, negocio) {
  if (!aPantallaCompleta(negocio)) return null;
  const [{ posterDe }, { coloresDe }] = await Promise.all([import("@/lib/poster/render"), import("./arte")]);
  return coloresDe(posterDe(cliente, negocio));
}
