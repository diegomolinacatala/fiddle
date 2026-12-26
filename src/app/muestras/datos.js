import { notFound } from "next/navigation";
import { getCliente, getNegocio } from "@/lib/store";
import { activos } from "@/lib/datosDePrueba";
import { serialDeMuestra, slugDeMuestra } from "@/lib/tiposDePrueba";
import { TIPOS } from "@/lib/tipos/motor";
import { camposDelPoster } from "@/lib/apple/pase";
import { CLAVES_CLASICAS, serialClasico, slugClasico } from "@/lib/clasicasDePrueba";
import { versionDeTarjeta } from "@/lib/poster/clasicas";
import { posterDe } from "@/lib/poster/render";
import { urlCaja } from "@/lib/url";
import { coloresDe } from "../api/poster/arte";

// Lo que las páginas de /muestras leen de las tiendas de muestra (servidor).

/** Esto solo existe con datos inventados (la web de dev y local): en producción, un 404. */
export const soloEnPruebas = () => { if (!activos()) notFound(); };

/** ¿Es una de las de la cartilla de siempre? (`tipo` es su clave: cartilla, cartillas) */
export const esClasica = (tipo) => CLAVES_CLASICAS.includes(tipo);

export async function tiendaDeMuestra(tipo) {
  const negocio = Object.hasOwn(TIPOS, tipo) ? await getNegocio(slugDeMuestra(tipo)) : esClasica(tipo) ? await getNegocio(slugClasico(tipo)) : null;
  return negocio || notFound();
}

/**
 * Lo de una tarjeta que pinta CaraPoster, y nada más: al navegador no va el cliente (su
 * nombre no sale de la caja, tampoco el de mentira).
 */
export async function caraDe(negocio, tipo, k) {
  const serial = esClasica(tipo) ? serialClasico(tipo, k) : serialDeMuestra(tipo, k), cliente = await getCliente(serial);
  if (!cliente) return null;
  const { headerFields, primaryFields, footerFields } = camposDelPoster(cliente, negocio);
  const suelto = (f) => (f ? { label: f.label ?? "", value: f.value } : null);
  return {
    serial, version: versionDeTarjeta(cliente, negocio), qr: urlCaja(serial), codigo: cliente.codigo,
    campos: { cabecera: suelto(headerFields?.[0]), principales: primaryFields.map(suelto), pie: suelto(footerFields?.[0]) },
    colores: coloresDe(posterDe(cliente, negocio)),
  };
}
