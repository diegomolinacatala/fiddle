import { TIPOS } from "./indice";
import { CONCEPTOS } from "./contrato";
import { ZONA_POR_DEFECTO } from "../horario";

// ============================================================================
// EL MOTOR DE LOS TIPOS DE TARJETA
// ----------------------------------------------------------------------------
// Lo único que ve el resto del código (la caja, los pases, el CRM, el editor). Une la
// tienda (su tipo y su config), la tarjeta (su estado) y el momento, y llama al tipo.
// Puro: el mismo código en el navegador de la caja y en el servidor.
// ============================================================================

export { TIPOS };
export const CLAVES_TIPOS = Object.keys(TIPOS);

/** El tipo de tarjeta de la tienda, o null si es de las de siempre (puntos o cupón). */
export const tipoDe = (negocio) => (Object.hasOwn(TIPOS, String(negocio?.tipo)) ? TIPOS[negocio.tipo] : null);
export const conPrograma = (negocio) => Boolean(tipoDe(negocio));
/** ¿Se da algo ganado en la caja con ese tipo? En un saldo o un bono, contar «canjes» es contar ceros. */
export const daPremios = (negocio) => Object.values(tipoDe(negocio)?.acciones ?? {}).some((a) => a.papel === "premio");

/** ¿Es un `tipo` que se puede guardar en una tienda? */
export const esTipo = (clave) => clave === "sellos" || clave === "descuento" || Object.hasOwn(TIPOS, String(clave));

/** La config de un tipo, completa. Sin nada guardado, la de partida. */
export const normalizarPrograma = (clave, config) => {
  const tipo = TIPOS[clave];
  return tipo ? tipo.normalizar({ ...tipo.partida, ...(config && typeof config === "object" ? config : {}) }) : null;
};

/** El momento y la hora de la tienda: lo que necesita cualquier cuenta de un tipo. */
export const contexto = (negocio, ahora = Date.now()) => ({ ahora, zona: negocio?.horario?.zona || negocio?.zona || ZONA_POR_DEFECTO });

const configDe = (negocio) => negocio.programa || normalizarPrograma(negocio.tipo, null);
const guardado = (cliente, negocio) => {
  const e = cliente?.programa?.[negocio.tipo];
  return e && typeof e === "object" ? e : null;
};

/** El estado de una tarjeta, al día. Sin nada guardado, el de una recién sacada. */
export function estadoDePrograma(cliente, negocio, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio);
  if (!tipo) return null;
  const config = configDe(negocio);
  // Una tarjeta nace el día que se sacó, no el día que se mira.
  const nace = { ...ctx, ahora: cliente?.creado ? Math.min(ctx.ahora, Date.parse(cliente.creado) || ctx.ahora) : ctx.ahora };
  return tipo.alDia(guardado(cliente, negocio) ?? tipo.inicial(config, nace), config, ctx);
}

/** Llama a `metodo` del tipo con el estado al día. null si la tienda es de las de siempre. */
function preguntar(metodo, cliente, negocio, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio);
  return tipo ? tipo[metodo](estadoDePrograma(cliente, negocio, ctx), configDe(negocio), ctx) : null;
}
export const camposDePrograma = (cliente, negocio, ctx) => preguntar("campos", cliente, negocio, ctx);
export const vistaDePrograma = (cliente, negocio, ctx) => preguntar("vista", cliente, negocio, ctx);
export const detalleDePrograma = (cliente, negocio, ctx) => preguntar("detalle", cliente, negocio, ctx);
export const crmDePrograma = (cliente, negocio, ctx) => preguntar("crm", cliente, negocio, ctx);
export const fraseDePrograma = (negocio) => { const t = tipoDe(negocio); return t ? t.frase(configDe(negocio)) : null; };

// ------------------------------------------------------------------ la caja
const resolver = (v, ...args) => (typeof v === "function" ? v(...args) : v);

