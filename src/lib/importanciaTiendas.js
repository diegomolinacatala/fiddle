// ============================================================================
// QUÉ TIENDAS IMPORTAN — la lista de /admin, ordenada y filtrada
// ----------------------------------------------------------------------------
// Con pocas tiendas se ven todas; con muchas (el alta sola de /alta mete gratis
// a cualquiera) hace falta encontrar las que de verdad usan fiddle. Aquí, puro y
// sin imports del servidor: el resumen de cada tienda (sale de sus clientes, que
// el admin ya lee para contarlos) y cómo se ordena y se filtra en la pantalla.
//
// «Importancia» no es una verdad, es un orden aproximado y explicable:
//   - lo que más pesa es la gente que VIENE (clientes con visita en 30 días),
//   - luego la que llega (tarjetas nuevas en 30 días) y la que la lleva en el móvil,
//   - una en Básico o Pro suma (sin plan elegido es Pro, ver lib/planes.js), y una sin nadie en dos semanas pierde la mitad.
// Cambiar los pesos no rompe nada: solo mueve el orden.
// ============================================================================

const DIA = 86400000;

export const PESOS = { activo: 3, nuevo: 2, enMovil: 0.5, pago: 10 };
// Sin ninguna visita en estos días, la tienda se está apagando: media importancia.
export const DIAS_PARADA = 14;

/**
 * Lo que la lista enseña de una tienda, a partir de sus clientes vigentes
 * (`listClientes`: sin fusionadas ni borradas). Solo cuentas y fechas, nunca nombres.
 */
export function resumenDeTienda(clientes, ahora = Date.now()) {
  const hace30 = ahora - 30 * DIA;
  const ms = (iso) => (iso ? Date.parse(iso) : NaN);
  let activos30 = 0, nuevos30 = 0, enMovil = 0, ultimaVisita = null;
  for (const c of clientes) {
    const visita = ms(c.ultima_visita);
    if (visita >= hace30) activos30++;
    if (ms(c.creado) >= hace30) nuevos30++;
    if (c.instalado && !c.desinstalado) enMovil++;
    if (c.ultima_visita && (!ultimaVisita || c.ultima_visita > ultimaVisita)) ultimaVisita = c.ultima_visita;
  }
  return { tarjetas: clientes.length, activos30, nuevos30, enMovil, ultimaVisita };
}

/** Días desde la última visita de cualquier cliente; null si nadie ha venido nunca. */
export function diasSinVisitas(n, ahora = Date.now()) {
  return n.ultimaVisita ? Math.max(0, (ahora - Date.parse(n.ultimaVisita)) / DIA) : null;
}

export const dePago = (n) => Boolean(n.planBase) && n.planBase !== "gratis";

/** Un número para ordenar: más alto, más importante (ver la cabecera). */
export function importancia(n, ahora = Date.now()) {
  const base = PESOS.activo * (n.activos30 || 0) + PESOS.nuevo * (n.nuevos30 || 0)
    + PESOS.enMovil * (n.enMovil || 0) + (dePago(n) ? PESOS.pago : 0);
  const dias = diasSinVisitas(n, ahora);
  return dias === null || dias > DIAS_PARADA ? base / 2 : base;
}

// Cada orden, de más a menos (el nombre, de la A a la Z). Empata por nombre.
const fecha = (iso) => (iso ? Date.parse(iso) : -Infinity);
export const ORDENES = [
  ["importancia", "Importancia", (a, b, ahora) => importancia(b, ahora) - importancia(a, ahora)],
  ["reciente", "Última visita", (a, b) => fecha(b.ultimaVisita) - fecha(a.ultimaVisita)],
  ["activos", "Clientes activos", (a, b) => (b.activos30 || 0) - (a.activos30 || 0)],
  ["tarjetas", "Tarjetas", (a, b) => (b.tarjetas ?? b.clientes ?? 0) - (a.tarjetas ?? a.clientes ?? 0)],
  ["nuevas", "Más nuevas", (a, b) => fecha(b.creado) - fecha(a.creado)],
  ["nombre", "Nombre", () => 0],
];

// Filtros: un grupo de pastillas, una elegida. `todas` no filtra.
export const FILTROS = [
  ["todas", "Todas", () => true],
  ["activas", "Con visitas esta semana", (n, ahora) => { const d = diasSinVisitas(n, ahora); return d !== null && d <= 7; }],
  ["paradas", "Paradas", (n, ahora) => { const d = diasSinVisitas(n, ahora); return d === null || d > DIAS_PARADA; }],
  ["pago", "Básico o Pro", dePago],
  ["gratis", "Gratis", (n) => !dePago(n)],
];

const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** La lista que se pinta: buscar (nombre o slug), filtrar y ordenar. No cambia la de entrada. */
export function ordenarTiendas(tiendas, { orden = "importancia", filtro = "todas", buscar = "" } = {}, ahora = Date.now()) {
  const cmp = (ORDENES.find(([k]) => k === orden) || ORDENES[0])[2];
  const pasa = (FILTROS.find(([k]) => k === filtro) || FILTROS[0])[2];
  const q = sinAcentos(buscar.trim());
  return tiendas
    .filter((n) => !q || sinAcentos(n.nombre).includes(q) || n.slug.includes(q))
    .filter((n) => pasa(n, ahora))
    .sort((a, b) => cmp(a, b, ahora) || a.nombre.localeCompare(b.nombre, "es"));
}
