// ============================================================================
// REGISTRO MODULAR DE ACCIONES
// ----------------------------------------------------------------------------
// aplicar(cliente, negocio) -> { cliente, mensaje, evento? }  ó  { ok:false, mensaje }
// cliente  = { serial, negocio, sellos, sellos2, sellos3, premios, guardados, guardados2, guardados3 }
// negocio  = { slug, nombre, tipo, meta, premio, cartillas, tema, ... }
// No importa nada del servidor, así la UI también lo usa para pintar botones.
// `icon` es el nombre de un icono de app/Icono.js.
//
// DOS O TRES CARTILLAS: sellar, quitar y canjear existen una vez por cartilla.
// Las de la segunda y la tercera (`sellar2`, `sellar3`…) no se activan aparte:
// van con la de la primera, y solo en las tiendas que llevan esa cartilla (ver
// lib/cartillas.js).
//
// EL PREMIO: con la cartilla llena la caja elige entre DARLO YA (`canjear`) o
// GUARDARLO (`guardar`): la cartilla vuelve a cero y el premio queda en la
// tarjeta para otro día (`usarGuardado`). Las dos últimas van con `canjear`
// (`vaCon`): quien puede dar premios puede guardarlos, sin otra casilla.
//
// DESHACER: dar, guardar o usar un premio se puede deshacer durante unos
// segundos (`SEGUNDOS_DESHACER`). No es una acción del servidor: la caja se
// guarda la petición ese tiempo y, si se deshace, no la manda. Un premio dado
// sin querer y vuelto a poner a mano dejaría dos movimientos que no pasaron
// (y un aviso al cliente); así no queda nada. Las acciones con `deshecho`
// son las que lo tienen: el texto que dice la caja al deshacer.
// ============================================================================

import { CONTADORES, GUARDADOS, cartillasDe } from "./cartillas";
import { conPrograma } from "./tipos/motor";

/** Meta, premio y columnas de la cartilla `i` de este negocio. */
function cartilla(n, i) {
  const c = n.cartillas?.[i];
  return {
    meta: c?.meta ?? n.meta, premio: c?.premio ?? n.premio, nombre: c?.nombre ?? null,
    clave: CONTADORES[i], claveGuardados: GUARDADOS[i],
  };
}

// "Cookies 3/8" con dos cartillas; "3/8" a secas con una, como siempre.
const cuenta = (k, sellos) => `${k.nombre ? `${k.nombre} ` : ""}${sellos}/${k.meta}`;
const deCartilla = (k) => (k.nombre ? ` de ${k.nombre.toLowerCase()}` : "");
// "1 guardado" / "2 guardados".
const cuantosGuardados = (n) => `${n} ${n === 1 ? "guardado" : "guardados"}`;

// Cuánto espera la caja antes de mandar un premio dado, guardado o usado: lo que
// tarda el cliente en decir "ah, no, guárdamelo" (Gmail da 5 s; Apple Mail, 10).
export const SEGUNDOS_DESHACER = 8;

const sellar = (i) => ({
  label: "Añadir punto",
  icon: "mas",
  descripcion: "Suma un punto a la cartilla.",
  aplicar(c, n) {
    const k = cartilla(n, i);
    const antes = c[k.clave] || 0;
    if (antes >= k.meta) return { ok: false, mensaje: `Cartilla${deCartilla(k)} llena: dale el premio o guárdaselo.` };
    const sellos = antes + 1;
    return { cliente: { ...c, [k.clave]: sellos }, mensaje: `Punto añadido · ${cuenta(k, sellos)}`, evento: `Punto ${cuenta(k, sellos)}` };
  },
});

const restar = (i) => ({
  label: "Quitar punto",
  icon: "menos",
  correccion: true, // se pinta en segundo plano: arreglar un error no es el gesto habitual
  descripcion: "Corrige un punto de más.",
  aplicar(c, n) {
    const k = cartilla(n, i);
    const sellos = Math.max(0, (c[k.clave] || 0) - 1);
    return { cliente: { ...c, [k.clave]: sellos }, mensaje: `Punto quitado · ${cuenta(k, sellos)}`, evento: `Corrección → ${cuenta(k, sellos)}` };
  },
});

