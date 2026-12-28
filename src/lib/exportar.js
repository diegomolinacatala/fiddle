// ============================================================================
// EXPORTAR CLIENTES A CSV (para Excel, Numbers, Google Sheets o una IA)
// ----------------------------------------------------------------------------
// Excel en español separa las columnas con PUNTO Y COMA: con comas lo mete todo
// en la columna A. Y necesita la marca BOM para leer bien los acentos. Las dos
// cosas juntas abren bien en Excel, Numbers y Google Sheets.
//
// Cabeceras en castellano normal ("Última visita", no "ultima_visita"): esto lo
// abre el dueño de la tienda, no un programador. Función PURA: la ruta le pasa
// clientes y perfiles ya calculados.
// ============================================================================

import { ESTADOS, cadenciaTexto } from "./crm";
import { cartillasDe, totalGuardados } from "./cartillas";
import { conPrograma, tipoDe } from "./tipos/motor";

export const SEPARADOR = ";";
const BOM = "﻿";

// Un número nuestro que puede ser negativo («-1,50»), para que la hoja lo SUME: como texto
// que empieza por «-» llevaría el apóstrofo de abajo. Los importes, con coma y sin puntos
// de millar.
class Cifra {
  constructor(texto) { this.texto = texto; }
}
const importe = (centimos) => (Number.isFinite(centimos) ? new Cifra(`${centimos < 0 ? "-" : ""}${Math.floor(Math.abs(centimos) / 100)},${String(Math.abs(centimos) % 100).padStart(2, "0")}`) : "");
const entero = (n) => (Number.isFinite(n) ? new Cifra(String(n)) : "");

// Comillas dobladas y, si empieza por un signo de fórmula, un apóstrofo delante
// (Excel ejecutaría =... al abrir el fichero).
export function celda(v) {
  if (v instanceof Cifra) return v.texto;
  const s = v === null || v === undefined ? "" : String(v);
  const seguro = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\r\n]/.test(seguro) || seguro !== s ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

const fecha = (iso) => (iso || "").slice(0, 10);

/** Lo que lleva cada uno en un tipo nuevo (lib/tipos): cómo va, su saldo y los usos que le quedan. */
function columnasDePrograma(negocio, filas) {
  return [
    ["Cómo va", (c, p) => p.frase || ""],
    ...(tipoDe(negocio).dinero ? [["Saldo (€)", (c, p) => importe(p.debe?.centimos)]] : []),
    // Con más de una en alguien: en un carné de socio la unidad es estar al corriente, no algo que se
    // gaste, y al lado de «le quedan 2 de 2» un 1 confundiría.
    ...(filas.some(({ perfil }) => perfil.debe?.unidades > 1) ? [["Le quedan", (c, p) => p.debe?.unidades ?? 0]] : []),
  ];
}

/** Columnas para esta tienda: con dos cartillas, una de sellos por cartilla, con su nombre. */
function columnas(negocio, filas) {
  const esPrograma = conPrograma(negocio);
  const esCupon = negocio.tipo === "descuento";
  const sellos = esCupon
    ? [["Cupón", (c) => ((c.premios || 0) > 0 ? "usado" : "sin usar")]]
    : cartillasDe({}, negocio).map((k) => [
        negocio.cartillas ? `Puntos ${k.nombre.toLowerCase()} (de ${k.meta})` : `Puntos (de ${k.meta})`,
        (c) => c[k.clave] || 0,
      ]);
  return [
    ["Código", (c) => c.codigo],
    ["Nombre", (c) => c.nombre || ""],
    ["Estado", (c, p) => ESTADOS[p.estado]?.label || p.estado],
    ["Visitas", (c, p) => p.visitas],
    ...(esPrograma ? columnasDePrograma(negocio, filas) : sellos),
    ...(esCupon || esPrograma ? [] : [
      ["Premios guardados", (c) => totalGuardados(c)],
      ["Premios canjeados", (c) => c.premios || 0],
    ]),
    ["Alta", (c) => fecha(c.creado)],
    ["Última visita", (c) => fecha(c.ultima_visita)],
    ["Días sin venir", (c, p) => (p.diasSinVenir === null ? "" : Math.floor(p.diasSinVenir))],
    ["Frecuencia", (c, p) => (p.cadencia ? cadenciaTexto(p.cadencia) : "")],
    ["Llegó por", (c) => ({ tap: "QR / NFC", manager: "Mostrador", amigo: "Un amigo" })[c.origen] || ""],
    ["Tarjeta en el móvil", (c, p) => (p.contactable ? "Sí" : "No")],
    ["Recibe promos", (c) => (c.promos_no ? "No" : "Sí")],
    ["Nota", (c) => c.nota || ""],
  ];
}

