import { tipoDe } from "./motor";

// Lo nuevo se puede ELEGIR en la web de dev y en local. En producción, solo cuando se decida: main se
// despliega con cada PR y ningún cliente de pago tiene que encontrárselo por eso. Lo que una tienda
// ya lleve funciona igual en todas partes. Dos llaves, en Vercel, porque son dos decisiones:
//
//   ESPECIALES=1     las tarjetas especiales de la cartilla (lib/poster/especiales.js), en la demo, el
//                    alta, los primeros pasos y el editor, y «A medida» en la web. Solo es cómo se ve.
//   TIPOS_NUEVOS=1   los tipos de lib/tipos (saldo, bonos…). Mueven dinero: antes, lo legal
//                    (docs/TIPOS-DE-TARJETA.md). Trae también las especiales.
//
// SOLO servidor: a la pantalla se le dice con una prop o en la respuesta de su API.
const enPruebas = () => process.env.VERCEL_ENV !== "production";
export const tiposNuevosActivos = () => enPruebas() || process.env.TIPOS_NUEVOS === "1";
export const especialesActivos = () => tiposNuevosActivos() || process.env.ESPECIALES === "1";

/** ¿Se le puede enseñar a esta tienda lo de los tipos nuevos? */
export const conTiposNuevos = (negocio) => tiposNuevosActivos() || Boolean(tipoDe(negocio));
/** ¿Y elegir un diseño a pantalla completa para la tarjeta que lleva? */
export const conEspeciales = (negocio) => (tipoDe(negocio) ? conTiposNuevos(negocio) : especialesActivos() || Boolean(negocio?.poster?.diseno));
