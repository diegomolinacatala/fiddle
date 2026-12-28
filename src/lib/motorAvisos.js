import { pausaCompartida } from "./automatizaciones";
import {
  getNegocio, saveNegocio, listNegocios, listClientes, serialesRegistrados, listEventosDeNegocio, listCampanas,
  guardarMensajes, crearCampana, addEventos, registrarIntento, ultimoIntento, tocarClientes, tomarPasesPorRefrescar, reservarPromociones, VENTANA_HISTORIAL,
  negociosConAvisosAutomaticos, serialesDelGrupo,
} from "./store";
import { avisarSeriales, refrescarPasesApple, notificarNegocio } from "./wallet";
import { tiendaEnGoogle } from "./googlewallet";
import { CLAVE_RELOJ } from "./relojAvisos";
import { enviarPendientes } from "./campanas";
import { repasarTarjetaDueno } from "./dueno/servidor";
import { enviosVisibles } from "./envios";
import { perfilesDe, conteoGrupos, efectoCampana, TIPOS_VISITA, LISTA_GRUPOS } from "./crm";
import { relojLocal, estadoDeTienda, inicioDelDia, tramoEn, ZONA_POR_DEFECTO } from "./horario";
import { conAvisosAutomaticos } from "./planes";
import { camposDePrograma, conPrograma, contexto, vistaDePrograma } from "./tipos/motor";
import { repartirEnvio, conComparacion, comparacionDeTienda, vueltaDeTienda } from "./comparacion";
import { reglasDeMetas, reglasAbsorbidas } from "./metasAvisos";
import { visitasDe, horasDeAviso, minutosDeEnvio, diasHabituales, diasQueAbre } from "./horaDeAviso";
import {
  contextoDe, fechasDeVisita, enviosDe, conEnvio, elegibles, candidatos, tocaAhora, tocaAhoraA, porRetirar,
  renderTexto, grupoDeRegla, etiquetaEnvio, MAX_POR_REGLA, DIAS_POR_RETIRAR, DISPAROS, conPedidasSiempre, quedanHoy,
} from "./automatizaciones";

// ============================================================================
// EL MOTOR DE LOS AVISOS AUTOMÁTICOS
// ----------------------------------------------------------------------------
// Lo llama un reloj de fuera (/api/cron/avisos) cada pocos minutos. En cada
// pasada, por tienda: quita los mensajes de un día que ya caducaron y manda
// las reglas a las que les toca (lib/automatizaciones.js decide quién).
//
// Es IDEMPOTENTE: da igual si el reloj pasa cada 5 minutos o cada 15, o si pasa
// dos veces seguidas. Lo que ya se mandó queda en `campanas` (grupo
// `auto:<regla>`) y eso es lo que impide repetirlo. Por eso no hace falta
// guardar "la regla X ya corrió hoy".
//
// Primero las METAS de la tienda (lib/metasAvisos.js), en su orden, cada cliente
// a su hora (lib/horaDeAviso.js); luego las reglas a medida, a la hora de la regla.
//
// El envío es el de una campaña: el texto se escribe en el pase de cada uno y
// se avisa por todos los canales (lib/wallet.js). Nunca lanza hacia fuera: una
// tienda o una regla que falle no para a las demás.
// ============================================================================

const DIA = 24 * 60 * 60 * 1000;
export { CLAVE_RELOJ };
const HISTORIAL_DIAS = 365;   // "¿ya se lo dijimos?" mira un año atrás
const LIMITE_CAMPANAS = 1000; // lo que devuelve Supabase de una vez
const EVENTOS_DIAS = VENTANA_HISTORIAL.dias;     // como el CRM: rachas y "¿volvió?"
const LIMITE_EVENTOS = VENTANA_HISTORIAL.limite;  // el tope de listEventosDeNegocio

/** Campañas del último año de una tienda, manuales y automáticas. */
const historial = (slug, ahora) =>
  listCampanas(slug, { desde: new Date(ahora - HISTORIAL_DIAS * DIA).toISOString(), limite: LIMITE_CAMPANAS });

