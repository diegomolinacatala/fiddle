import { enPruebas } from "./primerosPasos";
import { pausaCompartida } from "./automatizaciones";
import {
  getNegocio, saveNegocio, listNegocios, listClientes, serialesRegistrados, listEventosDeNegocio, listCampanas,
  guardarMensajes, crearCampana, addEventos, registrarIntento, ultimoIntento, tomarPasesPorRefrescar, reservarPromociones,
} from "./store";
import { avisarSeriales, refrescarPasesApple, notificarNegocio } from "./wallet";
import { tiendaEnGoogle } from "./googlewallet";
import { CLAVE_RELOJ } from "./relojAvisos";
import { enviarPendientes } from "./campanas";
import { repasarTarjetaDueno } from "./dueno/servidor";
import { enviosVisibles } from "./envios";
import { perfilesDe, conteoGrupos, efectoCampana, TIPOS_VISITA, LISTA_GRUPOS } from "./crm";
import { relojLocal, estadoDeTienda, inicioDelDia } from "./horario";
import { conAvisosAvanzados } from "./planes";
import {
  contextoDe, fechasDeVisita, enviosDe, conEnvio, elegibles, candidatos, tocaAhora, porRetirar,
  renderTexto, grupoDeRegla, etiquetaEnvio, MAX_POR_REGLA,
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
// El envío es el de una campaña: el texto se escribe en el pase de cada uno y
// se avisa por todos los canales (lib/wallet.js). Nunca lanza hacia fuera: una
// tienda o una regla que falle no para a las demás.
// ============================================================================

const DIA = 24 * 60 * 60 * 1000;
export { CLAVE_RELOJ };
const HISTORIAL_DIAS = 365;   // "¿ya se lo dijimos?" mira un año atrás
const LIMITE_CAMPANAS = 1000; // lo que devuelve Supabase de una vez
const EVENTOS_DIAS = 120;     // como el CRM: rachas y "¿volvió?"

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
    listEventosDeNegocio(slug, { dias: EVENTOS_DIAS }),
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
  return { clientes, contextos, eventos };
}

/** Escribe un texto en el pase de varios clientes, avisa y lo deja apuntado. */
async function mandar(negocio, regla, texto, seriales) {
  await guardarMensajes(seriales, texto);
  const aviso = await avisarSeriales(seriales, { negocio, texto });
  await crearCampana({ negocio: negocio.slug, grupo: grupoDeRegla(regla.id), texto, seriales, avisados: aviso.avisados });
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
  const candidatos = elegibles(regla, contextos, envios, topesDe(negocio, ahora)).slice(0, MAX_POR_REGLA);
  const libres = new Set(await reservarPromociones(negocio.slug, candidatos.map(x => x.serial), pausaCompartida(negocio), ahora));
  const lista = candidatos.filter(x => libres.has(x.serial));
  const porTexto = new Map();
  for (const x of lista) {
    const texto = renderTexto(regla.texto, x.vars);
    porTexto.set(texto, [...(porTexto.get(texto) || []), x.serial]);
  }
  const total = { regla: regla.id, destinatarios: lista.length, avisados: 0, web: 0, google: 0 };
  for (const [texto, seriales] of porTexto) {
    const aviso = await mandar(negocio, regla, texto, seriales);
    total.avisados += aviso.avisados || 0;
    total.web += aviso.web || 0;
    total.google += aviso.google || 0;
  }
  return { total, seriales: lista.map((x) => x.serial) };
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
 * pausa) se respeta igual.
 * @returns {Promise<{negocio:string, retirados:number, envios:object[]}>}
 */
