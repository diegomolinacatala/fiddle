import { aCentimos, euros } from "@/lib/tipos/contrato";
import { MAX_IMPORTE } from "@/lib/tipos/motor";

// ============================================================================
// LA CAJA DE LOS TIPOS NUEVOS, SIN PANTALLA
// ----------------------------------------------------------------------------
// Lo que CajaPrograma.js necesita y se puede probar sin navegador: teclear un importe,
// repartir las acciones en bloques, saber por qué un botón está apagado y mandar un toque.
//
// UN TOQUE es { accion, valor, idem, … }. Aquí se mueve dinero, así que no se pinta nada
// antes de tiempo y la respuesta puede ser TRES cosas: hecho, no hecho, o NO SE SABE (se cortó
// la conexión, o el servidor falló a medias). En la tercera se reintenta con el MISMO `idem`,
// que es lo que impide cobrar dos veces; un toque nuevo lleva siempre uno nuevo.
// ============================================================================

// ------------------------------------------------------------------ teclear
// Seis cifras de euros, como aCentimos. Una cifra NO se traga por pasar del máximo: teclear
// 1500 con un tope de 1000 dejaría «150» sin que nadie lo viera. Sale entero y el botón dice por qué no.
const MAX_ENTEROS = 6;

/** Una tecla más sobre lo tecleado: "0"-"9", "," o "." , "borrar" y "vaciar". */
export function teclear(texto, tecla) {
  if (tecla === "vaciar") return "";
  if (tecla === "borrar") return texto.slice(0, -1);
  if (tecla === "," || tecla === ".") return texto.includes(",") ? texto : `${texto || "0"},`;
  if (!/^\d$/.test(tecla)) return texto;
  const [enteros, decimales] = texto.split(",");
  if (decimales !== undefined) return decimales.length >= 2 ? texto : texto + tecla;
  if (enteros === "0") return tecla;
  return enteros.length >= MAX_ENTEROS ? texto : texto + tecla;
}

/** 1250 -> "12,50"; 1200 -> "12": un importe rápido, como si se hubiera tecleado. */
export const textoDe = (centimos) => `${Math.floor(centimos / 100)}${centimos % 100 ? `,${String(centimos % 100).padStart(2, "0")}` : ""}`;

/** La tecla del teclado de verdad que corresponde a una nuestra, o null. */
export function teclaFisica(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (/^[\d,.]$/.test(e.key)) return e.key;
  if (e.key === "Decimal") return ",";
  return { Backspace: "borrar", Delete: "vaciar", Escape: "vaciar" }[e.key] || null;
}

// ------------------------------------------------------------------ repartir las acciones
const PESO = { principal: 0, premio: 1, secundaria: 2, correccion: 3 };

/**
 * Las acciones de la tarjeta (accionesDePrograma) en bloques: las que comparten casilla
 * (`entrada.grupo`), juntas. Lo del dueño no le sale a la caja: el servidor tampoco la deja.
 * @returns {{id:string, papel:string, entrada:object|null, acciones:object[], util:boolean}[]}
 *   de lo principal a lo de corregir. `util`: alguna se puede hacer ahora.
 */
export function bloquesDeCaja(acciones, rol) {
  const bloques = new Map();
  for (const a of acciones) {
    if (a.soloDueno && rol === "caja") continue;
    // Una corrección no comparte bloque con lo de cada visita: va escondida tras «Corregir».
    const id = a.entrada?.grupo ? `${a.papel === "correccion" ? "corregir" : a.entrada.tipo}:${a.entrada.grupo}` : a.clave;
    const b = bloques.get(id);
    if (b) b.acciones.push(a);
    else bloques.set(id, { id, acciones: [a] });
  }
  return [...bloques.values()]
    .map((b) => {
      const suyas = [...b.acciones].sort((x, y) => PESO[x.papel] - PESO[y.papel]);
      // La casilla es la de lo principal, con los importes rápidos de quien los tenga.
      const e = suyas[0].entrada, rapidos = suyas.map((a) => a.entrada?.rapidos).find((r) => r?.length) || [];
      return { ...b, entrada: e?.tipo === "euros" ? { ...e, rapidos } : e, acciones: suyas, papel: suyas[0].papel, util: suyas.some((a) => !a.motivo) };
    })
    .sort((x, y) => PESO[x.papel] - PESO[y.papel]);
}

/**
 * Qué casilla sale abierta al escanear: la de lo principal. Si lo principal es un botón suelto
 * (una visita), ninguna. Y si solo hay una cosa que hacer, esa.
 */