/**
 * Clientes de la tienda con todo lo que preguntan las reglas. `contactable`
 * es "tiene la tarjeta en un teléfono AHORA" (un registro vivo), igual que
 * el filtro de una campaña: no basta con que la instalara alguna vez.
 */
async function cargarClientes(negocio, ahora) {
  const slug = negocio.slug;
  const zona = negocio.horario?.zona;
  const [clientes, registrados, eventos] = await Promise.all([
    listClientes(slug),
    serialesRegistrados(slug),
    listEventosDeNegocio(slug, { dias: EVENTOS_DIAS, limite: LIMITE_EVENTOS }),
  ]);
  const hoy = relojLocal(ahora, zona).fecha;
  const fechas = fechasDeVisita(eventos, TIPOS_VISITA, zona);
  const conRegistro = clientes.map((c) => {
    const vivo = registrados.has(c.serial);
    return { ...c, instalado: c.instalado || (vivo ? c.creado : null), desinstalado: vivo ? null : c.desinstalado };
  });
  // Los de toda la tienda a la vez, como en Clientes: el estado de quien aún no
  // tiene costumbre depende de la de la tienda.
  const { perfiles } = perfilesDe(conRegistro, negocio, ahora);
  const contextos = clientes.map((c, i) => {
    const vivo = registrados.has(c.serial);
    const perfil = { ...perfiles[i], contactable: vivo, avisable: vivo && !perfiles[i].sinPromos };
    return contextoDe(c, perfil, negocio, { fechas: fechas.get(c.serial), hoy });
  });
  // A qué hora le llega a cada uno lo de las metas: antes de cuando suele venir.
  // Y qué días, si viene siempre los mismos (y no por casualidad).
  const visitas = visitasDe(eventos, zona);
  const minutos = new Map([...visitas].map(([s, l]) => [s, l.map((v) => v.minutos)]));
  const horas = horasDeAviso(contextos, minutos);
  const abiertos = diasQueAbre(negocio.horario);
  for (const x of contextos) {
    x.hora = horas.get(x.serial);
    x.dias = diasHabituales(visitas.get(x.serial)?.map((v) => v.dia), abiertos);
  }
  return { clientes, contextos, eventos };
}

/**
 * Escribe un texto en el pase de varios clientes, avisa y lo deja apuntado.
 * `excluidos` (solo con la comparación encendida): a quién le tocaba este texto y
 * se quedó sin él a propósito. Puede que no lo reciba nadie y aun así se apunte.
 */
async function mandar(negocio, regla, texto, seriales, excluidos = null) {
  const aviso = seriales.length ? await avisarYApuntar(negocio, texto, seriales) : { avisados: 0 };
  await crearCampana({ negocio: negocio.slug, grupo: grupoDeRegla(regla.id), texto, seriales, avisados: aviso.avisados, excluidos });
  return aviso;
}

async function avisarYApuntar(negocio, texto, seriales) {
  await guardarMensajes(seriales, texto);
  const aviso = await avisarSeriales(seriales, { negocio, texto });
  await addEventos(seriales.map((serial) => ({
    serial, tipo: "campana", mensaje: `Aviso automático «${texto}»`, negocio: negocio.slug, actor: "automatico",
  })));
  return aviso;
}

/** Manda UNA regla a quien le toque. Cada cliente recibe su texto (con su premio, sus días…). */
/** Lo que las reglas necesitan saber de "hoy" y del tope diario, con el reloj de la tienda. */
export function topesDe(negocio, ahora) {
  const zona = negocio.horario?.zona;
  return { ahora, compartida: true, pausaDias: pausaCompartida(negocio), inicioHoy: inicioDelDia(relojLocal(ahora, zona).fecha, zona), limiteDia: negocio.limiteAvisosDia };
}

