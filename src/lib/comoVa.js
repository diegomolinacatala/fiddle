import { cartillasDe, cuentaCorta, cuentaDeCartilla, describirPuntos, totalGuardados } from "./cartillas";
import { estadoDe } from "./resumen";
import { crmDePrograma, vistaDePrograma } from "./tipos/motor";
import { conPrograma } from "./tipos/cual";

// ============================================================================
// CÓMO VA EL CLIENTE, EN UNA LÍNEA
// ----------------------------------------------------------------------------
// Lo de siempre lo dicen sus cartillas; en un tipo nuevo (lib/tipos), lo dice él. Aparte de
// cartillas.js y resumen.js porque preguntarle trae el código de los nueve tipos, y esos dos
// los usa todo lo que dibuja una tarjeta. Siguen saliendo de allí con el mismo nombre.
// Funciones puras.
// ============================================================================

/** Texto alternativo de la banda: "Cookies 3 de 8, Cafés 5 de 8" o "3 de 8 puntos". */
export function describirBanda(cliente, negocio) {
  if (!conPrograma(negocio)) return describirPuntos(cliente, negocio);
  // Lo oye el cliente (es el texto de la imagen): lo mismo que la tarjeta lleva escrito.
  const v = vistaDePrograma(cliente, negocio);
  return `${[v.titular, v.unidad].filter(Boolean).join(" ")}. ${v.detalle}`;
}

/**
 * El saldo de un cliente en una línea, para listas: "3/8 · 4/8 · 1 guardado · 2 canjeados",
 * o "usado" / "sin usar" en un cupón. Un solo sitio para que ninguna lista se
 * olvide de la segunda cartilla ni de los guardados. En un tipo nuevo, lo que dice él
 * ("12,85 € para gastar").
 */
export function saldoCorto(cliente, negocio) {
  if (conPrograma(negocio)) return crmDePrograma(cliente, negocio).frase;
  if (negocio?.tipo === "descuento") return (cliente?.premios || 0) > 0 ? "usado" : "sin usar";
  const g = totalGuardados(cliente);
  const p = cliente?.premios || 0;
  return [
    cuentaCorta(cliente, negocio),
    g ? `${g} ${g === 1 ? "guardado" : "guardados"}` : null,
    p ? `${p} ${p === 1 ? "canjeado" : "canjeados"}` : null,
  ].filter(Boolean).join(" · ");
}

/**
 * Los huecos de puntos de Google Wallet, tal cual salen ("Sellos 5/8"). Google
 * tiene dos (loyaltyPoints y secondaryLoyaltyPoints). Con dos cartillas, uno por
 * cartilla, en el mismo orden que la banda y con lo que tiene guardado de ella:
 * "Cookies 3/8 · 2 gratis". Con una, solo el contador: el otro hueco es para los
 * premios guardados (google/pase.js). En un tipo nuevo, su cifra: "Tu saldo 12,85 €".
 * @returns {{label:string, balance:string}[]}
 */
export function puntosDe(cliente, negocio) {
  if (conPrograma(negocio)) {
    const v = vistaDePrograma(cliente, negocio);
    const etiqueta = v.etiqueta.toLowerCase();
    return [{ label: etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1), balance: [v.titular, v.unidad].filter(Boolean).join(" ") }];
  }
  const e = estadoDe(cliente, negocio);
  if (negocio.cartillas && !e.esCupon) {
    return cartillasDe(cliente, negocio).map((c) => ({ label: c.nombre, balance: cuentaDeCartilla(c) }));
  }
  return [{
    label: e.esCupon ? "Cupón" : "Puntos",
    balance: e.esCupon ? (e.usado ? "Usado" : "Válido") : `${e.sellos}/${e.meta}`,
  }];
}
