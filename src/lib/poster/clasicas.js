import { cartillasDe, totalGuardados } from "../cartillas";
import { regaloVisible } from "../regalo";
import { versionDe } from "../rutasImagen";
import { corto, queQuepa } from "../tipos/contrato";
import { conPrograma, contexto, detalleDePrograma, tipoDe, vistaDePrograma } from "../tipos/motor";

// ============================================================================
// LA CARTILLA DE PUNTOS DE SIEMPRE, A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// La cartilla de puntos (`sellos`, de una a tres en el mismo pase) no es un tipo de
// lib/tipos: su caja, su CRM y sus avisos siguen con el código de siempre. Aquí solo se
// cuenta cómo va con la misma `vista` que dan los demás (lib/tipos/contrato.js), y con eso
// los diseños de lib/poster le valen. El cupón (`descuento`) se queda como estaba: Víctor vio
// tres diseños suyos y no quiso ninguno (26-12-2026).
//
// SOLO SI LA TIENDA LO ELIGE. Sin `negocio.poster.diseno`, la tarjeta es la de siempre,
// byte a byte: hay una tienda de pago con clientes de verdad que no ha pedido nada.
//
// Lo que se añade a la vista:
//   cartillas  [{ nombre, marca, llenas, total, premio, faltan, completa, guardados }]
//              siempre en una cartilla de puntos, aunque sea una sola
// Con dos o tres cartillas NO hay `titular` ni `piezas`: un diseño que solo sabe contar una
// cosa enseñaría la primera y callaría las otras. Al pedir `titular`, no se le ofrece.
// ============================================================================

const MAX_PIEZAS = 24;

export const CLASICAS = {
  sellos: { clave: "sellos", nombre: "Tarjeta de puntos", diseno: "lacre" },
};

/** La ficha de la tarjeta de siempre de esta tienda, o null si es de los tipos nuevos. */
export const clasicaDe = (negocio) =>
  !conPrograma(negocio) && Object.hasOwn(CLASICAS, String(negocio?.tipo)) ? CLASICAS[negocio.tipo] : null;

/** ¿Ha elegido esta tienda que su tarjeta de siempre vaya a pantalla completa? */
export const conPosterClasico = (negocio) => Boolean(clasicaDe(negocio) && negocio.poster?.diseno);

// ------------------------------------------------ para quien pinta cualquier tarjeta entera
// Da igual que sea de un tipo de lib/tipos o una cartilla de siempre: la tarjeta web, la página de la
// tienda, Google, los imprimibles y la vista previa preguntan aquí y no miran cuál es. Vale en el
// navegador (nada de lib/poster/render, que arrastra las letras).

/** ¿Va a pantalla completa la tarjeta de esta tienda? */
export const aPantallaCompleta = (negocio) => conPrograma(negocio) || conPosterClasico(negocio);
export const nombreDeTarjeta = (negocio) => tipoDe(negocio)?.nombre ?? CLASICAS.sellos.nombre;
export const vistaDeTarjeta = (cliente, negocio, ctx = contexto(negocio)) => (conPrograma(negocio) ? vistaDePrograma(cliente, negocio, ctx) : vistaClasica(cliente, negocio));
/** Lo que cambia su imagen, para pedirla otra vez. En la cartilla `programa_v` no se mueve: van las cuentas. */
export const versionDeTarjeta = (cliente, negocio) => (conPrograma(negocio) ? cliente.programa_v ?? 0 : versionClasica(cliente));

/** Las listas de debajo de la tarjeta web: [{titulo, filas:[{titulo, valor?, detalle?, progreso?}]}]. */
export function detalleDeTarjeta(cliente, negocio, ctx = contexto(negocio)) {
  if (conPrograma(negocio)) return detalleDePrograma(cliente, negocio, ctx) || [];
  const lista = cartillasDe(cliente, negocio), guardados = lista.filter((c) => c.guardados > 0);
  return [
    { titulo: "Tus puntos", filas: lista.map((c) => ({ titulo: negocio.cartillas ? c.nombre : mayuscula(c.premio), valor: `${c.sellos} de ${c.meta}`, detalle: c.completa ? `¡${mayuscula(c.premio)}! Pídelo en la caja` : `${faltan(c.faltan)} para ${c.premio}`, progreso: c.meta ? c.sellos / c.meta : 0 })) },
    ...(guardados.length ? [{ titulo: "Premios guardados", filas: guardados.map((c) => ({ titulo: mayuscula(c.premio), valor: String(c.guardados), detalle: "Pídelo en la caja cuando quieras" })) }] : []),
  ];
}

const nada = { unidad: null, detalle: "", progreso: null, meta: null, marcas: null, piezas: null, nivel: null, ocasion: null, cartillas: null };
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const faltan = (n) => (n === 1 ? "Te falta 1" : `Te faltan ${n}`);

