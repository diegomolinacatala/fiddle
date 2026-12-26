import { camposDelPase } from "../apple/pase";
import { stripDelPase, svgLogo, colorDelPase, temaDelPase } from "../apple/dibujo";
import { WALLET as W, colocarFila } from "../vistaWallet";
import { aPantallaCompleta } from "../poster/clasicas";
import { ancho, linea } from "./texto";

// ============================================================================
// LA TARJETA DE WALLET EN PEQUEÑO, EN SVG
// ----------------------------------------------------------------------------
// La cabecera, la banda y la fila de debajo, como CaraDelPase pero en un trozo de
// SVG para el imprimible: camposDelPase(), stripDelPase() y svgLogo(), las mismas
// funciones que el pase de verdad (nada de maquetas paralelas). Sin el QR: en el
// mostrador el QR es el del tap, no el de un cliente.
//
// En una tienda con uno de los tipos de lib/tipos, su tarjeta es una imagen a pantalla
// completa que dibuja el servidor (lib/poster, 600 KB de letras): aquí llega ya hecha en
// `recursos.arte` y solo se recorta.
// ============================================================================

const n = (v) => +Number(v).toFixed(3);

/**
 * Mete un SVG suelto dentro de otro en (x, y, w, h). Cambia sus id para que no
 * choquen con los del resto de la hoja (`prefijo` único por trozo).
 */
export function anidar(svg, { x, y, w, h, prefijo, recorte = "xMidYMid meet" }) {
  const apertura = svg.match(/^<svg[^>]*>/)?.[0] || "";
  const vb = apertura.match(/viewBox="([^"]+)"/)?.[1]
    || `0 0 ${apertura.match(/width="([\d.]+)/)?.[1] || 100} ${apertura.match(/height="([\d.]+)/)?.[1] || 100}`;
  const cuerpo = svg.slice(apertura.length).replace(/<\/svg>\s*$/, "")
    .replace(/\bid="([^"]+)"/g, `id="${prefijo}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefijo}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${prefijo}$1"`);
  return `<svg x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" viewBox="${vb}" preserveAspectRatio="${recorte}" overflow="hidden">${cuerpo}</svg>`;
}

/** El cliente de ejemplo de la tarjeta pequeña: las cartillas a medias, como en Tienda. */
export function clienteDeEjemplo(negocio) {
  const aMedias = (meta) => Math.max(1, Math.round((meta || 1) * 0.6));
  return {
    serial: "ejemplo-0000-0000-0000-000000000000",
    codigo: "ABC",
    sellos: aMedias(negocio?.cartillas?.[0]?.meta ?? negocio?.meta),
    sellos2: negocio?.cartillas?.[1] ? aMedias(negocio.cartillas[1].meta) - 1 : 0,
    sellos3: negocio?.cartillas?.[2] ? aMedias(negocio.cartillas[2].meta) - 2 : 0,
    premios: 0, guardados: 0, visitas: 5,
  };
}

/**
 * El arte de una tarjeta a pantalla completa y el trozo que se enseña, en sus puntos: lo que
 * Wallet deja ver a lo ancho y, de alto, la marca y la escena. Lo de debajo es el sitio que
 * Wallet tapa con el QR del cliente y sus campos: aquí sería un hueco, y un segundo código en
 * el mostrador se escanearía por error.
 * Las medidas son las de lib/poster/medidas.js, que no se importa porque esto va al navegador
 * (tests/imprimibles.test.js comprueba que casan).
 */
export const ARTE = { ancho: 358, alto: 448, x0: 20, x1: 338, corte: 224 };

function arteSvg(arte, { anchoMm, prefijo }) {
  const w = ARTE.x1 - ARTE.x0, h = ARTE.corte;
  const s = anchoMm / w; // mm por punto del arte
  const radio = n((w * W.radio) / W.ancho); // el de la tarjeta de siempre, a su escala
  const clip = `${prefijo}c`;
  const svg = `<g transform="scale(${+s.toPrecision(5)})">
    <defs><clipPath id="${clip}"><rect width="${w}" height="${h}" rx="${radio}"/></clipPath></defs>
    <g clip-path="url(#${clip})"><image href="${arte.href}" x="${-ARTE.x0}" y="0" width="${ARTE.ancho}" height="${ARTE.alto}" preserveAspectRatio="none"/></g>
    <rect x=".6" y=".6" width="${w - 1.2}" height="${h - 1.2}" rx="${radio}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2"/>
  </g>`;
  return { svg, alto: n(h * s) };
}

/** ¿Se puede dibujar su tarjeta en pequeño? La de pantalla completa, solo con su arte: sin él saldría una que no es la suya. */
export const conTarjetaPequena = (negocio, recursos = {}) => !aPantallaCompleta(negocio) || Boolean(recursos?.arte);

/**
 * La tarjeta, `anchoMm` de ancho, con la esquina de arriba a la izquierda en (0, 0).
 * `recursos.logoAncho` / `recursos.logoImagen`: { href, ancho? , opaco? } para las
 * imágenes que sube la tienda (data URI en el servidor, /api/logo en el navegador).
 * `recursos.arte`: { href }, la tarjeta de ejemplo de una tienda que la lleva a pantalla completa.
 * Devuelve { svg, alto }.
 */
