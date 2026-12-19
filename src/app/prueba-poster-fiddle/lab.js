import sharp from "sharp";
import QRCode from "qrcode";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { svgLogoLacre, svgIconoLacre } from "@/lib/lacre";
import { svgTexto, anchoTexto } from "@/lib/apple/texto";

// ============================================================================
// LABORATORIO DEL PASE DE PÓSTER (iOS 27), solo en la web de dev
// ----------------------------------------------------------------------------
// Pases fijos para responder en un iPhone de verdad lo que Apple no publica:
//
// - «rejilla»: el arte es una cuadrícula con sus coordenadas en puntos y cada campo
//   dice cuál es. Se ve dónde pone Wallet cabecera, primarios, pie y su QR, qué tapa
//   y si oscurece o desenfoca el arte. Con 1 a 4 primarios y con o sin QR de Apple.
// - «foto»: el arte de la imagen que hizo Codex (arte/*.jpg, recortado y ampliado de
//   su captura, sin las letras) con nivel, título y QR dibujados encima por nosotros.
// - «cambio»: la misma tarjeta (mismo serial) primero solo storeCard con banda y luego
//   con posterGeneric: ¿una tarjeta ya instalada pasa a póster al ponerse al día?
//
// Todas llevan también `storeCard` con su banda: lo que ve un iPhone con iOS 26.
// Sin base, sin APNs y sin web service (la web de dev está tras el acceso de Vercel):
// aquí no se puede probar que avisen. Eso, en producción con una tienda de prueba.
// ============================================================================

// Del disco, no con import: Next convertiría las imágenes en URLs públicas. En Vercel
// viajan con la función por `outputFileTracingIncludes` (next.config.mjs).
const leer = (fichero) => readFile(path.join(process.cwd(), "src/app/prueba-poster-fiddle/arte", fichero));

const NIVELES = {
  plata: { nombre: "Plata", puntos: 11, descuento: 5, base: "#10152e", tinta: "#eef0ff", linea: "#b9c9ff", progreso: "1 punto para Oro" },
  oro: { nombre: "Oro", puntos: 18, descuento: 10, base: "#0b281c", tinta: "#fff5db", linea: "#f5d894", progreso: "7 puntos para Diamante" },
  diamante: { nombre: "Diamante", puntos: 25, descuento: 15, base: "#2e0817", tinta: "#fff4ea", linea: "#bcf5f3", progreso: "Nivel máximo alcanzado" },
};

const campo = (key, label, value, extra = {}) => ({ key, label, value, ...extra });
const rgb = (hex) => "rgb(" + hex.slice(1).match(/../g).map((c) => parseInt(c, 16)).join(", ") + ")";
const serie = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const centrado = (texto, centro, y, tam, color, grueso = false) =>
  svgTexto(texto, { x: centro - anchoTexto(texto, tam, grueso) / 2, y, tam, color, grueso });

/** Qué pase pide la URL, o null. Lo que no sea una de las opciones vuelve a la de partida. */
export function pedidoDelLab(sp) {
  const lab = sp.get("lab");
  if (lab === null) return null;
  const qr = sp.get("qr");
  if (lab === "rejilla") {
    const p = Math.min(4, Math.max(1, parseInt(sp.get("p"), 10) || 2));
    return { lab, p, qr: qr === "no" ? "no" : "apple" };
  }
  if (lab === "foto") {
    const nivel = NIVELES[sp.get("nivel")] ? sp.get("nivel") : "oro";
    return { lab, nivel, qr: qr === "apple" ? "apple" : "dibujado" };
  }
  if (lab === "cambio") return { lab, paso: sp.get("paso") === "2" ? 2 : 1, nivel: "oro" };
  return { lab: "indice" };
}

const serialDe = (p) =>
  p.lab === "rejilla" ? `fiddle-lab-rejilla-${p.p}-${p.qr}`
  : p.lab === "foto" ? `fiddle-lab-foto-${p.nivel}-${p.qr}`
  : "fiddle-lab-cambio";