export async function repasarNegocio(negocio, { ahora = Date.now(), soloRegla = null } = {}) {
  const reglas = negocio.automatizaciones || [];
  const reloj = relojLocal(ahora, negocio.horario?.zona);
  // Solo sale nada solo si la tienda encendió los avisos automáticos y tiene
  // horario: una tienda que nadie ha configurado (o una de prueba) no puede
  // empezar a avisar a sus clientes por un despliegue, ni a cualquier hora. A
  // mano ("Enviar ahora") sí, porque lo pide el manager.
  //
  // Y por encima de todo, `avisosAvanzados` (lo enciende el admin): apagado, ni
  // automáticos ni programados salen, tampoco a mano. No basta con esconder las
  // pestañas: una regla encendida antes de apagarlos seguiría sonando.
  // Y que su plan los deje (lib/planes.js): encendidos en una tienda que bajó de plan, tampoco.
  const avanzados = !enPruebas(negocio) && conAvisosAvanzados(negocio);
  const solos = avanzados && negocio.avisosActivos && negocio.horario;
  const tocan = !avanzados ? []
    : soloRegla ? reglas.filter((r) => r.id === soloRegla)
    : solos ? reglas.filter((r) => r.activa && tocaAhora(r, negocio.horario, reloj)) : [];
  const resultado = { negocio: negocio.slug, retirados: 0, envios: [] };

  const campanas = await historial(negocio.slug, ahora);
  const hayQueRetirar = porRetirar(campanas, reglas, null, negocio.horario, ahora).length > 0;
  if (!tocan.length && !hayQueRetirar) return resultado;

  const { clientes, contextos } = await cargarClientes(negocio, ahora);
  if (hayQueRetirar) resultado.retirados = await retirarCaducados(negocio, campanas, clientes, ahora);

  // Si faltan envíos dentro de la pausa no podemos asegurar que nadie repita.
  if (campanas.length >= LIMITE_CAMPANAS && Date.parse(campanas.at(-1).creado) >= ahora - pausaCompartida(negocio) * DIA) return resultado;
  let envios = enviosDe(campanas);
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
  await refrescarPasesApple(negocio);
  await tiendaEnGoogle({ ...negocio, estadoPase: clave });
  return clave;
}

/**
 * Pasada completa: todas las tiendas. Deja el latido primero, así la pantalla
 * sabe que el reloj anda aunque hoy no toque nada (y el pase, al firmarse
 * justo después, ya puede llevar su estado).
 */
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
  for (const negocio of negocios) {
    try {
      const r = await repasarNegocio(negocio, { ahora });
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
  const [{ contextos, eventos }, campanas, ultimo] = await Promise.all([
    cargarClientes(negocio, ahora),
    historial(slug, ahora),
    ultimoIntento(CLAVE_RELOJ).catch(() => null),
  ]);
  const envios = enviosDe(campanas);
  const reglas = negocio.automatizaciones;
  return {
    negocio: {
      slug: negocio.slug, nombre: negocio.nombre, tipo: negocio.tipo, meta: negocio.meta, premio: negocio.premio,
      cartillas: negocio.cartillas ?? null, tema: negocio.tema, promo: negocio.promo,
      horario: negocio.horario, automatizaciones: reglas, enPruebas: enPruebas(negocio), pausaAvisos: pausaCompartida(negocio),
      avisosActivos: negocio.avisosActivos, limiteAvisosDia: negocio.limiteAvisosDia,
      avisosAvanzados: conAvisosAvanzados(negocio),
      // Qué deja su plan (lib/planes.js): Enviar solo ofrece lo que se puede mandar.
      funciones: negocio.funciones ?? null,
    },
    // Lo que espera a su hora (Enviar → «Enviar a las…»).
    pendientes: enviosVisibles(negocio.enviosProgramados),
    contextos,
    envios: { porRegla: [...envios.porRegla], ultimo: [...envios.ultimo], veces: [...envios.veces] },
    inicioHoy: topesDe(negocio, ahora).inicioHoy,
    conteos: Object.fromEntries(reglas.map((r) => [r.id, {
      encajan: candidatos(r, contextos).length,
      llegaria: elegibles(r, contextos, envios, topesDe(negocio, ahora)).length,
    }])),
    grupos: conteoGrupos(contextos.map((x) => x.perfil)),
    catalogoGrupos: LISTA_GRUPOS,
    total: contextos.length,
    // A quién le llegaría algo: con la tarjeta en el teléfono y sin decir que no a las promos.
    contactables: contextos.filter((x) => x.perfil.avisable).length,
    historial: campanas.slice(0, 40).map((c) => ({
      id: c.id, grupo: c.grupo, etiqueta: etiquetaEnvio(c.grupo, reglas), automatico: c.grupo.startsWith("auto:"),
      texto: c.texto, creado: c.creado, destinatarios: c.destinatarios, avisados: c.avisados,
      objetivo: c.objetivo, hasta: c.hasta, ...efectoCampana(c, eventos, campanas, ahora),
    })),
    reloj: { ultimo },
  };
}