/**
 * @param {{cliente:object, perfil:object}[]} filas
 * @param {object} negocio
 * @returns {string} el fichero entero, BOM incluido
 */
export function csvClientes(filas, negocio) {
  const cols = columnas(negocio, filas);
  const lineas = [
    cols.map(([titulo]) => celda(titulo)).join(SEPARADOR),
    ...filas.map(({ cliente, perfil }) => cols.map(([, saca]) => celda(saca(cliente, perfil))).join(SEPARADOR)),
  ];
  return BOM + lineas.join("\r\n") + "\r\n";
}

// Cómo se lee en la hoja quién hizo cada cosa.
export const QUIEN = { caja: "Caja", manager: "Dueño", admin: "Fiddle", cliente: "El cliente", tap: "El cliente", apple: "El cliente" };

// Y qué fue cada movimiento (las clases de lib/actividad.js).
export const QUE = {
  sello: "Punto", correccion: "Punto quitado", premio: "Premio entregado",
  guardado: "Premio guardado", visita: "Visita", alta: "Tarjeta nueva",
};

/**
 * La actividad de un día o de varios (`actividadDelRango`), para cuadrarla con
 * los tickets. Una fila por movimiento, con su día. Sin nombres a propósito: para cuadrar basta el código
 * y la hora, y esta hoja se pasa al gestor o al contable.
 *
 * Con `cuentas` (cuentasQueSalen de lib/actividad.js, los tipos nuevos) lleva además lo
 * que se cobró y lo que cambió el saldo. Lo deshecho sale con su anulación al lado: cada
 * columna sumada da lo mismo que la pantalla.
 *
 * @param {{fecha:string, filas:object[], codigoDe:(serial:string)=>string, negocio:object}} datos
 */
export function csvActividad({ fecha, filas, codigoDe, negocio, quienDe = (f) => QUIEN[f.actor] || "", cuentas = [] }) {
  // Una tienda de un tipo nuevo puede guardar aún sus cartillas de antes: aquí no pintan nada.
  const nombres = negocio.cartillas && !conPrograma(negocio) ? cartillasDe({}, negocio).map((k) => k.nombre) : null;
  const sale = (clave) => cuentas.some((c) => c.clave === clave);
  const cols = [
    ["Fecha", (f) => f.fecha || fecha],
    ["Hora", (f) => f.hora],
    ["Código", (f) => codigoDe(f.serial)],
    ["Qué", (f) => f.que || QUE[f.clase] || f.tipo],
    ...(nombres ? [["Cartilla", (f) => (f.cartilla === null ? "" : nombres[f.cartilla] || "")]] : []),
    ["Detalle", (f) => f.mensaje],
    ...(sale("cobrado") ? [["Cobrado (€)", (f) => importe(f.cobrado)]] : []),
    ...(sale("sumado") || sale("gastado") ? [["Cambio en su saldo (€)", (f) => importe(f.centimos)]] : []),
    ...(sale("usos") ? [["Usos", (f) => entero(f.unidades)]] : []),
    ["Quién", (f) => quienDe(f)],
    ["Fuera de horario", (f) => (f.fueraDeHorario ? "Sí" : "")],
  ];
  const lineas = [
    cols.map(([titulo]) => celda(titulo)).join(SEPARADOR),
    ...filas.map((f) => cols.map(([, saca]) => celda(saca(f))).join(SEPARADOR)),
  ];
  return BOM + lineas.join("\r\n") + "\r\n";
}

/**
 * El registro de la plantilla (lib/plantilla.js, `movimientosDePlantilla`): una
 * fila por movimiento con quién lo hizo. Sin nombres de clientes, como la hoja
 * de Actividad: para cuadrar y para mirar a quién le toca cada franja.
 *
 * @param {{filas:object[], codigoDe:(serial:string)=>string}} datos
 */
export function csvRegistro({ filas, codigoDe }) {
  const cols = [
    ["Fecha", (f) => f.fecha],
    ["Hora", (f) => f.hora],
    ["Código", (f) => codigoDe(f.serial)],
    ["Qué", (f) => f.que || QUE[f.clase] || f.clase],
    ["Detalle", (f) => f.mensaje],
    ["Quién", (f) => f.quien],
    ["Fuera de horario", (f) => (f.fueraDeHorario ? "Sí" : "")],
  ];
  const lineas = [
    cols.map(([titulo]) => celda(titulo)).join(SEPARADOR),
    ...filas.map((f) => cols.map(([, saca]) => celda(saca(f))).join(SEPARADOR)),
  ];
  return BOM + lineas.join("\r\n") + "\r\n";
}
