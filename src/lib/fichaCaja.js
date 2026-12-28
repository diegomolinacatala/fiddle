// ============================================================================
// DE LA FICHA A LA CAJA
// ----------------------------------------------------------------------------
// En Forn Almenar (28-12-2026) se añadió la caja a la pantalla de inicio desde la
// ficha de la primera tarjeta de prueba: el icono abría SIEMPRE esa ficha y le caían
// los puntos del siguiente cliente. Dos arreglos:
//   - la ficha lleva el manifest de su caja, así que guardada como icono abre el escáner;
//   - una tarjeta que ya no existe devuelve a la caja, que lo dice: un icono viejo no
//     se queda en una pantalla sin salida.
// ============================================================================

/** El manifest que lleva la ficha de un cliente: el de la caja de su tienda, o ninguno. */
export const manifestDeFicha = (cliente) =>
  (cliente?.negocio ? `/api/manifest?b=${encodeURIComponent(cliente.negocio)}` : undefined);

/** A dónde va la caja al abrir una tarjeta que ya no existe. El admin no tiene caja: null. */
export const cajaSinTarjeta = (sesion) =>
  (sesion && ["caja", "manager"].includes(sesion.rol) ? `/${sesion.negocio}/caja?sintarjeta=1` : null);
