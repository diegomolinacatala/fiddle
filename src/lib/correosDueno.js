import { hayCorreo, mandarCorreo } from "./correo";
import { appUrl } from "./url";
import { firmarTexto, verificarTexto } from "./auth";
import { avanceDe } from "./primerosPasos";
import { soloVisitas, perfilesDe, esActivo } from "./crm";
import { zonaDe } from "./actividad";
import { TIPOS, eventoDe, tipoDe } from "./tipos/motor";
import { normalizarEnviados, leerCorreoDueno } from "./correosDuenoDatos";
import { CORREO, WHATSAPP, TELEFONO_VISIBLE } from "@/app/home/datos";
import { PALETA as P } from "@/app/home/paleta";

// ============================================================================
// LOS CORREOS AL DUEÑO (19-12-2026, lo pidió Víctor)
// ----------------------------------------------------------------------------
// Tres, todos al correo con el que entra el dueño (el verificado con el código de
// la invitación, `accesos.login`) o, si la tienda no tiene (La Delicantería), al que
// pone el admin en su ficha (`correoDueno`). El del alta NO: nadie lo ha verificado.
//
// - BIENVENIDA: al aceptar la invitación de una tienda nueva (`alta` o `montada`).
//   Siempre sale: es el primero y dice dónde está todo.
// - RECORDATORIOS a quien se dio de alta y no la usa, como mucho tres en su vida
//   (`RECORDATORIOS`): día 2 sin QR, día 7 sin clientes que vuelvan, día 21 sin
//   nadie en dos semanas. Cada uno solo si su motivo sigue en pie, uno por pasada y
//   con `DIAS_ENTRE` días entre dos. Solo a tiendas creadas desde `DESDE`: un
//   despliegue no puede empezar a escribir a las de antes.
// - RESUMEN DEL MES: el día 1 (con la hora de la tienda), el mes de antes con sus
//   visitas, clientes nuevos, premios dados y cuántos siguen viniendo. Solo si hubo
//   alguna visita: un correo de ceros no le dice nada a nadie.
//
// Recordatorios y resumen se pueden apagar (`correosApagados`, Ajustes o el enlace
// del pie, que no pide entrar: lleva su firma). Lo mandado se apunta en
// `correosEnviados` ANTES de mandarlo, como lo programado de los avisos: mejor uno
// perdido que uno doble. Lo llama el reloj (cada 15 min) y solo de `HORA_DESDE` a
// `HORA_HASTA` en la tienda: nada de correos a las tres de la mañana.
// ============================================================================

const DIA = 24 * 60 * 60 * 1000;
export const DESDE = "2026-12-19";
export const HORA_DESDE = 9;
export const HORA_HASTA = 20;
export const DIAS_ENTRE = 3;
/** Más tarde que esto ya no es una tienda que empieza: no se le recuerda nada. */
export const DIAS_RECORDAR = 45;
/** Correos por pasada del reloj: Resend admite pocos por segundo y la función tiene su tiempo. */
export const MAX_POR_PASADA = 10;
/** Cuánto vale el enlace para dejar de recibirlos. */
const DIAS_ENLACE_BAJA = 400;

/** Los tres, en orden. `toca` mira si su motivo sigue en pie. */
export const RECORDATORIOS = [
  { id: "qr", dias: 2, toca: ({ n }) => { const a = avanceDe(n); return Boolean(a && !a.qr); } },
  { id: "clientes", dias: 7, toca: ({ conVisitas }) => conVisitas < 2 },
  { id: "ayuda", dias: 21, toca: ({ ultimaVisita, ahora }) => !ultimaVisita || ahora - Date.parse(ultimaVisita) > 14 * DIA },
];

// --------------------------------------------------------------- a quién y cuándo

export { normalizarEnviados, leerCorreoDueno };

/** A dónde van: el que puso el admin o con el que entra el dueño (si es un correo). */
export function destinoDe(n, accesos = []) {
  if (n?.correoDueno) return n.correoDueno;
  const login = accesos.find((a) => a.rol === "manager")?.login;
  return login && login.includes("@") ? login : null;
}

