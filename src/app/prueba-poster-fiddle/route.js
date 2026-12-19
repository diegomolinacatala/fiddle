import sharp from "sharp";
import forge from "node-forge";
import { toBuffer } from "do-not-zip";
import { createHash } from "node:crypto";
import { svgLogoLacre, svgIconoLacre } from "@/lib/lacre";
import QRCode from "qrcode";
import { configApple } from "@/lib/apple/config";
import { svgMarca } from "@/lib/apple/dibujo";
import { svgTexto, anchoTexto } from "@/lib/apple/texto";
import { pedidoDelLab, arteDelLab, pkpassDelLab, indiceDelLab } from "./lab";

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

// Tres muestras independientes con el mismo formato y reglas de puntos.
// Los títulos son contornos de Cormorant Garamond (Google Fonts, OFL).
const titulos = {
  "plata": "M-296-201L-296-31Q-296-20-293-15Q-290-9-280-7Q-270-4-250-4L-250-4Q-249-4-249-2Q-249 0-250 0L-250 0Q-262 0-276-0Q-290-1-306-1L-306-1Q-318-1-329-0Q-340 0-349 0L-349 0Q-349 0-349-2Q-349-4-349-4L-349-4Q-335-4-328-6Q-321-8-318-14Q-316-19-316-30L-316-30L-316-201Q-316-212-318-217Q-321-223-328-225Q-335-227-349-227L-349-227Q-349-227-349-229Q-349-231-349-231L-349-231Q-340-231-329-231Q-318-230-306-230L-306-230Q-297-230-283-231Q-269-232-254-232L-254-232Q-234-232-217-226Q-201-220-191-206Q-181-193-181-172L-181-172Q-181-152-189-138Q-196-124-208-115Q-220-106-234-101Q-249-97-263-97L-263-97Q-268-97-272-97Q-277-98-281-99L-281-99Q-282-99-282-102Q-281-104-280-104L-280-104Q-277-103-273-102Q-270-102-267-102L-267-102Q-251-102-236-109Q-222-115-213-129Q-204-143-204-164L-204-164Q-204-185-212-199Q-220-213-233-220Q-247-228-263-228L-263-228Q-276-228-283-226Q-291-225-293-219Q-296-214-296-201L-296-201ZM-150 0L-150 0Q-151 0-151-2Q-151-4-150-4L-150-4Q-135-4-130-9Q-126-14-126-30L-126-30L-126-222Q-126-235-129-241Q-131-248-138-248L-138-248Q-144-248-156-242L-156-242Q-157-241-158-243Q-159-246-157-246L-157-246L-112-268Q-111-268-110-268L-110-268Q-109-268-108-268Q-107-267-107-266L-107-266L-107-30Q-107-14-103-9Q-99-4-83-4L-83-4Q-82-4-82-2Q-82 0-83 0L-83 0Q-90 0-98-0Q-107-1-117-1L-117-1Q-126-1-135-0Q-144 0-150 0ZM83-16L45 2Q44 3 42 3L42 3Q38 3 34-5Q31-13 31-27L31-27L31-99Q31-122 23-131Q16-139 5-139L5-139Q-4-139-10-135Q-16-131-19-125Q-22-118-24-113L-24-113Q-25-109-26-104Q-28-99-36-99L-36-99Q-41-99-44-102Q-47-106-47-110L-47-110Q-47-116-40-122Q-33-129-23-134Q-13-140-2-143Q9-147 18-147L18-147Q33-147 41-137Q48-127 48-110L48-110L48-40Q48-27 51-21Q54-14 62-14L62-14Q69-14 82-20L82-20Q84-21 85-19Q85-17 83-16L83-16ZM-20 3L-20 3Q-34 3-41-5Q-48-13-48-23L-48-23Q-48-29-45-35Q-42-41-34-46Q-26-52-12-57L-12-57L34-74L35-70L-9-53Q-16-50-21-46Q-25-43-26-39Q-28-35-28-31L-28-31Q-28-23-22-16Q-17-10-6-10L-6-10Q-2-10 2-11Q6-12 13-16L13-16L38-30L38-26L11-9Q1-3-6 0Q-13 3-20 3ZM154 4L154 4Q146 4 138 2Q130-1 125-8Q120-14 120-25L120-25L120-113Q120-122 119-127Q118-131 114-132Q110-134 101-134L101-134Q100-134 100-136Q100-138 101-138L101-138Q115-138 124-146Q132-154 132-165L132-165Q132-167 135-167Q138-167 138-165L138-165L138-38Q138-22 145-15Q153-7 168-7L168-7Q178-7 185-10Q193-13 198-17L198-17Q199-18 200-16Q201-14 200-13L200-13Q186-4 176 0Q166 4 154 4ZM189-125L189-125Q174-129 161-130Q148-131 133-131L133-131L133-138Q148-138 161-139Q175-141 190-142L190-142Q191-142 192-140Q193-137 193-134L193-134Q193-131 191-128Q190-125 189-125ZM364-16L326 2Q324 3 323 3L323 3Q318 3 315-5Q311-13 311-27L311-27L311-99Q311-122 304-131Q297-139 286-139L286-139Q277-139 270-135Q264-131 261-125Q258-118 257-113L257-113Q256-109 254-104Q252-99 245-99L245-99Q239-99 236-102Q234-106 234-110L234-110Q234-116 240-122Q247-129 257-134Q267-140 278-143Q290-147 299-147L299-147Q314-147 321-137Q328-127 328-110L328-110L328-40Q328-27 331-21Q334-14 342-14L342-14Q349-14 362-20L362-20Q364-21 365-19Q366-17 364-16L364-16ZM260 3L260 3Q247 3 239-5Q232-13 232-23L232-23Q232-29 235-35Q238-41 246-46Q254-52 268-57L268-57L315-74L315-70L272-53Q264-50 260-46Q256-43 254-39Q253-35 253-31L253-31Q253-23 258-16Q264-10 274-10L274-10Q278-10 282-11Q287-12 293-16L293-16L318-30L319-26L291-9Q282-3 275 0Q268 3 260 3Z",
  "oro": "M-159 4L-159 4Q-186 4-207-5Q-229-14-244-31Q-260-48-268-69Q-276-91-276-115L-276-115Q-276-145-265-168Q-253-191-234-206Q-214-221-191-228Q-169-235-146-235L-146-235Q-119-235-97-226Q-75-216-60-199Q-45-182-37-161Q-29-140-29-118L-29-118Q-29-92-39-70Q-50-48-68-31Q-86-14-109-5Q-133 4-159 4ZM-146-3L-146-3Q-120-3-99-15Q-78-27-65-51Q-53-74-53-108L-53-108Q-53-143-66-170Q-80-196-104-212Q-129-227-162-227L-162-227Q-204-227-228-201Q-253-174-253-128L-253-128Q-253-102-245-79Q-237-57-223-39Q-209-22-189-13Q-170-3-146-3ZM41-100L41-100L39-104Q53-121 61-130Q70-139 76-143Q83-146 89-146L89-146Q96-146 104-142Q111-138 111-132L111-132Q111-128 108-125Q106-122 100-122L100-122Q96-122 93-125Q90-128 86-130Q82-132 76-132L76-132Q73-132 69-130Q65-128 58-122Q52-115 41-100ZM6 0L6 0Q5 0 5-2Q5-4 6-4L6-4Q21-4 26-9Q30-14 30-30L30-30L30-104Q30-117 27-122Q24-128 17-128L17-128Q13-128 8-127Q3-125-4-122L-4-122Q-5-122-6-124Q-7-126-6-127L-6-127L35-146Q36-146 37-146L37-146Q40-146 44-139Q48-131 48-117L48-117L48-30Q48-19 50-14Q53-8 61-6Q69-4 85-4L85-4Q86-4 86-2Q86 0 85 0L85 0Q76 0 64-0Q52-1 39-1L39-1Q30-1 21-0Q12 0 6 0ZM203 5L203 5Q181 5 165-6Q149-17 140-35Q132-53 132-73L132-73Q132-93 139-107Q146-121 157-130Q169-139 183-143Q196-148 210-148L210-148Q232-148 248-137Q264-125 272-108Q281-91 281-71L281-71Q281-48 270-31Q259-14 242-4Q224 5 203 5ZM213-2L213-2Q234-2 247-16Q259-30 259-62L259-62Q259-84 251-102Q244-120 230-130Q216-141 197-141L197-141Q176-141 164-126Q153-111 153-84L153-84Q153-62 160-43Q168-24 181-13Q195-2 213-2Z",
  "diamante": "M-597 1L-597 1Q-607 1-622 0Q-638-1-650-1L-650-1Q-662-1-673-0Q-684 0-693 0L-693 0Q-694 0-694-2Q-694-4-693-4L-693-4Q-679-4-672-6Q-665-8-662-14Q-660-19-660-30L-660-30L-660-201Q-660-212-662-217Q-665-223-672-225Q-679-227-693-227L-693-227Q-694-227-694-229Q-694-231-693-231L-693-231Q-684-231-673-231Q-662-230-650-230L-650-230Q-639-230-625-231Q-612-232-602-232L-602-232Q-562-232-533-217Q-503-202-487-177Q-470-151-470-120L-470-120Q-470-92-480-69Q-490-47-508-31Q-525-16-548-7Q-571 1-597 1ZM-601-3L-601-3Q-569-3-546-16Q-522-28-508-52Q-494-77-494-111L-494-111Q-494-144-507-170Q-520-196-543-212Q-566-227-599-227L-599-227Q-621-227-631-223Q-640-218-640-201L-640-201L-640-34Q-640-18-633-11Q-625-3-601-3ZM-431 0L-431 0Q-432 0-432-2Q-432-4-431-4L-431-4Q-416-4-411-9Q-407-14-407-30L-407-30L-407-100Q-407-113-409-119Q-412-125-419-125L-419-125Q-422-125-426-124Q-431-123-437-120L-437-120Q-438-120-439-122Q-440-124-438-124L-438-124L-393-146Q-391-146-391-146L-391-146Q-390-146-389-145Q-388-145-388-144L-388-144Q-388-141-389-129Q-389-118-389-100L-389-100L-389-30Q-389-14-385-9Q-381-4-365-4L-365-4Q-364-4-364-2Q-364 0-365 0L-365 0Q-371 0-380-0Q-388-1-398-1L-398-1Q-407-1-416-0Q-424 0-431 0ZM-401-191L-401-191Q-408-191-412-195Q-416-198-416-205L-416-205Q-416-212-412-215Q-408-219-401-219L-401-219Q-394-219-391-215Q-387-212-387-205L-387-205Q-387-191-401-191ZM-196-16L-235 2Q-236 3-238 3L-238 3Q-242 3-246-5Q-249-13-249-27L-249-27L-249-99Q-249-122-257-131Q-264-139-275-139L-275-139Q-284-139-290-135Q-296-131-299-125Q-302-118-304-113L-304-113Q-305-109-306-104Q-308-99-316-99L-316-99Q-321-99-324-102Q-327-106-327-110L-327-110Q-327-116-320-122Q-313-129-303-134Q-293-140-282-143Q-271-147-262-147L-262-147Q-246-147-239-137Q-232-127-232-110L-232-110L-232-40Q-232-27-229-21Q-226-14-218-14L-218-14Q-211-14-198-20L-198-20Q-196-21-195-19Q-195-17-196-16L-196-16ZM-300 3L-300 3Q-314 3-321-5Q-328-13-328-23L-328-23Q-328-29-325-35Q-322-41-314-46Q-306-52-292-57L-292-57L-246-74L-245-70L-289-53Q-296-50-300-46Q-305-43-306-39Q-307-35-307-31L-307-31Q-307-23-302-16Q-297-10-286-10L-286-10Q-282-10-278-11Q-273-12-267-16L-267-16L-242-30L-242-26L-269-9Q-279-3-286 0Q-293 3-300 3ZM12 0L12 0Q11 0 11-2Q11-4 12-4L12-4Q27-4 32-9Q36-14 36-30L36-30L36-90Q36-134 3-134L3-134Q-10-134-24-125Q-38-115-49-100L-49-100L-50-104Q-33-127-18-137Q-3-147 13-147L13-147Q33-147 43-136Q54-125 54-102L54-102L54-30Q54-14 58-9Q62-4 78-4L78-4Q79-4 79-2Q79 0 78 0L78 0Q71 0 63-0Q54-1 45-1L45-1Q36-1 27-0Q19 0 12 0ZM-83 0L-83 0Q-84 0-84-2Q-84-4-83-4L-83-4Q-68-4-64-9Q-59-14-59-30L-59-30L-59-90Q-59-134-92-134L-92-134Q-105-134-119-125Q-133-115-144-100L-144-100L-145-104Q-129-127-113-137Q-98-147-82-147L-82-147Q-63-147-52-136Q-42-125-42-102L-42-102L-42-30Q-42-14-37-9Q-33-4-17-4L-17-4Q-17-4-17-2Q-17 0-17 0L-17 0Q-24 0-32-0Q-41-1-50-1L-50-1Q-60-1-68-0Q-77 0-83 0ZM-178 0L-178 0Q-179 0-179-2Q-179-4-178-4L-178-4Q-163-4-159-9Q-154-14-154-30L-154-30L-154-104Q-154-117-157-122Q-160-128-168-128L-168-128Q-171-128-176-127Q-182-125-188-122L-188-122Q-190-122-191-124Q-192-126-190-127L-190-127L-149-146Q-148-146-147-146L-147-146Q-145-146-141-139Q-137-131-137-117L-137-117L-137-30Q-137-14-133-9Q-128-4-113-4L-113-4Q-112-4-112-2Q-112 0-113 0L-113 0Q-119 0-128-0Q-136-1-145-1L-145-1Q-155-1-163-0Q-172 0-178 0ZM240-16L202 2Q200 3 199 3L199 3Q194 3 191-5Q187-13 187-27L187-27L187-99Q187-122 180-131Q172-139 162-139L162-139Q152-139 146-135Q140-131 137-125Q134-118 132-113L132-113Q132-109 130-104Q128-99 121-99L121-99Q115-99 112-102Q110-106 110-110L110-110Q110-116 116-122Q123-129 133-134Q143-140 154-143Q165-147 175-147L175-147Q190-147 197-137Q204-127 204-110L204-110L204-40Q204-27 207-21Q210-14 218-14L218-14Q225-14 238-20L238-20Q240-21 241-19Q242-17 240-16L240-16ZM136 3L136 3Q122 3 115-5Q108-13 108-23L108-23Q108-29 111-35Q114-41 122-46Q130-52 144-57L144-57L191-74L191-70L148-53Q140-50 136-46Q132-43 130-39Q129-35 129-31L129-31Q129-23 134-16Q139-10 150-10L150-10Q154-10 158-11Q163-12 169-16L169-16L194-30L195-26L167-9Q158-3 151 0Q144 3 136 3ZM357 0L357 0Q356 0 356-2Q356-4 357-4L357-4Q373-4 377-9Q381-14 381-30L381-30L381-92Q381-114 373-125Q364-135 346-135L346-135Q332-135 318-126Q303-117 292-100L292-100L291-105Q308-128 324-138Q340-148 356-148L356-148Q377-148 388-137Q399-126 399-103L399-103L399-30Q399-14 403-9Q407-4 423-4L423-4Q424-4 424-2Q424 0 423 0L423 0Q417 0 408-0Q400-1 390-1L390-1Q381-1 372-0Q364 0 357 0ZM258 0L258 0Q257 0 257-2Q257-4 258-4L258-4Q273-4 278-9Q282-14 282-30L282-30L282-104Q282-117 279-122Q276-128 269-128L269-128Q265-128 260-127Q255-125 248-122L248-122Q246-122 245-124Q245-126 246-127L246-127L287-146Q288-146 289-146L289-146Q292-146 295-139Q299-131 299-117L299-117L299-30Q299-14 304-9Q308-4 323-4L323-4Q324-4 324-2Q324 0 323 0L323 0Q317 0 309-0Q300-1 291-1L291-1Q282-1 273-0Q264 0 258 0ZM501 4L501 4Q492 4 485 2Q477-1 472-8Q467-14 467-25L467-25L467-113Q467-122 466-127Q465-131 461-132Q457-134 448-134L448-134Q447-134 447-136Q447-138 448-138L448-138Q462-138 470-146Q479-154 479-165L479-165Q479-167 482-167Q485-167 485-165L485-165L485-38Q485-22 492-15Q500-7 515-7L515-7Q525-7 532-10Q540-13 545-17L545-17Q546-18 547-16Q548-14 547-13L547-13Q533-4 523 0Q512 4 501 4ZM536-125L536-125Q521-129 508-130Q495-131 480-131L480-131L480-138Q495-138 508-139Q522-141 537-142L537-142Q538-142 539-140Q539-137 539-134L539-134Q539-131 538-128Q537-125 536-125ZM636 4L636 4Q615 4 600-6Q585-16 578-32Q571-48 571-67L571-67Q571-89 581-107Q591-125 609-136Q626-146 647-146L647-146Q668-146 679-135Q689-123 689-104L689-104Q689-99 688-97Q687-95 685-95L685-95L667-95Q669-118 660-128Q651-139 635-139L635-139Q615-139 603-123Q592-107 592-80L592-80Q592-59 598-43Q605-26 618-17Q631-7 649-7L649-7Q662-7 671-11Q679-15 687-20L687-20Q687-21 689-19Q690-17 689-16L689-16Q676-5 663-0Q650 4 636 4ZM671-95L587-94L586-99L671-100L671-95Z"
};
const niveles = [
  { id: "plata", nombre: "Plata", estilo: "Órbita", puntos: 11, desde: 5, descuento: 5, base: "#10132e", luz: "#41467f", color: "#e5e9ff", linea: "#b9c9ff" },
  { id: "oro", nombre: "Oro", estilo: "Botánica", puntos: 18, desde: 12, descuento: 10, base: "#04251e", luz: "#286844", color: "#fff5db", linea: "#f5d894" },
  { id: "diamante", nombre: "Diamante", estilo: "Decó", puntos: 25, desde: 25, descuento: 15, base: "#2b0716", luz: "#751136", color: "#fff4ea", linea: "#bcf5f3" },
];
const serie = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const siguiente = n => niveles[niveles.indexOf(n) + 1];
function progreso(n) {
  const proximo = siguiente(n);
  if (!proximo) return "Nivel máximo alcanzado";
  const faltan = proximo.desde - n.puntos;
  return faltan + (faltan === 1 ? " punto para " : " puntos para ") + proximo.nombre;
}