async function mandarRegla(negocio, regla, contextos, envios, ahora) {
  // Una meta no tiene hora: sale a quien le toca AHORA según la suya.
  const reloj = relojLocal(ahora, negocio.horario?.zona);
  const aSuHora = regla.horaPropia
    ? contextos.filter((x) => (!x.dias || x.dias.includes(reloj.dia)) && tocaAhoraA(minutosDeEnvio(x.hora), negocio.horario, reloj))
    : contextos;
  const topes = topesDe(negocio, ahora);
  const candidatos = elegibles(regla, aSuHora, envios, topes).slice(0, Math.min(MAX_POR_REGLA, quedanHoy(regla, envios, topes.inicioHoy)));
  const libres = new Set(await reservarPromociones(negocio.slug, candidatos.map(x => x.serial), pausaCompartida(negocio), ahora));
  const lista = candidatos.filter(x => libres.has(x.serial));
  // Con la comparación encendida (lib/comparacion.js) y una pasada no pequeña, una
  // parte al azar se queda sin el aviso. Si no, `apartados` es null y todo como siempre.
  const reparto = DISPAROS[regla.disparo]?.sinComparar ? null : repartirEnvio(negocio, lista.map((x) => x.serial)).apartados;
  const apartados = reparto ? new Set(reparto) : null;
  const porTexto = new Map();
  for (const x of lista) {
    const texto = renderTexto(regla.texto, x.vars);
    const grupo = porTexto.get(texto) || { seriales: [], excluidos: apartados ? [] : null };
    if (apartados?.has(x.serial)) grupo.excluidos.push(x.serial);
    else grupo.seriales.push(x.serial);
    porTexto.set(texto, grupo);
  }
  const total = { regla: regla.id, destinatarios: lista.length - (apartados?.size || 0), avisados: 0, web: 0, google: 0 };
  if (apartados) total.apartados = apartados.size;
  for (const [texto, { seriales, excluidos }] of porTexto) {
    const aviso = await mandar(negocio, regla, texto, seriales, excluidos);
    total.avisados += aviso.avisados || 0;
    total.web += aviso.web || 0;
    total.google += aviso.google || 0;
  }
  return { total, seriales: lista.map((x) => x.serial) };
}

/** El historial con quien ya recibió ALGUNA VEZ lo que solo se dice una (`unaVez`): el resto mira un año. */
async function conLoDeUnaVez(negocio, reglas, envios) {
  let todos = envios;
  for (const r of reglas.filter((x) => DISPAROS[x.disparo]?.unaVez)) {
    todos = conPedidasSiempre(todos, r.id, await serialesDelGrupo(negocio.slug, grupoDeRegla(r.id)));
  }
  return todos;
}

/** Quita de los pases los mensajes de un solo día que ya pasaron (la racha de hoy, mañana no). */
async function retirarCaducados(negocio, campanas, clientes, ahora) {
  const mensajes = new Map(clientes.map((c) => [c.serial, c.mensaje]));
  let retirados = 0;
  for (const { seriales } of porRetirar(campanas, negocio.automatizaciones, mensajes, negocio.horario, ahora)) {
    retirados += await guardarMensajes(seriales, null);
    // Sin texto: el pase se pone al día en silencio (Android no suena).
    await avisarSeriales(seriales, { negocio, texto: null });
  }
  return retirados;
}

/**
 * Una pasada por UNA tienda. `soloRegla`: manda esa regla ya, sin mirar la hora
 * (el botón "Enviar ahora" del manager); lo demás (a quién, no repetir, la
 * pausa) se respeta igual. `puedeRetirar: false` lo dice la pasada cuando ya sabe
 * que esta tienda no tiene avisos recientes que quitar.
 * @returns {Promise<{negocio:string, retirados:number, envios:object[]}>}
 */
