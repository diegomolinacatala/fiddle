// ============================================================================
// LISTAS LARGAS, DEL SERVIDOR AL NAVEGADOR
// ----------------------------------------------------------------------------
// Clientes, Plantilla y Avisos hacen sus cuentas en el navegador (con la hora de la tienda) y
// para eso les va el historial entero: cuatro meses de La Delicantería son 16 000 movimientos,
// 3 MB de texto en cada visita, casi todo repetido (el serial, «Punto Cafés 2/8», la tienda).
// Peor que bajarlo es leerlo: lo que una página pasa a un componente, React lo recorre valor
// por valor, dos veces en el servidor y otra en el móvil.
//
// `empaquetar` lo deja por columnas en UN texto, con lo repetido una vez: ocho veces menos, y
// React lo ve como un solo valor. `desempaquetar` devuelve la lista tal cual era (hay un test
// que lo comprueba con los datos de verdad de cada pantalla). Funciones puras.
//
// Cada columna es [clave, cómo, …]:
//   "="  todas las filas llevan lo mismo
//   "#"  los distintos y, por fila, cuál le toca (-1: esa fila no tiene la clave)
//   "t"  fechas ISO: la primera, y de cada una lo que le falta para la siguiente
//   "o"  objetos (el `perfil` de un cliente): otra tabla dentro
//   "v"  los valores, sin más
// ============================================================================

const FECHA = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|\+00:00)$/;
const esObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Una columna de fechas (todas ISO, en UTC y con el mismo final), o null si alguna no lo es. */
function fechas(valores) {
  let fin = null, antes = null;
  const saltos = [], decimales = [];
  for (const v of valores) {
    const m = typeof v === "string" ? FECHA.exec(v) : null;
    if (!m || (fin !== null && m[3] !== fin)) return null;
    fin = m[3];
    const dia = new Date(`${m[1]}Z`), s = dia.getTime() / 1000;
    if (dia.getUTCDate() !== Number(m[1].slice(8, 10))) return null; // un 30 de febrero volvería como 2 de marzo
    saltos.push(antes === null ? s : s - antes);
    antes = s;
    decimales.push(m[2] ?? "");
  }
  return ["t", fin, saltos.join(), decimales.join()];
}

function columna(filas, clave) {
  const valores = filas.map((f) => f[clave]);
  const falta = filas.some((f) => f[clave] === undefined); // JSON no sabe de undefined: es no tenerla
  if (!falta && valores.every(esObjeto)) return ["o", tabla(valores)];
  if (falta || valores.every((v) => v === null || typeof v !== "object")) {
    const orden = new Map();
    const cuales = valores.map((v) => {
      if (v === undefined) return -1;
      // Con su marca: si no, alguien que se llamara «null» se quedaría sin nombre.
      const k = typeof v === "object" ? `\u0000${JSON.stringify(v)}` : v;
      if (!orden.has(k)) orden.set(k, { i: orden.size, v });
      return orden.get(k).i;
    });
    if (!falta && orden.size === 1) return ["=", valores[0]];
    if (falta || orden.size <= filas.length / 2) return ["#", [...orden.values()].map((x) => x.v), cuales.join()];
  }
  return fechas(valores) ?? ["v", valores];
}

function tabla(filas) {
  const claves = [...new Set(filas.flatMap((f) => Object.keys(f)))];
  return [filas.length, claves.map((c) => [c, ...columna(filas, c)])];
}

/** @param {object[]} lista  objetos de datos, como los que saldrían de JSON.parse */
export const empaquetar = (lista) => JSON.stringify(tabla(lista));

const numeros = (texto) => (texto === "" ? [] : texto.split(",").map(Number));

function filasDe([n, columnas]) {
  const filas = Array.from({ length: n }, () => ({}));
  for (const [clave, como, a, b, c] of columnas) {
    if (como === "=") for (const f of filas) f[clave] = a;
    else if (como === "v") filas.forEach((f, i) => { f[clave] = a[i]; });
    else if (como === "o") filasDe(a).forEach((o, i) => { filas[i][clave] = o; });
    else if (como === "#") numeros(b).forEach((cual, i) => { if (cual >= 0) filas[i][clave] = a[cual]; });
    else {
      const decimales = c.split(",");
      let s = 0;
      numeros(b).forEach((salto, i) => {
        s += salto;
        filas[i][clave] = `${new Date(s * 1000).toISOString().slice(0, 19)}${decimales[i] ? `.${decimales[i]}` : ""}${a}`;
      });
    }
  }
  return filas;
}

/** La lista que se empaquetó. Una que llega ya abierta (de una API, de la memoria) se queda como está. */
export const desempaquetar = (lista) => (typeof lista === "string" ? filasDe(JSON.parse(lista)) : lista);

const LARGAS = ["clientes", "eventos", "movimientos", "contextos"];
const enLargas = (datos, hacer) => ({ ...datos, ...Object.fromEntries(LARGAS.filter((k) => datos[k]).map((k) => [k, hacer(datos[k])])) });

/** Los datos de una pantalla del dueño, con sus listas largas empaquetadas. */
export const empaquetarDatos = (datos) => enLargas(datos, empaquetar);
/** Y abiertos otra vez, en la pantalla. */
export const abrirDatos = (datos) => enLargas(datos, desempaquetar);
