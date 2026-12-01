import { urlWeb } from "@/lib/url";

// /sitemap.xml: las páginas de fiddle para quien aún no es cliente. Las de cada
// tienda no van: son de su QR, no algo que buscar en Google.
export default function sitemap() {
  const base = urlWeb();
  return [
    { url: `${base}/home`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/home/tarjeta`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/home/guia`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/alta`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
