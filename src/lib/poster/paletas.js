import { mezcla, luz, tono, contraste } from "./lienzo";

// ============================================================================
// LOS COLORES DE UNA TARJETA A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// Cada diseño trae sus paletas (tres o cuatro, elegidas a mano) y además vale con los
// colores de la tienda: «marca» sale de su tema. Un diseño solo mira estas claves:
//
//   fondo    el color de base (y el `backgroundColor` del pase)
//   fondo2   el otro extremo de un degradado, o una superficie sobre el fondo
//   tinta    lo que se lee encima (y el `foregroundColor` de los campos de Wallet)
//   suave    lo secundario que se lee (y el `labelColor`)
//   acento   el color que manda: progreso, cifra, luz
//   acento2  el segundo acento, para degradados y contrastes
// ============================================================================

export const CLAVES_PALETA = ["fondo", "fondo2", "tinta", "suave", "acento", "acento2"];
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * La paleta de la tienda. `tonoFondo`: "oscura" o "clara", lo que el diseño necesita
 * debajo para lucir (un neón no se ve sobre crema).
 */
export function paletaDeMarca(tema = {}, tonoFondo = "oscura") {
  const accent = HEX.test(String(tema.accent)) ? tema.accent : "#1f5c46";
  const detalle = HEX.test(String(tema.detalle || "")) ? tema.detalle : accent;
  if (tonoFondo === "clara") {
    const fondo = HEX.test(String(tema.cardBg)) && luz(tema.cardBg) > 0.55 ? tema.cardBg : mezcla(accent, "#ffffff", 0.92);
    const tinta = HEX.test(String(tema.ink)) && contraste(tema.ink, fondo) > 6 ? tema.ink : tono(accent, { l: 0.12 });
    return { fondo, fondo2: mezcla(fondo, accent, 0.12), tinta, suave: mezcla(tinta, fondo, 0.35), acento: accent, acento2: tono(accent, { giro: 28, l: 0.55 }) };
  }
  const oscuro = HEX.test(String(tema.cardBg)) && luz(tema.cardBg) < 0.08 ? tema.cardBg : tono(accent, { s: 0.55, l: 0.09 });
  // Un acento apagado sobre fondo oscuro no luce: se sube la luz hasta que se lea.
  const base = luz(detalle) > 0.75 ? accent : detalle;
  const acento = contraste(base, oscuro) >= 4 ? base : tono(base, { l: 0.62 });
  return { fondo: oscuro, fondo2: tono(accent, { s: 0.5, l: 0.2 }), tinta: "#ffffff", suave: mezcla("#ffffff", oscuro, 0.32), acento, acento2: tono(acento, { giro: 34, l: 0.66 }) };
}

/** La paleta que toca: la elegida del diseño, la de la tienda, o la de partida del diseño. */
export function paletaDe(diseno, elegida, tema) {
  if (elegida === "marca") return paletaDeMarca(tema, diseno.tono);
  return diseno.paletas[elegida] || diseno.paletas[diseno.paleta] || Object.values(diseno.paletas)[0];
}