export function tarjetaSvg(negocio, { anchoMm, recursos = {}, prefijo = "t" }) {
  if (aPantallaCompleta(negocio)) return arteSvg(recursos.arte, { anchoMm, prefijo });
  const t = negocio.tema || {};
  const s = anchoMm / W.ancho; // mm por punto de Wallet
  const p = (v) => n(v * s);
  const cliente = clienteDeEjemplo(negocio);
  const { headerFields = [], secondaryFields = [], auxiliaryFields = [] } = camposDelPase(cliente, negocio);
  const banda = stripDelPase(negocio, cliente);
  const campos = [...secondaryFields, ...auxiliaryFields];
  const medir = (texto, tam) => ancho(texto, tam);
  const fila = colocarFila(campos, {
    total: W.ancho - W.margen * 2, hueco: W.hueco, max: W.valor, min: W.valorMin,
    medir, etiquetas: campos.map((f) => medir(String(f.label || "").toUpperCase(), W.etiqueta)),
  });
  const maxLineas = Math.max(1, ...fila.map((f) => f.lineas.length));
  const tamFila = Math.max(...fila.map((f) => f.tam), W.valorMin);
  const altoCampos = campos.length ? W.arribaCampos + W.etiqueta * 1.2 + 3 + maxLineas * tamFila * 1.18 + 16 : 18;
  const alto = W.cabecera + W.banda + altoCampos;
  const tinta = t.ink || "#ffffff";
  const etiquetaColor = colorDelPase(t);

  const partes = [];
  // Cabecera: logo, nombre (sin él con logo ancho, como en Wallet) y los campos de la derecha.
  const yLogo = (W.cabecera - W.logo) / 2;
  let xNombre = W.margen + W.logo + 12;
  if (recursos.logoAncho) {
    const w = W.logo * (recursos.logoAncho.ancho || 1);
    partes.push(`<image href="${recursos.logoAncho.href}" x="${W.margen}" y="${yLogo}" width="${w}" height="${W.logo}" preserveAspectRatio="xMinYMid meet"/>`);
  } else if (recursos.logoImagen) {
    partes.push(`<image href="${recursos.logoImagen.href}" x="${W.margen}" y="${yLogo}" width="${W.logo}" height="${W.logo}"/>`);
  } else {
    partes.push(anidar(svgLogo(temaDelPase(t)), { x: W.margen, y: yLogo, w: W.logo, h: W.logo, prefijo: `${prefijo}l` }));
  }
  let derecha = W.ancho - W.margen;
  for (const f of [...headerFields].reverse()) {
    const valor = String(f.value ?? "");
    const etiqueta = String(f.label || "").toUpperCase();
    const w = Math.max(ancho(valor, W.valorCabecera), ancho(etiqueta, W.etiqueta));
    partes.push(linea(etiqueta, { x: derecha, y: W.cabecera / 2 - 4, tam: W.etiqueta, color: etiquetaColor, alinear: "derecha" }));
    partes.push(linea(valor, { x: derecha, y: W.cabecera / 2 + 17, tam: W.valorCabecera, color: tinta, alinear: "derecha" }));
    derecha -= w + 12;
  }
  if (!recursos.logoAncho && negocio.nombre) {
    let nombre = String(negocio.nombre);
    while (nombre.length > 1 && xNombre + ancho(nombre, W.nombre) > derecha - 6) nombre = `${nombre.slice(0, -2).trimEnd()}…`;
    partes.push(linea(nombre, { x: xNombre, y: W.cabecera / 2 + 6, tam: W.nombre, color: tinta }));
  }
  // La banda: Wallet la pinta más alta que su imagen y recorta los lados (cover).
  partes.push(anidar(banda.svg, { x: 0, y: W.cabecera, w: W.ancho, h: W.banda, prefijo: `${prefijo}b`, recorte: "xMidYMid slice" }));
  // La fila de debajo de la banda.
  // Como en Wallet: repartidos de lado a lado (el primero a la izquierda, el último a la derecha).
  const libre = W.ancho - W.margen * 2 - fila.reduce((a, f) => a + f.ancho, 0);
  const entre = campos.length > 1 ? Math.max(W.hueco, libre / (campos.length - 1)) : 0;
  let x = W.margen;
  const yEtiqueta = W.cabecera + W.banda + W.arribaCampos + W.etiqueta;
  campos.forEach((f, i) => {
    const etiqueta = String(f.label || "").toUpperCase();
    partes.push(linea(etiqueta, { x, y: yEtiqueta, tam: W.etiqueta, color: etiquetaColor }));
    fila[i].lineas.forEach((l, j) => {
      partes.push(linea(l, { x, y: yEtiqueta + 3 + fila[i].tam * (1.0 + j * 1.18), tam: fila[i].tam, color: tinta }));
    });
    x += fila[i].ancho + entre;
  });

  const clip = `${prefijo}c`;
  const svg = `<g transform="scale(${n(s)})">
    <defs><clipPath id="${clip}"><rect width="${W.ancho}" height="${n(alto)}" rx="${W.radio}"/></clipPath>
    <linearGradient id="${prefijo}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <g clip-path="url(#${clip})">
      <rect width="${W.ancho}" height="${n(alto)}" fill="${t.cardBg || "#222"}"/>
      <rect width="${W.ancho}" height="${W.cabecera}" fill="url(#${prefijo}g)"/>
      ${partes.join("")}
    </g>
    <rect x=".6" y=".6" width="${W.ancho - 1.2}" height="${n(alto - 1.2)}" rx="${W.radio}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2"/>
  </g>`;
  return { svg, alto: p(alto) };
}
