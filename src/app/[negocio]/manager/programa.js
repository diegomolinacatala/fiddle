import { aCentimos, euros, miles, numero } from "@/lib/tipos/contrato";
import { conPrograma, normalizarPrograma } from "@/lib/tipos/motor";
import { logoAnchoDe, logoImagenDe } from "@/lib/logo";

// ============================================================================
// EL EDITOR DE LOS TIPOS NUEVOS, SIN PANTALLA
// ----------------------------------------------------------------------------
// Lo que EditorPrograma.js y VistaPrograma.js necesitan y se puede probar sin navegador:
// repartir los ajustes de un tipo (lib/tipos/contrato.js), leer lo que se teclea, decir qué
// se va a guardar distinto de lo tecleado, y qué se manda al servidor.
//
// NO CONOCE NINGÚN TIPO: pregunta a `tipo.ajustes`. Un tipo nuevo sale en el editor sin tocar esto.
// ============================================================================

/** Los ajustes que tocan con la config de ahora (`si`), por grupos y en el orden del tipo. */
export function gruposDeAjustes(ajustes, config) {
  const grupos = [];
  for (const a of ajustes) {
    if (a.si && !a.si(config)) continue;
    const nombre = a.grupo || "";
    const g = grupos.find((x) => x.grupo === nombre);
    if (g) g.ajustes.push(a);
    else grupos.push({ grupo: nombre, ajustes: [a] });
  }
  return grupos;
}

// ------------------------------------------------------------------ teclear
/** Los ajustes que se escriben como una cifra. */
export const CIFRAS = ["euros", "numero", "porcentaje"];

/** 1250 -> "12,50"; 100000 -> "1000": sin punto de miles, que al editarlo estorba. */
export const textoDeEuros = (centimos) => `${Math.floor(centimos / 100)}${centimos % 100 ? `,${String(centimos % 100).padStart(2, "0")}` : ""}`;

// Quien escribe «1.000» quiere decir mil, no uno: el punto con tres cifras detrás es de miles.
const sinMiles = (texto) => (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(texto) ? texto.replace(/\./g, "") : texto);

/** ¿Admite medios? Un cashback del 2,5 % sí; dos cafés y medio, no. Lo dice el paso del ajuste. */
export const conDecimales = (ajuste) => ajuste?.tipo === "euros" || !Number.isInteger(ajuste?.paso ?? 1);

/** Lo tecleado en la casilla de un ajuste ("euros" en céntimos), o null si aún no vale. */
export function leerCifra(texto, ajuste) {
  const t = sinMiles(String(texto ?? "").replace(/\s|€|%/g, ""));
  if (ajuste?.tipo === "euros") return aCentimos(t);
  const forma = conDecimales(ajuste) ? /^\d{1,9}([.,]\d{0,2})?$/ : /^\d{1,9}$/;
  return forma.test(t) ? Number(t.replace(",", ".")) : null;
}

/** La cifra de un ajuste, para escribirla en su casilla. */
export const textoDeCifra = (n, ajuste) => (ajuste.tipo === "euros" ? textoDeEuros(n) : numero(n));

/** Y para decirla: "10 €", "2,5", "1.000". */
const decir = (n, ajuste) => (ajuste.tipo === "euros" ? euros(n) : Number.isInteger(n) ? miles(n) : numero(n));

/** ¿Está entre el mínimo y el máximo del ajuste? */
export const cabe = (n, { min = 0, max = Infinity }) => n !== null && n >= min && n <= max;
export const acotar = (n, { min = 0, max = Infinity }) => Math.max(min, Math.min(max, n));

/** "Entre 1 € y 1.000 €", para quien se sale. */
export function limites(ajuste) {
  const { min = 0, max } = ajuste;
  return Number.isFinite(max) ? `Entre ${decir(min, ajuste)} y ${decir(max, ajuste)}` : `Al menos ${decir(min, ajuste)}`;
}

// ------------------------------------------------------------------ las listas
/** Una pieza nueva de una lista. Sin id: se lo pone el tipo, y no pisa el de otra. */
export function piezaNueva(ajuste) {
  const { id: _id, ...pieza } = structuredClone(ajuste.nuevo || {});
  return pieza;
}

