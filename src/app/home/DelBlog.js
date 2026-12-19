import { Encabezado } from "./Trozos";
import { ARTICULOS, fechaLarga, minutosDe } from "./blog/articulos";

// ============================================================================
// «FIDDLE BLOG», al final de /home: los tres artículos más nuevos y el enlace al blog.
// Va al final a propósito: quien llega a /home viene a ver qué es Fiddle; el blog es
// para quien quiere leer más (y para que Google y los asistentes lo encuentren).
// ============================================================================

export const cssDelBlog = `
.delblog-lista{list-style:none;padding:0;margin:0 auto;max-width:1040px;display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
.delblog-lista li{margin:0;display:flex}
.delblog-tarjeta{display:flex;flex-direction:column;gap:8px;width:100%;text-decoration:none;color:inherit;background:var(--superficie);border:1px solid var(--linea);border-radius:20px;padding:22px 24px;transition:border-color .2s,transform .2s var(--curva)}
.delblog-tarjeta:hover{border-color:var(--marca);transform:translateY(-2px)}
.delblog-portada{display:block;width:calc(100% + 48px);height:auto;margin:-22px -24px 6px;border-radius:19px 19px 0 0;aspect-ratio:16/9;object-fit:cover}
.delblog-tarjeta strong{font-size:19px;line-height:1.25;letter-spacing:-.015em;font-weight:640;text-wrap:balance}
.delblog-tarjeta span{color:var(--tinta-2);font-size:15px;line-height:1.5;text-wrap:pretty}
.delblog-tarjeta small{color:var(--tinta-3);font-size:13px;margin-top:auto;padding-top:6px}
.delblog-todos{text-align:center;margin-top:28px}
.delblog-todos a{color:var(--marca);font-weight:600;text-decoration:none}
.delblog-todos a:hover{text-decoration:underline}
@media (prefers-reduced-motion: reduce){.delblog-tarjeta{transition:none}.delblog-tarjeta:hover{transform:none}}
`;

export default function DelBlog() {
  return (
    <section id="blog" className="bloque" aria-labelledby="titulo-blog">
      <Encabezado id="titulo-blog" titulo="Fiddle blog" centrado>
        Ideas y comparativas para que los clientes de tu cafetería vuelvan.
      </Encabezado>
      <ul className="delblog-lista">
        {ARTICULOS.slice(0, 3).map((a) => (
          <li key={a.slug}>
            <a className="delblog-tarjeta" href={`/home/blog/${a.slug}`} data-clic={`Inicio: blog ${a.slug}`}>
              {a.portada && <img className="delblog-portada" src={a.portada.src} alt="" width={a.portada.ancho} height={a.portada.alto} loading="lazy" decoding="async" />}
              <strong>{a.titulo}</strong>
              <span>{a.descripcion}</span>
              <small>{fechaLarga(a.fecha)} · {minutosDe(a)} min de lectura</small>
            </a>
          </li>
        ))}
      </ul>
      <p className="delblog-todos"><a href="/home/blog" data-clic="Inicio: todo el blog">Ver todos los artículos</a></p>
    </section>
  );
}