export function bloqueDePartida(bloques) {
  const utiles = bloques.filter((b) => b.util && b.papel !== "correccion");
  const conCasilla = utiles.filter((b) => b.entrada);
  const principal = utiles.find((b) => b.papel === "principal");
  if (principal) return principal.entrada ? principal : conCasilla.find((b) => b.papel === "principal") || null;
  return conCasilla.find((b) => b.papel === "premio") || (utiles.length === 1 ? conCasilla[0] : null) || null;
}

/** Con qué empieza una casilla de cantidad. */
export const cantidadInicial = (entrada) => entrada?.inicial ?? entrada?.min ?? 1;

/**
 * Lo tecleado, para UNA acción (con la misma casilla, cada una puede tener su mínimo).
 * @param {{texto?:string, cantidad?:number|null, opcion?:string|number|null}} casilla
 * @returns {{valor:number|string|null, motivo:string|null}} `motivo`: por qué su botón está
 *   apagado. "" si es que aún no se ha puesto nada (el hueco ya lo dice); null si se puede.
 */
export function valorPara(a, casilla) {
  if (a.motivo) return { valor: null, motivo: a.motivo };
  const e = a.entrada;
  if (!e) return { valor: null, motivo: null };
  if (e.tipo === "opcion") {
    const o = e.opciones.find((x) => x.valor === casilla.opcion);
    if (!o) return { valor: null, motivo: "" };
    return o.listo === false ? { valor: null, motivo: o.detalle || "Ahora no se puede" } : { valor: o.valor, motivo: null };
  }
  const dinero = e.tipo === "euros";
  const v = dinero ? aCentimos(casilla.texto || "") : casilla.cantidad ?? cantidadInicial(e);
  // Cero euros es que aún no se ha tecleado; cero puntos es una corrección que vale.
  if (v === null || (dinero && !v)) return { valor: null, motivo: "" };
  const min = e.min ?? 1, max = e.max ?? (dinero ? MAX_IMPORTE : 999), decir = dinero ? euros : String;
  if (v < min) return { valor: null, motivo: `Desde ${decir(min)}` };
  if (v > max) return { valor: null, motivo: `Como mucho ${decir(max)}` };
  return { valor: v, motivo: null };
}

/** «Cobra 11 €. Ha usado 1 €.» -> lo que hay que hacer, en grande, y el resto debajo. */
export function partirMensaje(mensaje) {
  const t = String(mensaje || "").trim(), i = t.search(/[.!?] /);
  return i < 0 ? { titular: t.replace(/\.$/, ""), resto: "" } : { titular: t.slice(0, i + 1).replace(/\.$/, ""), resto: t.slice(i + 2) };
}

/** Que «12,85 €» no se parta en dos líneas. */
export const junto = (texto) => String(texto ?? "").replace(/(\d) €/g, "$1\u00a0€");

// ------------------------------------------------------------------ mandar un toque
/** El identificador de un toque. `randomUUID` solo existe con https: en la wifi de casa, a mano. */
export function nuevoIdem() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Con esto sin contestar, ya no se espera más: quien atiende tiene a alguien delante.
export const MS_ESPERA = 15_000;

/** Un POST de la caja con su plazo. Con `keepalive` sale aunque la página se vaya. */
export async function pedir(url, cuerpo, { espera = MS_ESPERA } = {}) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), espera);
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), keepalive: true, signal: corte.signal });
    // Un 5xx puede llegar con todo ya guardado (se cayó después): no es un «no».
    return res.status >= 500 ? { sabido: false } : { sabido: true, ok: res.ok, status: res.status, data: await res.json() };
  } catch {
    return { sabido: false };
  } finally {
    clearTimeout(reloj);
  }
}

/**
 * Manda un toque y dice en qué ha quedado.
 * @param {{serial:string, accion:string, valor:any, idem:string, pin?:string|null}} toque
 * @returns {Promise<{clase:"hecho"|"no"|"pin"|"elegir"|"incierto", data?:object, mensaje?:string, firme?:boolean}>}
 *   `firme` (en "no"): el servidor ha mirado la tarjeta y NO está apuntado. Un 401 o una tarjeta
 *   borrada también son un no, pero no dicen nada de lo que pasó con un intento anterior.
 */
export async function mandarToque({ serial, accion, valor, idem, pin = null }, opciones) {
  const r = await pedir("/api/accion", { serial, accion, valor, idem, pin }, opciones);
  if (!r.sabido) return { clase: "incierto" };
  const data = r.data || {};
  if (data.elegir) return { clase: "elegir", data };
  if (data.pin) return { clase: "pin", data, mensaje: data.mensaje };
  if (r.ok && data.ok === true) return { clase: "hecho", data };
  return { clase: "no", data, mensaje: data.mensaje || data.error || "No se ha guardado. Vuelve a intentarlo.", firme: data.ok === false && Boolean(data.cliente) };
}
