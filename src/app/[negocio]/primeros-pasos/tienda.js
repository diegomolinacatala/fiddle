import { CREADO_DE_EJEMPLO } from "@/lib/regalo";

// ============================================================================
// LA TARJETA DE LA TIENDA EN LOS PRIMEROS PASOS
// ----------------------------------------------------------------------------
// Lo que pinta la escena (home/tarjeta/Escena.js, prop `armar`) cuando la tarjeta
// es la de la tienda de verdad y no la de la demo: su negocio, con lo que se esté
// probando encima, y un cliente de ejemplo a medias. Las mismas piezas que la
// vista previa de Tienda (PanelManager): lo que se ve es lo que saldrá en el pase.
// Puro y sin nada del servidor.
// ============================================================================

/**
 * Un cliente de ejemplo con la cartilla (o las dos) a medias. Con `puntos`, la primera
 * lleva justo esos (la pantalla del regalo enseña una tarjeta recién sacada). Es de
 * después de cualquier regalo de ejemplo y sin premios: así sus primeros puntos salen
 * como regalo (lib/regalo.js).
 */
export function clienteDeEjemplo(n, { puntos } = {}) {
  const aMedias = (meta) => Math.max(1, Math.round((meta || 1) * 0.6));
  return {
    serial: "ejemplo-0000-0000-0000-000000000000",
    codigo: "ABC",
    nombre: "Cliente",
    sellos: Number.isFinite(puntos) ? puntos : aMedias(n?.cartillas?.[0]?.meta ?? n?.meta),
    sellos2: n?.cartillas?.[1] ? Math.max(0, aMedias(n.cartillas[1].meta) - 1) : 0,
    premios: 0,
    creado: CREADO_DE_EJEMPLO,
  };
}

/**
 * La función `armar` de la escena para la tienda `n`.
 * @param {object} n  el negocio (negocioDelPersonal), ya con lo que se esté probando
 * @param {{ estado?: {abierta:boolean, texto:string}|null }} [extra]  la línea «Abierto hasta…»
 * @returns {(eleccion: object, opts: { puntos?: number, promo?: string|null }) => { negocio, cliente, estado }}
 *   `eleccion` no se usa aquí: es la llave con la que la escena funde una capa en otra.
 */
export function armarTienda(n, { estado = null } = {}) {
  return (_eleccion, { promo = null, puntos } = {}) => ({
    negocio: promo ? { ...n, promo } : n,
    cliente: clienteDeEjemplo(n, { puntos }),
    estado,
  });
}
