import { ZONA_POR_DEFECTO } from "../horario";

// ============================================================================
// ¿QUÉ TIPO DE TARJETA LLEVA ESTA TIENDA?
// ----------------------------------------------------------------------------
// Solo la pregunta, sin el código de los tipos. Aparte de motor.js porque casi todo lo que
// dibuja o suma una tarjeta la hace, y el motor trae los nueve tipos enteros (32 KB ya
// comprimidos): por preguntar `conPrograma` se los bajaba también la caja de una tienda de
// puntos. Quien solo pregunte, que importe de aquí; motor.js exporta lo mismo para el resto.
// ============================================================================

// A mano y no sacadas de indice.js, que es lo que pesa. Un test las compara con TIPOS.
export const CLAVES_TIPOS = ["puntos", "cashback", "saldo", "niveles", "regalo", "bono", "socio", "racha", "coleccion"];

/** ¿Lleva la tienda uno de los tipos de lib/tipos? No, si es de las de siempre (puntos o cupón). */
export const conPrograma = (negocio) => CLAVES_TIPOS.includes(String(negocio?.tipo));

/** ¿Es un `tipo` que se puede guardar en una tienda? */
export const esTipo = (clave) => clave === "sellos" || clave === "descuento" || CLAVES_TIPOS.includes(String(clave));

/** El momento y la hora de la tienda: lo que necesita cualquier cuenta de un tipo. */
export const contexto = (negocio, ahora = Date.now()) => ({ ahora, zona: negocio?.horario?.zona || negocio?.zona || ZONA_POR_DEFECTO });