const canjear = (i) => ({
  label: "Canjear",
  icon: "regalo",
  descripcion: "Entrega el premio (o lo guarda en la tarjeta) / aplica el descuento.",
  aplicar(c, n) {
    if (n.tipo === "descuento") {
      if ((c.premios || 0) > 0) return { ok: false, mensaje: "Este cupón ya se usó." };
      return { cliente: { ...c, premios: 1 }, mensaje: `Descuento aplicado: ${n.premio}`, evento: `Cupón usado: ${n.premio}` };
    }
    const k = cartilla(n, i);
    const sellos = c[k.clave] || 0;
    if (sellos < k.meta) return { ok: false, mensaje: `Aún no llega · ${cuenta(k, sellos)}` };
    return { cliente: { ...c, [k.clave]: 0, premios: (c.premios || 0) + 1 }, mensaje: `Premio entregado: ${k.premio}`, evento: `Canjeó: ${k.premio}` };
  },
  deshecho(n) {
    if (n.tipo === "descuento") return "Deshecho. El cupón sigue sin usar.";
    return `Deshecho. La cartilla${deCartilla(cartilla(n, i))} sigue completa: el premio no se ha dado.`;
  },
});

const guardar = (i) => ({
  label: "Guardar premio",
  icon: "cartera",
  vaCon: "canjear",
  descripcion: "Guarda el premio en la tarjeta y empieza otra cartilla.",
  aplicar(c, n) {
    if (n.tipo === "descuento") return { ok: false, mensaje: "Un cupón no se guarda: se usa o no." };
    const k = cartilla(n, i);
    const sellos = c[k.clave] || 0;
    if (sellos < k.meta) return { ok: false, mensaje: `Aún no llega · ${cuenta(k, sellos)}` };
    const guardados = (c[k.claveGuardados] || 0) + 1;
    return {
      cliente: { ...c, [k.clave]: 0, [k.claveGuardados]: guardados },
      mensaje: `Premio guardado en su tarjeta (${cuantosGuardados(guardados)}). La cartilla${deCartilla(k)} vuelve a empezar.`,
      evento: `Guardó: ${k.premio}`,
    };
  },
  deshecho(n) {
    return `Deshecho. La cartilla${deCartilla(cartilla(n, i))} sigue completa: no se ha guardado nada.`;
  },
});

const usarGuardado = (i) => ({
  label: "Usar premio guardado",
  icon: "regalo",
  vaCon: "canjear",
  descripcion: "Entrega un premio que el cliente tenía guardado.",
  aplicar(c, n) {
    const k = cartilla(n, i);
    const guardados = c[k.claveGuardados] || 0;
    if (guardados < 1) return { ok: false, mensaje: "No tiene ningún premio guardado." };
    const quedan = guardados - 1;
    return {
      cliente: { ...c, [k.claveGuardados]: quedan, premios: (c.premios || 0) + 1 },
      mensaje: `Premio entregado: ${k.premio}${quedan ? `. Le quedan ${cuantosGuardados(quedan)}.` : ""}`,
      evento: `Usó un premio guardado: ${k.premio}`,
    };
  },
  deshecho() {
    return "Deshecho. El premio sigue guardado en su tarjeta.";
  },
});

export const ACCIONES = {
  sellar: sellar(0),
  restar: restar(0),
  canjear: canjear(0),
  guardar: guardar(0),
  usarGuardado: usarGuardado(0),
  // `segunda` es la acción de la primera cartilla que hace lo mismo (el nombre es de
  // cuando solo había dos); `cartilla`, en cuál cuenta.
  sellar2: { ...sellar(1), segunda: "sellar", cartilla: 1 },
  restar2: { ...restar(1), segunda: "restar", cartilla: 1 },
  canjear2: { ...canjear(1), segunda: "canjear", cartilla: 1 },
  guardar2: { ...guardar(1), segunda: "guardar", cartilla: 1 },
  usarGuardado2: { ...usarGuardado(1), segunda: "usarGuardado", cartilla: 1 },
  sellar3: { ...sellar(2), segunda: "sellar", cartilla: 2 },
  restar3: { ...restar(2), segunda: "restar", cartilla: 2 },
  canjear3: { ...canjear(2), segunda: "canjear", cartilla: 2 },
  guardar3: { ...guardar(2), segunda: "guardar", cartilla: 2 },
  usarGuardado3: { ...usarGuardado(2), segunda: "usarGuardado", cartilla: 2 },

  confirmar: {
    label: "Confirmar visita",
    icon: "check",
    descripcion: "Registra una visita sin tocar la cartilla.",
    aplicar(c) {
      return { cliente: c, mensaje: "Visita confirmada", evento: "Visita confirmada" };
    },
  },
};

const resumen = ([key, v]) => ({
  key, label: v.label, icon: v.icon, descripcion: v.descripcion, correccion: Boolean(v.correccion),
});

/** Las que el manager puede activar o no (las de la segunda cartilla y las del premio van solas). */
export const LISTA_ACCIONES = Object.entries(ACCIONES).filter(([, v]) => !v.segunda && !v.vaCon).map(resumen);

