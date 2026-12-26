import { fechaLocal } from "./horario";
import { VISITAS_DE_TIPOS } from "./tipos/motor";

// ============================================================================
// EL GRUPO DE COMPARACIÓN (holdout)
// ----------------------------------------------------------------------------
// «Volvieron 12 de 40» no dice si volvieron POR el aviso: muchos habrían venido
// igual. Para saberlo, en cada envío se deja a una parte, al azar, SIN el aviso
// («No lo recibieron») y luego se comparan sus visitas con las de quien sí lo
// recibió. La diferencia es lo que trajo el aviso.
//
// Solo si el admin lo enciende para la tienda (`config.comparacion`, en
// /admin/<slug>): Víctor se lo explica antes en persona al dueño. Apagado, el
// envío es exactamente el de siempre y la pantalla no dice nada de esto.
//
// - A quién se aparta se elige en CADA envío, independiente de los demás.
// - Solo en envíos de `MINIMO_ENVIO` personas o más (19-12-2026, lo pidió Víctor):
//   con menos, lo que se mide es puro azar y solo se pierde un cliente. Un envío
//   pequeño sale a todos y no entra en las cuentas (`excluidos` null): si entrara
//   solo con su lado «Recibieron», sesgaría lo sumado.
// - Lo apartado se guarda en `campanas.excluidos` (null = sin comparación).
// - Sin la comparación, Enviados enseña otra cosa más sencilla (`vueltaDeTienda`):
//   cuántos de los que lo recibieron volvieron en 48 h, con su (?) que explica
//   que eso no demuestra nada y que pueden pedirnos probar la comparación.
// - La promo para todos NO tiene grupo de comparación: va en el pase de todos a
//   la vez (no se puede dejar a nadie sin ella), solo cambia quién oye el aviso.
// - Al apartado también se le reserva la pausa (reservarPromociones), como a quien
//   lo recibe: así ninguno de los dos grupos recibe otro aviso justo después y
//   la comparación es justa. Y para la regla cuenta como «ya se le dijo»
//   (enviosDe → porRegla): si no, la siguiente pasada del reloj se lo mandaría.
// - Una visita es un DÍA (hora de la tienda) con algún punto sumado (`sellar…`).
// ============================================================================

export const PORCENTAJES = [10, 20, 30, 50];
export const PORCENTAJE_POR_DEFECTO = 20;
/** Por debajo de esto en «No lo recibieron», la diferencia no es de fiar. */
export const MINIMO_FIABLE = 30;
/** Los días tras el envío que se miran. */
export const VENTANAS = [7, 30];
/** Con menos personas en el envío no se aparta a nadie. */
export const MINIMO_ENVIO = 10;
/** Sin comparación: las horas tras el envío en las que «volvió». */
export const HORAS_VUELTA = 48;

const DIA = 86400000;
// Los envíos de una regla automática van con `grupo = "auto:<regla>"` (GRUPO_AUTO en
// lib/automatizaciones.js). Aquí a mano: el admin importa esto en el navegador.
const esAutomatico = (grupo) => typeof grupo === "string" && grupo.startsWith("auto:");

/** La config tal cual se guarda, o null si no vale. */
export function normalizarComparacion(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const porcentaje = PORCENTAJES.includes(v.porcentaje) ? v.porcentaje : PORCENTAJE_POR_DEFECTO;
  return { activo: v.activo === true, porcentaje };
}

/** ¿Lleva grupo de comparación esta tienda? Lo único que mira la pantalla. */
export const conComparacion = (negocio) => negocio?.comparacion?.activo === true;

/**
 * Lo que hace el envío: con la comparación encendida y al menos `MINIMO_ENVIO`
 * personas, aparta su parte; si no, todos lo reciben y `apartados` es null (ese
 * envío no compara).
 * @returns {{reciben:string[], apartados:string[]|null}}
 */
export function repartirEnvio(negocio, seriales, opciones) {
  if (!conComparacion(negocio) || seriales.length < MINIMO_ENVIO) return { reciben: seriales, apartados: null };
  return apartar(seriales, negocio.comparacion.porcentaje, opciones);
}