function ornamento(n) {
  if (n.id === "plata") return serie(23, i =>
    `<ellipse cx="179" cy="99" rx="206" ry="43" transform="rotate(${i * 1.38 - 15} 179 99)"/>`);
  let mitad;
  if (n.id === "oro") {
    const hoja = (x, y, angulo, largo) => `<g transform="translate(${x} ${y}) rotate(${angulo}) scale(${largo / 100})">`
      + serie(9, i => `<path d="M0 0 Q38 ${(i-4)*9} 100 0 Q62 ${(i-4)*4} 0 0"/>`) + "</g>";
    mitad = hoja(132, 82, 202, 97) + hoja(132, 82, 236, 51) + hoja(83, 66, 166, 78)
      + hoja(52, 74, 136, 84) + hoja(129, 123, 158, 111) + hoja(129, 123, 199, 61)
      + hoja(75, 141, 197, 86) + hoja(129, 123, 133, 52);
  } else {
    mitad = serie(12, i => `<path d="M0 ${78 + i*6} L${96-i*4} 154 L${129-i*4} 154 L${66-i*4} 51 H${43-i*4} L${104-i*4} 150"/>`)
      + serie(6, i => `<path d="M0 ${153-i*5} H${95-i*7} L0 ${55+i*5}"/>`);
  }
  return mitad + `<g transform="translate(358 0) scale(-1 1)">${mitad}</g>`;
}

