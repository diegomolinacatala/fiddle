import sharp from "sharp";
import forge from "node-forge";
import { toBuffer } from "do-not-zip";
import { createHash } from "node:crypto";
import { svgIconoLacre } from "@/lib/lacre";
import QRCode from "qrcode";
import { configApple } from "@/lib/apple/config";
import { svgMarca } from "@/lib/apple/dibujo";
import { svgTexto, anchoTexto } from "@/lib/apple/texto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Muestra cerrada, sin acceso a la base, APNs ni datos aportados por el visitante.
const url = "https://fiddle-dev.vercel.app/prueba-poster-fiddle";
const fondo = "#204939";
const tinta = "#fff6dd";
const fichas = [
  { nombre: "Cookies", marca: "galleta", puntos: 6, meta: 8, caja: [72, 452], color: "#ffc586" },
  { nombre: "Cafés", marca: "taza", puntos: 3, meta: 8, caja: [100, 378], color: "#afe6bc" },
];
const serial = "fiddle-laboratorio-poster-01";
const campo = (key, label, value) => ({ key, label, value });
const cuenta = f => f.puntos + " de " + f.meta;
const falta = f => "Faltan " + (f.meta - f.puntos);
const centrado = (texto, centro, y, tam, color = tinta, grueso = false) =>
  svgTexto(texto, { x: centro - anchoTexto(texto, tam, grueso) / 2, y, tam, color, grueso });

function dibujo(f, x) {
  // El recorte sigue los límites de la tinta de cada dibujo de Fiddle.
  const [a, b] = f.caja;
  const alto = 68;
  const inicio = 56;
  const lado = alto * 512 / (b - a);
  const y = inicio - a * lado / 512;
  const corte = inicio + alto - alto * f.puntos / f.meta;
  const marca = svgMarca(f, 512, { fondo: null, color: f.color, escala: 1 })
    .replace("<svg ", '<svg x="' + (x - lado/2) + '" y="' + y + '" ')
    .replace('width="512" height="512"', 'width="' + lado + '" height="' + lado + '"');
  const pasos = Array.from({ length: f.meta }, (_, i) =>
    `<rect x="${x - 54 + i * 14}" y="173" width="10" height="5" rx="2.5" fill="${f.color}" opacity="${i < f.puntos ? 1 : .19}"/>`
  ).join("");
  return `<clipPath id="${f.marca}"><rect x="${x-80}" y="${corte}" width="160" height="90"/></clipPath>
    <g opacity=".19">${marca}</g><g clip-path="url(#${f.marca})">${marca}</g>`
    + centrado(f.puntos + "/" + f.meta, x, 161, 32, tinta, true) + pasos;
}