export async function repasarNegocio(negocio, { ahora = Date.now(), soloRegla = null, puedeRetirar = true } = {}) {
  // Las reglas de antes que ya hacen de meta no salen también como reglas.
  const absorbidas = reglasAbsorbidas(negocio);
  const reglas = (negocio.automatizaciones || []).filter((r) => !absorbidas.has(r.id));
  const reloj = relojLocal(ahora, negocio.horario?.zona);
  // Nada sale solo sin horario (ni a cualquier hora), sin que su plan lo deje: una tienda que nadie ha configurado no puede empezar
  // a avisar a sus clientes por un despliegue.
  //   METAS          cada una con su interruptor (apagadas de partida); cada
  //                  cliente a su hora, así que se mira cliente a cliente más abajo.
  //   REGLAS A MEDIDA  el interruptor de la tienda (`avisosActivos`) Y el de la regla.
  // "Enviar ahora" (`soloRegla`, una regla a medida) no espera a su hora ni al
  // interruptor de la tienda: lo pide el dueño.
  const puede = conAvisosAutomaticos(negocio);
  const metas = puede && negocio.horario && !soloRegla && tramoEn(negocio.horario, reloj.fecha, reloj.minutos)
    ? reglasDeMetas(negocio.metasAvisos, negocio).filter((r) => r.activa) : [];
  const propias = !puede ? []
    : soloRegla ? reglas.filter((r) => r.id === soloRegla)
    : negocio.avisosActivos && negocio.horario ? reglas.filter((r) => r.activa && tocaAhora(r, negocio.horario, reloj)) : [];
  const tocan = [...metas, ...propias];
  const resultado = { negocio: negocio.slug, retirados: 0, envios: [] };
  // Lo normal en casi todas las tiendas y casi todas las pasadas: ni una consulta.
  if (!tocan.length && !(puedeRetirar && reglas.some((r) => r.caduca))) return resultado;

  const campanas = await historial(negocio.slug, ahora);
  const hayQueRetirar = porRetirar(campanas, reglas, null, negocio.horario, ahora).length > 0;
  if (!tocan.length && !hayQueRetirar) return resultado;

  const { clientes, contextos } = await cargarClientes(negocio, ahora);
  if (hayQueRetirar) resultado.retirados = await retirarCaducados(negocio, campanas, clientes, ahora);

  // Si faltan envíos dentro de la pausa no podemos asegurar que nadie repita.
  if (campanas.length >= LIMITE_CAMPANAS && Date.parse(campanas.at(-1).creado) >= ahora - pausaCompartida(negocio) * DIA) return resultado;
  let envios = await conLoDeUnaVez(negocio, tocan, enviosDe(campanas));
  // En el pase cabe UN mensaje: en la misma pasada, a quien ya le llegó una
  // regla no le llega otra (taparía la primera), aunque la pausa sea 0.
  const tocados = new Set();
  for (const regla of tocan) {
    try {
      const libres = contextos.filter((x) => !tocados.has(x.serial));
      const { total, seriales } = await mandarRegla(negocio, regla, libres, envios, ahora);
      envios = conEnvio(envios, regla.id, seriales, ahora);
      seriales.forEach((s) => tocados.add(s));
      resultado.envios.push(total);
    } catch (e) {
      console.error(`[avisos] ${negocio.slug}/${regla.id} falló:`, e);
      resultado.envios.push({ regla: regla.id, error: String(e?.message || e) });
    }
  }
  return resultado;
}

/**
 * El estado del pase ("Abierto hasta las 14:00") de una tienda, si ha cambiado
 * desde la última pasada: se apunta en su config y se empuja a sus iPhone, que
 * vuelven a pedir el pase y lo ven ya cambiado (lib/apple/firmar.js lo calcula
 * al firmar). Idempotente como el resto: si el valor es el mismo, nada.
 * @returns {Promise<string|null>} el valor nuevo si hubo que empujar
 */
export async function refrescarEstadoDelPase(negocio, ahora = Date.now()) {
  const estado = estadoDeTienda(negocio, ahora);
  const clave = estado?.texto ?? null;
  if (clave === (negocio.estadoPase ?? null)) return null;
  await saveNegocio(negocio.slug, { estadoPase: clave });
  // Sin texto ni sonido: el pase se pone al día en silencio. En Google la línea
  // vive en la CLASE (una para toda la tienda), así que es una sola llamada.
  // Los tipos nuevos (lib/tipos) no llevan esa línea en Apple: empujarlos sería volver a
  // dibujar y firmar la tarjeta de todos dos veces al día para nada. En Google sí va.
  if (!conPrograma(negocio)) await refrescarPasesApple(negocio);
  await tiendaEnGoogle({ ...negocio, estadoPase: clave });
  return clave;
}