/** Año, mes, día y hora de un instante en la zona de la tienda. */
export function partesEn(ms, zona) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { mes: `${p.year}-${p.month}`, dia: Number(p.day), hora: Number(p.hour) };
}

/** El mes de antes de «AAAA-MM». */
export function mesAnterior(mes) {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

/** «noviembre» de «2026-11». */
export const nombreDelMes = (mes) =>
  new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(`${mes}-15T12:00:00Z`));

/** ¿Es hora de escribir a esta tienda? */
export const horaDeEscribir = (n, ahora = Date.now()) => {
  const { hora } = partesEn(ahora, zonaDe(n));
  return hora >= HORA_DESDE && hora < HORA_HASTA;
};

/**
 * Qué recordatorio le toca hoy, o null. Puro: `conVisitas` son sus clientes con
 * alguna visita y `ultimaVisita` la última de cualquiera.
 */
export function recordatorioQueToca(n, { conVisitas = 0, ultimaVisita = null, ahora = Date.now() } = {}) {
  if (!n?.creado || n.creado < DESDE || n.correosApagados) return null;
  const edad = (ahora - Date.parse(n.creado)) / DIA;
  if (!(edad >= 0) || edad > DIAS_RECORDAR) return null;
  const enviados = normalizarEnviados(n.correosEnviados);
  const ultimo = Math.max(0, ...Object.values(enviados.recordatorios).map(Date.parse));
  if (ahora - ultimo < DIAS_ENTRE * DIA) return null;
  const r = RECORDATORIOS.find((x) => !enviados.recordatorios[x.id] && edad >= x.dias && x.toca({ n, conVisitas, ultimaVisita, ahora }));
  return r?.id ?? null;
}

/**
 * ¿Podría tocarle alguno? Sin mirar a sus clientes: solo su edad, lo ya mandado y, en el del QR,
 * sus primeros pasos. Puro. El reloj lo pregunta antes de leer los clientes de la tienda.
 */
export const puedeTocarRecordatorio = (n, ahora = Date.now()) =>
  recordatorioQueToca(n, { conVisitas: 0, ultimaVisita: null, ahora }) !== null;

/**
 * Los recordatorios se miran una vez por hora, no en cada pasada: son de días, y saber si tocan
 * pide leer (y descifrar) los clientes de cada tienda nueva. El reloj pasa cada 15 minutos o
 * menos, así que siempre hay una pasada en el primer cuarto.
 */
export const tocaMirarRecordatorios = (ahora = Date.now()) => new Date(ahora).getUTCMinutes() < 15;

/** ¿Le toca el resumen? El mes que tocaría («AAAA-MM», el de antes) o null. */
export function resumenQueToca(n, ahora = Date.now()) {
  if (n?.correosApagados) return null;
  const { mes, dia } = partesEn(ahora, zonaDe(n));
  // Hasta el día 3: si el reloj se paró el 1, sale igual. Más tarde ya no es «el resumen del mes».
  if (dia > 3) return null;
  const anterior = mesAnterior(mes);
  // Una tienda creada este mes no tiene mes de antes.
  if (n.creado && partesEn(Date.parse(n.creado), zonaDe(n)).mes > anterior) return null;
  return normalizarEnviados(n.correosEnviados).resumen === anterior ? null : anterior;
}

// --------------------------------------------------------------- las cifras del mes

/** Las acciones de un tipo nuevo (lib/tipos) que dan algo ganado: usar el saldo, un premio, el regalo del mes. */
const canjesDe = (tipo) => Object.entries(tipo.acciones).filter(([, a]) => a.papel === "premio").map(([k]) => eventoDe(tipo.clave, k));
const PREMIOS_DADOS = [
  "canjear", "canjear2", "canjear3", "usarGuardado", "usarGuardado2", "usarGuardado3",
  ...Object.values(TIPOS).flatMap(canjesDe),
];

/**
 * El mes `mes` («AAAA-MM») y el de antes, con la hora de la tienda. Puro.
 * `clientes` los de `listClientes` (ya sin fusionadas ni borradas).
 */
