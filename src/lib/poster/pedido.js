import { activos } from "../conDatosDePrueba";
import { disenoDeMuestra } from "../tiposDePrueba";
import { disenoClasico } from "../clasicasDePrueba";
import { normalizarPoster } from "../negocios";

/**
 * Para probar en el iPhone todos los diseños de una tienda de muestra: `?diseno=…&paleta=…`
 * en la imagen o en el pase manda sobre el de la tienda. SOLO en la web de dev y en local
 * con datos inventados: en producción la tarjeta es la que eligió su dueño.
 * @param {object} negocio  getNegocio()
 * @param {URLSearchParams} q
 */
export function conDisenoPedido(negocio, q) {
  const poster = activos() ? normalizarPoster({ diseno: q.get("diseno"), paleta: q.get("paleta") }) : null;
  return poster ? { ...negocio, poster } : negocio;
}

/**
 * El iPhone vuelve a pedir un pase de muestra sin decir con qué diseño lo bajó: sin esto, al
 * sumarle algo en la caja cambiaría al de la tienda. También solo con datos inventados.
 */
export async function conDisenoInstalado(negocio, serial) {
  if (!activos()) return negocio;
  // Aquí dentro: arrastra las letras de todos los diseños, y esto lo cargan rutas de cualquier tienda.
  const { catalogoDeDisenos } = await import("./catalogo");
  const d = disenoDeMuestra(serial, catalogoDeDisenos) || disenoClasico(serial, catalogoDeDisenos);
  return d ? { ...negocio, poster: normalizarPoster(d) } : negocio;
}
