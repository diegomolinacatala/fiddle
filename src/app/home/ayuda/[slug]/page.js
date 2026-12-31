import { notFound } from "next/navigation";
import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../../estilo";
import { cssGuia } from "../../estiloArticulo";
import { ACTUALIZADO, AYUDA, ayudaPorSlug } from "../../ayuda";
import { Cabecera, Cuerpo } from "../../blog/Articulo";

// Una página del centro de ayuda (/home/ayuda/<slug>). Estática: un slug que no está en
// ayuda.js da 404.

export const dynamicParams = false;

export function generateStaticParams() {
  return AYUDA.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }) {
  const p = ayudaPorSlug((await params).slug);
  if (!p) return {};
  const url = `${urlWeb()}/home/ayuda/${p.slug}`;
  return {
    title: `${p.titulo} · Ayuda de Fiddle`,
    description: p.descripcion,
    alternates: { canonical: url },
    openGraph: { type: "article", locale: "es_ES", url, siteName: "Fiddle", title: p.titulo, description: p.descripcion, images: [IMAGEN_COMPARTIR] },
  };
}

function datos(p) {
  const web = urlWeb();
  return {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: p.titulo,
    description: p.descripcion,
    inLanguage: "es",
    url: `${web}/home/ayuda/${p.slug}`,
    about: { "@type": "SoftwareApplication", name: "Fiddle", url: `${web}/home` },
    author: { "@type": "Organization", name: "Fiddle", url: `${web}/home` },
    publisher: { "@type": "Organization", name: "Fiddle", logo: { "@type": "ImageObject", url: `${web}/marcas/fiddle-og.png` } },
  };
}

export default async function PaginaAyuda({ params }) {
  const p = ayudaPorSlug((await params).slug);
  if (!p) notFound();
  const otras = AYUDA.filter((x) => x.grupo === p.grupo && x !== p);
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos(p)).replace(/</g, "\\u003c") }} />
      <article className="guia">
        <Cabecera volver="/home/ayuda" textoVolver="Centro de ayuda" />
        <h1>{p.titulo}</h1>
        <p className="guia-entradilla">{p.descripcion}</p>
        <p className="guia-meta">{p.grupo} · Actualizado el {ACTUALIZADO}</p>
        <Cuerpo bloques={p.bloques} />
        <nav className="guia-relacionados" aria-label="Más ayuda">
          <h2>Más ayuda</h2>
          <ul>
            {otras.map((o) => <li key={o.slug}><a href={`/home/ayuda/${o.slug}`}>{o.titulo}</a></li>)}
            <li><a href="/home/ayuda">Todo el centro de ayuda</a></li>
            <li><a href="/home/ayuda/soporte">Hablar con nosotros</a></li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