export function cifrasDelMes(n, clientes, eventos, mes, ahora = Date.now()) {
  const zona = zonaDe(n);
  const enMes = (iso, m) => iso && partesEn(Date.parse(iso), zona).mes === m;
  const anterior = mesAnterior(mes);
  const visitas = soloVisitas(eventos);
  const de = (m) => ({
    visitas: visitas.filter((e) => enMes(e.ts, m)).length,
    nuevos: clientes.filter((c) => enMes(c.creado, m) && (c.visitas > 0 || c.instalado)).length,
    premios: eventos.filter((e) => PREMIOS_DADOS.includes(e.tipo) && enMes(e.ts, m)).length,
  });
  const { perfiles } = perfilesDe(clientes, n, ahora);
  return { mes, actual: de(mes), antes: de(anterior), siguenViniendo: perfiles.filter(esActivo).length };
}

// --------------------------------------------------------------- los textos

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Cómo se llama su tarjeta al hablar de ella: en los tipos nuevos (lib/tipos) no todas suman puntos. */
const suTarjeta = (n) => (tipoDe(n) ? "tarjeta de fidelización" : "tarjeta de puntos");

/** Los enlaces de la tienda. */
export function enlacesDe(slug, base = appUrl()) {
  const s = encodeURIComponent(slug);
  return {
    panel: `${base}/${s}/manager`, caja: `${base}/${s}/caja`, imprimir: `${base}/${s}/imprimir`,
    pasos: `${base}/${s}/primeros-pasos`, clientes: `${base}/${s}/crm`,
  };
}

const saludo = (n) => (n.alta?.nombre ? `Hola, ${n.alta.nombre.split(/\s+/)[0]}:` : "Hola:");

/** Un párrafo es un texto o una lista de trozos: texto y enlaces `{texto, url}`. */
const trozos = (p) => (Array.isArray(p) ? p : [p]);
const parrafoTexto = (p) => trozos(p).map((t) => (typeof t === "string" ? t : `${t.texto} (${t.url})`)).join("");
const parrafoHtml = (p) => trozos(p).map((t) => (typeof t === "string"
  ? esc(t)
  : `<a href="${esc(t.url)}" style="color:${P.verde};font-weight:600;">${esc(t.texto)}</a>`)).join("");

/**
 * Arma un correo: párrafos, un botón y el pie. `cifras` (opcional) son casillas
 * grandes de dos en dos. Puro.
 */
function armar({ asunto, previa, titulo, parrafos, cifras = null, boton, baja }) {
  const pie = [
    `¿Dudas? Responde a este correo o escríbenos por WhatsApp al ${TELEFONO_VISIBLE}.`,
    ...(baja ? [`¿No quieres más correos como este? ${baja}`] : []),
  ];
  const texto = [
    titulo, "", ...parrafos.flatMap((p) => [parrafoTexto(p), ""]),
    ...(cifras ? cifras.flatMap((c) => [`${c.etiqueta}: ${c.valor}${c.nota ? ` (${c.nota})` : ""}`]).concat("") : []),
    `${boton.texto}: ${boton.url}`, "", "—", "fiddle", ...pie,
  ].join("\n");

  const celdas = cifras
    ? `<table role="presentation" width="100%" style="border-collapse:separate;border-spacing:8px;margin:4px -8px 16px;">${
      [0, 2].map((i) => `<tr>${cifras.slice(i, i + 2).map((c) => `<td width="50%" style="background:${P.papel};border-radius:12px;padding:14px 16px;vertical-align:top;">
        <div style="font-size:13px;color:${P.vison};">${esc(c.etiqueta)}</div>
        <div style="font-size:30px;font-weight:700;color:${P.espresso};line-height:1.2;">${esc(c.valor)}</div>
        ${c.nota ? `<div style="font-size:12px;color:${P.vison};">${esc(c.nota)}</div>` : ""}
      </td>`).join("")}</tr>`).join("")}</table>`
    : "";
  const html = `<!DOCTYPE html>
<html lang="es"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:${P.papel};font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${P.espresso};">
<span style="display:none;max-height:0;overflow:hidden;">${esc(previa)}</span>
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px 24px;">
  <p style="margin:0 0 18px;font-size:15px;font-weight:700;color:${P.verde};letter-spacing:.2px;">fiddle</p>
  <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;">${esc(titulo)}</h1>
  ${parrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.5;">${parrafoHtml(p)}</p>`).join("\n  ")}
  ${celdas}
  <p style="margin:6px 0 4px;"><a href="${esc(boton.url)}" style="display:inline-block;background:${P.verde};color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:600;font-size:15px;">${esc(boton.texto)}</a></p>