/**
 * Pasada completa: todas las tiendas. Deja el latido primero, así la pantalla
 * sabe que el reloj anda aunque hoy no toque nada (y el pase, al firmarse
 * justo después, ya puede llevar su estado).
 */
/**
 * Lo que en un tipo nuevo cambia SOLO al pasar el día: el café de hoy de un socio, los días que
 * le quedan, la semana de una racha. La tarjeta web y la caja lo calculan al momento, pero el
 * teléfono se queda con lo que ponía el día que se firmó («Activo» un mes después de acabar).
 * Una vez al día por tienda, en silencio y solo a quien le cambia algo.
 * @returns {Promise<number>} cuántas tarjetas se pusieron al día
 */
export async function refrescarLoDelDia(negocio, ahora = Date.now()) {
  if (!conPrograma(negocio)) return 0;
  const ctx = contexto(negocio, ahora), { fecha } = relojLocal(ahora, ctx.zona);
  if (negocio.pasesDelDia === fecha) return 0;
  // Apuntado ANTES: si esto falla a medias, mejor un día sin poner al día que repetirlo cada pasada.
  await saveNegocio(negocio.slug, { pasesDelDia: fecha });
  const como = (c, momento) => JSON.stringify([camposDePrograma(c, negocio, momento), vistaDePrograma(c, negocio, momento)]);
  const seriales = (await listClientes(negocio.slug)).filter((c) => {
    if (c.borrado_en) return false;
    // Su pase dice lo de la última vez que se tocó la tarjeta.
    const firmada = Date.parse(c.actualizado || c.creado) || ahora;
    return como(c, contexto(negocio, Math.min(firmada, ahora))) !== como(c, ctx);
  }).map((c) => c.serial);
  if (!seriales.length) return 0;
  await tocarClientes(seriales);
  await avisarSeriales(seriales, { negocio, texto: null });
  return seriales.length;
}

export async function repasarTodas({ ahora = Date.now() } = {}) {
  await registrarIntento(CLAVE_RELOJ).catch((e) => console.error("[avisos] no se pudo apuntar el latido:", e));
  const resultados = [];
  const negocios = await listNegocios();
  // Lo apuntado en `refrescar_pases` (store.js): poner al día en silencio todas las
  // tarjetas de esas tiendas, como al guardar su tarjeta. Sin sonido ni texto.
  const porRefrescar = await tomarPasesPorRefrescar().catch((e) => {
    console.error("[avisos] no se pudo leer refrescar_pases:", e);
    return [];
  });
  for (const slug of porRefrescar) {
    const negocio = negocios.find((n) => n.slug === slug);
    if (!negocio) continue; // archivada o que no existe: nada que poner al día
    const aviso = await notificarNegocio(negocio, { cartilla: true }).catch((e) => ({ error: String(e?.message || e) }));
    console.log(`[avisos] ${slug}: tarjetas puestas al día en silencio`, JSON.stringify(aviso));
  }
  // A quién le puede quedar un mensaje de un día por quitar (porRetirar). Si no se puede
  // saber, se mira tienda a tienda.
  const conAvisos = await negociosConAvisosAutomaticos(new Date(ahora - DIAS_POR_RETIRAR * DIA).toISOString()).catch((e) => {
    console.error("[avisos] no se pudo leer qué tiendas tienen avisos recientes:", e);
    return null;
  });
  for (const negocio of negocios) {
    try {
      const r = await repasarNegocio(negocio, { ahora, puedeRetirar: !conAvisos || conAvisos.has(negocio.slug) });
      // Lo que «Enviar a las…» dejó para ahora (lib/campanas.js). No depende de
      // `avisosAvanzados`: es un envío a mano, solo que con hora.
      r.programados = await enviarPendientes(negocio, ahora).catch((e) => {
        console.error(`[avisos] ${negocio.slug}: no se pudieron mandar los envíos a una hora:`, e);
        return [{ error: String(e?.message || e) }];
      });
      r.estadoPase = await refrescarEstadoDelPase(negocio, ahora).catch((e) => {
        console.error(`[avisos] ${negocio.slug}: no se pudo poner al día el estado del pase:`, e);
        return null;
      });
      r.delDia = await refrescarLoDelDia(negocio, ahora).catch((e) => {
        console.error(`[avisos] ${negocio.slug}: no se pudieron poner al día las tarjetas de hoy:`, e);
        return 0;
      });
      // La tarjeta del dueño: si falla, no para lo demás.
      r.tarjetaDueno = await repasarTarjetaDueno(negocio, ahora).catch((e) => {
        console.error(`[avisos] ${negocio.slug}: no se pudo repasar la tarjeta del dueño:`, e);
        return { ok: false, cambio: false };
      });
      resultados.push(r);
    } catch (e) {
      console.error(`[avisos] ${negocio.slug} falló:`, e);
      resultados.push({ negocio: negocio.slug, error: String(e?.message || e) });
    }
  }
  return resultados;
}

