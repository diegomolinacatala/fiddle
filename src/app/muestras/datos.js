import { notFound } from "next/navigation";
import { getCliente, getNegocio } from "@/lib/store";
import { activos } from "@/lib/datosDePrueba";
import { serialDeMuestra, slugDeMuestra } from "@/lib/tiposDePrueba";
import { TIPOS } from "@/lib/tipos/motor";
import { camposDelPoster } from "@/lib/apple/pase";
import { posterDe } from "@/lib/poster/render";
import { urlCaja } from "@/lib/url";
import { coloresDe } from "../api/poster/arte";

// Lo que las páginas de /muestras leen de las tiendas de muestra (servidor).

/** Esto solo existe con datos inventados (la web de dev y local): en producción, un 404. */
export const soloEnPruebas = () => { if (!activos()) notFound(); };

export async function tiendaDeMuestra(tipo) {
  const negocio = Object.hasOwn(TIPOS, tipo) ? await getNegocio(slugDeMuestra(tipo)) : null;
  return negocio || notFound();
}

/**
 * Lo de una tarjeta que pinta CaraPoster, y nada más: al navegador no va el cliente (su
 * nombre no sale de la caja, tampoco el de mentira).
 */
export async function caraDe(negocio, tipo, k) {
  const serial = serialDeMuestra(tipo, k), cliente = await getCliente(serial);
  if (!cliente) return null;
  const { headerFields, primaryFields, footerFields } = camposDelPoster(cliente, negocio);
  const suelto = (f) => (f ? { label: f.label ?? "", value: f.value } : null);
  return {
    serial, version: cliente.programa_v ?? 0, qr: urlCaja(serial),
    campos: { cabecera: suelto(headerFields?.[0]), principales: primaryFields.map(suelto), pie: suelto(footerFields?.[0]) },
    colores: coloresDe(posterDe(cliente, negocio)),
  };
}
