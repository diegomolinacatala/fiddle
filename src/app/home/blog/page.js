import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../estilo";
import { cssGuia } from "../estiloArticulo";
import { ARTICULOS, fechaLarga, minutosDe } from "./articulos";
import { Cabecera, TarjetaArticulo } from "./Articulo";

// El índice del blog (/home/blog): todos los artículos, el más nuevo arriba, y la guía.

const TITULO = "Blog de Fiddle: fidelización de clientes para cafeterías";
const DESCRIPCION =
  "Artículos prácticos para cafeterías y pequeños comercios: cómo fidelizar a los clientes, qué premio poner, tarjeta de cartón o digital y comparativas de herramientas.";

export const metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: `${urlWeb()}/home/blog` },
  openGraph: { type: "website", locale: "es_ES", url: `${urlWeb()}/home/blog`, siteName: "Fiddle", title: TITULO, description: DESCRIPCION, images: [IMAGEN_COMPARTIR] },
};

export default function Blog() {
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <main className="guia">
        <Cabecera />
        <h1>Fiddle blog</h1>
        <p className="guia-entradilla">{DESCRIPCION}</p>
        <ul className="blog-lista">
          {ARTICULOS.map((a) => (
            <li key={a.slug}><TarjetaArticulo articulo={a} fecha={fechaLarga(a.fecha)} minutos={minutosDe(a)} /></li>
          ))}
          <li>
            <a className="blog-tarjeta" href="/home/guia" data-clic="Blog: guía">
              <strong>Tarjeta de fidelización digital para cafeterías: guía práctica</strong>
              <span>Qué es, cartón contra móvil, qué premio poner, qué mirar antes de elegir y cuánto cuesta.</span>
              <small>Guía</small>
            </a>
          </li>
        </ul>
      </main>
    </div>
  );
}