function arteClub(n) {
  // En el iPhone el QR se superpone a partir de y=197. Toda la tinta útil queda por encima.
  const proximo = siguiente(n);
  const parte = proximo ? (n.puntos-n.desde)/(proximo.desde-n.desde) : 1;
  const figura = n.id === "diamante"
    ? '<path d="M-23 -5L-13 -16H-8L-14 -5ZM-10 -5L-4 -16H4L10 -5ZM14 -5L8 -16H13L23 -5ZM-23 -2H-14L-4 18ZM-11 -2H11L0 22ZM14 -2H23L4 18Z"/>'
    : n.id === "plata" ? '<path d="M0 -21L6 -7L22 -6L10 4L14 20L0 11L-14 20L-10 4L-22 -6L-6 -7Z"/>'
    : serie(4, i => `<path transform="rotate(${90*i})" d="M0 -22Q-12 -11 0 -1Q12 -11 0 -22"/>`);
  const destello = '<path d="M0 -10Q1 -1 9 0Q1 1 0 10Q-1 1 -9 0Q-1 -1 0 -10"/>';
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1074" height="1344" viewBox="0 0 358 448">
    <defs><radialGradient id="luz" cy=".29" r=".66"><stop stop-color="${n.luz}"/><stop offset="1" stop-color="${n.base}"/></radialGradient>
    <clipPath id="parte"><rect x="-24" y="${22-44*n.puntos/25}" width="48" height="44"/></clipPath></defs>
    <rect width="358" height="448" fill="url(#luz)"/>
    <g fill="none" stroke="${n.linea}" stroke-width=".55" opacity=".69" transform="translate(0 21) scale(1 .78)">${ornamento(n)}</g>
    <g fill="${n.color}">
      ${[100,258].map(x => `<g transform="translate(${x} 99) scale(.8)">${destello}</g>`).join("")}
      <g transform="translate(179 99)">
        <circle r="49" fill="${n.base}" stroke="${n.linea}" stroke-width=".7"/>
        ${serie(72, i => `<path transform="rotate(${i*5})" d="M0 -46v${i%6 ? 2 : 4}" stroke="${n.color}" stroke-width=".7"/>`)}
        <circle r="38" fill="none" stroke="${n.color}" opacity=".21" stroke-width="2.6"/>
        <circle r="38" fill="none" stroke="${n.color}" stroke-width="2.6" stroke-dasharray="${239*parte} 240" stroke-linecap="round" transform="rotate(-90)"/>
        <g opacity=".3">${figura}</g><g clip-path="url(#parte)">${figura}</g>
      </g>
      <g transform="translate(179 182) scale(.1)" stroke="${n.color}" stroke-width="5" stroke-linejoin="round"><path d="${titulos[n.id]}"/></g>
      ${[51,307].map(x => `<g transform="translate(${x} 265)"><path d="M0 -40V-17M0 17V40" stroke="${n.linea}" opacity=".55"/>${destello}</g>`).join("")}
    </g></svg>`);
}

const enlace = n => url + "?club=" + n.id;
// Variante de laboratorio: el QR se rasteriza con el fondo. No sustituye a la
// versión con código nativo para Watch ni para versiones antiguas de Wallet.
function placa(n) {
  const tono = n.id === "oro" ? "#edd892" : n.linea;
  const reflejar = g => g + `<g transform="translate(358 0) scale(-1 1)">${g}</g>`;
  const estrella = '<path d="M0 -11Q1 -1 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -1 0 -11"/>';
  const hoja = (x, y, finX, finY, ancho, curva) => {
    const largo = Math.hypot(finX - x, finY - y);
    const angulo = Math.atan2(finY - y, finX - x) * 180 / Math.PI;
    return `<g transform="translate(${x} ${y}) rotate(${angulo}) scale(${largo/100} 1)">` +
      serie(9, i => {
        const d = (i - 4) * ancho / 4;
        return `<path d="M0 0 C34 ${curva + d} 62 ${curva + d*.64} 100 0" stroke-width="${i%8 ? .46 : .97}"/>`;
      }) + "</g>";
  };
  let lineas;
  if (n.id === "oro") {
    lineas = reflejar(hoja(119,103,30,51,17,-6) + hoja(118,102,91,46,9,-7)
      + hoja(77,88,10,109,12,10) + hoja(53,105,19,144,10,7)
      + hoja(119,147,19,191,16,5) + hoja(119,147,94,199,9,6)
      + hoja(80,153,22,146,9,-10) + hoja(69,182,23,206,8,2));
  } else if (n.id === "diamante") {
    const escalon = serie(4, i => {
      const x = 130 - 15*i;
      return `<path d="M${x} 187H${x-13}L${x-89} 60H${x-76}Z" stroke-width=".92"/>
        <path d="M${x-6} 182L${x-77} 63" opacity=".8"/>`;
    });
    const abanico = serie(9,i => `<path d="M74 187L${15-i*5} ${96+i*10}"/>`);
    lineas = reflejar(escalon + abanico + '<path stroke-width="1.25" d="M0 187H130L54 60H41M0 178H57L0 132 M57 61H99L89 78H67M68 81H97L86 99H79"/>');
  } else {
    lineas = serie(24, i => `<ellipse cx="179" cy="124" rx="200" ry="53" transform="rotate(${i * 1.57 - 18} 179 124)"/>`);
  }

  const proximo = siguiente(n);
  const avance = proximo ? (n.puntos-n.desde)/(proximo.desde-n.desde) : 1;
  const icono = n.id === "plata" ? '<path d="M0 -23L6 -7L23 -6L10 4L14 21L0 12L-14 21L-10 4L-23 -6L-6 -7Z"/>'
    : n.id === "oro" ? serie(4,i => `<path transform="rotate(${i*90})" d="M0 -24Q-14 -10 0 -1Q14 -10 0 -24Z"/>`)
    : '<path d="M-26 -5L-15 -17H-9L-16 -5ZM-12 -5L-5 -17H5L12 -5ZM16 -5L9 -17H15L26 -5ZM-26 -2H-16L-5 20ZM-12 -2H12L0 24ZM16 -2H26L5 20Z"/>';
  const qr = QRCode.create(serieClub(n, true), { errorCorrectionLevel: "M" }).modules;
  const lado = qr.size + 8;
  const pixeles = serie(qr.size, y => serie(qr.size, x =>
    qr.get(y, x) ? `M${x+4} ${y+4}h1v1h-1Z` : ""));
  const escala = n.id === "diamante" ? .105 : .13;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1074" height="1344" viewBox="0 0 358 448">
    <defs>
      <radialGradient id="luz" cy=".29" r=".55"><stop stop-color="${n.luz}"/><stop offset="1" stop-color="${n.base}"/></radialGradient>
      <linearGradient id="metal" x2="1" y2=".6"><stop stop-color="${tono}"/><stop offset=".46" stop-color="#fffef7"/><stop offset="1" stop-color="${tono}"/></linearGradient>
      <clipPath id="parte"><rect x="-28" y="${24-48*n.puntos/25}" width="56" height="52"/></clipPath>
    </defs>
    <rect width="358" height="448" fill="url(#luz)"/>
    <g fill="none" stroke="url(#metal)" opacity=".8" stroke-width=".55">${lineas}</g>
    <g fill="${n.color}">
      ${reflejar(`<g transform="translate(93 124)">${estrella}</g>`)}
      <g transform="translate(179 124)">
        <circle r="65" fill="${n.base}" stroke="${tono}" stroke-width=".8"/>
        ${serie(72,i => `<path transform="rotate(${i*5})" d="M0 -61v${i%6 ? 3 : 6}" stroke="${n.color}" stroke-width=".72"/>`)}
        <circle r="51" fill="none" stroke="${n.color}" opacity=".21" stroke-width="3.1"/>
        <circle r="51" fill="none" stroke="url(#metal)" stroke-width="3.1" stroke-dasharray="${321*avance} 322" stroke-linecap="round" transform="rotate(-90)"/>
        <g opacity=".28">${icono}</g><g fill="url(#metal)" clip-path="url(#parte)">${icono}</g>
      </g>
      ${centrado("N I V E L   A C T U A L",115,240,8.8,n.color)}
      <g transform="translate(115 283) scale(${escala})" stroke="${n.color}" stroke-width="8" stroke-linejoin="round"><path d="${titulos[n.id]}"/></g>
      <g transform="translate(219 211)">
        <rect width="102" height="102" fill="white" rx="8"/>
        <path d="${pixeles}" transform="scale(${102/lado})" fill="black" shape-rendering="crispEdges"/>
      </g>
    </g></svg>`);
}