/**
 * Reparte al azar los de un envío: a quién se manda y a quién se aparta.
 * Cuántos se apartan: `porcentaje` % redondeado AL AZAR (con 13 y un 20 %, 2,6:
 * tres el 60 % de las veces y dos el resto). Así, sumando envíos, sale justo el
 * porcentaje; con un redondeo fijo, siempre por un lado.
 * @returns {{reciben:string[], apartados:string[]}}
 */
export function apartar(seriales, porcentaje, { azar = Math.random } = {}) {
  const lista = [...seriales];
  const exacto = (lista.length * porcentaje) / 100;
  const n = Math.floor(exacto) + (azar() < exacto - Math.floor(exacto) ? 1 : 0);
  // Fisher-Yates: los n primeros quedan apartados.
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  const apartados = new Set(lista.slice(0, n));
  return { reciben: seriales.filter((s) => !apartados.has(s)), apartados: seriales.filter((s) => apartados.has(s)) };
}

const DE_TIPOS = new Set(VISITAS_DE_TIPOS);
/** Un punto sumado o, en los tipos nuevos (lib/tipos), una acción que cuenta como visita. */
const esVisita = (tipo) => typeof tipo === "string" && (tipo.startsWith("sellar") || DE_TIPOS.has(tipo));

/** serial -> instantes de sus puntos sumados, en orden. */
function puntosPorTarjeta(eventos) {
  const m = new Map();
  for (const e of eventos || []) {
    if (!esVisita(e.tipo)) continue;
    const t = Date.parse(e.ts);
    if (!t) continue;
    if (!m.has(e.serial)) m.set(e.serial, []);
    m.get(e.serial).push(t);
  }
  return m;
}

/** Días distintos (hora de la tienda) con algún punto en (desde, hasta]. */
function diasDeVisita(instantes, desde, hasta, zona) {
  const dias = new Set();
  for (const t of instantes || []) if (t > desde && t <= hasta) dias.add(fechaLocal(t, zona));
  return dias.size;
}

function lado(personas) {
  const n = personas.length;
  const vinieron = personas.filter((v) => v > 0).length;
  const visitas = personas.reduce((a, v) => a + v, 0);
  return { n, vinieron, tasa: n ? vinieron / n : 0, visitas, porPersona: n ? visitas / n : 0 };
}

/**
 * Compara los dos grupos de uno o varios envíos (los de una regla automática se
 * suman: cada envío cuenta aparte, aunque la misma persona salga en dos).
 *
 * Para cada ventana (7 y 30 días) entran solo los envíos con la ventana ya
 * cumplida y con el historial cubriéndola entera (`historialDesde`); el resto
 * espera (`listaEl`). Solo cuentan las tarjetas que siguen siendo clientes
 * (`vigentes`: ni borradas ni fusionadas), en los dos grupos igual.
 *
 * @param {object[]} envios filas de `campanas` con `excluidos` (no null)
 * @param {object[]} eventos historial de la tienda
 * @returns {{ventanas: object[]}}
 */
export function compararEnvios(envios, eventos, { zona, vigentes = null, ahora = Date.now(), historialDesde = 0 } = {}) {
  const puntos = puntosPorTarjeta(eventos);
  const sigue = (s) => !vigentes || vigentes.has(s);
  const ventanas = VENTANAS.map((dias) => {
    const reciben = [];
    const apartados = [];
    let envCompletos = 0;
    let listaEl = null;
    for (const c of envios) {
      const t = Date.parse(c.creado);
      if (!t || !Array.isArray(c.excluidos) || t < historialDesde) continue;
      const fin = t + dias * DIA;
      if (fin > ahora) {
        listaEl = listaEl == null ? fin : Math.min(listaEl, fin);
        continue;
      }
      envCompletos++;
      for (const s of c.seriales || []) if (sigue(s)) reciben.push(diasDeVisita(puntos.get(s), t, fin, zona));
      for (const s of c.excluidos) if (sigue(s)) apartados.push(diasDeVisita(puntos.get(s), t, fin, zona));
    }
    const r = lado(reciben);
    const a = lado(apartados);
    const puntosDif = r.tasa - a.tasa;
    // ¿La diferencia de «vinieron» es más de lo que da el azar? (dos proporciones, ~95 %)
    const p = r.n + a.n ? (r.vinieron + a.vinieron) / (r.n + a.n) : 0;
    const error = r.n && a.n ? Math.sqrt(p * (1 - p) * (1 / r.n + 1 / a.n)) : 0;
    const pocos = a.n < MINIMO_FIABLE;
    return {
      dias,
      envios: envCompletos,
      listaEl: envCompletos ? null : listaEl && new Date(listaEl).toISOString(),
      reciben: r,
      apartados: a,
      diferencia: {
        tasa: puntosDif,
        porPersona: r.porPersona - a.porPersona,
        // Visitas que trajo el aviso: lo que vino de más cada uno, por todos los que lo recibieron.
        extra: Math.round((r.porPersona - a.porPersona) * r.n),
      },
      pocos,
      clara: !pocos && r.n >= MINIMO_FIABLE && error > 0 && Math.abs(puntosDif) / error >= 1.96,
    };
  });
  return { ventanas };
}