// --- Dibujos -----------------------------------------------------------------

/** La cuadrícula de calibrar, 358×448 pt: raya fina cada 10, marcada y con su cifra cada 50. */
function svgRejilla() {
  const W = 358, H = 448;
  const finas = serie(36, (i) => `<path d="M${i * 10} 0V${H}"/>`) + serie(45, (i) => `<path d="M0 ${i * 10}H${W}"/>`);
  const gruesas = serie(8, (i) => `<path d="M${i * 50} 0V${H}"/>`) + serie(9, (i) => `<path d="M0 ${i * 50}H${W}"/>`);
  // Cada 50 pt la cifra de la y en tres columnas y la de la x arriba y abajo: algo queda a la vista.
  const cifras = serie(9, (i) => [8, 158, 308].map((x) => svgTexto(String(i * 50), { x: x + 2, y: i * 50 + 9, tam: 8, color: "#ffffff" })).join(""))
    + serie(8, (i) => [24, 224, 424].map((y) => svgTexto(String(i * 50), { x: i * 50 + 2, y, tam: 7, color: "#ffe08a" })).join(""));
  // Franjas de color de borde a borde: si Wallet oscurece o desenfoca, se nota en el degradado.
  const franjas = ["#c0392b", "#d68910", "#27ae60", "#2471a3", "#7d3c98", "#c0392b", "#d68910", "#27ae60", "#2471a3"]
    .map((c, i) => `<rect y="${i * 50}" width="${W}" height="50" fill="${c}" opacity=".55"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1074" height="1344" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="#14161c"/>${franjas}
    <g fill="none" stroke="#ffffff" stroke-width=".25" opacity=".35">${finas}</g>
    <g fill="none" stroke="#ffffff" stroke-width=".8">${gruesas}</g>
    <circle cx="179" cy="224" r="4" fill="#fff"/>${cifras}</svg>`;
}

/** La banda de iOS 26 para la rejilla: rayas cada 25 pt con su cifra. */
function svgBandaRejilla() {
  const W = 375, H = 123;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1125" height="369" viewBox="0 0 ${W} ${H}">
    <rect width="${W}" height="${H}" fill="#2471a3"/>
    <g stroke="#fff" stroke-width=".6">${serie(16, (i) => `<path d="M${i * 25} 0V${H}"/>`)}${serie(5, (i) => `<path d="M0 ${i * 25}H${W}"/>`)}</g>
    ${serie(15, (i) => svgTexto(String(i * 25), { x: i * 25 + 2, y: 60, tam: 8, color: "#fff" }))}
    ${centrado("BANDA iOS 26", W / 2, 100, 14, "#ffffff")}</svg>`;
}

/** Lo que dibujamos nosotros encima del arte de Codex: nivel, título y QR. */
function svgEncima(n, serial, qr, titulo) {
  let placa = "";
  if (qr === "dibujado") {
    const m = QRCode.create(serial, { errorCorrectionLevel: "M" }).modules;
    const lado = m.size + 8;
    const pix = serie(m.size, (y) => serie(m.size, (x) => (m.get(y, x) ? `M${x + 4} ${y + 4}h1v1h-1Z` : "")));
    placa = `<g transform="translate(226 222)"><rect width="96" height="96" fill="#fff" rx="8"/>
      <path d="${pix}" transform="scale(${96 / lado})" fill="#000" shape-rendering="crispEdges"/></g>`;
  }
  const izquierda = qr === "dibujado";
  const cx = izquierda ? 118 : 179;
  const escala = n.nombre.length > 5 ? 0.105 : 0.13;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1074" height="1344" viewBox="0 0 358 448">
    ${centrado("N I V E L   A C T U A L", cx, 246, 8.6, n.tinta)}
    <g transform="translate(${cx} 289) scale(${escala})" fill="${n.tinta}" stroke="${n.tinta}" stroke-width="8" stroke-linejoin="round"><path d="${titulo}"/></g>
    ${placa}</svg>`;
}

// --- pass.json -----------------------------------------------------------------

function passJson(p, config) {
  const serialNumber = serialDe(p);
  const base = {
    formatVersion: 1, passTypeIdentifier: config.passTypeId, teamIdentifier: config.teamId,
    serialNumber, organizationName: "fiddle",
  };
  const atras = [campo("lab", "Laboratorio", "Prueba de iOS 27 sin valor en caja. Serial: " + serialNumber)];
  const acciones = [
    { identifier: "ventajas", type: "membershipBenefits", url: "https://www.fiddle.es" },
    { identifier: "premios", type: "viewOffersRewards", url: "https://www.fiddle.es" },
  ];

  if (p.lab === "rejilla") {
    const primarios = ["Uno", "Dos", "Tres", "Cuatro"].slice(0, p.p).map((valor, i) =>
      campo("p" + (i + 1), "PRIMARIO " + (i + 1), valor));
    return {
      ...base, description: "fiddle · laboratorio · rejilla",
      backgroundColor: "rgb(20, 22, 28)", foregroundColor: "rgb(255, 255, 255)", labelColor: "rgb(255, 224, 138)",
      ...(p.qr === "apple" ? { barcodes: [{ format: "PKBarcodeFormatQR", message: serialNumber, messageEncoding: "iso-8859-1" }] } : {}),
      posterGeneric: {
        headerFields: [campo("h", "CABECERA", "H")],
        primaryFields: primarios,
        footerFields: [campo("pie1", "PIE 1", "Pie uno"), campo("pie2", "PIE 2", "Pie dos")],
        backFields: atras,
      },
      storeCard: {
        headerFields: [campo("h", "CABECERA", "H")],
        secondaryFields: primarios.slice(0, 3),
        auxiliaryFields: [campo("pie1", "PIE 1", "Pie uno")],
        backFields: atras,
      },
      featuredActions: acciones,
    };
  }

  const n = NIVELES[p.nivel];
  const club = campo("club", "", "CLUB ✦ 024");
  const saldos = [campo("descuento", "DESCUENTO FIJO", n.descuento + " %"), campo("puntos", "PUNTOS", String(n.puntos))];
  const tienda = {
    headerFields: [club],
    secondaryFields: [campo("nivel", "NIVEL", n.nombre), ...saldos],
    auxiliaryFields: [campo("progreso", "", n.progreso)],
    backFields: atras,
  };
  const json = {
    ...base, description: "fiddle · laboratorio · " + n.nombre,
    backgroundColor: rgb(n.base), foregroundColor: rgb(n.tinta), labelColor: rgb(n.linea),
    ...(p.qr === "apple" || p.lab === "cambio" ? { barcodes: [{ format: "PKBarcodeFormatQR", message: serialNumber, messageEncoding: "iso-8859-1" }] } : {}),
    storeCard: tienda,
    featuredActions: acciones,
  };
  if (p.lab === "cambio" && p.paso === 1) return json;
  return {
    ...json,
    posterGeneric: {
      headerFields: [club],
      primaryFields: saldos,
      footerFields: [campo("progreso", "", n.progreso)],
      backFields: atras,
    },
  };
}

// --- Imágenes y firma ------------------------------------------------------------

const escalas = async (nombre, original, ancho) => Object.fromEntries(await Promise.all([1, 2, 3].map(async (k) =>
  [nombre + (k === 1 ? "" : `@${k}x`) + ".png", await sharp(original).resize(ancho * k).png().toBuffer()])));

/** El arte del póster de este pase, ya compuesto (también sirve para mirarlo con ?ver=arte). */
export async function arteDelLab(p, titulos) {
  if (p.lab === "rejilla") return sharp(Buffer.from(svgRejilla())).png().toBuffer();
  const n = NIVELES[p.nivel];
  const encima = Buffer.from(svgEncima(n, serialDe(p), p.lab === "cambio" ? "apple" : p.qr, titulos[p.nivel]));
  return sharp(await leer(p.nivel + ".jpg")).composite([{ input: encima }]).png().toBuffer();
}

async function bandaDelLab(p) {
  if (p.lab === "rejilla") return sharp(Buffer.from(svgBandaRejilla())).png().toBuffer();
  return sharp(await leer(p.nivel + "-banda.jpg")).png().toBuffer();
}

export async function pkpassDelLab(p, config, firmar, titulos) {
  const n = p.lab === "rejilla" ? { tinta: "#ffffff", base: "#14161c" } : NIVELES[p.nivel];
  const icono = await sharp(Buffer.from(svgIconoLacre({ color: n.tinta, fondo: n.base }))).resize(192).png().toBuffer();
  const logo = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="660" height="210" viewBox="0 0 660 210">'
    + svgLogoLacre({ color: n.tinta }) + "</svg>");
  const json = passJson(p, config);
  const archivos = {
    "pass.json": Buffer.from(JSON.stringify(json)),
    ...(await escalas("icon", icono, 29)),
    ...(await escalas("logo", logo, 112)),
    // El póster no enseña `logo`; probamos si `primaryLogo` es su logo (lo llevaba la prueba de Codex).
    ...(json.posterGeneric ? await escalas("primaryLogo", logo, 112) : {}),
    ...(await escalas("strip", await bandaDelLab(p), 375)),
    ...(json.posterGeneric ? await escalas("artwork", await arteDelLab(p, titulos), 358) : {}),
  };
  return firmar(archivos, config);
}