const serieClub = (n, lateral) => (lateral ? "fiddle-placa-" : "fiddle-club-demo-") + n.id;
function datosClub(config, n, lateral) {
  const id = serieClub(n, lateral);
  const color = hex => "rgb(" + hex.slice(1).match(/../g).map(c => parseInt(c,16)).join(", ") + ")";
  const headerFields = lateral ? [campo("club", "", "CLUB ✦ 024")] : [campo("club", "CLUB", "024")];
  const saldos = [campo("descuento", "DESCUENTO FIJO", n.descuento + " %"), campo("puntos", "PUNTOS", String(n.puntos))];
  const backFields = [campo("demo", "Solo prueba", "Sin valor en caja. Los puntos de esta tarjeta son de ejemplo."),
    campo("nivel", "Nivel actual", n.nombre), campo("ver", "Ventajas", enlace(n) + "&ver=ventajas")];
  return {
    formatVersion: 1, passTypeIdentifier: config.passTypeId, teamIdentifier: config.teamId,
    serialNumber: id, organizationName: "fiddle", description: "fiddle · " + n.nombre + " · Demo",
    backgroundColor: color(n.base), foregroundColor: color(n.color), labelColor: color(n.color),
    ...(lateral ? {} : { barcodes: [{ format: "PKBarcodeFormatQR", message: id, messageEncoding: "iso-8859-1" }] }),
    posterGeneric: { headerFields, primaryFields: saldos, footerFields: [campo("progreso", "", progreso(n))], backFields },
    generic: { headerFields, primaryFields: [campo("actual", "NIVEL", n.nombre)], secondaryFields: saldos,
      auxiliaryFields: [campo("progreso", "", progreso(n))], backFields },
    featuredActions: [
      { identifier: "club", type: "membershipBenefits", url: enlace(n) + "&ver=ventajas" },
      { identifier: "premios", type: "viewOffersRewards", url: enlace(n) + "&ver=premios" },
    ],
  };
}

