// ============================================================================
// ¿LA FICHA VUELVE SOLA AL ESCÁNER? — de cada móvil
// ----------------------------------------------------------------------------
// La vuelta a los 30 s sin tocar (lib/sinTocar.js) es para el móvil fijo del
// mostrador, no para la tienda entera: el de quien atiende con su propio móvil no
// la quiere. Por eso se enciende en la caja de ese móvil (ajustes rápidos) y se
// guarda en su navegador. Encendida de partida, como lo estaba en la tienda.
// ============================================================================

const CLAVE = "fiddle-caja-volver-solo";

export function leerVolverSolo() {
  try {
    return localStorage.getItem(CLAVE) !== "0";
  } catch {
    return true;
  }
}

export function guardarVolverSolo(encendido) {
  try {
    localStorage.setItem(CLAVE, encendido ? "1" : "0");
  } catch {
    // Sin almacén (modo privado): vale hasta recargar.
  }
}