/**
 * Las acciones que la caja enseña para esta tarjeta, ya resueltas (textos, casillas).
 * @returns {{clave, titulo, icono, papel, entrada, visita, motivo:string|null, soloDueno:boolean}[]}
 *   `motivo`: por qué está apagada (null si se puede).
 */
export function accionesDePrograma(cliente, negocio, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio);
  if (!tipo) return [];
  const config = configDe(negocio), estado = estadoDePrograma(cliente, negocio, ctx);
  return Object.entries(tipo.acciones).flatMap(([clave, a]) => {
    const puede = a.cuando ? a.cuando(estado, config, ctx) : true;
    if (puede === false) return [];
    return [{
      clave, papel: a.papel || "secundaria", visita: a.visita === true,
      titulo: resolver(a.titulo, estado, config, ctx), icono: resolver(a.icono, estado, config, ctx) || "mas",
      entrada: resolver(a.entrada, estado, config, ctx) || null,
      soloDueno: a.soloDueno?.(config) === true,
      motivo: typeof puede === "string" ? puede : null,
    }];
  });
}

/** «Suma 18 puntos»: lo que va a pasar, antes de tocar el botón. "" si no hay nada que decir. */
export function previaDePrograma(cliente, negocio, accion, valor, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio), a = tipo && Object.hasOwn(tipo.acciones, accion) ? tipo.acciones[accion] : null;
  return a?.previa ? a.previa(estadoDePrograma(cliente, negocio, ctx), configDe(negocio), valor, ctx) || "" : "";
}

/** ¿Esa acción con ese valor pide el PIN de la tarjeta? */
export function pidePin(cliente, negocio, accion, valor, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio), a = tipo && Object.hasOwn(tipo.acciones, accion) ? tipo.acciones[accion] : null;
  return a?.pin ? a.pin(estadoDePrograma(cliente, negocio, ctx), configDe(negocio), valor, ctx) === true : false;
}

/** Lo tecleado, comprobado contra lo que la acción pide. undefined si no vale. */
function valorValido(entrada, valor) {
  if (!entrada) return null;
  if (entrada.tipo === "opcion") return entrada.opciones.some((o) => o.valor === valor) ? valor : undefined;
  if (!Number.isInteger(valor)) return undefined;
  return valor >= (entrada.min ?? 1) && valor <= (entrada.max ?? (entrada.tipo === "euros" ? MAX_IMPORTE : 999)) ? valor : undefined;
}
/** Tope de un importe tecleado: 5.000 €. Más que eso es un dedo que se fue. */
export const MAX_IMPORTE = 500_000;

/** Cómo se llama en `eventos.tipo` una acción de un tipo: "cashback.usar". */
export const eventoDe = (tipo, accion) => `${tipo}.${accion}`;
/** Todos los eventos de caja de los tipos, y los que cuentan como visita (lib/crm.js). */
export const EVENTOS_DE_TIPOS = CLAVES_TIPOS.flatMap((t) => Object.keys(TIPOS[t].acciones).map((a) => eventoDe(t, a)));
export const VISITAS_DE_TIPOS = CLAVES_TIPOS.flatMap((t) => Object.entries(TIPOS[t].acciones).filter(([, a]) => a.visita).map(([a]) => eventoDe(t, a)));

/** Lo que la tienda le DEBE a esa tarjeta en su tipo de ahora: { centimos, unidades }. */
export const debeDePrograma = (cliente, negocio, ctx = contexto(negocio)) => {
  const tipo = tipoDe(negocio);
  return tipo ? tipo.debe(estadoDePrograma(cliente, negocio, ctx), ctx) : { centimos: 0, unidades: 0 };
};

/**
 * ¿Queda algo PAGADO sin gastar en esa tarjeta, en el tipo que sea? Mira lo guardado
 * (`clientes.programa`), sin la tienda: con dinero de alguien dentro no se borra por vieja.
 */
