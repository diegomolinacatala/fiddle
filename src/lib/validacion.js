// Validación de entradas del manager (funciones puras, testeadas).

import { MAX_REGALO } from "./regalo";
import { normalizarLegal } from "./legal";
import { normalizarTextoMarca } from "./apple/glifos";
import { FORMAS, BANDAS, MODOS_DOBLES, CIFRAS, BARRAS, resolverMarca, resolverModo } from "./apple/dibujo";
import { MIN_CARTILLAS, MAX_CARTILLAS } from "./cartillas";
import { normalizarHorario } from "./horario";
import { normalizarContacto } from "./contacto";
import { ERROR_RESENA, enlaceDeResena } from "./resenas";
import { normalizarAmigos, puedeTenerAmigos } from "./amigos";
import { validarLogoImagen, validarLogoAncho } from "./logo";
import { validarFondoFoto } from "./propios";
import { normalizarCaja } from "./caja";
import { slugDeTiendaLibre } from "./auth";
import { TIPOS, normalizarPrograma } from "./tipos/motor";

const MAX_UBICACIONES = 10; // límite de Apple Wallet
const MAX_NOMBRE = 48;

/**
 * El nombre de un cliente, lo escriba él al sacar la tarjeta o la caja. Sin
 * caracteres invisibles (un control de dirección le da la vuelta al texto en
 * la ficha) y con los espacios juntos. Se corta por caracteres, no por
 * unidades UTF-16, para no partir una letra en dos.
 * @returns {string|null} null si no queda nada
 */
export function nombreDeCliente(valor) {
  if (typeof valor !== "string") return null;
  const limpio = valor.replace(/\p{Cc}/gu, " ").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
  return Array.from(limpio).slice(0, MAX_NOMBRE).join("").trim() || null;
}

/**
 * Normaliza las ubicaciones de tienda. Devuelve null si alguna es inválida.
 * @param {unknown} lista
 * @returns {{lat:number, lng:number, texto?:string}[] | null}
 */
