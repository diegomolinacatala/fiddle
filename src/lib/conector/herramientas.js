import { saveNegocio, listClientes, contarTarjetas, planesGlobales } from "../store";
import { ACCIONES } from "../acciones";
import { ESTILOS, temaPorDefecto } from "../negocios";
import { patchNegocio } from "../validacion";
import { prepararPropios } from "../propiosServidor";
import { notificarNegocio } from "../wallet";
import { mandarAhora, apuntarPendiente, quitarPendiente, fueraDelPlan, alcanceDe } from "../campanas";
import { TODOS, MOMENTO, MAX_TEXTO, MAX_PENDIENTES, infoDestino, enviosVisibles, horasParaEnviar, cuandoEnvioTexto } from "../envios";
import { GRUPOS } from "../crm";
import { objetivoValido } from "../objetivos";
import { tiene, promoDe, conAbierto } from "../planes";
import { relojVivo } from "../relojAvisos";
import { datosCrm } from "../crmDatos";
import { datosAvisos } from "../motorAvisos";
import { regaloVigente, regaloValido } from "../regalo";
import { conPrograma } from "../tipos/cual";
import { CONTADORES } from "../cartillas";
import { contraste } from "../poster/color";
import { DIAS, ZONA_POR_DEFECTO, aMinutos, aHora, estadoAhora, normalizarDia, relojLocal, resumenHorario } from "../horario";
import { auditar } from "../auditoria";
import { nuevaConfirmacion, gastarConfirmacion, MINUTOS_CONFIRMAR } from "./oauth";

// ============================================================================
// LO QUE CLAUDE PUEDE HACER EN UNA TIENDA (docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// Cada herramienta hace lo MISMO que el panel, por el mismo camino: patchNegocio → saveNegocio →
// auditar → notificarNegocio para la tarjeta, lib/campanas.js para los avisos. Mismas reglas,
// mismo plan. Una herramienta nueva = una entrada en HERRAMIENTAS.
//
//   - Nunca sale nada de un cliente: ni nombre, ni nota, ni serial, ni código. Solo cuentas. Los
//     avisos que salen solos no enseñan su texto: puede llevar el nombre de quien lo recibió.
//   - Lo que llega a los clientes va en DOS pasos: preparar_… enseña qué va a pasar y a cuántos,
//     y da una confirmación; guardar_… o enviar_… la pide junto con el MISMO contenido. Que el
//     contenido vuelva a ir no es por gusto: es lo que lee el dueño en la pregunta de Claude
//     antes de decir que sí (un id a secas no le diría nada).
//   - El horario va en uno: no mueve la tarjeta de nadie, y se deshace igual que se hizo.
//   - Fuera a propósito: contraseñas, borrar, exportar, el logo, dar puntos y todo lo del admin.
//
// Lo que está mal se devuelve como texto para Claude, con qué hacer. Un fallo nuestro se lanza.
// ============================================================================

/** Algo que Claude puede arreglar (o contarle al dueño): sale como resultado con `isError`. */
export class NoSePuede extends Error {}
const no = (texto) => { throw new NoSePuede(texto); };

const sinVacios = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
const cuantos = (n, uno, varios) => `${n.toLocaleString("es")} ${n === 1 ? uno : varios}`;
const zonaDe = (n) => n.horario?.zona || n.zona || ZONA_POR_DEFECTO;
const HEX = "^#[0-9a-fA-F]{6}$";
const FECHA = "^\\d{4}-\\d{2}-\\d{2}$";
const HORA = "^([01]\\d|2[0-3]):[0-5]\\d$";

/** Lo que va a leer un cliente, sin espacios de más. Un salto de línea o un carácter invisible no se ve hasta que está en su móvil. */
function limpio(escrito, que) {
  const t = escrito.trim();
  // \u200d une emojis («👨‍🍳»): ese sí.
  if (/\p{Cc}|(?!\u200d)\p{Cf}/u.test(t)) no(`${que}: va en una línea, sin caracteres invisibles.`);
  return t;
}

// ------------------------------------------------------------------ la tarjeta
/** Las cartillas como las lee una persona. Un cupón y los tipos nuevos no llevan puntos. */
function premiosDeTienda(n) {
  if (conPrograma(n)) return null;
  if (n.tipo === "descuento") return [{ numero: 1, premio: n.premio }];
  return (n.cartillas || [{ meta: n.meta, premio: n.premio }]).map((c, i) => sinVacios({ numero: i + 1, nombre: c.nombre, puntos: c.meta, premio: c.premio }));
}