const muestras = new Map();
async function muestra(config, n, lateral) {
  const clave = serieClub(n, lateral);
  if (!muestras.has(clave)) {
    muestras.set(clave, generar(config, n, lateral).catch(error => { muestras.delete(clave); throw error; }));
  }
  return muestras.get(clave);
}

async function club(id, ver, headers, lateral) {
  const parametro = lateral ? "?placa=" : "?club=";
  const n = niveles.find(item => item.id === id);
  if (!n && id !== "todos") return new Response(null, { status: 404 });
  const html = cuerpo => new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>fiddle · Club</title>
    <style>body{background:${n?.base || "#10132e"};color:#fff7e8;max-width:440px;margin:6vh auto;padding:20px;font:17px/1.5 system-ui}a{display:block;color:inherit;text-decoration:none;padding:14px 0;border-top:1px solid #ffffff44}h1{font:42px Georgia}img{max-width:100%;border-radius:16px}</style>
    <b>fiddle · CLUB 024</b>${cuerpo}<p>Solo prueba · Sin valor en caja</p></html>`,
    { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  if ("qr" === ver) return new Response(await QRCode.toBuffer(url + parametro + id, {width:600,margin:4}),
    { headers: { ...headers, "Content-Type": "image/png" } });
  if (!n && !ver) return html(`<h1>Club por niveles</h1>${lateral ? "<p>Prueba de QR lateral · iPhone con iOS 27</p>" : ""}<a href="${parametro}todos&ver=descargar">Añadir las tres a Wallet</a>`
    + niveles.map(f => `<a href="${parametro}${f.id}">${f.nombre} · ${f.estilo} · ${f.descuento} %</a>`).join(""));
  if (n && (ver === "ventajas" || ver === "premios")) {
    return html(`<h1>${n.nombre} · ${n.descuento} %</h1><p>${n.puntos} puntos · ${progreso(n)}</p>` +
      (ver === "premios" ? "<p>Enseña tu tarjeta antes de pagar. El descuento se aplica en cada compra y conservas tus puntos.</p>" :
        "<p>Cada compra suma un punto. Tu descuento sube con tu nivel.</p>" + niveles.map(f => `<p>${f.nombre} · ${f.descuento} % desde ${f.desde} puntos</p>`).join("")));
  }
  if (ver && ver !== "descargar") return new Response(null, {status:404});
  const config = configApple();
  if (!config) return new Response(null, { status:503 });
  const tipo = n ? "pkpass" : "pkpasses";
  const bytes = n ? await muestra(config, n, lateral) : toBuffer(await Promise.all(niveles.map(async f =>
    ({path: f.id + ".pkpass", data: await muestra(config, f, lateral)}))));
  return new Response(bytes, { headers: { ...headers, "Content-Type": "application/vnd.apple." + tipo,
    "Content-Disposition": 'attachment; filename="fiddle-' + id + '.' + tipo + '"' } });
}

async function generar(config, nivel, lateral = false) {
  const archivos = { "pass.json": Buffer.from(JSON.stringify(nivel ? datosClub(config, nivel, lateral) : datos(config))) };
  const icono = await sharp(Buffer.from(svgIconoLacre({ color: nivel?.color || tinta, fondo: nivel?.base || fondo }))).resize(192).png().toBuffer();
  const imagen = lateral ? placa(nivel) : nivel ? arteClub(nivel) : arte(icono);
  const logo = nivel ? Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="660" height="210" viewBox="0 0 660 210">' + svgLogoLacre({ color: nivel.color }) + "</svg>") : Buffer.from(svgMarca({ marca: "taza" }, 240, { fondo: null, color: tinta }));
  for (const [nombre, original, ancho] of [["icon", icono, 29], ["logo", logo, nivel ? 112 : 38], ["primaryLogo", logo, nivel ? 112 : 38], ["artwork", imagen, 358]]) {
    for (const n of [1, 2, 3]) {
      archivos[nombre + (n === 1 ? "" : "@" + n + "x") + ".png"] =
        await sharp(original).resize(ancho * n).png().toBuffer();
    }
  }
  return firmar(archivos, config);
}

// El laboratorio (lab.js): ?lab sin más es la página con todos; ?ver=arte enseña el
// póster como PNG y ?ver=descargar baja el pase.
async function laboratorio(pedido, ver, headers) {
  if (pedido.lab === "indice") return new Response(indiceDelLab("/prueba-poster-fiddle"),
    { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
  if (ver === "arte") return new Response(await arteDelLab(pedido, titulos),
    { headers: { ...headers, "Content-Type": "image/png" } });
  if (ver !== "descargar") return new Response(null, { status: 404 });
  const config = configApple();
  if (!config) return new Response("Falta configurar Apple en dev.", { status: 503, headers });
  return new Response(await pkpassDelLab(pedido, config, firmar, titulos), { headers: { ...headers,
    "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": 'attachment; filename="fiddle-lab.pkpass"' } });
}

let pase;
export async function GET(req) {
  if (process.env.VERCEL_ENV !== "preview" || !["dev", "lab/poster-ios27"].includes(process.env.VERCEL_GIT_COMMIT_REF))
    return new Response(null, { status: 404 });
  const ver = new URL(req.url).searchParams.get("ver");
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
  const pedido = pedidoDelLab(new URL(req.url).searchParams);
  if (pedido) return laboratorio(pedido, ver, headers);
  const placaId = new URL(req.url).searchParams.get("placa");
  if (placaId !== null) return club(placaId, ver, headers, true);
  const id = new URL(req.url).searchParams.get("club");
  if (id !== null) return club(id, ver, headers);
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