export function normalizarUbicaciones(lista) {
  if (!Array.isArray(lista) || lista.length > MAX_UBICACIONES) return null;
  const out = [];
  for (const u of lista) {
    const lat = typeof u?.lat === "string" && !u.lat.trim() ? NaN : Number(u?.lat);
    const lng = typeof u?.lng === "string" && !u.lng.trim() ? NaN : Number(u?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    const texto = typeof u.texto === "string" && u.texto.trim() ? u.texto.trim().slice(0, 120) : undefined;
    out.push({ lat, lng, ...(texto ? { texto } : {}) });
  }
  return out;
}

/**
 * Patch de configuración de negocio a partir del body del manager.
 *
 * El manager edita su tarjeta entera (nombre, colores, dibujo, textos): es su
 * tienda. Lo que NO toca es el tipo de tarjeta, que cambia lo que ya tienen los
 * clientes en el teléfono: solo el admin (api/admin/negocios/cambioDeTipo.js).
 *
 * `cartillasActuales`: lo que llega de cada cartilla se pone encima de las que
 * ya hay (o de las aparcadas); la que sobra se aparca.
 * `ESTILOS` y `temaPorDefecto`: sin ellos un `tema.estilo` no cambia de plantilla.
 * `contactoActual`: el enlace de las reseñas de Google llega suelto (se pone en Avisos) y va encima.
 * `tipo` y `programa`: los de la tienda, si lleva uno de los tipos nuevos (lib/tipos).
 * `posterValido`: el de lib/poster/catalogo.js. Lo pasa la ruta porque arrastra las letras
 * dibujadas (600 KB) y este fichero también llega al navegador (por lib/negocios.js).
 * @returns {{patch:object} | {error:string}}
 */
export function patchNegocio(body, accionesValidas, { cartillasActuales = null, cartillasAparcadas = null, ESTILOS = [], temaPorDefecto = null, tipo = null, programa = null, posterValido = null, contactoActual = null } = {}) {
  let b = body && typeof body === "object" ? body : {};
  const patch = {};
  const dePrograma = Object.hasOwn(TIPOS, String(tipo));
  // Lo de las cartillas de puntos no es de esta tarjeta, pero sigue guardado por si la tienda
  // vuelve a ellas: un formulario de antes (o el del admin) no lo pisa sin que nadie lo vea.
  if (dePrograma) {
    const { meta: _m, premio: _p, acciones: _a, cartillas: _c, cartillasAparcadas: _ca, regalo: _r, ...resto } = b;
    b = resto;
  }
  if (b.programa !== undefined) {
    if (!dePrograma || !b.programa || typeof b.programa !== "object" || Array.isArray(b.programa)) return { error: "Eso no es de la tarjeta de esta tienda" };
    // Encima de lo que ya tenía: basta mandar lo que cambia. Lo raro lo arregla el tipo.
    patch.programas = { [tipo]: normalizarPrograma(tipo, { ...(programa || {}), ...b.programa }) };
  }
  if (b.poster === null) patch.poster = null;
  else if (b.poster !== undefined) {
    const { diseno, paleta = null } = typeof b.poster === "object" ? b.poster : {};
    if (!(dePrograma || tipo === "sellos") || typeof diseno !== "string" || (paleta !== null && typeof paleta !== "string") || !posterValido?.({ diseno, paleta })) return { error: "Ese diseño no existe" };
    patch.poster = { diseno, paleta };
  }
  if (b.nombre !== undefined) {
    const nombre = texto(b.nombre, 60);
    if (!nombre) return { error: "El nombre no puede quedar vacío" };
    patch.nombre = nombre;
  }
  if (b.tema && typeof b.tema === "object") {
    const tema = temaDePatch(b.tema, { ESTILOS, temaPorDefecto });
    // «Cómo funciona» en un tipo nuevo: la frase sale sola de su config (componerNegocio). Solo
    // se guarda como suyo lo que de verdad ha escrito; vacío o igual que la frase, la nuestra.
    if (dePrograma && b.tema.atras !== undefined) {
      const suyo = texto(b.tema.atras, 200);
      const frases = [programa, patch.programas?.[tipo]].map((c) => TIPOS[tipo].frase(normalizarPrograma(tipo, c)));
      tema.atrasDe = suyo && !frases.includes(suyo) && !frases.includes(String(b.tema.atras).trim()) ? tipo : null;
    }
    if (Object.keys(tema).length) patch.tema = tema;
  }
  if (Number.isFinite(b.meta)) patch.meta = Math.max(1, Math.min(50, Math.round(b.meta)));
  if (typeof b.premio === "string" && b.premio.trim()) patch.premio = b.premio.trim().slice(0, 128);
  if (Array.isArray(b.acciones)) patch.acciones = [...new Set(b.acciones.filter((k) => accionesValidas.includes(k)))];
  if (typeof b.promo === "string" || b.promo === null) patch.promo = b.promo?.trim().slice(0, 200) || null;
  if (b.ubicaciones !== undefined) {
    const ubicaciones = normalizarUbicaciones(b.ubicaciones);
    if (!ubicaciones) return { error: "Ubicaciones no válidas (máx. 10, lat/lng numéricos)" };
    patch.ubicaciones = ubicaciones;
  }
  if (b.horario === null) patch.horario = null;
  else if (b.horario !== undefined) {
    const horario = normalizarHorario(b.horario);
    if (!horario) return { error: "Horario no válido: siete días, cada uno cerrado o con su hora de abrir y de cerrar" };
    patch.horario = horario;
  }
  if (typeof b.pedirNombre === "boolean") patch.pedirNombre = b.pedirNombre;
  // Recordatorios y resumen del mes por correo (lib/correosDueno.js): true = no los quiere.
  if (typeof b.correosApagados === "boolean") patch.correosApagados = b.correosApagados;
  // Puntos de regalo al darse de alta (lib/regalo.js). Llega el número; la ruta lo
  // apunta con su fecha en `regalos`. Nunca llena la cartilla.
  if (b.regalo !== undefined) {
    const n = Math.round(Number(b.regalo));
    if (!Number.isFinite(n) || n < 0 || n > MAX_REGALO) return { error: `Los puntos de regalo van de 0 a ${MAX_REGALO}` };
    patch.regalo = n;
  }
  if (b.caja && typeof b.caja === "object") patch.caja = normalizarCaja(b.caja);
  if (b.contacto !== undefined) {
    const c = normalizarContacto(b.contacto);
    if (c.error) return { error: c.error };
    patch.contacto = c.contacto;
  }
  // El enlace de las reseñas de Google, solo (Avisos → Automáticos): lo demás del contacto no se toca.
  if (b.resena !== undefined) {
    const enlace = b.resena ? enlaceDeResena(b.resena) : null;
    if (b.resena && !enlace) return { error: ERROR_RESENA };
    const { resena: _antes, ...resto } = patch.contacto ?? contactoActual ?? {};
    const contacto = { ...resto, ...(enlace ? { resena: enlace } : {}) };
    patch.contacto = Object.keys(contacto).length ? contacto : null;
  }
  // «Invita a un amigo» (lib/amigos.js): el interruptor y cuántos puntos para cada uno.
  if (b.amigos !== undefined) {
    const amigos = normalizarAmigos(b.amigos);
    if (!amigos) return { error: "Falta decir si se encienden las invitaciones" };
    if (amigos.activo && !puedeTenerAmigos({ tipo })) return { error: "Las invitaciones son para las tarjetas de puntos" };
    patch.amigos = amigos;
  }
  // UNA, DOS O TRES CARTILLAS. Quitar una no borra nada: la que sobra se APARCA
  // en la config (con su nombre, su dibujo y su premio) y los sellos2 / sellos3
  // y guardados de cada cliente se quedan donde estaban, sin verse. Volver a
  // ponerla la recupera tal cual, con los sellos de cada uno.
  if (b.cartillas === null) {
    patch.cartillas = null;
    // Lo aparcado es lo que manda el editor (con lo que se tocó antes de pasar a
    // una) o, si no manda nada, las que había guardadas.
    const aparcar = juntarAparcadas(normalizarCartillas(b.cartillasAparcadas) || cartillasActuales, cartillasAparcadas);
    if (aparcar) patch.cartillasAparcadas = aparcar;
  } else if (Array.isArray(b.cartillas)) {
    // Lo que llega se pone encima de lo que había (o de lo aparcado): basta mandar lo que cambia.
    const base = (i) => cartillasActuales?.[i] || cartillasAparcadas?.[i] || {};
    const cartillas = normalizarCartillas(b.cartillas.map((c, i) => ({ ...base(i), ...limpiarCartilla(c) })));
    if (!cartillas) return { error: `Cartillas no válidas: dos o tres, cada una con nombre, dibujo, un premio y de 1 a ${MAX_META_CARTILLA} puntos` };
    // De tres a dos: la tercera se aparca, como la segunda al pasar a una.
    const aparcar = juntarAparcadas(cartillas, juntarAparcadas(cartillasActuales, cartillasAparcadas));
    if (aparcar && aparcar.length > cartillas.length) patch.cartillasAparcadas = aparcar;
    // La primera cartilla ES la de siempre: su meta y su premio son los del negocio.
    Object.assign(patch, { cartillas, meta: cartillas[0].meta, premio: cartillas[0].premio });
  }
  return { patch };
}

/**
 * Lo que se aparca: las de ahora y, detrás, las que ya estaban aparcadas de más
 * (una tercera aparcada no se pierde al pasar luego de dos a una).
 */
function juntarAparcadas(ahora, antes) {
  if (!ahora) return antes || null;
  return [...ahora, ...(antes || []).slice(ahora.length)].slice(0, MAX_CARTILLAS);
}

/** De una cartilla que llega, solo lo que se puede cambiar (lo que no venga, se queda). */
function limpiarCartilla(c) {
  const out = {};
  if (!c || typeof c !== "object") return out;
  for (const k of ["nombre", "marca", "meta", "premio", "modo", "forma"]) if (c[k] !== undefined) out[k] = c[k];
  return out;
}

// ---------------------------------------------------------------- admin
const texto = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const HEX = /^#[0-9a-f]{6}$/i;

const MAX_META_CARTILLA = 20; // dos filas de más de veinte ya no se distinguen en la banda

/**
 * Las cartillas de una tienda que lleva dos o tres en el mismo pase (ver
 * lib/cartillas.js), o null si no valen. Solo acepta dos o tres: una lista a
 * medias no se adivina.
 * @param {unknown} lista
 * @returns {{nombre:string, marca:string, meta:number, premio:string}[] | null}
 */
export function normalizarCartillas(lista) {
  if (!Array.isArray(lista) || lista.length < MIN_CARTILLAS || lista.length > MAX_CARTILLAS) return null;
  const out = [];
  for (const c of lista) {
    const nombre = texto(c?.nombre, 24);
    const premio = texto(c?.premio, 64);
    const marca = resolverMarca(c?.marca);
    const meta = Math.round(Number(c?.meta));
    if (!nombre || !premio || !marca || !(meta >= 1 && meta <= MAX_META_CARTILLA)) return null;
    // Cómo cuenta y con qué casilla: cada una la suya. Sin ellos, los del tema.
    const extra = {};
    // Uno retirado (la luna…) se guarda ya como su sustituto.
    if (resolverModo(c.modo)) extra.modo = resolverModo(c.modo);
    if (FORMAS.includes(c.forma)) extra.forma = c.forma;
    out.push({ nombre, marca, meta, premio, ...extra });
  }
  return out;
}

/**
 * Las piezas con las que se dibuja el pase (ver lib/apple/dibujo.js).
 * Solo devuelve las que vengan y sean válidas; el resto lo pone el estilo.
 * El texto de la marca se limpia a lo que se sabe dibujar ("Café 68" -> "CAFE").
 * @returns {{marca?:string, forma?:string, banda?:string, texto?:string}}
 */
export function piezasDeDibujo(origen) {
  const o = origen && typeof origen === "object" ? origen : {};
  const piezas = {};
  const marca = resolverMarca(o.marca);
  if (marca) piezas.marca = marca;
  if (FORMAS.includes(o.forma)) piezas.forma = o.forma;
  // "foto": la de la tienda (tema.fondoFoto, lib/propios.js); si es suya lo mira el servidor.
  if (BANDAS.includes(o.banda) || o.banda === "foto") piezas.banda = o.banda;
  if (resolverModo(o.modo)) piezas.modo = resolverModo(o.modo);
  if (MODOS_DOBLES.includes(o.doble) || o.doble === "llenar") piezas.doble = o.doble;
  if (CIFRAS.includes(o.cifras)) piezas.cifras = o.cifras;
  if (BARRAS.includes(o.barras)) piezas.barras = o.barras;
  // La línea "● Abierto hasta las 14:00" en la banda: encendida salvo que se apague.
  if (typeof o.abierto === "boolean") piezas.abierto = o.abierto;
  // El fondo de la tarjeta en Google Wallet (Google solo deja UN color): el de la
  // tienda (de partida), el de la tarjeta de Apple, u otro.
  if (o.google === "acento" || o.google === "tarjeta" || HEX.test(String(o.google || ""))) piezas.google = o.google;
  if (typeof o.texto === "string") piezas.texto = normalizarTextoMarca(o.texto);
  return piezas;
}

/**
 * Datos de un negocio NUEVO (formulario del admin). Solo pide lo imprescindible:
 * el resto del tema sale del estilo elegido y se puede afinar después.
 * `tiposNuevos`: si se puede elegir uno de lib/tipos (lib/tipos/disponibles.js). Nace con lo
 * de partida de su `sector`; `programas` va con lo demás de la config (`crearNegocio`).
 * @returns {{datos:object, programas?:object} | {error:string}}
 */
export function datosNegocioNuevo(body, { esSlug, ESTILOS, temaPorDefecto, tiposNuevos = false }) {
  const b = body && typeof body === "object" ? body : {};
  const slug = texto(b.slug, 32)?.toLowerCase();
  const nombre = texto(b.nombre, 60);
  if (!slug || !esSlug(slug)) return { error: "Identificador no válido (minúsculas, números y guiones; mín. 2)" };
  if (!slugDeTiendaLibre(slug)) {
    return { error: "Ese identificador se confunde con un usuario de acceso: no puede acabar en -caja ni en -manager, ni ser victor o diego" };
  }
  if (!nombre) return { error: "Ponle un nombre al negocio" };

  const nuevo = Object.hasOwn(TIPOS, String(b.tipo));
  if (nuevo && !tiposNuevos) return { error: "Ese tipo de tarjeta aún no se puede elegir" };
  const tipo = nuevo || b.tipo === "descuento" ? b.tipo : "sellos";
  const estilo = ESTILOS.includes(b.estilo) ? b.estilo : "coffee";
  const accent = HEX.test(String(b.accent || "")) ? b.accent : undefined;
  const emoji = texto(b.emoji, 4) || undefined;
  // Piezas del dibujo: lo que no venga (o no valga) lo pone el estilo elegido.
  const dibujo = piezasDeDibujo(b);

  const meta = tipo === "descuento" ? 1 : Math.max(1, Math.min(50, Math.round(Number(b.meta) || 8)));
  const premio = texto(b.premio, 128) || (tipo === "descuento" ? "descuento" : "premio");
  const acciones = tipo === "descuento" ? ["canjear"] : ["sellar", "canjear"];

  return {
    datos: {
      slug, nombre, tipo, meta, premio, acciones,
      tema: temaPorDefecto({ estilo, emoji, accent, ...dibujo }),
      brief: texto(b.brief, 4000) || "",
    },
    ...(nuevo ? { programas: { [tipo]: programaDePartida(tipo, b.sector) } } : {}),
  };
}

/** La config con la que nace un tipo de lib/tipos en un sector ("hosteleria", "belleza", "comercio"). */
export const programaDePartida = (tipo, sector = null) =>
  normalizarPrograma(tipo, Object.hasOwn(TIPOS[tipo]?.sectores ?? {}, String(sector)) ? TIPOS[tipo].sectores[sector] : null);

/**
 * Patch del admin sobre un negocio existente: además de lo del manager puede
 * tocar el nombre, el tema y el brief.
 *
 * Si el tema trae un `estilo` válido se entiende como CAMBIO DE PLANTILLA: se
 * vuelve a sembrar la paleta entera desde ese estilo y encima se aplican los
 * retoques que vengan. Sin `estilo`, solo se tocan los campos enviados.
 *
 * @returns {{patch:object} | {error:string}}
 */
export function patchNegocioAdmin(body, accionesValidas, opciones = {}) {
  const b = body && typeof body === "object" ? body : {};
  const r = patchNegocio(b, accionesValidas, opciones);
  if (r.error) return r;
  const patch = r.patch;

  if (typeof b.brief === "string") patch.brief = b.brief.trim().slice(0, 4000);
  // Quién es la tienda ante la ley (razón social, NIF, dirección, email): solo el
  // admin, con el contrato firmado delante. null lo quita.
  if ("legal" in b) patch.legal = normalizarLegal(b.legal);
  return { patch };
}

/**
 * El tema que llega del admin o del editor del manager, limpio.
 *
 * Si trae un `estilo` válido se entiende como CAMBIO DE PLANTILLA: se vuelve a
 * sembrar la paleta entera desde ese estilo y encima se aplican los retoques
 * que vengan. Por eso quien guarda manda TODOS sus colores: los que no mande
 * vuelven a ser los de la plantilla.
 */
function temaDePatch(t, { ESTILOS, temaPorDefecto }) {
  const cambiaPlantilla = temaPorDefecto && ESTILOS.includes(t.estilo);
  const tema = {
    // Una plantilla nueva viene sin color de detalles salvo que traiga el suyo: si
    // no, el blanco de la tarjeta verde se quedaría en la cafetería de siempre.
    ...(cambiaPlantilla ? { detalle: null, ...temaPorDefecto({ estilo: t.estilo }) } : {}),
    ...piezasDeDibujo(t),
  };
  for (const clave of ["emoji", "atras"]) {
    const v = texto(t[clave], clave === "emoji" ? 4 : 200);
    if (v) tema[clave] = v;
  }
  for (const clave of ["accent", "cardBg", "ink", "pageInk"]) {
    if (HEX.test(String(t[clave] || ""))) tema[clave] = t[clave];
  }
  // El color del logo, los sellos y las etiquetas del pase, si no es el de la
  // tienda (lib/kits.js). null lo quita: vuelve a ser el de la tienda.
  if (t.detalle === null) tema.detalle = null;
  else if (HEX.test(String(t.detalle || ""))) tema.detalle = t.detalle;
  // La imagen propia del logo (lib/logo.js): null la quita y vuelve el dibujo.
  const logo = validarLogoImagen(t.logoImagen);
  if (logo !== undefined) tema.logoImagen = logo;
  // El logo ancho de la cabecera (lib/logo.js): null lo quita.
  const ancho = validarLogoAncho(t.logoAncho);
  if (ancho !== undefined) tema.logoAncho = ancho;
  // La foto del fondo de la banda (lib/propios.js): null la quita.
  const foto = validarFondoFoto(t.fondoFoto);
  if (foto !== undefined) tema.fondoFoto = foto;
  return tema;
}

/**
 * Nota sobre un campo del pase: "esto debería ser X". La clave identifica el
 * campo dentro de la vista previa (p. ej. "apple.premio" o "google.puntos").
 * @returns {{clave:string, texto:string|null} | {error:string}}
 */
export function notaDeCampo(body) {
  const b = body && typeof body === "object" ? body : {};
  const clave = texto(b.clave, 60);
  if (!clave || !/^[a-z0-9.\-_]+$/i.test(clave)) return { error: "Campo no válido" };
  return { clave, texto: texto(b.texto, 1000) }; // null borra la nota
}