/**
 * ¿Puede la caja de este negocio hacer esta acción? Las de la segunda y la tercera
 * cartilla siguen a su pareja de la primera, y solo existen si la tienda lleva esa
 * cartilla. Guardar
 * y usar un premio guardado siguen a `canjear`.
 */
export function accionPermitida(negocio, key) {
  // Los tipos nuevos (lib/tipos) tienen sus propias acciones: ninguna de estas vale, aunque
  // la tienda las tenga guardadas de cuando llevaba puntos.
  if (conPrograma(negocio)) return false;
  const def = Object.hasOwn(ACCIONES, key) ? ACCIONES[key] : null;
  if (!def) return false;
  if (def.segunda && !negocio.cartillas?.[def.cartilla]) return false;
  const base = def.segunda || key;
  return negocio.acciones.includes(ACCIONES[base].vaCon || base);
}

/** ¿Se puede deshacer esta acción unos segundos? Solo las que mueven un premio. */
export const tieneDeshacer = (key) => typeof ACCIONES[key]?.deshecho === "function";

/** "sellar" en la cartilla 0, "sellar2" en la 1, "sellar3" en la 2. */
export const claveDe = (base, i) => (i === 0 ? base : `${base}${i + 1}`);

// Lo que dice el botón cuando hay varias cartillas: "Añadir cookie", no "Añadir punto".
const ETIQUETA = { sellar: (u) => `Añadir ${u}`, restar: (u) => `Quitar ${u}`, canjear: (u) => `Canjear ${u}` };

/** Singular del nombre de la cartilla para el botón: "Cookies" -> "cookie", "Cafés" -> "café". */
export function singular(nombre) {
  const n = String(nombre || "").trim().toLowerCase();
  if (/[^aeiouáéíóú]es$/.test(n)) return n.slice(0, -2);
  return n.endsWith("s") ? n.slice(0, -1) : n;
}

/**
 * Los botones de la caja para este negocio, en orden y ya con su texto. Con varias
 * cartillas cada acción sale una vez por cartilla, con su nombre.
 *
 * En una tienda de sellos NO sale "Canjear": el premio tiene su propio recuadro
 * (`premiosDe`), que solo aparece cuando hay algo que dar y pregunta si se da
 * ya o se guarda. Un botón que casi siempre contesta "aún no llega" estorba.
 *
 * En un tipo nuevo, ninguno: los suyos los da `accionesDePrograma` (lib/tipos/motor.js).
 */
export function accionesDe(negocio) {
  if (conPrograma(negocio)) return [];
  const lista = [];
  for (const a of LISTA_ACCIONES) {
    if (!negocio.acciones.includes(a.key)) continue;
    if (a.key === "canjear" && negocio.tipo !== "descuento") continue;
    const tienePareja = Object.values(ACCIONES).some((v) => v.segunda === a.key);
    if (!negocio.cartillas || !tienePareja) { lista.push(a); continue; }
    negocio.cartillas.forEach((c, i) => {
      lista.push({ ...a, key: claveDe(a.key, i), label: ETIQUETA[a.key](singular(c.nombre)), cartilla: i });
    });
  }
  return lista;
}

/**
 * El recuadro del premio en la caja, cartilla a cartilla: solo las que tienen
 * algo que dar (llena, o con premios guardados). Vacío si la tienda es de
 * cupones, de un tipo nuevo o el manager no deja canjear.
 * @returns {{indice:number, nombre:string|null, marca:string|null, premio:string, completa:boolean, guardados:number, acciones:{dar:string, guardar:string, usar:string}}[]}
 */
export function premiosDe(cliente, negocio) {
  if (negocio.tipo === "descuento" || conPrograma(negocio) || !negocio.acciones.includes("canjear")) return [];
  // La tienda puede no querer guardar premios (Editar vista de caja): entonces solo se dan.
  const guardar = negocio.caja?.guardarPremios !== false;
  return cartillasDe(cliente, negocio)
    .filter((c) => c.completa || c.guardados > 0)
    .map((c) => ({
      indice: c.indice,
      nombre: negocio.cartillas ? c.nombre : null,
      // Su dibujo (el de sus casillas); con una sola cartilla, null: la marca de la tienda.
      marca: c.marca ?? null,
      premio: c.premio,
      completa: c.completa,
      guardados: c.guardados,
      acciones: { dar: claveDe("canjear", c.indice), guardar: guardar ? claveDe("guardar", c.indice) : null, usar: claveDe("usarGuardado", c.indice) },
    }));
}
