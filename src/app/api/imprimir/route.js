import { NextResponse } from "next/server";
import sharp from "sharp";
import { esSlug } from "@/lib/negocios";
import { getNegocio } from "@/lib/store";
import { urlTap } from "@/lib/url";
import { jsonError, errorInterno, sesionVigenteDe } from "@/lib/http";
import { puedeAcceder, igualSeguro } from "@/lib/auth";
import { limiteEnMemoria } from "@/lib/limitador";
import { bufferDeLogo, bufferDeLogoAncho } from "@/lib/logoImagen";
import { logoAnchoDe } from "@/lib/logo";
import { conFotoBanda } from "@/lib/propiosServidor";
import { hojas, normalizarOpciones, nombreDeFichero, FORMATOS, DISENOS, TAMANOS, HOJAS, TEXTOS } from "@/lib/imprimibles/hojas";
import { pdfDe, pngDe } from "@/lib/imprimibles/pdf";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import { muestraDe } from "@/app/api/poster/muestra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ============================================================================
// /api/imprimir — los imprimibles del mostrador en PDF (docs/IMPRIMIBLES.md)
//   GET ?b=<slug>&formato=&diseno=&tamano=&hoja=&nfc=1&titulo=&texto=[&salida=png]
//   GET ?opciones=1   lo que se puede elegir (sin tienda)
//
// Dos llaves: la sesión del dueño de ESA tienda (o del admin), que es la pantalla
// Tienda → «Imprimir para el mostrador»; o `Authorization: Bearer <CLAVE_API_IMPRIMIR>`,
// para pedirlo sin navegador (Claude, un script). El middleware la deja pasar
// (lib/acceso.js) porque con la llave no hay cookie: las dos se miran AQUÍ.
// Lo que sale es público de por sí (nombre, colores, logo y el enlace del tap),
// pero dibujar un PDF cuesta CPU: por eso no es abierta.
// ============================================================================

async function autorizado(request, slug) {
  const clave = process.env.CLAVE_API_IMPRIMIR?.trim();
  const cabecera = request.headers.get("authorization") || "";
  if (clave && clave.length >= 24 && cabecera.startsWith("Bearer ")) {
    return igualSeguro(cabecera.slice(7).trim(), clave) ? { via: "clave" } : null;
  }
  const sesion = await sesionVigenteDe(request);
  if (!sesion) return null;
  if (slug && !puedeAcceder(sesion, slug, "manager")) return { prohibido: true };
  return { via: "sesion", sesion };
}

// Píxeles por punto del arte, para que la tarjeta pequeña llegue a 300 ppp en cada tamaño:
// en un A6 (y en el triángulo) mide unos 7 cm de ancho; en un A4, el doble.
const ESCALA_ARTE = { a6: 3, a5: 4, a4: 5.5 };

/**
 * La tarjeta de ejemplo de una tienda que la lleva a pantalla completa, con el mismo dibujo que
 * su pase. En JPEG: un PNG de este tamaño pesa megas, y va dentro del SVG (dos veces, en la
 * hoja de dos A6). Las letras de los dibujos (600 KB) se cargan solo si hacen falta.
 */
async function arteDe(negocio, { formato, tamano }) {
  const [{ posterDe }, { svgArte }, { ANCHO, ALTO }] = await Promise.all([
    import("@/lib/poster/render"), import("@/lib/poster/dibujar"), import("@/lib/poster/medidas"),
  ]);
  const poster = posterDe(muestraDe(negocio), negocio);
  const escala = formato === "triangulo" ? ESCALA_ARTE.a6 : ESCALA_ARTE[tamano];
  const jpeg = await sharp(Buffer.from(svgArte(poster)), { density: 72 * escala, limitInputPixels: false })
    .resize(Math.round(ANCHO * escala), Math.round(ALTO * escala), { fit: "fill" })
    .flatten({ background: poster.paleta.fondo })
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
    .toBuffer();
  return { href: `data:image/jpeg;base64,${jpeg.toString("base64")}` };
}

export async function GET(request) {
  const p = new URL(request.url).searchParams;
  const slug = p.get("b");
  const permiso = await autorizado(request, esSlug(slug) ? slug : null);
  if (!permiso) return jsonError("No autorizado", 401);
  if (permiso.prohibido) return jsonError("Sin permiso para este negocio", 403);

  if (p.get("opciones")) {
    return NextResponse.json({ formatos: FORMATOS, disenos: DISENOS, tamanos: TAMANOS, hojas: HOJAS, textos: TEXTOS });
  }
  if (!esSlug(slug)) return jsonError("Falta ?b=<negocio>", 400);
  if (limiteEnMemoria(`imprimir:${slug}`, { max: 30, ventanaMs: 10 * 60 * 1000 })) {
    return jsonError("Demasiados PDF seguidos. Espera un poco.", 429);
  }

  try {
    const leido = await getNegocio(slug);
    if (!leido) return jsonError("Ese negocio no existe", 404);
    const negocio = await conFotoBanda(leido);
    const [logo, logoAncho] = await Promise.all([bufferDeLogo(negocio.tema), bufferDeLogoAncho(negocio.tema)]);
    const opciones = normalizarOpciones({
      formato: p.get("formato"), diseno: p.get("diseno"), tamano: p.get("tamano"), hoja: p.get("hoja"),
      nfc: p.get("nfc"), titulo: p.get("titulo") ?? undefined, texto: p.get("texto") ?? undefined,
    }, negocio);
    const recursos = {
      logoImagen: logo ? { href: `data:image/png;base64,${logo.toString("base64")}` } : null,
      logoAncho: logoAncho ? { href: `data:image/png;base64,${logoAncho.toString("base64")}`, ancho: logoAnchoDe(negocio.tema).ancho } : null,
      // «QR grande» no lleva la tarjeta: ahí no se dibuja.
      ...(aPantallaCompleta(negocio) && opciones.diseno !== "grande" ? { arte: await arteDe(negocio, opciones) } : {}),
    };
    const paginas = hojas(opciones, { negocio, url: urlTap(slug), recursos });
    const nombre = nombreDeFichero(slug, opciones);

    if (p.get("salida") === "png") {
      return new Response(await pngDe(paginas), { headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" } });
    }
    const pdf = await pdfDe(paginas, { titulo: `${negocio.nombre} · fiddle` });
    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${p.get("ver") ? "inline" : "attachment"}; filename="${nombre}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return errorInterno(`imprimir ${slug}`, e);
  }
}