const coloresDe = ({ tema: t }) => ({ principal: t.accent, fondo: t.cardBg, texto: t.ink, detalles: t.detalle || null });
const CAMPO_DE_COLOR = { principal: "accent", fondo: "cardBg", texto: "ink", detalles: "detalle" };
const NOMBRE_DE_COLOR = { principal: "Color principal", fondo: "Fondo", texto: "Texto", detalles: "Logo y puntos" };

/**
 * Lo que pide Claude, contra lo que hay: qué cambia (con su antes) y el cuerpo que mandaría el
 * editor de la tarjeta a PUT /api/negocio. Lo que ya está así no cuenta como cambio.
 */
function cambiosDeTarjeta(n, { nombre, como_funciona, premios, colores, quitar_promo }) {
  const cambios = [];
  const cuerpo = {};
  const apuntar = (que, antes, ahora) => { if (antes === ahora) return false; cambios.push({ que, antes, ahora }); return true; };

  const suyo = (v, que) => (v === undefined ? undefined : limpio(v, que));
  const [llamada, frase] = [suyo(nombre, "El nombre"), suyo(como_funciona, "«Cómo funciona»")];
  if (llamada !== undefined && apuntar("Nombre de la tienda", n.nombre, llamada)) cuerpo.nombre = llamada;
  const tema = {};
  if (frase !== undefined && apuntar("Cómo funciona", n.tema.atras ?? null, frase)) tema.atras = frase;
  const hoy = coloresDe(n);
  for (const [k, v] of Object.entries(colores ?? {})) {
    const color = v?.toLowerCase() ?? null;
    if (apuntar(NOMBRE_DE_COLOR[k], hoy[k]?.toLowerCase() ?? null, color)) tema[CAMPO_DE_COLOR[k]] = color;
  }
  if (Object.keys(tema).length) cuerpo.tema = tema;

  if (premios?.length) {
    if (conPrograma(n)) no("La tarjeta de esta tienda no va por puntos: sus premios se cambian en el panel, en Editar tarjeta.");
    const lista = premiosDeTienda(n);
    if (new Set(premios.map((p) => p.numero)).size < premios.length) no("Cada premio, una sola vez.");
    const suyas = (n.cartillas || []).map(() => ({}));
    let toca = false;
    for (const p of premios) {
      const hay = lista.find((x) => x.numero === p.numero);
      if (!hay) no(`Esta tarjeta lleva ${cuantos(lista.length, "premio", "premios")}: el número ${p.numero} no existe.`);
      const de = lista.length > 1 ? ` (${hay.nombre})` : "";
      const c = {};
      if (p.nombre !== undefined) {
        if (!n.cartillas) no("Con una sola cartilla no hay nombre que cambiar: cambia el premio o los puntos.");
        const nuevo = limpio(p.nombre, "El nombre de la cartilla");
        if (apuntar(`Nombre de la cartilla${de}`, hay.nombre, nuevo)) c.nombre = nuevo;
      }
      if (p.puntos !== undefined) {
        if (n.tipo === "descuento") no("Un cupón no lleva puntos: solo se puede cambiar el descuento.");
        if (n.cartillas && p.puntos > 20) no("Con varias cartillas en la tarjeta, como mucho 20 puntos cada una.");
        if (apuntar(`Puntos para el premio${de}`, hay.puntos, p.puntos)) c.meta = p.puntos;
      }
      if (p.premio !== undefined) {
        const nuevo = limpio(p.premio, "El premio");
        if (n.cartillas && nuevo.length > 64) no("Con varias cartillas, el premio cabe en 64 caracteres.");
        if (apuntar(`Premio${de}`, hay.premio, nuevo)) c.premio = nuevo;
      }
      if (!Object.keys(c).length) continue;
      toca = true;
      if (n.cartillas) suyas[p.numero - 1] = c;
      else Object.assign(cuerpo, c);
    }
    if (n.cartillas && toca) cuerpo.cartillas = suyas;
    // Los puntos de regalo nunca llenan la cartilla: si baja la meta, bajan con ella (como el editor).
    const meta = cuerpo.cartillas?.[0]?.meta ?? cuerpo.meta;
    const regalo = regaloVigente(n);
    if (meta && regaloValido(regalo, meta) < regalo) {
      cuerpo.regalo = regaloValido(regalo, meta);
      apuntar("Puntos de regalo al empezar", regalo, cuerpo.regalo);
    }
  }
  if (quitar_promo && n.promo) { apuntar("Promo", n.promo, null); cuerpo.promo = null; }
  if (!cambios.length) no("No hay nada que cambiar: la tarjeta ya está así.");
  return { cambios, cuerpo };
}