</div>
<div style="max-width:520px;margin:14px auto 0;font-size:12px;line-height:1.5;color:${P.vison};text-align:center;">
  <p style="margin:0 0 4px;">¿Dudas? Responde a este correo o escríbenos por <a href="https://wa.me/${WHATSAPP}" style="color:${P.vison};">WhatsApp</a>.</p>
  ${baja ? `<p style="margin:0;"><a href="${esc(baja)}" style="color:${P.vison};">No quiero más correos como este</a></p>` : ""}
</div>
</body></html>`;
  return { asunto, texto, html };
}

/** El de bienvenida. Puro. */
export function correoDeBienvenida(n, { baja, cajaLogin = null, base = appUrl() } = {}) {
  const e = enlacesDe(n.slug, base);
  return armar({
    asunto: `Te damos la bienvenida a fiddle, ${n.nombre}`,
    previa: `Tu ${suTarjeta(n)} ya funciona. Esto es lo que queda.`,
    titulo: `${n.nombre} ya tiene ${suTarjeta(n)}`,
    parrafos: [
      saludo(n),
      "Tu tarjeta ya funciona: quien escanee tu QR se la guarda en el móvil, en Apple Wallet o Google Wallet.",
      ["1. ", { texto: "Imprime el QR", url: e.imprimir }, " y ponlo junto a la caja, a la vista."],
      ["2. ", { texto: "Abre la caja", url: e.caja }, ` en el móvil del mostrador${cajaLogin ? ` (usuario: ${cajaLogin})` : ""}: ahí se ${tipoDe(n) ? "usa la tarjeta de cada cliente" : "suman los puntos"}.`],
      tipoDe(n) ? "3. Pregunta al cobrar «¿quieres nuestra tarjeta?». Escanean y la tienen." : "3. Pregunta al cobrar «¿quieres la tarjeta de puntos?». Ese mismo café ya cuenta.",
      "Tus clientes, los avisos y la tarjeta están en tu panel.",
    ],
    boton: { texto: "Abrir mi panel", url: e.panel },
    baja,
  });
}

/** Los recordatorios. Puro. */
export function correoDeRecordatorio(id, n, { baja, base = appUrl() } = {}) {
  const e = enlacesDe(n.slug, base);
  if (id === "qr") {
    return armar({
      asunto: `Tu tarjeta de ${n.nombre} está casi lista`,
      previa: "Solo falta el QR del mostrador.",
      titulo: "Solo falta el QR del mostrador",
      parrafos: [saludo(n), "Sin el QR, tus clientes no pueden sacarse la tarjeta. Son dos minutos: elegir cómo lo quieres e imprimirlo."],
      boton: { texto: "Terminar los primeros pasos", url: e.pasos },
      baja,
    });
  }
  if (id === "clientes") {
    return armar({
      asunto: "Que tus clientes se lleven la tarjeta",
      previa: "Lo que mejor funciona en el mostrador.",
      titulo: "Lo que mejor funciona en el mostrador",
      parrafos: [
        saludo(n),
        `Aún no vemos clientes de ${n.nombre} volviendo con la tarjeta. Lo que mejor funciona: el QR a la vista junto a la caja y preguntar al cobrar ${tipoDe(n) ? "«¿quieres nuestra tarjeta?». Escanean y la guardan en el móvil" : "«¿quieres la tarjeta de puntos?». Escanean, la guardan y ese mismo café ya cuenta"}.`,
        "Si tienes el QR guardado, se imprime en un momento.",
      ],
      boton: { texto: "Imprimir el QR", url: e.imprimir },
      baja,
    });
  }
  return armar({
    asunto: "¿Te echamos una mano?",
    previa: "Te ayudamos a ponerla en marcha.",
    titulo: "¿Te echamos una mano?",
    parrafos: [
      saludo(n),
      `Hace un par de semanas que ${n.nombre} no ${tipoDe(n) ? "usa la tarjeta" : "suma puntos"}. Si algo no ha ido bien o no sabes por dónde seguir, respóndenos y lo vemos contigo. Tardamos diez minutos.`,
    ],
    boton: { texto: "Abrir mi panel", url: e.panel },
    baja,
  });
}

/** «+12 que en octubre», «igual que en octubre». */
function comparado(ahora, antes, mesAntes) {
  if (!antes && !ahora) return null;
  const d = ahora - antes;
  return d === 0 ? `igual que en ${mesAntes}` : `${d > 0 ? "+" : "−"}${Math.abs(d)} que en ${mesAntes}`;
}

/** El resumen del mes. Puro. */
export function correoDeResumen(n, cifras, { baja, base = appUrl() } = {}) {
  const e = enlacesDe(n.slug, base);
  const mes = nombreDelMes(cifras.mes);
  const mesAntes = nombreDelMes(mesAnterior(cifras.mes));
  const { actual: a, antes: b } = cifras;
  const titular = a.visitas > b.visitas && b.visitas > 0
    ? `En ${mes}, ${a.visitas} visitas: más que en ${mesAntes}`
    : `En ${mes}, ${a.visitas} ${a.visitas === 1 ? "visita" : "visitas"} con la tarjeta`;
  return armar({
    asunto: `${n.nombre} en ${mes}`,
    previa: titular,
    titulo: titular,
    parrafos: [saludo(n), `Así ha ido la tarjeta de ${n.nombre} en ${mes}.`],
    cifras: [
      { etiqueta: "Visitas", valor: a.visitas, nota: comparado(a.visitas, b.visitas, mesAntes) },
      { etiqueta: "Clientes nuevos", valor: a.nuevos, nota: comparado(a.nuevos, b.nuevos, mesAntes) },
      // En un tipo sin nada que canjear (un bono: se gasta y ya), sería siempre cero.
      ...(tipoDe(n) && !canjesDe(tipoDe(n)).length ? []
        : [{ etiqueta: tipoDe(n) ? "Canjes" : "Premios dados", valor: a.premios, nota: comparado(a.premios, b.premios, mesAntes) }]),
      { etiqueta: "Siguen viniendo", valor: cifras.siguenViniendo, nota: "a su ritmo, hoy" },
    ],
    boton: { texto: "Ver tus clientes", url: e.clientes },
    baja,
  });
}

// --------------------------------------------------------------- el enlace de baja

const PREFIJO_BAJA = "correos:";

/** El enlace del pie: lleva la tienda firmada, sin login. */
export async function enlaceDeBaja(slug, ahora = Date.now(), base = appUrl()) {
  const t = await firmarTexto(`${PREFIJO_BAJA}${slug}`, ahora + DIAS_ENLACE_BAJA * DIA);
  return `${base}/correos/baja?t=${encodeURIComponent(t)}`;
}

/** La tienda de un enlace de baja que vale, o null. */
export async function slugDeBaja(token, ahora = Date.now()) {
  const t = await verificarTexto(String(token || ""), ahora);
  return t?.startsWith(PREFIJO_BAJA) ? t.slice(PREFIJO_BAJA.length) : null;
}

// --------------------------------------------------------------- mandar

/** Lo que va con cada correo: a quién responder y la baja de un toque (Gmail, Apple Mail). */
const extras = (baja) => ({
  responderA: CORREO,
  ...(baja ? { cabeceras: { "List-Unsubscribe": `<${baja.replace("/correos/baja?", "/api/correos/baja?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
});