function arte(lacre) {
  // En el iPhone el QR empieza en y=197 y el pie tapa la banda desde y=341. Dejamos margen.
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1074" height="1344" viewBox="0 0 358 448">
    <rect width="358" height="448" fill="${fondo}"/>
    <path d="M179 60V177" stroke="${tinta}" opacity=".21"/>
    ${dibujo(fichas[0], 91)}${dibujo(fichas[1], 267)}
    ${centrado("CÓDIGO", 57, 286, 10)}${centrado("D27", 57, 312, 21)}
    <image x="284" y="269" width="36" height="36" xlink:href="data:image/png;base64,${lacre.toString("base64")}"/>
    ${centrado("fiddle", 302, 321, 14)}
  </svg>`);
}

function datos(config) {
  const backFields = [
    campo("prueba", "Solo demostración", "Saldos ficticios. Sin valor en caja."),
    campo("ventajas", "Cómo funciona", url + "?ver=ventajas"),
    campo("premios", "Premios", url + "?ver=premios"),
  ];
  return {
    formatVersion: 1, passTypeIdentifier: config.passTypeId, teamIdentifier: config.teamId,
    serialNumber: serial, organizationName: "fiddle", description: "Café · Prueba de puntos",
    backgroundColor: "rgb(32, 73, 57)", foregroundColor: "rgb(255, 246, 221)",
    labelColor: "rgb(199, 224, 204)", logoText: "Café",
    barcodes: [{ format: "PKBarcodeFormatQR", message: serial, messageEncoding: "iso-8859-1" }],
    posterGeneric: {
      headerFields: [campo("guardados", "GUARDADO", "1 café")],
      primaryFields: fichas.map(f => campo(f.marca, f.nombre.toUpperCase(), falta(f))),
      footerFields: [campo("aviso", "", "Prueba · Sin valor en caja")],
      backFields,
    },
    generic: {
      primaryFields: [campo("saldo", "GUARDADO", "1 café")],
      secondaryFields: fichas.map(f => campo(f.marca, f.nombre.toUpperCase(), cuenta(f))),
      auxiliaryFields: [campo("codigo", "CÓDIGO DE PRUEBA", "D27")],
      backFields,
    },
    featuredActions: [
      { identifier: "premios", type: "viewOffersRewards", url: url + "?ver=premios" },
      { identifier: "ventajas", type: "membershipBenefits", url: url + "?ver=ventajas" },
    ],
  };
}

// La versión instalada de passkit-generator filtra las claves nuevas de iOS 27.
// Firmamos únicamente este conjunto fijo de ficheros, sin modificar el firmador normal.
function firmar(archivos, config) {
  const hashes = Object.entries(archivos).map(([nombre, bytes]) =>
    [nombre, createHash("sha1").update(bytes).digest("hex")]);
  archivos["manifest.json"] = Buffer.from(JSON.stringify(Object.fromEntries(hashes)));
  const firma = forge.pkcs7.createSignedData();
  firma.content = forge.util.createBuffer(archivos["manifest.json"].toString("binary"));
  const cert = forge.pki.certificateFromPem(config.cert);
  firma.addCertificate(cert);
  firma.addCertificate(forge.pki.certificateFromPem(config.wwdr));
  const oid = forge.pki.oids;
  firma.addSigner({
    key: forge.pki.decryptRsaPrivateKey(config.key, config.passphrase || ""),
    certificate: cert, digestAlgorithm: oid.sha256,
    authenticatedAttributes: [
      { type: oid.contentType, value: oid.data },
      { type: oid.messageDigest }, { type: oid.signingTime, value: new Date() },
    ],
  });
  firma.sign({ detached: true });
  archivos.signature = Buffer.from(forge.asn1.toDer(firma.toAsn1()).getBytes(), "binary");
  return toBuffer(Object.entries(archivos).map(([path, data]) => ({ path, data })));
}

async function generar(config) {
  const archivos = { "pass.json": Buffer.from(JSON.stringify(datos(config))) };
  const icono = await sharp(Buffer.from(svgIconoLacre({ color: tinta, fondo }))).resize(192).png().toBuffer();
  const imagen = arte(icono);
  const logo = Buffer.from(svgMarca({ marca: "taza" }, 240, { fondo: null, color: tinta }));
  for (const [nombre, original, ancho] of [["icon", icono, 29], ["logo", logo, 38], ["primaryLogo", logo, 38], ["artwork", imagen, 358]]) {
    for (const n of [1, 2, 3]) {
      archivos[nombre + (n === 1 ? "" : "@" + n + "x") + ".png"] =
        await sharp(original).resize(ancho * n).png().toBuffer();
    }
  }
  return firmar(archivos, config);
}

let pase;
export async function GET(req) {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "dev")
    return new Response(null, { status: 404 });
  const ver = new URL(req.url).searchParams.get("ver");
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  if (ver === "qr") return new Response(await QRCode.toBuffer(url, { width: 600, margin: 4 }), {
    headers: { ...headers, "Content-Type": "image/png" },
  });
  if (ver === "ventajas" || ver === "premios") {
    const premios = ver === "premios";
    return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>fiddle · Prueba</title><body style="font:18px/1.5 system-ui;background:${fondo};color:${tinta};padding:8vw;max-width:480px;margin:auto">
      <b>fiddle · DEMO</b><h1>${premios ? "1 café guardado" : "Cómo funciona"}</h1>
      <p>${premios ? "En una tienda, enseña el QR en caja y pide usar tu café." : "Cada producto suma un punto en su cuenta. Al llegar a ocho, puedes disfrutar del premio o guardarlo."}</p>
      ${fichas.map(f => `<p>${f.nombre} · ${cuenta(f)}<br><progress style="width:100%;accent-color:${f.color}" value="${f.puntos}" max="${f.meta}"></progress></p>`).join("")}
      <a style="color:inherit" href="?ver=${premios ? "ventajas" : "premios"}">${premios ? "Cómo funciona" : "Ver premios"}</a>
      <p>Solo prueba · Sin valor en caja</p></body></html>`, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  }
  const config = configApple();
  if (!config) return new Response("Falta configurar Apple en dev.", { status: 503, headers });
  pase ??= generar(config).catch(error => { pase = null; throw error; });
  return new Response(await pase, { headers: { ...headers, "Content-Type": "application/vnd.apple.pkpass",
    "Content-Disposition": 'attachment; filename="Fiddle-Demo.pkpass"' } });
                                                                                     }