// --------------------------------------------------------- para la pantalla
/**
 * Todo lo que pinta la pestaña Avisos, o null si la tienda no existe. Lo usan
 * la página (en el servidor) y /api/automatizaciones (tras guardar o enviar).
 *
 * Los contextos van al navegador para que, al cambiar "21 días" por "14", la
 * pantalla diga al momento a cuántos les llegaría. Es lo mismo que ya ve el
 * manager en Clientes; nada de tokens ni de notas.
 */
export async function datosAvisos(slug, ahora = Date.now()) {
  const negocio = await getNegocio(slug);
  if (!negocio) return null;
  const [{ clientes, contextos, eventos }, campanas, ultimo] = await Promise.all([
    cargarClientes(negocio, ahora),
    historial(slug, ahora),
    ultimoIntento(CLAVE_RELOJ).catch(() => null),
  ]);
  // Las que ya hacen de meta (metasDeConfig) se enseñan apagadas: es lo que pasa.
  const absorbidas = reglasAbsorbidas(negocio);
  const reglas = negocio.automatizaciones.map((r) => (absorbidas.has(r.id) ? { ...r, activa: false } : r));
  const metas = reglasDeMetas(negocio.metasAvisos, negocio);
  const envios = await conLoDeUnaVez(negocio, negocio.contacto?.resena ? metas : [], enviosDe(campanas));
  // Las metas, para nombrar lo enviado («Que recojan sus premios»), con las reglas.
  const todas = [...metas, ...reglas];
  const topes = topesDe(negocio, ahora);
  return {
    negocio: {
      slug: negocio.slug, nombre: negocio.nombre, tipo: negocio.tipo, meta: negocio.meta, premio: negocio.premio,
      cartillas: negocio.cartillas ?? null, tema: negocio.tema, promo: negocio.promo,
      ...(conPrograma(negocio) ? { programa: negocio.programa, poster: negocio.poster ?? null, zona: negocio.zona } : {}),
      horario: negocio.horario, automatizaciones: reglas, pausaAvisos: pausaCompartida(negocio),
      avisosActivos: negocio.avisosActivos, limiteAvisosDia: negocio.limiteAvisosDia,
      // Lo que deja su plan (lib/planes.js): sin esto, ni metas ni reglas a medida.
      avisosAutomaticos: conAvisosAutomaticos(negocio),
      metasAvisos: negocio.metasAvisos,
      // El enlace de las reseñas de Google (lib/resenas.js): se pone en su meta.
      contacto: negocio.contacto?.resena ? { resena: negocio.contacto.resena } : null,
      // Qué deja su plan (lib/planes.js): Enviar solo ofrece lo que se puede mandar.
      funciones: negocio.funciones ?? null,
    },
    // Lo que espera a su hora (Enviar → «Enviar a las…»).
    pendientes: enviosVisibles(negocio.enviosProgramados),
    contextos,
    envios: { porRegla: [...envios.porRegla], ultimo: [...envios.ultimo], veces: [...envios.veces] },
    inicioHoy: topesDe(negocio, ahora).inicioHoy,
    conteos: Object.fromEntries(todas.map((r) => [r.id, {
      encajan: candidatos(r, contextos).length,
      llegaria: elegibles(r, contextos, envios, topes).length,
    }])),
    grupos: conteoGrupos(contextos.map((x) => x.perfil), negocio),
    catalogoGrupos: LISTA_GRUPOS,
    total: contextos.length,
    // A quién le llegaría algo: con la tarjeta en el teléfono y sin decir que no a las promos.
    contactables: contextos.filter((x) => x.perfil.avisable).length,
    // Con la comparación encendida, un envío automático puede quedarse sin nadie que
    // lo reciba (todos apartados): no es un envío que enseñar, solo cuenta para comparar.
    historial: enUnaLinea(campanas.filter((c) => c.seriales?.length), sinVuelta(todas)).slice(0, 40).map((c) => ({
      id: c.id, grupo: c.grupo, etiqueta: etiquetaEnvio(c.grupo, todas, negocio), automatico: c.grupo.startsWith("auto:"),
      texto: c.texto, creado: c.creado, destinatarios: c.destinatarios, avisados: c.avisados,
      objetivo: c.objetivo, hasta: c.hasta, ...(c.sinVuelta ? { sinVuelta: true } : efectoCampana(c, eventos, campanas, ahora)),
    })),
    reloj: { ultimo },
    // Arriba de Enviados (lib/comparacion.js), solo cuentas, ningún serial: con la
    // comparación que enciende el admin, Recibieron / No lo recibieron; sin ella,
    // cuántos de los que lo recibieron volvieron en 48 h.
    ...cifrasDeEnviados(negocio, campanas, eventos, clientes, todas, ahora),
  };
}

