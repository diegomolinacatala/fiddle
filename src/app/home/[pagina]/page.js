import { notFound } from "next/navigation";
import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../estilo";
import { cssGuia } from "../estiloArticulo";
import { RUTA_ALTA } from "../datos";
import { PAGINAS, paginaPorSlug } from "../paginas";
import { ALTERNATIVAS, PRECIOS } from "../alternativas";
import { Cabecera, Cuerpo } from "../blog/Articulo";
import { datosDePrecios } from "../seo";

// Una página por ciudad o tipo de negocio (paginas.js), los precios y Fiddle frente a
// cada herramienta (alternativas.js), en /home/<slug>. Estáticas: un slug que no está
// en ninguna lista da 404. /home/tarjeta, /home/guia y /home/blog son
// carpetas propias y ganan a esta ruta.

export const dynamicParams = false;

const TODAS = [...PAGINAS, PRECIOS, ...ALTERNATIVAS];

const buscar = (slug) => paginaPorSlug(slug) ?? TODAS.find((p) => p.slug === slug) ?? null;

/** Lo que se enlaza al pie: las de su mismo tipo. */
function relacionadas(p) {
  if (PAGINAS.includes(p)) return { titulo: "Fiddle también para", otras: PAGINAS.filter((x) => x !== p) };
  return { titulo: "Fiddle frente a otras herramientas", otras: [PRECIOS, ...ALTERNATIVAS].filter((x) => x !== p) };
}

export function generateStaticParams() {
  return TODAS.map((p) => ({ pagina: p.slug }));
}

export async function generateMetadata({ params }) {
  const p = buscar((await params).pagina);
  if (!p) return {};
  const url = `${urlWeb()}/home/${p.slug}`;
  return {
    title: `${p.titulo} · Fiddle`,
    description: p.descripcion,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "es_ES", url, siteName: "Fiddle", title: p.titulo, description: p.descripcion, images: [IMAGEN_COMPARTIR] },
  };
}

export default async function Pagina({ params }) {
  const p = buscar((await params).pagina);
  if (!p) notFound();
  const { titulo, otras } = relacionadas(p);
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      {p === PRECIOS && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosDePrecios()).replace(/</g, "\\u003c") }} />}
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
          <h2>{titulo}</h2>
          <ul>
            {otras.map((o) => <li key={o.slug}><a href={`/home/${o.slug}`}>{o.titulo}</a></li>)}
            <li><a href="/home/blog">Fiddle blog</a></li>
          </ul>
        </nav>
      </article>
    </div>
  );
}