/** Apunta lo mandado ANTES de mandarlo (mejor uno perdido que uno doble). */
async function apuntar(store, n, cambio) {
  const enviados = normalizarEnviados(n.correosEnviados);
  const nuevo = { ...enviados, ...cambio, recordatorios: { ...enviados.recordatorios, ...(cambio.recordatorios || {}) } };
  await store.saveNegocio(n.slug, { correosEnviados: nuevo });
}

async function cargarStore() {
  return import("./store");
}

/**
 * La bienvenida de una tienda recién aceptada. La llama /api/invitacion tras
 * contestar. Nunca lanza.
 */
export async function mandarBienvenida(slug, { cajaLogin = null, ahora = Date.now() } = {}) {
  if (!hayCorreo()) return { ok: false };
  try {
    const store = await cargarStore();
    const n = await store.getNegocio(slug);
    if (!n || normalizarEnviados(n.correosEnviados).bienvenida) return { ok: false };
    const para = destinoDe(n, await store.accesosDeNegocio(slug));
    if (!para) return { ok: false };
    await apuntar(store, n, { bienvenida: new Date(ahora).toISOString() });
    const baja = await enlaceDeBaja(slug, ahora);
    return await mandarCorreo({ para, ...correoDeBienvenida(n, { baja, cajaLogin }), ...extras(baja) });
  } catch (e) {
    console.error(`[correos] bienvenida de ${slug}:`, e?.name || "error");
    return { ok: false };
  }
}