/**
 * Lo que pinta Avisos → Enviados con la comparación encendida: las reglas
 * automáticas sumando todos sus envíos con comparación, y cada envío a mano
 * aparte. Solo cuentas, ningún serial: va al navegador.
 */
export function comparacionDeTienda(campanas, eventos, { etiqueta, ...opciones }) {
  const conGrupo = (campanas || []).filter((c) => Array.isArray(c.excluidos));
  return filasPorAviso(conGrupo, etiqueta, (lista) => compararEnvios(lista, eventos, opciones));
}

/**
 * Las filas de Enviados (con o sin comparación): cada regla automática suma todos
 * sus envíos; lo de a mano, cada uno aparte, hasta `maxSueltos` (los más nuevos).
 * `campanas` va de la más nueva a la más vieja, como la da listCampanas.
 */
function filasPorAviso(campanas, etiqueta, cuentas, { maxSueltos = Infinity } = {}) {
  const porRegla = new Map();
  const sueltos = [];
  for (const c of campanas) {
    if (esAutomatico(c.grupo)) porRegla.set(c.grupo, [...(porRegla.get(c.grupo) || []), c]);
    else if (sueltos.length < maxSueltos) sueltos.push(c);
  }
  const fila = (clave, lista, extra) => ({
    clave,
    etiqueta: etiqueta(lista[0].grupo),
    desde: lista.at(-1).creado,
    hasta: lista[0].creado,
    ...extra,
    ...cuentas(lista),
  });
  return [
    ...[...porRegla].map(([grupo, lista]) => fila(grupo, lista, { automatico: true, veces: lista.length })),
    ...sueltos.map((c) => fila(`c${c.id}`, [c], { automatico: false, texto: c.texto, veces: 1 })),
  ];
}

/**
 * Sin comparación: de los que recibieron el aviso, cuántos sumaron algún punto en
 * las `horas` siguientes. Solo los envíos con esas horas ya pasadas y cubiertas por
 * el historial (si no, `listaEl`). Las reglas suman sus envíos (cada envío cuenta
 * aparte). NO dice si vinieron por el aviso: eso lo explica la (?) de la pantalla.
 */
export function vueltaTrasEnvios(envios, eventos, { horas = HORAS_VUELTA, vigentes = null, ahora = Date.now(), historialDesde = 0 } = {}) {
  const puntos = puntosPorTarjeta(eventos);
  let n = 0;
  let volvieron = 0;
  let completos = 0;
  let listaEl = null;
  for (const c of envios) {
    const t = Date.parse(c.creado);
    if (!t || t < historialDesde) continue;
    const fin = t + horas * 3600000;
    if (fin > ahora) {
      listaEl = listaEl == null ? fin : Math.min(listaEl, fin);
      continue;
    }
    completos++;
    for (const s of c.seriales || []) {
      if (vigentes && !vigentes.has(s)) continue;
      n++;
      if ((puntos.get(s) || []).some((x) => x > t && x <= fin)) volvieron++;
    }
  }
  return { horas, envios: completos, n, volvieron, tasa: n ? volvieron / n : 0, listaEl: completos ? null : listaEl && new Date(listaEl).toISOString() };
}

/** Lo que pinta Enviados SIN la comparación. Solo cuentas, ningún serial. */
export function vueltaDeTienda(campanas, eventos, { etiqueta, maxSueltos = 6, ...opciones }) {
  const enviados = (campanas || []).filter((c) => c.seriales?.length);
  return filasPorAviso(enviados, etiqueta, (lista) => vueltaTrasEnvios(lista, eventos, opciones), { maxSueltos });
}
