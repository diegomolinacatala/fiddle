import { tipoDe } from "./motor";

// Los tipos nuevos se pueden ELEGIR en la web de dev y en local. En producción, solo cuando
// se decida (TIPOS_NUEVOS=1 en Vercel): main se despliega con cada PR y ningún cliente de pago
// tiene que encontrárselos por eso. Una tienda que ya lleve uno funciona igual en todas partes.
// SOLO servidor: a la pantalla se le dice con una prop o en la respuesta de su API.
export const tiposNuevosActivos = () => process.env.VERCEL_ENV !== "production" || process.env.TIPOS_NUEVOS === "1";

/** ¿Se le puede enseñar a esta tienda lo de los tipos nuevos? */
export const conTiposNuevos = (negocio) => tiposNuevosActivos() || Boolean(tipoDe(negocio));