export const sePuedeQuitar = (ajuste, lista) => lista.length > (ajuste.min ?? 0);
export const sePuedeAnadir = (ajuste, lista) => lista.length < (ajuste.max ?? Infinity);

/** Se cambia UNA pieza y las demás ni se tocan: su `id` es lo que llevan apuntado los clientes. */
export const cambiarPieza = (lista, i, clave, valor) => lista.map((p, j) => (j === i ? { ...p, [clave]: valor } : p));

/**
 * Qué se va a guardar distinto de lo que se ve, o null. El tipo arregla lo que no vale (un
 * nombre vacío, un importe por encima del máximo) y quien lo escribió tiene que verlo ANTES.
 */
export function avisoDeAjuste(ajuste, puesto, guardado) {
  if (ajuste.tipo === "lista") {
    const n = puesto?.length || 0, quedan = guardado?.length || 0;
    return quedan < n ? `Se guardará${quedan === 1 ? "" : "n"} ${quedan} de ${n}: lo vacío, lo repetido o lo que pasa del máximo no cuenta.` : null;
  }
  if (ajuste.tipo === "texto") {
    return !String(puesto ?? "").trim() && guardado ? `Vacío, pondremos «${guardado}».` : null;
  }
  if (puesto === guardado) return null;
  return CIFRAS.includes(ajuste.tipo) ? `Se guardará ${decir(guardado, ajuste)}.` : null;
}

// ------------------------------------------------------------------ lo que se manda
/** Lo del tema que se ve en estas tarjetas. Nunca `estilo`: volvería a sembrar la plantilla. */
const temaDePrograma = (t) => ({
  accent: t.accent, cardBg: t.cardBg, ink: t.ink, detalle: t.detalle || null,
  marca: t.marca, texto: t.texto || "", logoImagen: logoImagenDe(t), logoAncho: logoAnchoDe(t),
});

// Una cartilla de puntos lleva sus reglas en la tienda. A medio escribir (un premio en blanco) no valdría
// para guardar, pero la tarjeta se sigue viendo.
const reglasDeCartilla = (d) => ({
  meta: d.meta, premio: d.premio?.trim() || "tu premio",
  cartillas: d.cartillas?.map(({ nombre, marca, meta, premio, modo, forma }) => ({ nombre: nombre?.trim() || "Puntos", marca, meta, premio: premio?.trim() || "tu premio", modo, forma })) ?? null,
});

/** Lo que cambia el dibujo: el cuerpo de /api/poster/previa. */
export const cuerpoDePrevia = (slug, d, { ejemplo = 0, catalogo = false, dibujo = true } = {}) => ({
  negocio: slug, tipo: d.tipo, nombre: d.nombre, ...(conPrograma(d) ? { programa: d.programa } : reglasDeCartilla(d)), poster: d.poster ?? null, tema: temaDePrograma(d.tema),
  ejemplo, ...(catalogo ? { catalogo: true } : {}), ...(dibujo ? {} : { dibujo }),
});

/** El texto de «Cómo funciona» que escribió la tienda, o null si lleva el nuestro. */
export const atrasPropio = (n) => (n.tema?.atrasDe === n.tipo ? n.tema.atras || null : null);

/** El cuerpo de PUT /api/negocio. `atras` null: que lo escriba el tipo con su config. */
export const cuerpoDeGuardar = (d) => ({
  nombre: d.nombre, programa: d.programa, poster: d.poster ?? null, contacto: d.contacto,
  tema: { ...temaDePrograma(d.tema), atras: d.atras?.trim() || null },
});

/** Para saber si hay algo que guardar: con la config ya limpia, que un espacio de más no cuenta. */
export const huella = (d) => JSON.stringify({ ...cuerpoDeGuardar(d), programa: normalizarPrograma(d.tipo, d.programa) });

/** Cuándo se pide otra vista previa: lo que se ve, ya limpio (escribir un espacio no redibuja). */
export const limpio = (d) => ({ ...d, nombre: d.nombre?.trim() || "", programa: normalizarPrograma(d.tipo, d.programa) });