/**
 * La pasada del reloj: recordatorios y resúmenes que toquen, como mucho
 * `MAX_POR_PASADA`. Nunca lanza.
 * @returns {Promise<{recordatorios:number, resumenes:number, saltados:number}>}
 */
export async function repasarCorreos(ahora = Date.now()) {
  const cuenta = { recordatorios: 0, resumenes: 0, saltados: 0 };
  if (!hayCorreo()) return cuenta;
  try {
    const store = await cargarStore();
    const tiendas = await store.listNegocios();
    let mandados = 0;
    for (const n of tiendas) {
      if (mandados >= MAX_POR_PASADA) break;
      if (n.correosApagados || !horaDeEscribir(n, ahora)) continue;
      const mes = resumenQueToca(n, ahora);
      if (!mes && !(tocaMirarRecordatorios(ahora) && puedeTocarRecordatorio(n, ahora))) continue;
      try {
        const para = destinoDe(n, await store.accesosDeNegocio(n.slug));
        if (!para) continue;
        const clientes = await store.listClientes(n.slug);

        if (mes) {
          const eventos = await store.listEventosDeNegocio(n.slug, { dias: 64, limite: 40000 });
          const cifras = cifrasDelMes(n, clientes, eventos, mes, ahora);
          await apuntar(store, n, { resumen: mes });
          if (!cifras.actual.visitas) { cuenta.saltados++; continue; }
          const baja = await enlaceDeBaja(n.slug, ahora);
          await mandarCorreo({ para, ...correoDeResumen(n, cifras, { baja }), ...extras(baja) });
          cuenta.resumenes++; mandados++;
          continue;
        }

        const conVisitas = clientes.filter((c) => c.visitas > 0).length;
        const ultimaVisita = clientes.map((c) => c.ultima_visita).filter(Boolean).sort().at(-1) ?? null;
        const id = recordatorioQueToca(n, { conVisitas, ultimaVisita, ahora });
        if (!id) continue;
        await apuntar(store, n, { recordatorios: { [id]: new Date(ahora).toISOString() } });
        const baja = await enlaceDeBaja(n.slug, ahora);
        await mandarCorreo({ para, ...correoDeRecordatorio(id, n, { baja }), ...extras(baja) });
        cuenta.recordatorios++; mandados++;
      } catch (e) {
        console.error(`[correos] ${n.slug}:`, e?.name || "error");
      }
    }
  } catch (e) {
    console.error("[correos] pasada:", e?.name || "error");
  }
  return cuenta;
}
