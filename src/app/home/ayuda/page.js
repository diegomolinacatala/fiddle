import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../estilo";
import { cssGuia } from "../estiloArticulo";
import { ACTUALIZADO, GRUPOS_AYUDA, HUB_AYUDA } from "../ayuda";
import { Cabecera } from "../blog/Articulo";

// El índice del centro de ayuda (/home/ayuda): las páginas de ayuda.js por grupos.

export const metadata = {
  title: HUB_AYUDA.titulo,
  description: HUB_AYUDA.descripcion,
  alternates: { canonical: `${urlWeb()}/home/ayuda` },
  openGraph: { type: "website", locale: "es_ES", url: `${urlWeb()}/home/ayuda`, siteName: "Fiddle", title: HUB_AYUDA.titulo, description: HUB_AYUDA.descripcion, images: [IMAGEN_COMPARTIR] },
};

export default function Ayuda() {
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <main className="guia">
        <Cabecera />
        <h1>{HUB_AYUDA.titulo}</h1>
        <p className="guia-entradilla">{HUB_AYUDA.descripcion}</p>
        <p className="guia-meta">Actualizado el {ACTUALIZADO}</p>
        {GRUPOS_AYUDA.map((g) => (
          <section key={g.nombre}>
            <h2>{g.nombre}</h2>
            <ul className="blog-lista">
              {g.paginas.map((p) => (
                <li key={p.slug}>
                  <a className="blog-tarjeta" href={`/home/ayuda/${p.slug}`} data-clic={`Ayuda: ${p.slug}`}>
                    <strong>{p.titulo}</strong>
                    <span>{p.descripcion}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
