// ============================================================================
// LOS TIPOS DE TARJETA — el contrato
// ----------------------------------------------------------------------------
// La cartilla de puntos de siempre (`sellos`) y el cupón (`descuento`) tienen su código
// de siempre. Todo lo demás (puntos por euro, saldo, niveles, bonos…) es un FICHERO por
// tipo en esta carpeta, con la misma forma. Lo que hay alrededor (la caja, el pase de
// Apple y de Google, la tarjeta web, el editor del dueño, el CRM, los avisos) no sabe
// qué tipos existen: pregunta al tipo de la tienda (indice.js y motor.js).
//
// AÑADIR UN TIPO = un fichero con este contrato y su línea en indice.js.
//
// UN TIPO:
//   clave, nombre, lema        "cashback", "Cashback", una frase para el dueño que elige
//   icono                      de app/Icono.js
//   dinero                     ¿guarda dinero del cliente? (movimientos en su tabla)
//   prepago                    ¿el cliente lo ha PAGADO por adelantado? (no se borra por vieja)
//   suelta                     cada tarjeta es una cosa, como un billete (tarjeta regalo): dos en
//                              el mismo iPhone no se juntan, y volver a escanear da otra
//   idealPara                  ["Cafeterías", …] para el que elige
//   diseno                     el diseño a pantalla completa de partida (id de lib/poster/disenos)
//   sectores                   { hosteleria:{…}, belleza:{…}, comercio:{…} }: lo que cambia de
//                              `partida` en cada tipo de tienda (solo las claves distintas)
//   partida                    la config con la que nace: lo que mejor funciona, sin preguntar
//   normalizar(entrada)        config completa y válida a partir de cualquier cosa. Nunca lanza.
//   ajustes                    lo que el dueño puede cambiar, descrito (ver AJUSTES abajo)
//   frase(config)              cómo funciona, en una o dos frases para el cliente
//
//   inicial(config, ctx)               el estado de una tarjeta recién sacada
//   alDia(estado, config, ctx)         el mismo estado con lo que haya pasado solo (caducó,
//                                      empezó otro mes). Idempotente. El motor lo llama SIEMPRE antes.
//   acciones                           lo que hace la caja (ver ACCIONES)
//   fusionar(viejo, nuevo, config, ctx) dos tarjetas del mismo cliente en una (lib/unaTarjeta.js)
//
//   campos(estado, config, ctx)        los textos del pase (ver CAMPOS)
//   vista(estado, config, ctx)         lo que dibuja la tarjeta a pantalla completa (ver VISTA)
//   detalle(estado, config, ctx)       [{titulo, filas:[{titulo, valor?, detalle?, hecho?, progreso?}]}]
//                                      para la tarjeta web y la ficha de la caja
//   debe(estado, ctx)                  { centimos, unidades }: lo que la tienda le debe a esa tarjeta
//                                      (saldo, usos por gastar; en socio, unidades:1 si está al
//                                      corriente). Solo con el estado: sin config
//   crm(estado, config, ctx)           {listo, cerca, frase}: ¿tiene algo por recoger?, ¿le falta poco?
//   cifras(estados, config, ctx, movimientos)  [{titulo, valor, detalle?}] para el dueño
//   ejemplos(config, ctx)              [{nombre, estado}]: el primero, el que mejor luce
//
// ctx = { ahora: ms, zona: "Europe/Madrid" }. TODO es puro: sin reloj, sin azar, sin
// red. La caja aplica la misma acción en el navegador y en el servidor.
//
// EL ESTADO es JSON pequeño: enteros (el dinero, SIEMPRE en céntimos), días
// "AAAA-MM-DD", ids cortos de una lista de la config ("oro", "espresso") y nada más. Nunca un nombre ni un dato del cliente. Vive en
// `clientes.programa[<clave>]`: cambiar de tipo no borra lo del otro.
//
// ACCIONES: { <clave>: {
//   titulo, icono              texto, o función (estado, config, ctx) => texto
//   papel                      "principal" (lo de cada visita), "premio" (dar algo ganado),
//                              "secundaria" o "correccion" (pequeña, para arreglar un error)
//   entrada                    null, o qué hay que teclear (también función (estado, config, ctx)):
//       { tipo:"euros", etiqueta, rapidos:[céntimos], min, max, grupo }  céntimos
//       { tipo:"cantidad", etiqueta, min, max, inicial }                 unidades
//       { tipo:"opcion", etiqueta, opciones:[{valor, titulo, detalle, listo}] }
//     Con el mismo `grupo`, varias acciones comparten UNA casilla de importe y sale un
//     botón por acción (cashback: «Sumar» y «Usar su saldo»).
//   visita                     ¿cuenta como visita del cliente?
//   soloDueno(config)          true si solo puede el dueño (recargas, según la tienda)
//   pin(estado, config, valor, ctx)   true si hay que pedir el PIN de la tarjeta (prepago)
//   cuando(estado, config, ctx)       true, false (no sale) o un texto (sale apagada y dice por qué)
//   previa(estado, config, valor, ctx) lo que va a pasar, antes de tocar: «Suma 18 puntos»
//   aplicar(estado, config, valor, ctx) => { estado, mensaje, evento, movimiento? }
//                              o { ok:false, mensaje }. No confía en `cuando`: vuelve a mirar.
//       mensaje     lo que ve quien atiende: qué ha pasado y qué tiene que hacer
//       evento      la línea del historial
//       movimiento  { concepto, centimos, cobrado, unidades }  solo si hay dinero o bonos, o una
//                   lista (usar cashback gasta saldo Y da más: en una sola línea no se sabría cuánto):
//                   centimos = lo que cambia el saldo; cobrado = lo que entra en caja
// } }
//
// CAMPOS: los pone Wallet encima del dibujo, con SU letra. Cortos: en el póster caben
// unas 9 letras en la cabecera, 14 en cada principal y 34 en el pie.
//   { cabecera:{label, value}, principales:[1 o 2 {key, label, value, changeMessage?}],
//     pie:{label, value}, reverso:[{key, label, value}] }
//   Suena en el teléfono el campo que YA ESTABA y cambia de valor, si lleva `changeMessage`
//   ("%@" es el valor nuevo). Las claves, siempre las mismas y sin repetir en el pase.
//   Reservadas: aviso, cabecera, como, premios, codigo, datos, privacidad, contacto-*, pin.
//
// VISTA: lo mismo para todos los tipos, así un diseño vale para varios. Lo que un tipo no
// tiene va a null (y el diseño que lo necesita no se le ofrece):
//   etiqueta   "TU SALDO"                      (≤ 16 letras)
//   titular    "12,50"  unidad "€"             la cifra grande (≤ 7 letras) y su unidad
//   detalle    "5 % de cada compra vuelve"     (≤ 40 letras)
//   progreso   0 a 1 hacia lo siguiente, o null
//   meta       { nombre:"Café gratis", falta:"Te faltan 18" } o null
//   marcas     [{ parte:0..1, nombre, hecho }] hitos del camino (≤ 5) o null
//   piezas     { llenas, total, dibujos, nombres, hechas } lo que se cuenta (≤ 24) o null. dibujos
//              y nombres: una lista por pieza, o null. hechas: los índices conseguidos cuando no
//              van en orden (una colección), o null (las primeras `llenas`)
//   nivel      { indice, total, nombre, nombres:[…] } o null
//   estado     "nueva" | "activa" | "premio" | "gastada" | "caducada"
//   ocasion    "cumple" | "navidad" | "gracias" | "sorpresa" | null  (tarjeta regalo)
//
// AJUSTES: [{ clave, titulo, tipo, grupo, ayuda?, si?(config) … }], en el orden en que salen.
//   tipo: "numero" {min, max, paso, sufijo} · "euros" {min, max} (céntimos) · "porcentaje"
//   {min, max, paso} · "texto" {max} · "interruptor" · "opciones" {opciones:[{valor, titulo}]}
//   · "marca" (un dibujo de MARCAS) · "lista" {min, max, campos:[ajustes], nuevo, uno}
//   `si`: solo sale si se cumple. Pocos y claros: lo demás lo decide fiddle.
// ============================================================================

