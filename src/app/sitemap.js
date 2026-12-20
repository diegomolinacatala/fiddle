import { urlWeb } from "@/lib/url";
import { ARTICULOS } from "./home/blog/articulos";
import { PAGINAS } from "./home/paginas";
import { ALTERNATIVAS, PRECIOS } from "./home/alternativas";
import { AYUDA } from "./home/ayuda";

// /sitemap.xml: las páginas de fiddle para quien aún no es cliente. Las de cada
// tienda no van: son de su QR, no algo que buscar en Google.
export default function sitemap() {
  const base = urlWeb();
  return [
    { url: `${base}/home`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/home/tarjeta`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/home/guia`, changeFrequency: "monthly", priority: 0.7 },
    ...PAGINAS.map((x) => ({ url: `${base}/home/${x.slug}`, changeFrequency: "monthly", priority: 0.7 })),
    { url: `${base}/home/${PRECIOS.slug}`, changeFrequency: "monthly", priority: 0.8 },
    ...ALTERNATIVAS.map((x) => ({ url: `${base}/home/${x.slug}`, changeFrequency: "monthly", priority: 0.6 })),
    { url: `${base}/home/ayuda`, changeFrequency: "monthly", priority: 0.7 },
    ...AYUDA.map((x) => ({ url: `${base}/home/ayuda/${x.slug}`, changeFrequency: "monthly", priority: 0.6 })),
    { url: `${base}/home/blog`, changeFrequency: "weekly", priority: 0.6 },
    ...ARTICULOS.map((x) => ({ url: `${base}/home/blog/${x.slug}`, lastModified: x.fecha, changeFrequency: "monthly", priority: 0.6 })),
    { url: `${base}/alta`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/condiciones`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
