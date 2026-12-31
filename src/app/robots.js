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
// Las tarjetas dibujadas que enseñan /home y «A medida» (/api/poster/escaparate) también: sin
// ellas, Google veía esas páginas con huecos.
//
// Los «/*/avisos» y compañía son el panel de cada tienda, pero casan con cualquier página que
// acabe igual: /home/ayuda/avisos estuvo tapada y Google rechazó indexarla (31-12-2026). Gana la
// regla más larga, por eso la ayuda se abre con su carpeta entera y no basta con «/home/».
// tests/robots.test.js mira que nada del sitemap quede fuera.
// ============================================================================

export default function robots() {
  if (process.env.VERCEL_ENV !== "production") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/home/ayuda/", "/api/imagen/", "/api/poster/escaparate"],
      disallow: ["/admin", "/api/", "/login", "/invitacion", "/p/", "/w/", "/invita/", "/*/caja", "/*/manager", "/*/crm", "/*/avisos", "/*/plantilla", "/*/ajustes"],
    }],
    sitemap: `${urlWeb()}/sitemap.xml`,
  };
}