import { fechaLocal, sumarDias } from "../horario";

// ------------------------------------------------------------------ dinero
/** 1250 -> "12,50 €"; 1200 -> "12 €". Con `siempre`, los céntimos aunque sean 00. */
export function euros(centimos, { siempre = false } = {}) {
  return `${cifraEuros(centimos, { siempre })} €`;
}
/** Sin el símbolo: 1250 -> "12,50". */
export function cifraEuros(centimos, { siempre = false } = {}) {
  const c = Math.round(Number(centimos) || 0);
  const abs = Math.abs(c), enteros = Math.floor(abs / 100), resto = abs % 100;
  const miles = String(enteros).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${c < 0 ? "-" : ""}${miles}${resto || siempre ? `,${String(resto).padStart(2, "0")}` : ""}`;
}
/** Lo que se teclea ("12,5", "12.50", "12") a céntimos, o null si no es un importe. */
export function aCentimos(texto) {
  const t = String(texto ?? "").trim().replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{0,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
/** Un tanto por ciento de unos céntimos, redondeado a favor del cliente solo desde medio céntimo. */
export const porcentajeDe = (centimos, pct) => Math.round((centimos * pct) / 100);

// ------------------------------------------------------------------ números y textos
/** Entero entre min y max; lo que no sea un número, `def`. */
export function entero(v, def, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const x = Math.round(Number(v));
  return v === null || v === "" || !Number.isFinite(x) ? def : Math.max(min, Math.min(max, x));
}
/** Número con decimales (como mucho 2) entre min y max. */
export function decimal(v, def, min = 0, max = 1e6) {
  const x = Math.round(Number(v) * 100) / 100;
  return v === null || v === "" || !Number.isFinite(x) ? def : Math.max(min, Math.min(max, x));
}
export const cadena = (v, def, max = 40) => (typeof v === "string" && v.trim() ? v.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : def);
export const uno = (v, valores, def) => (valores.includes(v) ? v : def);
export const plural = (n, singular, plural_) => `${miles(n)} ${n === 1 ? singular : plural_}`;
/** 12500 -> "12.500" */
export const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const numero = (n) => String(n).replace(".", ",");

// ------------------------------------------------------------------ para listas con nombres
/** Recorta con puntos suspensivos: los campos de Wallet son cortos y los nombres los pone el dueño. */
export const corto = (t, max) => (t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`);
/** El primer texto que quepa; si no cabe ninguno, el último recortado. */
export const queQuepa = (max, ...textos) => textos.find((t) => t.length <= max) ?? corto(textos.at(-1), max);
/**
 * A cada cosa de una lista, un `id` que no cambia al renombrarla ni al moverla de sitio. Sale
 * del nombre y no del puesto: si alguien borra «Chai» y pone otra cosa en su hueco, lo del
 * chai no pasa a ser de la nueva.
 */
