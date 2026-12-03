import { notFound } from "next/navigation";
import { urlWeb } from "@/lib/url";
import { css } from "../estilo";
import { cssGuia } from "../estiloArticulo";
import { RUTA_ALTA } from "../datos";
import { PAGINAS, paginaPorSlug } from "../paginas";
import { Cabecera, Cuerpo } from "../blog/Articulo";

// Una página por ciudad o tipo de negocio (/home/<slug>, paginas.js). Estáticas: un
// slug que no está en PAGINAS da 404. /home/tarjeta, /home/guia y /home/blog son
// carpetas propias y ganan a esta ruta.

export const dynamicParams = false;

export function generateStaticParams() {
  return PAGINAS.map((p) => ({ pagina: p.slug }));
}

export async function generateMetadata({ params }) {
  const p = paginaPorSlug((await params).pagina);
  if (!p) return {};
  const url = `${urlWeb()}/home/${p.slug}`;
  return {
    title: `${p.titulo} · Fiddle`,
    description: p.descripcion,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_ES", url, siteName: "Fiddle", title: p.titulo, description: p.descripcion },
  };
}

export default async function Pagina({ params }) {
  const p = paginaPorSlug((await params).pagina);
  if (!p) notFound();
  const otras = PAGINAS.filter((x) => x.slug !== p.slug);
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <article className="guia">
        <Cabecera />
        <h1>{p.titulo}</h1>
        <p className="guia-entradilla">{p.descripcion}</p>
        <Cuerpo bloques={p.bloques} />
        <div className="guia-caja">
          <p style={{ marginTop: 0 }}>Diseña la tarjeta de tu negocio y mira cómo le llega al cliente. Es gratis y no hace falta registrarse para probarlo.</p>
          <a href="/home/tarjeta" className="guia-boton" data-clic={`Página ${p.slug}: demo`}>Probar la demo</a>
          <a href={RUTA_ALTA} className="guia-boton suave" data-clic={`Página ${p.slug}: crear gratis`}>Crear la tarjeta gratis</a>
        </div>
        <nav className="guia-relacionados" aria-label="Otras páginas">
          <h2>Fiddle también para</h2>
          <ul>
            {otras.map((o) => <li key={o.slug}><a href={`/home/${o.slug}`}>{o.titulo}</a></li>)}
            <li><a href="/home/blog">Fiddle blog</a></li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
