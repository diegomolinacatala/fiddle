import { avisoDeCambio } from "@/lib/avisos";
import { colorDelPase, esColorClaro } from "@/lib/apple/dibujo";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import CaraViva from "./CaraViva";

// ============================================================================
// LO QUE HACE FALTA CUANDO LA TARJETA CAMBIA CON LA PÁGINA ABIERTA
// ----------------------------------------------------------------------------
// La tarjeta llega pintada del servidor. Volver a dibujarla y decir qué ha pasado necesita el
// código que dibuja los pases (la mitad de lo que pesaba la página): se baja solo si la caja la
// toca con ella delante (telefono.js), no cada vez que un cliente la abre para enseñar el QR.
// ============================================================================

export { avisoDeCambio, aPantallaCompleta, CaraViva };

/**
 * Los colores del aviso de lo que acaba de pasar. Sobre la página (pageBg) destaca el color del
 * pase, no el de la tienda: en los diseños de kit el fondo ya es el de la tienda.
 */
export function coloresDeAviso(negocio) {
  const fondo = colorDelPase(negocio.tema);
  return { fondo, tinta: esColorClaro(fondo) ? "#1b1e23" : "#fff" };
}