/** Lo que dibuja una cartilla de siempre a pantalla completa. null si la tienda no lleva una. */
export function vistaClasica(cliente, negocio) {
  if (!clasicaDe(negocio)) return null;
  const cartillas = cartillasDe(cliente, negocio).map((c) => ({
    nombre: c.nombre, marca: c.marca ?? null, llenas: c.sellos, total: c.meta, premio: c.premio,
    faltan: c.faltan, completa: c.completa, guardados: c.guardados,
  }));
  const guardados = totalGuardados(cliente), listo = cartillas.some((c) => c.completa);
  const empieza = cartillas.every((c) => !c.llenas) && !guardados;
  const comun = { ...nada, cartillas, guardados, regalo: regaloVisible(negocio, cliente), estado: listo || guardados ? "premio" : empieza ? "nueva" : "activa" };
  if (cartillas.length > 1) return { ...comun, etiqueta: "TUS PUNTOS", titular: null };

  const [c] = cartillas;
  // Con más de las que caben se dibuja la proporción: si queda una se ve una, y llena solo si lo está.
  const total = Math.min(MAX_PIEZAS, c.total), llenas = c.completa ? total : c.llenas ? Math.min(total - 1, Math.max(1, Math.round((c.llenas * total) / c.total))) : 0;
  const detalle = c.completa ? queQuepa(40, `¡${mayuscula(c.premio)}!`)
    : queQuepa(40, `${faltan(c.faltan)} para ${c.premio}`, faltan(c.faltan));
  return {
    ...comun,
    etiqueta: c.completa ? "PREMIO LISTO" : "TUS PUNTOS",
    titular: String(c.llenas), unidad: `de ${c.total}`, detalle,
    progreso: c.total ? c.llenas / c.total : 0,
    meta: c.completa ? null : { nombre: corto(mayuscula(c.premio), 24), falta: faltan(c.faltan) },
    piezas: { llenas, total, dibujos: null, nombres: null, hechas: null },
  };
}

/** Lo que cambia la imagen de una tarjeta de siempre, para pedirla otra vez (`programa_v` no se mueve en ellas). */
export const versionClasica = (c) => [c.sellos, c.sellos2, c.sellos3, c.guardados, c.guardados2, c.guardados3].map((x) => x || 0).join("-");

/** Al revés: las cuentas de «5-0-0-1-0-0», dentro de lo que cabe en las cartillas de esa tienda. */
export function cuentasDeVersion(version, negocio) {
  const n = String(version).split("-").map((x) => Math.max(0, Math.floor(Number(x)) || 0)), metas = negocio.cartillas ? negocio.cartillas.map((c) => c.meta) : [negocio.meta];
  const sellos = [0, 1, 2].map((i) => Math.min(n[i] || 0, metas[i] || 0)), guardados = [3, 4, 5].map((i) => (metas[i - 3] ? Math.min(n[i] || 0, 99) : 0));
  return { sellos: sellos[0], sellos2: sellos[1], sellos3: sellos[2], guardados: guardados[0], guardados2: guardados[1], guardados3: guardados[2] };
}

/**
 * De dónde se saca el dibujo de una cartilla YA GUARDADA con esas cuentas (/api/poster/muestra): sin serial, y a
 * la CDN. Con `poster` ({diseno, paleta}), cómo quedaría con esa especial: la galería del editor.
 */
export const rutaDeVista = (cliente, negocio, poster = null) =>
  `/api/poster/muestra?${new URLSearchParams({
    b: negocio.slug, v: versionDe(negocio), s: versionClasica(cuentasDeVersion(versionClasica(cliente), negocio)),
    ...(poster ? { diseno: poster.diseno, ...(poster.paleta ? { paleta: poster.paleta } : {}) } : {}),
  })}`;

/** Clientes de ejemplo para elegir un diseño y para las muestras: el primero, el que mejor luce. */
export function ejemplosClasicos(negocio) {
  if (!clasicaDe(negocio)) return [];
  const metas = negocio.cartillas ? negocio.cartillas.map((c) => c.meta) : [negocio.meta];
  const con = (partes, mas = {}) => ({ ...Object.fromEntries(metas.map((m, i) => [["sellos", "sellos2", "sellos3"][i], Math.round(m * partes[i])])), ...mas });
  const casi = (i) => (metas[i] > 1 ? (metas[i] - 1) / metas[i] : 0);
  return [
    { nombre: "A medias", cliente: con([0.62, 0.38, 0.75]) },
    { nombre: "A una del premio", cliente: con([casi(0), 0.5, 0.25]) },
    { nombre: "Premio listo", cliente: con([1, 0.5, 0.25]) },
    { nombre: "Con premios guardados", cliente: con([0.25, 0.62, 0.5], { guardados: 2 }) },
    { nombre: "Recién sacada", cliente: con([0, 0, 0]) },
  ];
}