/** Los envíos que no buscan que vuelvan (pedir una reseña): no salen en «¿cuántos volvieron?». */
const sinVuelta = (reglas) => new Set(reglas.filter((r) => DISPAROS[r.disparo]?.sinComparar).map((r) => grupoDeRegla(r.id)));

/** En Enviados, esos van en una sola línea, la última vez: salen unos pocos cada día y taparían lo demás. */
function enUnaLinea(campanas, grupos) {
  const lineas = new Map(), lista = [];
  for (const c of campanas) { // de la más reciente a la más vieja
    const linea = lineas.get(c.grupo);
    if (linea) { linea.destinatarios += c.destinatarios || 0; linea.avisados += c.avisados || 0; continue; }
    const suya = grupos.has(c.grupo) ? { ...c, sinVuelta: true } : c;
    if (suya !== c) lineas.set(c.grupo, suya);
    lista.push(suya);
  }
  return lista;
}

function cifrasDeEnviados(negocio, todas, eventos, clientes, reglas, ahora) {
  const aparte = sinVuelta(reglas), campanas = todas.filter((c) => !aparte.has(c.grupo));
  const opciones = {
    etiqueta: (grupo) => etiquetaEnvio(grupo, reglas, negocio),
    vigentes: new Set(clientes.map((c) => c.serial)),
    ahora,
    // Si el historial llegó al tope, lo de antes del evento más viejo está a medias.
    historialDesde: eventos.length >= LIMITE_EVENTOS ? Date.parse(eventos.at(-1).ts) : ahora - EVENTOS_DIAS * DIA,
  };
  if (!conComparacion(negocio)) return { vuelta: { filas: vueltaDeTienda(campanas, eventos, opciones) } };
  return {
    comparacion: {
      porcentaje: negocio.comparacion.porcentaje,
      filas: comparacionDeTienda(campanas, eventos, { ...opciones, zona: negocio.horario?.zona || ZONA_POR_DEFECTO }),
    },
  };
}
