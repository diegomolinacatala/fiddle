import { notFound } from "next/navigation";
import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../../estilo";
import { cssGuia } from "../../estiloArticulo";
import { RUTA_ALTA } from "../../datos";
import { ARTICULOS, articuloPorSlug, fechaLarga, minutosDe } from "../articulos";
import { Cabecera, Cuerpo, Imagen, TarjetaArticulo } from "../Articulo";

// Un artículo del blog (/home/blog/<slug>). Estático: se generan todos al compilar y
// un slug que no está en ARTICULOS da 404.

export const dynamicParams = false;

export function generateStaticParams() {
  return ARTICULOS.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }) {
  const a = articuloPorSlug((await params).slug);
  if (!a) return {};
  const url = `${urlWeb()}/home/blog/${a.slug}`;
  return {
    title: a.titulo,
    description: a.descripcion,
    alternates: { canonical: url },
    openGraph: {
      type: "article", locale: "es_ES", url, siteName: "Fiddle", title: a.titulo, description: a.descripcion, publishedTime: a.fecha,
      images: [a.portada ? { url: `${urlWeb()}${a.portada.og || a.portada.src}`, alt: a.portada.alt } : IMAGEN_COMPARTIR],
    },
    ...(a.portada && { twitter: { card: "summary_large_image", images: [`${urlWeb()}${a.portada.og || a.portada.src}`] } }),
  };
}

function datosArticulo(a) {
  const web = urlWeb();
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: a.titulo,
    description: a.descripcion,
    inLanguage: "es",
    url: `${web}/home/blog/${a.slug}`,
    datePublished: a.fecha,
    dateModified: a.fecha,
    ...(a.portada && { image: `${web}${a.portada.og || a.portada.src}` }),
    author: { "@type": "Organization", name: "Fiddle", url: `${web}/home` },
    publisher: { "@type": "Organization", name: "Fiddle", logo: { "@type": "ImageObject", url: `${web}/marcas/fiddle-og.png` } },
  };
}

export default async function PaginaArticulo({ params }) {
  const a = articuloPorSlug((await params).slug);
  if (!a) notFound();
  const otros = ARTICULOS.filter((x) => x.slug !== a.slug).slice(0, 3);
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosArticulo(a)).replace(/</g, "\\u003c") }} />
      <article className="guia">
        <Cabecera volver="/home/blog" textoVolver="Todos los artículos" />
        <h1>{a.titulo}</h1>
        <p className="guia-entradilla">{a.descripcion}</p>
        <p className="guia-meta">{fechaLarga(a.fecha)} · {minutosDe(a)} min de lectura</p>
        {a.portada && <Imagen {...a.portada} prioridad clase="guia-imagen guia-portada" />}
        <Cuerpo bloques={a.bloques} />
        <div className="guia-caja">
          <p style={{ marginTop: 0 }}><strong>Fiddle</strong> es una tarjeta de fidelización en Apple Wallet y Google Wallet para cafeterías: el cliente la guarda con un escaneo, sin descargar ninguna aplicación.</p>
          <a href={RUTA_ALTA} className="guia-boton" data-clic="Blog: crear gratis">Crear la tarjeta gratis</a>
          <a href="/home/tarjeta" className="guia-boton suave" data-clic="Blog: probar la demo">Probar la demo</a>
        </div>
        {otros.length > 0 && (
          <section className="guia-relacionados" aria-labelledby="relacionados">
            <h2 id="relacionados">Otros artículos</h2>
            <ul className="blog-lista">
              {otros.map((o) => (
                <li key={o.slug}><TarjetaArticulo articulo={o} fecha={fechaLarga(o.fecha)} minutos={minutosDe(o)} /></li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