// --- La página con todos -----------------------------------------------------------

export function indiceDelLab(base) {
  const fila = (q, texto, nota) => `<a href="${base}?${q}&ver=descargar"><b>${texto}</b><br><small>${nota}</small></a>`;
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>fiddle · laboratorio iOS 27</title>
    <style>body{background:#14161c;color:#f4f1ea;max-width:460px;margin:5vh auto;padding:20px;font:16px/1.45 system-ui}
    a{display:block;color:inherit;text-decoration:none;padding:12px 0;border-top:1px solid #ffffff2e}small{opacity:.7}h2{margin-top:32px}</style>
    <h1>Laboratorio del póster</h1><p>Pases sin valor en caja. En iOS 27 se ve el póster; en iOS 26, la tarjeta de siempre con su banda.</p>
    <h2>1 · Dónde pone Wallet cada cosa</h2>
    ${[1, 2, 4].map((p) => fila(`lab=rejilla&p=${p}&qr=apple`, `Rejilla · ${p} primario${p > 1 ? "s" : ""} · QR de Apple`, "Haz captura: las cifras dicen los puntos de cada sitio.")).join("")}
    ${fila("lab=rejilla&p=2&qr=no", "Rejilla · 2 primarios · sin QR", "Lo mismo sin el QR de Apple: ¿qué ocupa su hueco?")}
    <h2>2 · El arte de la imagen de Codex</h2>
    ${["plata", "oro", "diamante"].map((n) => fila(`lab=foto&nivel=${n}&qr=dibujado`, `${NIVELES[n].nombre} · QR dibujado en la esquina`, "Arte recortado de la captura y ampliado; nivel, título y QR los dibujamos nosotros.")).join("")}
    ${fila("lab=foto&nivel=oro&qr=apple", "Oro · con el QR de Apple", "Para comparar: el QR en el centro, sobre la medalla.")}
    <h2>3 · ¿Una tarjeta instalada pasa a póster?</h2>
    ${fila("lab=cambio&paso=1", "Paso 1 · tarjeta de siempre (storeCard)", "Añádela a Wallet.")}
    ${fila("lab=cambio&paso=2", "Paso 2 · la misma, ahora con póster", "Mismo serial. Ábrela con la del paso 1 ya en Wallet: ¿la sustituye y cambia de aspecto?")}
    <p><small>Solo prueba · fiddle-dev</small></p></html>`;
}
