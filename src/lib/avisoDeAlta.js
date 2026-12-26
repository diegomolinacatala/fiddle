import QRCode from "qrcode";
import { appUrl, urlTap } from "./url";
import { hayCorreo, mandarCorreo } from "./correo";
import { PLANES_DE_PARTIDA } from "./planes";
import { FIRMAS, enlaceWhatsAppA, textoDeMensaje } from "./whatsappAlta";
import { CORREO } from "@/app/home/datos";
import { PALETA as P } from "@/app/home/paleta";

// ============================================================================
// NOS AVISA DE CADA ALTA SOLA (/alta, 10-12-2026)
// ----------------------------------------------------------------------------
// Tres tiendas se dieron de alta solas y solo lo vimos mirando la base a mano. Ahora
// cada alta nos manda un correo (a `CORREO_ALTAS`, o al de la empresa de
// app/home/datos.js) con lo justo para llamarla rápido: la tienda, cuándo, de dónde
// llegó (`ref`), su plan, su ficha del admin, el enlace de sus clientes y su QR.
//
// Va SOLO a nosotros: por eso puede llevar el nombre, el correo y el teléfono que
// escribió. Nunca tumba ni frena el alta: /api/alta lo manda tras contestar
// (`after`) y sin Resend (local, dev) no hace nada. Si Resend falla, se pierde:
// la tienda sigue en /admin.
// ============================================================================

/** A quién le llega. */
export const destinoDeAltas = () => process.env.CORREO_ALTAS?.trim() || CORREO;

/** La ficha del admin y el enlace de sus clientes: el mismo que lleva el QR del manager. */
export function enlacesDeAlta(slug, base = appUrl()) {
  const s = encodeURIComponent(slug);
  // El de los clientes es el del QR del manager (urlTap: www.fiddle.es en producción).
  // Con otra `base` (los tests), con esa.
  const clientes = base === appUrl() ? urlTap(slug) : `${base}/api/tap?b=${s}`;
  return { admin: `${base}/admin/${s}`, clientes };
}

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** «10 dic 2026, 18:42», con la hora de España: es donde la miramos. */
function cuando(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}

export const CID_QR = "qr-tienda";

/**
 * El correo, sin mandar nada (puro). `negocio` es la tienda recién creada, con su
 * `alta`. El QR va como adjunto con `CID_QR`: el html lo pinta dentro.
 * @returns {{asunto:string, texto:string, html:string}}
 */
export function correoDeAlta(negocio, base = appUrl()) {
  const alta = negocio.alta || {};
  const { admin, clientes } = enlacesDeAlta(negocio.slug, base);
  const plan = PLANES_DE_PARTIDA[negocio.plan]?.nombre || negocio.plan || "—";
  const filas = [
    ["Tienda", `${negocio.nombre} (${negocio.slug})`],
    ["Cuándo", cuando(alta.fecha)],
    ["Plan", plan],
    ["Llegó por", alta.ref || "sin ref"],
    ["Quién", alta.nombre],
    ["Email", alta.email],
    ["Teléfono", alta.telefono],
    ["Local", alta.lugar?.direccion],
  ].filter(([, v]) => v);
  // Escribirle por WhatsApp con la bienvenida ya escrita, uno por quien firma
  // (lib/whatsappAlta.js): lo que más hace que una alta llegue a usarla es que
  // alguien le escriba en la primera hora.
  const whatsapp = FIRMAS.map((firma) => ({
    firma,
    enlace: enlaceWhatsAppA(alta.telefono, textoDeMensaje("bienvenida", { alta, tienda: negocio.nombre, firma })),
  })).filter((w) => w.enlace);

  const texto = [
    `Nueva tienda dada de alta sola: ${negocio.nombre}`,
    "",
    ...filas.map(([k, v]) => `${k}: ${v}`),
    "",
    ...whatsapp.map((w) => `Escribirle por WhatsApp (firma ${w.firma}): ${w.enlace}`),
    `Su ficha en el admin: ${admin}`,
    `El enlace de sus clientes (el de su QR): ${clientes}`,
    "",
    "El QR va adjunto.",
  ].join("\n");

  const celda = "padding:6px 12px 6px 0;vertical-align:top;font-size:14px;";
  const html = `<!DOCTYPE html>
<html lang="es"><body style="margin:0;padding:24px;background:${P.papel};font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${P.espresso};">
<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:24px;">
  <p style="margin:0 0 4px;font-size:13px;color:${P.tintaSuave};">Nueva alta desde la web</p>
  <h1 style="margin:0 0 16px;font-size:22px;">${esc(negocio.nombre)}</h1>
  <table style="border-collapse:collapse;margin-bottom:20px;">
    ${filas.map(([k, v]) => `<tr><td style="${celda}color:${P.tintaSuave};white-space:nowrap;">${esc(k)}</td><td style="${celda}">${esc(v)}</td></tr>`).join("\n    ")}
  </table>
  <p style="margin:0 0 20px;">
    ${whatsapp.map((w) => `<a href="${esc(w.enlace)}" style="display:inline-block;margin:0 8px 8px 0;background:${P.verde};color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:10px;font-weight:600;font-size:14px;">WhatsApp de ${esc(w.firma)}</a>`).join("")}
    <a href="${esc(admin)}" style="display:inline-block;margin:0 8px 8px 0;background:#ffffff;color:${P.verde};border:1px solid ${P.verde};text-decoration:none;padding:9px 15px;border-radius:10px;font-weight:600;font-size:14px;">Abrir su ficha</a>
  </p>
  <p style="margin:0 0 8px;font-size:14px;">El QR de sus clientes:</p>
  <img src="cid:${CID_QR}" alt="QR de ${esc(negocio.nombre)}" width="200" height="200" style="display:block;width:200px;height:200px;border:1px solid ${P.avena};border-radius:8px;">
  <p style="margin:8px 0 0;font-size:12px;word-break:break-all;"><a href="${esc(clientes)}" style="color:${P.verde};">${esc(clientes)}</a></p>
</div>
</body></html>`;

  return { asunto: `Nueva alta: ${negocio.nombre}`, texto, html };
}

/** El QR de la tienda en PNG: el mismo enlace y los mismos ajustes que el del manager. */
export const pngDelQr = (slug) =>
  QRCode.toBuffer(enlacesDeAlta(slug).clientes, { type: "png", width: 600, margin: 1, errorCorrectionLevel: "M" });

/** Lo manda. Nunca lanza; sin Resend no hace nada. */
export async function avisarDeAlta(negocio) {
  if (!hayCorreo()) return { ok: false };
  try {
    const qr = await pngDelQr(negocio.slug);
    const r = await mandarCorreo({
      para: destinoDeAltas(),
      ...correoDeAlta(negocio),
      adjuntos: [{ nombre: `qr-${negocio.slug}.png`, contenido: qr, cid: CID_QR }],
    });
    if (!r.ok) console.error(`[alta] no salió el aviso de ${negocio.slug}`);
    return r;
  } catch (e) {
    console.error(`[alta] no se pudo avisar de ${negocio.slug}:`, e?.name || "error");
    return { ok: false };
  }
}