/** El patch comprobado, igual que PUT /api/negocio. */
async function patchDeTarjeta(n, cuerpo) {
  const r = patchNegocio(cuerpo, Object.keys(ACCIONES), {
    cartillasActuales: n.cartillas, cartillasAparcadas: n.cartillasAparcadas, ESTILOS, temaPorDefecto, tipo: n.tipo, programa: n.programa,
  });
  if (r.error) no(r.error);
  const p = await prepararPropios(n.slug, r.patch, n);
  if (p.error) no(p.error);
  return p.patch;
}

/** Lo que el dueño querría saber antes de decir que sí. */
async function ojoCon(n, { cambios, cuerpo }) {
  const ojo = [];
  const c = { ...coloresDe(n) };
  for (const [k, campo] of Object.entries(CAMPO_DE_COLOR)) if (cuerpo.tema && campo in cuerpo.tema) c[k] = cuerpo.tema[campo];
  if (cuerpo.tema && Object.values(CAMPO_DE_COLOR).some((k) => k in cuerpo.tema)) {
    if (contraste(c.fondo, c.texto) < 3) ojo.push("El texto casi no se lee sobre ese fondo.");
    if (contraste(c.fondo, c.detalles || c.principal) < 1.8) ojo.push("Los puntos y las etiquetas se pierden en ese fondo.");
    if (contraste("#ffffff", c.principal) < 2) ojo.push("El color principal es muy claro y también pinta los botones de la caja, con letras blancas. Para que solo cambie la tarjeta, cambia «detalles».");
    if (n.poster) ojo.push("La tarjeta lleva un diseño a pantalla completa: si se eligió con otra paleta, estos colores no se ven en ella.");
  }
  // Cambiar los puntos cuenta también para quien ya tiene la tarjeta.
  const metas = (n.cartillas ? cuerpo.cartillas ?? [] : [cuerpo]).map((x, i) => ({ i, antes: n.cartillas ? n.cartillas[i].meta : n.meta, ahora: x.meta })).filter((x) => x.ahora);
  if (metas.length) {
    const clientes = await listClientes(n.slug);
    for (const { i, antes, ahora } of metas) {
      const van = clientes.map((x) => x[CONTADORES[i]] ?? 0);
      const llegan = van.filter((s) => s >= ahora && s < antes).length, pierden = van.filter((s) => s >= antes && s < ahora).length;
      if (llegan) ojo.push(`${cuantos(llegan, "cliente pasará", "clientes pasarán")} a tener el premio listo.`);
      if (pierden) ojo.push(`${cuantos(pierden, "cliente que ya tenía el premio listo dejará", "clientes que ya tenían el premio listo dejarán")} de tenerlo.`);
    }
  }
  if (cambios.some((x) => x.que === "Nombre de la tienda")) ojo.push("El nombre sale también en la caja, en la página de la tienda y en los avisos.");
  return ojo;
}

// ------------------------------------------------------------------ los avisos
const UN_DIA = "todos_un_dia";
const DESTINOS = [TODOS, UN_DIA, ...Object.keys(GRUPOS)];
const claveDe = (para) => (para === UN_DIA ? MOMENTO : para);
const paraDe = (clave) => (clave === MOMENTO ? UN_DIA : clave);

/** El instante de «hoy a las 17:30», o null si es ahora. Con el horario de la tienda y sus mismas horas. */
function cuandoDe(n, { dia, hora }) {
  if (dia === undefined && hora === undefined) return null;
  if (!dia || !hora) no("Para programarlo hacen falta las dos cosas: dia y hora. Para mandarlo ahora, ninguna.");
  if (!n.horario) no("Para enviar a una hora hace falta el horario de la tienda: ponlo antes con cambiar_horario.");
  const { hoy, manana } = horasParaEnviar(n.horario);
  const lista = dia === "hoy" ? hoy : manana;
  if (!lista.length) no(dia === "hoy" ? "Hoy ya no quedan horas: la tienda no abre o está a punto de cerrar." : "Mañana la tienda no abre.");
  const hueco = lista.find((h) => h.hora === hora);
  if (!hueco) no(`Esa hora no vale. ${dia === "hoy" ? "Hoy" : "Mañana"} se puede de ${lista[0].hora} a ${lista.at(-1).hora}, cada 15 minutos.`);
  return hueco.cuando;
}

