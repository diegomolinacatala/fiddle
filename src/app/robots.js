import { urlWeb } from "@/lib/url";

// ============================================================================
// /robots.txt
// ----------------------------------------------------------------------------
// Solo la web de producción se deja indexar: la de dev (VERCEL_ENV "preview") y la
// local dicen que no a todo, o Google acabaría enseñando la web de pruebas con sus
// tiendas inventadas.
// En producción, todo menos lo del personal y lo de cada cliente. /api/imagen sí:
// Google Wallet baja de ahí los iconos y la banda de cada tarjeta. Los asistentes
// (GPTBot, ClaudeBot, PerplexityBot…) entran como cualquiera: queremos que nos lean.
// ============================================================================

export default function robots() {
  if (process.env.VERCEL_ENV !== "production") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/api/imagen/"],
      disallow: ["/admin", "/api/", "/login", "/invitacion", "/p/", "/w/", "/invita/", "/*/caja", "/*/manager", "/*/crm", "/*/avisos", "/*/plantilla", "/*/ajustes"],
    }],
    sitemap: `${urlWeb()}/sitemap.xml`,
  };
}