export function conIds(lista) {
  const usados = new Set();
  return lista.map((x) => {
    const base = typeof x.id === "string" && /^[a-z0-9-]{1,24}$/.test(x.id) ? x.id : x.nombre.normalize("NFD").toLowerCase().replace(/[^a-z0-9 ]/g, "").trim().replace(/ +/g, "-").slice(0, 20) || "otro";
    let id = base;
    for (let n = 2; usados.has(id); n++) id = `${base.slice(0, 20)}-${n}`;
    usados.add(id);
    return { ...x, id };
  });
}

// ------------------------------------------------------------------ fechas
const DIA = /^\d{4}-\d{2}-\d{2}$/;
export const esDia = (v) => typeof v === "string" && DIA.test(v);
/** El día de hoy en la tienda, "AAAA-MM-DD". */
export const hoyDe = (ctx) => fechaLocal(ctx.ahora, ctx.zona);
export { sumarDias };
/** Suma meses de calendario: 31-ene + 1 = 28-feb. */
export function sumarMeses(dia, n) {
  const [a, m, d] = dia.split("-").map(Number);
  const total = a * 12 + (m - 1) + n, ano = Math.floor(total / 12), mes = total % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}
/** Días de `a` a `b` (negativo si b es antes). */
export const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
/** El lunes de la semana de ese día. */
export const lunesDe = (dia) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2027-03-05" -> "5 mar"; con `ano`, "5 mar 2027". */
export function fechaCorta(dia, { ano = false } = {}) {
  if (!esDia(dia)) return "";
  const [a, m, d] = dia.split("-").map(Number);
  return `${d} ${MESES[m - 1]}${ano ? ` ${a}` : ""}`;
}

// ------------------------------------------------------------------ respuestas
export const no = (mensaje) => ({ ok: false, mensaje });
/** El movimiento de dinero o de bonos de una acción, con lo que falte a 0. */
export const movimiento = (concepto, { centimos = 0, cobrado = 0, unidades = 0 } = {}) => ({ concepto, centimos, cobrado, unidades });
/** Los conceptos que se escriben en `movimientos`, y cómo se leen. */
export const CONCEPTOS = {
  recarga: "Recarga", pago: "Pago con saldo", cashback: "Cashback", regalo: "Saldo de regalo", carga: "Tarjeta regalo cargada",
  bono: "Bono vendido", uso: "Uso de un bono", cuota: "Cuota cobrada", caducidad: "Caducado", ajuste: "Corrección", anulacion: "Anulación", fusion: "Pasado a su tarjeta nueva",
};