/** Lo que se va a mandar, limpio y comprobado. Lo mismo para la vista previa que para el envío. */
async function avisoDe(n, { para, texto, dia, hora }) {
  const destino = claveDe(para);
  const info = infoDestino(destino, n);
  if (conPrograma(n) && GRUPOS[destino]?.programa === null) no("Ese grupo no existe en la tarjeta de esta tienda.");
  const fuera = fueraDelPlan(n, destino);
  if (fuera) no(fuera.error);
  const mensaje = limpio(texto, "El texto");
  const max = destino === TODOS ? MAX_TEXTO.todos : MAX_TEXTO.mensaje;
  if (mensaje.length > max) no(`El texto tiene ${mensaje.length} caracteres y caben ${max}.`);
  // Lo de {nombre} solo lo rellenan los automáticos: aquí llegaría tal cual, con sus llaves.
  if (/[{}]/.test(mensaje)) no("El texto llega tal cual: quita las llaves y escribe lo que tiene que leer el cliente.");
  const cuando = cuandoDe(n, { dia, hora });
  if (cuando) {
    if (!(await relojVivo())) no("Ahora mismo no se puede programar: el reloj de los avisos no está en marcha. Se puede mandar ahora.");
    if (enviosVisibles(n.enviosProgramados).length >= MAX_PENDIENTES) no(`Ya hay ${MAX_PENDIENTES} avisos esperando su hora. Cancela alguno antes con cancelar_aviso.`);
  }
  return { destino, info, texto: mensaje, cuando, contenido: { destino, texto: mensaje, cuando }, antes: destino === TODOS ? { promo: n.promo ?? null } : null };
}

const DURA = { [TODOS]: "Sale como PROMO en todas las tarjetas, también en las nuevas, y se queda hasta que la quites.", [MOMENTO]: "Se borra solo de las tarjetas al cerrar ese día." };

// ------------------------------------------------------------------ el horario
const semanaEnTexto = (h) => Object.fromEntries(DIAS.map((d, i) => [d, normalizarDia(h.semana[i]) ?? "cerrado"]));

function horarioNuevo(n, { dias = [], cerrar_fechas = [], abrir_fechas = [] }) {
  const base = n.horario ?? { zona: zonaDe(n), semana: Array(7).fill(null), cerrados: [] };
  if (new Set(dias.map((d) => d.dia)).size < dias.length) no("Cada día de la semana, una sola vez.");
  const semana = [...base.semana];
  for (const { dia, tramos } of dias) {
    const t = tramos.map((x) => ({ ...x, a: aMinutos(x.abre), c: aMinutos(x.cierra) })).sort((x, y) => x.a - y.a);
    // El panel junta los que se pisan y se salta los del revés: aquí, mejor preguntar que adivinar.
    if (t.some((x) => x.a >= x.c)) no(`${dia}: la hora de cerrar tiene que ser después de la de abrir (hasta las 23:59).`);
    if (t.length === 2 && t[1].a <= t[0].c) no(`${dia}: los dos tramos se pisan.`);
    semana[DIAS.indexOf(dia)] = t.length ? t.map(({ abre, cierra }) => ({ abre, cierra })) : null;
  }
  const hoy = relojLocal(Date.now(), base.zona).fecha;
  for (const f of [...cerrar_fechas, ...abrir_fechas]) {
    const d = new Date(`${f}T12:00:00Z`);
    if (Number.isNaN(d.getTime()) || !d.toISOString().startsWith(f)) no(`${f} no es una fecha.`);
    if (f < hoy) no(`${f} ya ha pasado: hoy es ${hoy}.`);
  }
  if (cerrar_fechas.some((f) => abrir_fechas.includes(f))) no("Una misma fecha no puede cerrar y abrir.");
  const cerrados = [...new Set([...(base.cerrados ?? []), ...cerrar_fechas])].filter((f) => !abrir_fechas.includes(f)).sort();
  return { ...base, semana, cerrados };
}

// ------------------------------------------------------------------ los esquemas
const nada = { type: "object", properties: {}, additionalProperties: false };
const objeto = (properties, required = []) => ({ type: "object", properties, ...(required.length ? { required } : {}), additionalProperties: false });
const texto = (maxLength, description) => ({ type: "string", minLength: 1, maxLength, description: `${description} Hasta ${maxLength} caracteres, en una línea.` });
const color = (description) => ({ type: "string", pattern: HEX, description: `${description} Con la forma #rrggbb.` });
const CONFIRMACION = { type: "string", maxLength: 60, description: "La que devolvió la vista previa. Vale una vez y unos minutos, solo para ese mismo contenido." };