export function debeAlgo(programa, ctx = { ahora: Date.now(), zona: ZONA_POR_DEFECTO }) {
  return CLAVES_TIPOS.some((k) => {
    if (!TIPOS[k].prepago || !programa?.[k]) return false;
    const d = TIPOS[k].debe(programa[k], ctx);
    return d.centimos > 0 || d.unidades > 0;
  });
}

const MAX_REPETIDOS = 8;

/**
 * Aplica una acción de la caja. No guarda nada: devuelve la tarjeta como queda.
 * `idem`: identificador del toque (lo pone la caja). El mismo dos veces no hace nada la
 * segunda: con mala cobertura el navegador reintenta, y aquí hay dinero.
 * @returns {{ok:false, mensaje:string} | {ok:true, repetido?:boolean, cliente:object, mensaje:string,
 *   evento:string|null, tipoEvento:string, movimiento:object|null, movimientos:object[], visita:boolean}}
 *   `movimientos`: las líneas para el libro; `movimiento`: su suma, lo que cambia la tarjeta
 */
export function aplicarPrograma(cliente, negocio, accion, { valor = null, idem = null } = {}, ctx = contexto(negocio)) {
  const tipo = tipoDe(negocio);
  const a = tipo && Object.hasOwn(tipo.acciones, accion) ? tipo.acciones[accion] : null;
  if (!a) return { ok: false, mensaje: "Esa acción no es de esta tarjeta" };
  const vistos = Array.isArray(cliente.programa?._i) ? cliente.programa._i : [];
  if (idem && vistos.includes(idem)) return { ok: true, repetido: true, cliente, mensaje: "Ya estaba apuntado", evento: null, tipoEvento: eventoDe(tipo.clave, accion), movimiento: null, movimientos: [], visita: false };

  const config = configDe(negocio), estado = estadoDePrograma(cliente, negocio, ctx);
  const puede = a.cuando ? a.cuando(estado, config, ctx) : true;
  if (puede !== true) return { ok: false, mensaje: typeof puede === "string" ? puede : "Ahora no se puede" };
  const v = valorValido(resolver(a.entrada, estado, config, ctx), valor);
  if (v === undefined) return { ok: false, mensaje: "Ese importe no vale" };

  const r = a.aplicar(estado, config, v, ctx);
  if (r.ok === false) return r;
  const programa = { ...(cliente.programa || {}), [tipo.clave]: r.estado };
  if (idem) programa._i = [...vistos, idem].slice(-MAX_REPETIDOS);
  const movimientos = [r.movimiento ?? []].flat().filter((m) => Object.hasOwn(CONCEPTOS, m.concepto));
  return {
    ok: true, mensaje: r.mensaje, evento: r.evento || null, tipoEvento: eventoDe(tipo.clave, accion), visita: a.visita === true,
    movimientos, movimiento: sumaDe(movimientos),
    cliente: { ...cliente, programa, programa_v: (cliente.programa_v || 0) + 1 },
  };
}

/** Varias líneas del libro, sumadas en una (con el concepto de la primera). null si no hay. */
export const sumaDe = (movimientos) => (!movimientos.length ? null : movimientos.reduce((a, m) => ({
  ...a, centimos: a.centimos + m.centimos, cobrado: a.cobrado + m.cobrado, unidades: a.unidades + m.unidades,
})));

/** Dos tarjetas del mismo cliente en una: lo de TODOS los tipos que lleven. */
export function fusionarProgramas(viejo, nuevo, negocio, ctx = contexto(negocio)) {
  const a = viejo.programa, b = nuevo.programa;
  if (!a) return b || null;
  const junto = { ...(b || {}) };
  for (const clave of CLAVES_TIPOS) {
    if (!a[clave]) continue;
    const tipo = TIPOS[clave], config = negocio.tipo === clave ? configDe(negocio) : normalizarPrograma(clave, negocio.programas?.[clave]);
    junto[clave] = b?.[clave] ? tipo.fusionar(tipo.alDia(a[clave], config, ctx), tipo.alDia(b[clave], config, ctx), config, ctx) : a[clave];
  }
  return junto;
}
