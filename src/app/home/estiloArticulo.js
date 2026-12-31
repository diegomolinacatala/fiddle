// El aspecto de los textos largos de la web: la guía (/home/guia) y el blog
// (/home/blog). Uno solo para los dos, para que se lean igual. Va con el `css` de
// estilo.js (las variables de la paleta).
export const cssGuia = `
.guia{max-width:740px;margin:0 auto;padding:28px var(--margen) 96px}
.guia-cabecera{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:48px}
.guia-cabecera a{text-decoration:none}
.guia-cabecera .guia-volver{font-size:15px;color:var(--tinta-2)}
.guia h1{font-size:clamp(32px,1.2rem + 3vw,50px);line-height:1.05;letter-spacing:-.04em;font-weight:660;margin:0 0 18px;text-wrap:balance}
.guia .guia-entradilla{font-size:clamp(17px,.95rem + .35vw,20px);color:var(--tinta-2);line-height:1.5;margin:0 0 40px;text-wrap:pretty}
.guia h2{font-size:clamp(23px,1rem + 1.2vw,30px);letter-spacing:-.025em;line-height:1.15;margin:52px 0 14px;font-weight:650}
.guia h3{font-size:clamp(19px,.95rem + .6vw,23px);letter-spacing:-.015em;line-height:1.2;margin:36px 0 12px;font-weight:640}
.guia-imagen{margin:28px 0}
.guia-imagen img{display:block;width:100%;height:auto;border-radius:18px}
.guia-portada{margin:0 0 40px}
.guia p,.guia li{line-height:1.65;text-wrap:pretty}
.guia p{margin:0 0 16px}
.guia ul,.guia ol{margin:0 0 16px}
.guia ul,.guia ol{padding-left:1.25em}
.guia li{margin:6px 0}
.guia a{color:var(--marca)}
.guia-tabla{overflow-x:auto;margin:18px 0}
.guia-tarjetas{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(112px,1fr);gap:12px;overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity;margin:28px calc(var(--margen) * -1);padding:6px var(--margen) 26px}
@media (max-width:759px){.guia-tarjetas{grid-auto-columns:158px}}
.guia-tarjetas img{display:block;width:100%;height:auto;border-radius:11px;scroll-snap-align:center;box-shadow:0 14px 24px -14px rgba(0,0,0,.45),0 2px 7px rgba(0,0,0,.1)}
.guia table{border-collapse:collapse;width:100%;min-width:520px;font-size:15px}
.guia th,.guia td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--linea);vertical-align:top}
.guia th{font-weight:620}
.guia-caja{background:var(--superficie);border:1px solid var(--linea);border-radius:18px;padding:22px 24px;margin:28px 0}
.guia-boton{display:inline-block;background:var(--marca);color:var(--claro) !important;text-decoration:none;font-weight:620;padding:13px 22px;border-radius:999px;margin:6px 10px 0 0}
.guia-boton.suave{background:transparent;color:var(--marca) !important;border:1px solid var(--linea)}

.guia-meta{font-size:14px;color:var(--tinta-3);margin:-24px 0 36px}
.guia-aviso{font-size:14.5px;color:var(--tinta-2);border-left:3px solid var(--acento);padding:4px 0 4px 14px;margin:0 0 32px}
.guia-fuente{font-size:13.5px;color:var(--tinta-3)}
.guia td.si{color:var(--marca);font-weight:600}
.blog-lista{list-style:none;padding:0 !important;margin:0;display:grid;gap:14px}
.blog-lista li{margin:0}
.blog-tarjeta{display:block;text-decoration:none;color:inherit !important;background:var(--superficie);border:1px solid var(--linea);border-radius:18px;padding:20px 22px;transition:border-color .2s}
.blog-tarjeta:hover{border-color:var(--marca)}
.blog-tarjeta.con-portada{padding-top:0;overflow:hidden}
.blog-portada{display:block;width:calc(100% + 44px);height:auto;margin:0 -22px 18px;aspect-ratio:16/9;object-fit:cover}
.blog-tarjeta strong{display:block;font-size:19px;line-height:1.25;letter-spacing:-.015em;font-weight:640;margin-bottom:6px;text-wrap:balance}
.blog-tarjeta span{display:block;color:var(--tinta-2);font-size:15.5px;line-height:1.5}
.blog-tarjeta small{display:block;color:var(--tinta-3);font-size:13px;margin-top:10px}
.guia-relacionados{margin-top:64px;padding-top:28px;border-top:1px solid var(--linea)}
.guia-relacionados h2{margin-top:0}
`;
