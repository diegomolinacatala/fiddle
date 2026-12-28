/**
 * La tarjeta de ejemplo de «Tu tarjeta»: con dos cartillas, las dos a medias. Aparte y sin "use client" porque
 * la página (servidor) también la necesita, para ir pidiendo su dibujo antes de que llegue el JavaScript.
 */
export function clienteDeVista(n) {
  const aMedias = (meta) => Math.max(1, Math.round((meta || 1) * 0.6));
  return {
    serial: "ejemplo-0000-0000-0000-000000000000",
    codigo: "ABC",
    nombre: "Cliente",
    sellos: aMedias(n?.cartillas?.[0]?.meta ?? n?.meta),
    sellos2: n?.cartillas?.[1] ? aMedias(n.cartillas[1].meta) - 1 : 0,
    premios: 0,
  };
}