const TARJETA = {
  nombre: texto(60, "El nombre de la tienda en la tarjeta."),
  como_funciona: texto(200, "La frase de «Cómo funciona», en el reverso de la tarjeta."),
  premios: {
    type: "array", minItems: 1, maxItems: 3, description: "Solo los que cambian. El número es el de ver_tienda.",
    items: objeto({
      numero: { type: "integer", minimum: 1, maximum: 3, description: "Qué cartilla: 1, 2 o 3." },
      premio: texto(128, "Lo que se lleva el cliente, por ejemplo «café gratis»."),
      puntos: { type: "integer", minimum: 1, maximum: 50, description: "Cuántos puntos hacen falta. Con varias cartillas, 20 como mucho." },
      nombre: texto(24, "El nombre de la cartilla, si la tarjeta lleva varias."),
    }, ["numero"]),
  },
  colores: objeto({
    principal: color("El color de la tienda: pinta la tarjeta y también los botones de la caja. Mejor que no sea claro."),
    fondo: color("El fondo de la tarjeta."),
    texto: color("El texto de la tarjeta."),
    detalles: { type: ["string", "null"], pattern: HEX, description: "El color del logo, los puntos y las etiquetas, si no es el principal. Con la forma #rrggbb; null para volver al principal." },
  }),
  quitar_promo: { type: "boolean", description: "true para quitar la promo que haya puesta." },
};
const AVISO = {
  para: {
    type: "string", enum: DESTINOS,
    description: `A quién. todos: la promo de la tienda, se queda hasta que se quite. ${UN_DIA}: a todos, y se borra al cerrar ese día. Los demás son grupos de clientes; ver_avisos dice qué es cada uno y cuántos hay.`,
  },
  texto: texto(200, "Lo que leerá el cliente, tal cual. A un grupo o a todos por un día caben 120."),
  dia: { type: "string", enum: ["hoy", "mañana"], description: "Solo para programarlo, junto con la hora." },
  hora: { type: "string", pattern: HORA, description: "Solo para programarlo: la hora de la tienda, con la forma 17:30, de 15 en 15 minutos." },
};

const LEE = { readOnlyHint: true, openWorldHint: false };
const CAMBIA = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };

// ------------------------------------------------------------------ las herramientas
export const HERRAMIENTAS = [
  {
    name: "ver_tienda",
    title: "Ver la tienda",
    description: "Cómo está la tienda ahora: la tarjeta (textos, colores, premios y promo), el horario y qué incluye su plan.",
    inputSchema: nada, annotations: LEE,
    async hacer({ tienda: n }) {
      const zona = zonaDe(n), ahora = Date.now(), r = relojLocal(ahora, zona);
      const [planes, enUso] = await Promise.all([planesGlobales(), contarTarjetas(n.slug)]);
      return {
        tienda: n.nombre,
        ahora: { fecha: r.fecha, dia: DIAS[r.dia], hora: aHora(r.minutos), zona, estado: estadoAhora(n.horario, ahora)?.texto ?? null },
        tarjeta: {
          tipo: conPrograma(n) ? n.tipo : n.tipo === "descuento" ? "cupón de un uso" : "puntos",
          premios: premiosDeTienda(n),
          puntos_de_regalo_al_empezar: regaloVigente(n),
          como_funciona: n.tema.atras ?? null,
          colores: coloresDe(n),
          promo: promoDe(n),
          diseno_a_pantalla_completa: Boolean(n.poster),
          dice_si_esta_abierto: conAbierto(n) && Boolean(n.horario),
        },
        horario: n.horario ? { resumen: resumenHorario(n.horario), semana: semanaEnTexto(n.horario), fechas_cerradas: n.horario.cerrados.filter((f) => f >= r.fecha) } : null,
        plan: {
          nombre: planes[n.planId].nombre,
          tarjetas_en_uso: enUso,
          ...(n.cupo ? { limite_de_tarjetas: n.cupo.max } : {}),
          incluye: { promos_a_todos: tiene(n, "promos"), avisos_a_un_grupo: tiene(n, "grupos"), estadisticas: tiene(n, "estadisticas") },
        },
      };
    },
  },
  {
    name: "ver_cifras",
    title: "Ver las cifras",
    description: "Cómo va la tienda, en cuentas: clientes, visitas de los últimos 30 días, cuántos siguen viniendo, premios y cuántos vuelven. No dice quién es nadie.",
    inputSchema: nada, annotations: LEE,
    async hacer({ tienda: n }) {
      if (!tiene(n, "estadisticas")) no("Las estadísticas no van en tu plan. Mira Ajustes → Plan.");
      const d = await datosCrm(n.slug);
      if (!d) no("Esa tienda ya no está.");
      const { metricas: m, telefonos: t, vuelta } = d;
      const enSemana = vuelta.listo ? vuelta.puntos.find((p) => p.dia === 7)?.pct ?? null : null;
      return {
        clientes: m.total,
        desde: m.inicio ? new Date(m.inicio).toISOString().slice(0, 10) : null,
        siguen_viniendo: m.activos,
        // Cada cliente está en uno solo; suman el total.
        por_estado: { a_su_ritmo: m.porEstado.activo, nuevos: m.porEstado.nuevo, en_riesgo: m.porEstado.riesgo, inactivos: m.porEstado.dormido, perdidos: m.porEstado.perdido, sin_estrenar: m.porEstado.fantasma },
        ultimos_30_dias: { visitas: m.visitas30, clientes_nuevos: m.nuevos30 },
        // null: la tienda no llevaba dos meses y no se puede comparar.
        los_30_dias_de_antes: { visitas: m.visitas30Previas, clientes_nuevos: m.nuevos30Previos },
        premios: { dados: m.premios, por_dar: m.porDar, clientes_con_premio_esperando: m.conPremio },
        tarjeta_en_el_movil: { iphone: t.iphone, android: t.android, la_quitaron: t.quitaron },
        vuelven_en_una_semana_pct: enSemana,
        cada_cuantos_dias_viene_el_cliente_tipico: m.cadenciaHabitual === null ? null : Math.round(m.cadenciaHabitual * 10) / 10,
        ...(tiene(n, "grupos") ? { grupos: d.grupos.map((g) => ({ nombre: g.label, clientes: g.total })) } : {}),
      };
    },
  },
  {
    name: "ver_avisos",
    title: "Ver los avisos",
    description: "La promo puesta, los avisos que esperan su hora, los últimos enviados con cuántos volvieron, y a qué grupos se puede escribir con cuántos clientes hay en cada uno.",
    inputSchema: nada, annotations: LEE,
    async hacer({ tienda: n }) {
      const d = await datosAvisos(n.slug);
      if (!d) no("Esa tienda ya no está.");
      const { hoy, manana } = horasParaEnviar(n.horario);
      const deA = (l) => (l.length ? { desde: l[0].hora, hasta: l.at(-1).hora } : null);
      return {
        promo_puesta: promoDe(n),
        esperando_su_hora: enviosVisibles(n.enviosProgramados).map((p) => ({ id: p.id, cuando: cuandoEnvioTexto(p.cuando, n.horario), para: paraDe(p.destino), texto: p.texto })),
        se_puede_escribir_a: [
          ...(tiene(n, "promos") ? [TODOS, MOMENTO].map((k) => ({ para: paraDe(k), que_es: infoDestino(k, n).descripcion, clientes: d.total, les_llega: d.contactables })) : []),
          ...(tiene(n, "grupos") ? d.grupos.map((g) => ({ para: g.key, nombre: g.label, que_es: g.descripcion, clientes: g.total, les_llega: g.contactables })) : []),
        ],
        para_programar: (await relojVivo()) ? { hoy: deA(hoy), mañana: deA(manana), cada: "15 minutos" } : null,
        dias_de_pausa_entre_avisos: d.negocio.pausaAvisos,
        ultimos: d.historial.slice(0, 10).map((c) => ({
          cuando: c.creado, para: c.etiqueta,
          // El texto de los que salen solos puede llevar el nombre de un cliente: ese no.
          ...(c.automatico ? { automatico: true } : { texto: c.texto }),
          lo_recibieron: c.destinatarios, volvieron: c.volvieron,
        })),
      };
    },
  },
  {
    name: "cambiar_horario",
    title: "Cambiar el horario",
    description: "Cambia el horario de la tienda: los días de la semana que se digan (los demás se quedan igual) y las fechas sueltas en que cierra. A los clientes no les suena nada.",
    inputSchema: objeto({
      dias: {
        type: "array", minItems: 1, maxItems: 7, description: "Solo los días que cambian, cada uno con su horario completo.",
        items: objeto({
          dia: { type: "string", enum: DIAS },
          tramos: {
            type: "array", maxItems: 2, description: "Uno, o dos si cierra a mediodía. Vacío: ese día no abre.",
            items: objeto({ abre: { type: "string", pattern: HORA, description: "Con la forma 09:00." }, cierra: { type: "string", pattern: HORA, description: "Con la forma 20:30." } }, ["abre", "cierra"]),
          },
        }, ["dia", "tramos"]),
      },
      cerrar_fechas: { type: "array", minItems: 1, maxItems: 60, items: { type: "string", pattern: FECHA, description: "Con la forma 2026-12-25." }, description: "Festivos o vacaciones: ese día no abre." },
      abrir_fechas: { type: "array", minItems: 1, maxItems: 60, items: { type: "string", pattern: FECHA, description: "Con la forma 2026-12-25." }, description: "Fechas que estaban como cerradas y sí abre." },
    }),
    annotations: { ...CAMBIA, idempotentHint: true },
    async hacer({ tienda: n, sesion }, args) {
      if (!Object.keys(args).length) no("Di qué cambia: dias, cerrar_fechas o abrir_fechas.");
      const { patch, error } = patchNegocio({ horario: horarioNuevo(n, args) }, Object.keys(ACCIONES), { tipo: n.tipo });
      if (error) no(error);
      const nuevo = await saveNegocio(n.slug, patch);
      if (!nuevo) no("Esa tienda ya no está.");
      await auditar(sesion, n.slug, "config", "horario · por Claude");
      return {
        guardado: true,
        antes: resumenHorario(n.horario), ahora: resumenHorario(nuevo.horario),
        ...(n.horario ? {} : { ojo: ["La tienda no tenía horario: los días que no se han dicho quedan como cerrados."] }),
        semana: semanaEnTexto(nuevo.horario), fechas_cerradas: nuevo.horario.cerrados.filter((f) => f >= relojLocal(Date.now(), nuevo.horario.zona).fecha),
      };
    },
  },
  {
    name: "preparar_tarjeta",
    title: "Preparar un cambio en la tarjeta",
    description: "Vista previa de un cambio en la tarjeta: textos, premio, puntos, colores o quitar la promo. No guarda nada. Devuelve el antes y el después, a cuántas tarjetas afecta y la confirmación que pide guardar_tarjeta.",
    inputSchema: objeto(TARJETA), annotations: LEE,
    async hacer({ tienda: n, conexion }, args) {
      const c = cambiosDeTarjeta(n, args);
      await patchDeTarjeta(n, c.cuerpo);
      const [enUso, ojo] = await Promise.all([contarTarjetas(n.slug), ojoCon(n, c)]);
      return {
        guardado: false,
        cambios: c.cambios,
        afecta_a: `La tarjeta de ${cuantos(enUso, "cliente", "clientes")}. Se pone al día en silencio: no les suena nada.`,
        ...(ojo.length ? { ojo } : {}),
        confirmacion: await nuevaConfirmacion({ conexion, para: "tarjeta", ...deLaTarjeta(c) }),
        caduca_en_minutos: MINUTOS_CONFIRMAR,
        para_guardarlo: "Si el dueño está de acuerdo: guardar_tarjeta con estos mismos datos y la confirmación.",
      };
    },
  },
  {
    name: "guardar_tarjeta",
    title: "Guardar el cambio en la tarjeta",
    description: "Guarda en la tarjeta de todos los clientes el cambio que enseñó preparar_tarjeta. Pide los mismos datos y su confirmación.",
    inputSchema: objeto({ ...TARJETA, confirmacion: CONFIRMACION }, ["confirmacion"]), annotations: CAMBIA,
    async hacer({ tienda: n, conexion, sesion }, { confirmacion, ...args }) {
      const c = cambiosDeTarjeta(n, args);
      const patch = await patchDeTarjeta(n, c.cuerpo);
      const mal = await gastarConfirmacion(confirmacion, { conexion, para: "tarjeta", ...deLaTarjeta(c) });
      if (mal) no(mal);
      const nuevo = await saveNegocio(n.slug, patch);
      if (!nuevo) no("Esa tienda ya no está.");
      await auditar(sesion, n.slug, "config", `${Object.keys(patch).join(", ")} · por Claude`);
      await notificarNegocio(nuevo, { cartilla: true, promo: "promo" in patch });
      return { guardado: true, cambios: c.cambios, premios: premiosDeTienda(nuevo), colores: coloresDe(nuevo), promo: promoDe(nuevo) };
    },
  },
  {
    name: "preparar_aviso",
    title: "Preparar un aviso",
    description: "Vista previa de un aviso a los clientes, para ahora o para una hora de hoy o de mañana por la mañana. No manda nada. Dice a cuántos llegaría y devuelve la confirmación que pide enviar_aviso.",
    inputSchema: objeto(AVISO, ["para", "texto"]), annotations: LEE,
    async hacer({ tienda: n, conexion }, args) {
      const a = await avisoDe(n, args);
      const alcance = await alcanceDe(n, a.destino);
      // La promo sin nadie a quien le suene sigue teniendo sentido: sale en las tarjetas. Un aviso a un grupo, no.
      if (!alcance.llegaria && a.destino !== TODOS && !a.cuando) {
        no(!alcance.total ? `Ahora mismo no hay nadie en «${a.info.label}».`
          : alcance.avisadosHacePoco ? "Todos han recibido un aviso hace poco. Hay que esperar a que termine la pausa."
          : `Nadie de «${a.info.label}» tiene la tarjeta en el móvil y acepta promos: no hay a quién avisar.`);
      }
      return {
        enviado: false,
        texto: a.texto,
        para: a.info.label,
        cuando: a.cuando ? cuandoEnvioTexto(a.cuando, n.horario) : "ahora",
        le_llega_a: alcance.llegaria,
        de: alcance.total,
        ...(alcance.llegaria < alcance.total ? { a_los_demas_no: sinVacios({
          sin_la_tarjeta_en_el_movil: alcance.sinTarjetaEnElMovil || null, no_quieren_promos: alcance.noQuierenPromos || null, avisados_hace_poco: alcance.avisadosHacePoco || null,
        }) } : {}),
        dura: DURA[a.destino] ?? "Se queda en su tarjeta hasta que vuelva.",
        ...(a.cuando ? { ojo: [`A quién le llega se calcula al mandarlo, no ahora.${alcance.llegaria ? "" : " Si todo sigue igual, no le llegará a nadie."}`] }
          : estadoAhora(n.horario, Date.now())?.abierta === false ? { ojo: [`La tienda está cerrada y son las ${aHora(relojLocal(Date.now(), zonaDe(n)).minutos)}: les sonará ahora mismo.`] } : {}),
        ...(a.destino === TODOS && n.promo ? { sustituye_a: n.promo } : {}),
        confirmacion: await nuevaConfirmacion({ conexion, para: "aviso", contenido: a.contenido, antes: a.antes }),
        caduca_en_minutos: MINUTOS_CONFIRMAR,
        para_enviarlo: "Si el dueño está de acuerdo: enviar_aviso con estos mismos datos y la confirmación.",
      };
    },
  },
  {
    name: "enviar_aviso",
    title: "Enviar el aviso",
    description: "Manda (o deja programado) a los clientes el aviso que enseñó preparar_aviso. Lo mandado no se puede recoger. Pide los mismos datos y su confirmación.",
    inputSchema: objeto({ ...AVISO, confirmacion: CONFIRMACION }, ["para", "texto", "confirmacion"]), annotations: { ...CAMBIA, openWorldHint: true },
    async hacer({ tienda: n, conexion, sesion }, { confirmacion, ...args }) {
      const a = await avisoDe(n, args);
      const mal = await gastarConfirmacion(confirmacion, { conexion, para: "aviso", contenido: a.contenido, antes: a.antes });
      if (mal) no(mal);
      if (a.cuando) {
        const p = await apuntarPendiente(n.slug, { cuando: a.cuando, destino: a.destino, texto: a.texto, objetivo: objetivoValido() });
        if (!p) no("Esa tienda ya no está.");
        await auditar(sesion, n.slug, "programar", `${a.destino} · por Claude`);
        return { programado: true, id: p.id, cuando: cuandoEnvioTexto(a.cuando, n.horario), para: a.info.label, texto: a.texto, para_cancelarlo: "cancelar_aviso con este id, antes de esa hora." };
      }
      const r = await mandarAhora(n, a.destino, a.texto, { actor: "manager" });
      await auditar(sesion, n.slug, "aviso", `${a.destino}${r.error ? " · no salió" : ""} · por Claude`);
      if (r.error) no(r.error);
      return { enviado: true, para: a.info.label, texto: a.texto, les_llega_a: r.destinatarios ?? 0, ...(r.apartados ? { sin_aviso_para_comparar: r.apartados } : {}) };
    },
  },
  {
    name: "cancelar_aviso",
    title: "Cancelar un aviso programado",
    description: "Cancela un aviso que aún espera su hora. El id sale en ver_avisos.",
    inputSchema: objeto({ id: { type: "string", minLength: 1, maxLength: 60, description: "El id del aviso en ver_avisos, en esperando_su_hora." } }, ["id"]),
    annotations: { ...CAMBIA, idempotentHint: true },
    async hacer({ tienda: n, sesion }, { id }) {
      const p = enviosVisibles(n.enviosProgramados).find((x) => x.id === id);
      if (!p || !(await quitarPendiente(n.slug, id))) no("Ese aviso ya no está esperando: puede que ya haya salido.");
      await auditar(sesion, n.slug, "programar", `cancelado ${p.destino} · por Claude`);
      return { cancelado: true, texto: p.texto, cuando_iba_a_salir: cuandoEnvioTexto(p.cuando, n.horario) };
    },
  },
];

/** A qué se ata la confirmación de la tarjeta: cómo queda cada cosa y cómo estaba, en el orden que sea. */
function deLaTarjeta({ cambios }) {
  const lista = [...cambios].sort((a, b) => a.que.localeCompare(b.que));
  return { contenido: lista.map(({ que, ahora }) => ({ que, ahora })), antes: lista.map(({ que, antes }) => ({ que, antes })) };
}

/** Las que cambian algo que ve un cliente: llevan su propio tope (lib/limitador.js). */
export const CON_TOPE = new Set(["cambiar_horario", "guardar_tarjeta", "enviar_aviso", "cancelar_aviso"]);
