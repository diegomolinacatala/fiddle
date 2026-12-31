import { Fragment } from "react";
import LogoFiddle from "@/app/LogoFiddle";
import { PALETA } from "../paleta";

// ============================================================================
// LAS PIEZAS DEL BLOG: la cabecera de las páginas y los bloques de un artículo
// ----------------------------------------------------------------------------
// Los bloques llegan como datos (articulos.js) y aquí se pintan con las clases de
// estiloArticulo.js. Un enlace en un texto se escribe [palabras](/ruta): solo rutas
// de la propia web o https, nada de HTML crudo.
// ============================================================================

const ENLACE = /\[([^\]]+)\]\(((?:\/|https:\/\/)[^)\s]+)\)/g;

/** Un texto con sus enlaces [palabras](/ruta) convertidos en <a>. */
export function Texto({ children }) {
  const texto = String(children);
  const trozos = [];
  let ultimo = 0;
  for (const m of texto.matchAll(ENLACE)) {
    if (m.index > ultimo) trozos.push(texto.slice(ultimo, m.index));
    trozos.push(<a key={m.index} href={m[2]}>{m[1]}</a>);
    ultimo = m.index + m[0].length;
  }
  trozos.push(texto.slice(ultimo));
  return <>{trozos.map((t, i) => <Fragment key={i}>{t}</Fragment>)}</>;
}

export function Cabecera({ volver = "/home", textoVolver = "Volver a la web" }) {
  return (
    <header className="guia-cabecera">
      <a href="/home" aria-label="Fiddle, inicio"><LogoFiddle tam={30} color={PALETA.verde} id="efe-blog" /></a>
      <a href={volver} className="guia-volver">{textoVolver}</a>
    </header>
  );
}

/** Una imagen del blog: con su tamaño (no salta al cargar) y perezosa salvo la portada. */
export function Imagen({ src, alt, ancho, alto, prioridad = false, clase = "guia-imagen" }) {
  return (
    <figure className={clase}>
      <img src={src} alt={alt} width={ancho} height={alto} loading={prioridad ? "eager" : "lazy"} decoding="async" />
    </figure>
  );
}

function Bloque({ b }) {
  if (b.h2) return <h2>{b.h2}</h2>;
  if (b.h3) return <h3>{b.h3}</h3>;
  if (b.imagen) return <Imagen {...b.imagen} />;
  if (b.p) return <p><Texto>{b.p}</Texto></p>;
  if (b.aviso) return <p className="guia-aviso"><Texto>{b.aviso}</Texto></p>;
  if (b.fuente) return <p className="guia-fuente"><Texto>{b.fuente}</Texto></p>;
  if (b.lista) return <ul>{b.lista.map((x, i) => <li key={i}><Texto>{x}</Texto></li>)}</ul>;
  if (b.pasos) return <ol>{b.pasos.map((x, i) => <li key={i}><Texto>{x}</Texto></li>)}</ol>;
  if (b.caja) return <div className="guia-caja">{b.caja.map((x, i) => <p key={i}><Texto>{x}</Texto></p>)}</div>;
  // Tarjetas enteras, dibujadas por lo mismo que arma el pase: en fila y, si no caben, se deslizan.
  if (b.tarjetas) {
    return (
      <div className="guia-tarjetas">
        {b.tarjetas.map(({ d, alt }) => <img key={d} src={`/api/poster/escaparate?d=${d}&v=1`} alt={alt} width={318} height={448} loading="lazy" decoding="async" />)}
      </div>
    );
  }
  if (b.tabla) {
    return (
      <div className="guia-tabla">
        <table>
          <thead><tr>{b.tabla.cabecera.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {b.tabla.filas.map(([primera, ...resto], i) => (
              <tr key={i}>
                <th scope="row">{primera}</th>
                {resto.map((c, j) => <td key={j}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

export function Cuerpo({ bloques }) {
  return <>{bloques.map((b, i) => <Bloque key={i} b={b} />)}</>;
}

/** La tarjeta de un artículo en una lista (el blog, «Del blog» en /home, relacionados). */
export function TarjetaArticulo({ articulo, fecha, minutos }) {
  return (
    <a className={`blog-tarjeta${articulo.portada ? " con-portada" : ""}`} href={`/home/blog/${articulo.slug}`} data-clic={`Blog: ${articulo.slug}`}>
      {articulo.portada && <img className="blog-portada" src={articulo.portada.src} alt="" width={articulo.portada.ancho} height={articulo.portada.alto} loading="lazy" decoding="async" />}
      <strong>{articulo.titulo}</strong>
      <span>{articulo.descripcion}</span>
      <small>{fecha} · {minutos} min de lectura</small>
    </a>
  );
}
