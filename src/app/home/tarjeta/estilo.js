import { PALETA as P } from "../paleta";

// ============================================================================
// ESTILO DE «DISEÑA TU TARJETA»
// ----------------------------------------------------------------------------
// Los colores de fiddle (paleta.js) para todo lo de alrededor; el fondo de la
// escena se tiñe con el color de la tarjeta elegida (`--tono`, registrado con
// @property para que el cambio se funda y no salte).
//
// Dos cadenas, para poder reutilizar las piezas en otra pantalla:
// - `cssPiezas`: lo que vale bajo CUALQUIER contenedor con clase `prob` (variables,
//   la escena con su tarjeta, los controles de diseño, el formulario de guardar).
//   `.prob` no lleva disposición de página: ni tamaño ni posición.
// - `cssPagina`: la disposición a pantalla completa de /home/tarjeta, bajo
//   `.prob-pagina` (que se pone junto a `prob`).
//
// Pantalla ancha: la escena a la izquierda y el panel de cristal a la derecha.
// Móvil: la escena arriba y el panel como una hoja abajo.
//
// Movimiento: la inclinación la escribe movimiento.js en cada fotograma; aquí
// solo las transiciones (la cámara, las capas que se funden, el panel). Con
// «reducir movimiento» (.prob-quieto y la media query), nada se anima.
// ============================================================================

const alfa = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",")},${a})`;

export const cssPiezas = `
@property --tono{syntax:"<color>";inherits:true;initial-value:${P.camel}}
@property --tono-2{syntax:"<color>";inherits:true;initial-value:${P.crema}}
.prob{
  --papel:${P.papel}; --tinta:${P.espresso}; --tinta-2:${P.vison}; --tinta-3:${P.tintaSuave}; --marca:${P.verde};
  --marca-encima:${P.verdeEncima}; --linea:${alfa(P.espresso, 0.1)}; --curva:cubic-bezier(.16,1,.3,1);
  --muelle:cubic-bezier(.34,1.32,.5,1);
  background:var(--papel); color:var(--tinta); color-scheme:light;
  font-family:var(--fuente-web),system-ui,-apple-system,"Segoe UI",sans-serif; font-size:16px; line-height:1.45;
  -webkit-font-smoothing:antialiased; -webkit-text-size-adjust:100%;
  transition:--tono .9s var(--curva),--tono-2 .9s var(--curva);
}
.prob *,.prob *::before,.prob *::after{box-sizing:border-box}
.prob :where(h1,h2,p){margin:0}
:where(.prob) button{font:inherit;color:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.prob a{-webkit-tap-highlight-color:transparent}
.prob :focus-visible{outline:2px solid var(--tinta);outline-offset:3px}
.prob-oculto{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* ---------- la escena ---------- */
.prob-escena{position:relative;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;perspective:1300px;
  touch-action:none;user-select:none;-webkit-user-select:none;isolation:isolate;z-index:1}
/* El halo cubre toda la página (si no, se le ve el borde junto al panel) y se
   centra en la escena: --cx/--cy cambian con la disposición. */
.prob-halo{position:absolute;inset:0;z-index:0;pointer-events:none;--cx:50%;--cy:38%;
  background:
    radial-gradient(ellipse 34% 40% at var(--cx) var(--cy),color-mix(in oklab,var(--tono) 30%,transparent),transparent 72%),
    radial-gradient(ellipse 70% 80% at var(--cx) var(--cy),color-mix(in oklab,var(--tono-2) 20%,var(--papel)),var(--papel) 80%)}
.prob-inclina{position:relative;will-change:transform;transform-style:preserve-3d}
/* Hasta medir la escena no se ve ni se anima: si no, al abrirla la tarjeta salía enorme y encogía.
   :where() deja la regla con la misma fuerza que antes (.prob-lista colgaba de la raíz): así
   «reducir movimiento», más abajo, le sigue ganando. */
.prob-zoom{will-change:transform;opacity:0}
:where(.prob-escena).prob-lista .prob-zoom{opacity:1;transition:transform 1s var(--curva),opacity .3s}
/* Pintada al doble (RESOLUCION en Escena.js): la cámara la encoge y, al acercarse, no se ve borrosa. */
.prob-tarjeta{position:relative;width:360px;zoom:2;transform-origin:50% 50%}
/* La sombra de la tarjeta va una sola vez, en .prob-capas: cada capa con la suya se sumaban. */
.prob-tarjeta article{box-shadow:none!important;transition:none}
.prob-tarjeta [data-parte]{cursor:pointer}
.prob-capas{display:grid;border-radius:13px;box-shadow:0 22px 44px -18px rgba(0,0,0,.45),0 4px 14px rgba(0,0,0,.1)}
.prob-capa{grid-area:1/1;min-width:0}
.prob-capa.entra{animation:prob-funde .48s var(--curva) both}
@keyframes prob-funde{from{opacity:0}to{opacity:1}}
/* La sombra va al revés de la inclinación: la luz viene de delante. */
.prob-sombra{position:absolute;inset:12% 8% -4%;z-index:-1;border-radius:40px;pointer-events:none;
  background:color-mix(in oklab,var(--tono) 45%,${P.espresso});opacity:.42;filter:blur(30px);
  transform:translate3d(var(--sx,0px),calc(var(--sy,0px) + 26px),0)}
.prob-brillo{position:absolute;inset:0;border-radius:13px;pointer-events:none;mix-blend-mode:soft-light;opacity:var(--brillo,.6);
  background:
    radial-gradient(circle at var(--bx,50%) var(--by,38%),rgba(255,255,255,.55),rgba(255,255,255,0) 46%),
    linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.18) 48%,rgba(255,255,255,0) 62%)}

/* ---------- el contenido de cada paso ---------- */
.prob-marco{position:relative}
.prob-seccion{display:grid;grid-template-columns:minmax(0,1fr);gap:22px;padding:22px 22px 18px}
.prob-seccion.desde-dcha{animation:prob-entra-d .5s var(--curva) both}
.prob-seccion.desde-izda{animation:prob-entra-i .5s var(--curva) both}
@keyframes prob-entra-d{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
@keyframes prob-entra-i{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
.prob-cabeza{display:grid;gap:4px}
.prob-cabeza h1{font-size:28px;line-height:1.1;font-weight:660;letter-spacing:-.035em}
.prob-cabeza p{font-size:15px;color:var(--tinta-2)}
.prob-grupo{display:grid;gap:10px}
.prob-grupo h2{font-size:13px;font-weight:600;color:var(--tinta-3);letter-spacing:.01em}

/* los colores: un rectángulo que se desliza bajo un marco fijo */
.prob-colores{position:relative}
.prob-colores-fila{position:relative;display:flex;height:92px;overflow-x:auto;border-radius:18px;scroll-snap-type:x mandatory;scrollbar-width:none;cursor:grab}
.prob-colores-fila::-webkit-scrollbar{display:none}
.prob-colores-fila.arrastrando{scroll-snap-type:none;cursor:grabbing}
.prob-colores-fila.sin-iman{scroll-snap-type:none}
.prob-muestra{flex:none;width:72px;padding:0;border:0;border-radius:0;cursor:inherit;scroll-snap-align:center;background:var(--fondo)}
.prob .prob-muestra:focus-visible{outline:2px solid #fff;outline-offset:-8px}
.prob-colores-marco{position:absolute;top:-5px;bottom:-5px;left:calc(50% - 39px);width:78px;border-radius:16px;border:3px solid #fff;pointer-events:none;
  box-shadow:0 0 0 1px ${alfa(P.espresso, 0.3)},0 10px 22px -10px ${alfa(P.espresso, 0.6)}}

/* cómo se llena: la banda de verdad de cada forma, dos por fila */
.prob-formas{grid-template-columns:repeat(2,1fr)}
.prob-formas .prob-opcion{min-width:0;padding:6px 6px 8px;gap:6px}
.prob-banda{display:block;width:100%;aspect-ratio:375/123;border-radius:9px;box-shadow:0 0 0 1px rgba(0,0,0,.06)}
/* las dos clases de tarjeta: especiales (el trozo de arriba de cada dibujo, que es lo que cambia) y clásicas */
.prob-estilos{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.prob-especiales{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.prob-especiales .prob-opcion{min-width:0;padding:6px 6px 8px;gap:6px}
.prob-mini{position:relative;display:block;width:100%;aspect-ratio:318/186;border-radius:11px;overflow:hidden;background:var(--tono-2)}
.prob-mini img{position:absolute;top:0;left:-6.3%;width:112.6%;max-width:none;display:block}
.prob-a-medida{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:2px 7px;padding:14px 12px;border-radius:16px;text-decoration:none;
  border:1.5px dashed ${alfa(P.espresso, 0.28)};color:var(--tinta-2);font-size:14px;transition:border-color .25s,background-color .25s}
.prob-a-medida b{font-weight:620;color:var(--tinta)}
.prob-a-medida-hueco{align-content:center;text-align:center;border-radius:18px;padding:10px}
@media (hover:hover){.prob-a-medida:hover{border-color:${alfa(P.espresso, 0.6)};background:#fff}}
@media (max-width:899.98px){
  /* En el móvil, de lado y en dos filas: en columna, el panel no dejaba ver más de dos. */
  .prob-especiales{grid-template-columns:none;grid-auto-flow:column;grid-template-rows:repeat(2,auto);grid-auto-columns:41%;gap:8px;overflow-x:auto;
    scroll-snap-type:x proximity;scrollbar-width:none;margin:0 -18px;padding:2px 18px;scroll-padding:18px}
  .prob-especiales::-webkit-scrollbar{display:none}
  .prob-especiales .prob-opcion{scroll-snap-align:start}
  .prob-mini{aspect-ratio:318/202}
}
/* lo de un paso corto va en medio del hueco que deja el título, un poco por encima */
.exp-cuerpo:has(> .prob-centro){grid-template-rows:auto 1fr}
.prob-centro{align-self:center;display:grid;grid-template-columns:minmax(0,1fr);gap:18px;padding-bottom:8%}
.prob-centro .prob-colores{min-width:0}

/* el color: el nombre entre dos flechas, bajo la fila */
.prob-color{gap:22px}
.prob-color-pie{display:grid;grid-template-columns:44px 1fr 44px;align-items:center}
.prob-color-nombre{text-align:center;font-size:24px;font-weight:650;letter-spacing:-.03em;color:var(--tinta);animation:prob-nombre-entra .35s var(--curva) both}
@keyframes prob-nombre-entra{from{opacity:0;transform:translateY(6px)}}
.prob-color-flecha{width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:99px;background:#fff;color:var(--tinta);cursor:pointer;
  box-shadow:inset 0 0 0 1px var(--linea);transition:transform .35s var(--muelle),box-shadow .25s}
@media (hover:hover){.prob-color-flecha:hover{box-shadow:inset 0 0 0 1px var(--tinta-3);transform:scale(1.06)}}
.prob-color-flecha:active{transform:scale(.92)}

/* uno o dos premios, encima de los iconos */
.prob .prob-segmentos + .prob-iconos{margin-top:12px}

/* segmentos con píldora que se desliza */
.prob-segmentos{position:relative;display:grid;grid-template-columns:repeat(var(--n),1fr);padding:4px;border-radius:14px;
  background:${alfa(P.espresso, 0.055)}}
.prob-segmentos button{position:relative;z-index:1;height:44px;border:0;background:none;border-radius:10px;cursor:pointer;
  font-size:14.5px;font-weight:560;color:var(--tinta-2);transition:color .25s}
.prob-segmentos button[aria-checked="true"]{color:var(--tinta)}
.prob-segmentos-pildora{position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 8px) / var(--n));border-radius:10px;background:#fff;
  box-shadow:0 1px 2px ${alfa(P.espresso, 0.1)},0 6px 14px -8px ${alfa(P.espresso, 0.3)};
  transform:translateX(calc(var(--i) * 100%));transition:transform .5s var(--muelle)}

/* opciones en rejilla (iconos, formas de contar) */
.prob-rejilla{display:grid;gap:10px}
.prob-iconos{grid-template-columns:repeat(4,1fr)}
.prob-modos{grid-template-columns:repeat(2,1fr)}
.prob-opcion{display:grid;justify-items:center;align-content:start;gap:8px;padding:10px 8px;border:0;border-radius:18px;cursor:pointer;
  background:#fff;box-shadow:inset 0 0 0 1px var(--linea);transition:box-shadow .3s,transform .35s var(--muelle)}
.prob-opcion[aria-checked="true"]{box-shadow:inset 0 0 0 2px var(--tinta),0 10px 22px -14px ${alfa(P.espresso, 0.5)}}
@media (hover:hover){.prob-opcion:hover{transform:translateY(-2px)}}
.prob-opcion:active{transform:scale(.96)}
.prob-opcion-texto{font-size:13px;font-weight:550;color:var(--tinta-2)}
.prob-opcion[aria-checked="true"] .prob-opcion-texto{color:var(--tinta)}
.prob-icono{display:grid;place-items:center;width:52px;height:52px;border-radius:14px;box-shadow:inset 0 0 0 1px ${alfa(P.espresso, 0.08)};
  transition:background-color .6s var(--curva)}
.prob-modo-banda{display:block;width:100%;height:auto;border-radius:10px}
.prob-regalo{grid-template-columns:repeat(2,1fr)}
.prob-regalo .prob-opcion{min-width:0;padding:16px 8px 12px;gap:6px}
.prob-regalo-cifra{font-size:20px;font-weight:650;letter-spacing:-.02em;color:var(--tinta);line-height:1.1}
.prob-regalo-marca{font-size:11px;font-weight:600;letter-spacing:.01em;color:var(--tinta-2);padding:3px 9px;border-radius:99px;
  background:${alfa(P.espresso, 0.07)}}

.prob-nombre{position:relative;display:block}
.prob-nombre input{width:100%;height:72px;padding:0 70px 0 22px;border:0;border-radius:18px;background:#fff;color:var(--tinta);
  font:inherit;font-size:24px;font-weight:650;letter-spacing:-.03em;box-shadow:inset 0 0 0 1px var(--linea);
  transition:box-shadow .25s;outline:none}
.prob-nombre input::placeholder{color:var(--tinta-3);opacity:.7}
.prob-nombre input:focus{box-shadow:inset 0 0 0 2px var(--tinta)}
.prob .prob-nombre input:focus-visible{outline:none}
.prob-cuenta{position:absolute;right:18px;top:50%;translate:0 -50%;font-size:13px;color:var(--tinta-3);font-variant-numeric:tabular-nums}

/* en la demo, el nombre se escribe como un titular: grande, centrado y sobre una raya */
.prob-centro .prob-nombre{display:grid;gap:10px;justify-items:center}
.prob-centro .prob-nombre input{height:64px;padding:0 4px;border-radius:0;background:none;text-align:center;font-size:34px;font-weight:680;letter-spacing:-.04em;
  box-shadow:inset 0 -2px 0 var(--linea)}
.prob-centro .prob-nombre input:focus{box-shadow:inset 0 -2px 0 var(--tinta)}
.prob-centro .prob-cuenta{position:static;translate:none}

/* el último paso: email y teléfono, uno debajo del otro (con uno basta) */
.prob-guardar{display:grid;gap:10px}
.prob-campo{display:grid;gap:6px}
.prob-contacto input{height:54px;padding-right:18px;font-size:18px}
.prob-error{font-size:14px;font-weight:550;color:#b42318}
.prob-legal{font-size:12.5px;line-height:1.4;color:var(--tinta-3)}
.prob-legal a{color:inherit}

/* botones: el de seguir (pie del panel) y el del formulario de guardar */
.prob-siguiente{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:48px;padding:0 20px;border:0;border-radius:999px;
  cursor:pointer;background:var(--marca);color:${P.papel};font-size:15px;font-weight:600;text-decoration:none;letter-spacing:-.01em;
  transition:background-color .2s,transform .3s var(--muelle)}
@media (hover:hover){.prob-siguiente:hover{background:var(--marca-encima)}}
.prob-siguiente:active{transform:scale(.97)}
.prob-siguiente:disabled{cursor:progress}
.prob-ancho{width:100%}

/* ---------- móvil: los controles, más compactos ---------- */
@media (max-width:899.98px){
  .prob-seccion{padding:16px 18px 14px;gap:16px}
  .prob-cabeza p{font-size:14px}
  .prob-colores-fila{height:72px}
  .prob-muestra{width:62px}
  .prob-colores-marco{left:calc(50% - 34px);width:68px}
  .prob-cabeza h1{font-size:22px}
  .prob-iconos{grid-template-columns:repeat(4,1fr);gap:8px}
  .prob-formas{gap:8px}
  .prob-modos{grid-template-columns:repeat(2,1fr);gap:8px}
  .prob-opcion{padding:8px 6px;border-radius:14px}
  .prob-icono{width:44px;height:44px}
  .prob-contacto input{height:50px;font-size:17px}
  .prob-guardar{gap:8px}
}

/* pantalla ancha: el color se ve grande y cada forma es una fila (su banda y su nombre) */
@media (min-width:900px){
  .prob-color .prob-colores-fila{height:150px;border-radius:22px}
  .prob-color .prob-muestra{width:84px}
  .prob-color .prob-colores-marco{left:calc(50% - 46px);width:92px;border-radius:20px}
  .prob-formas{grid-template-columns:minmax(0,1fr);gap:10px}
  .prob-formas .prob-opcion{grid-template-columns:200px 1fr;justify-items:start;align-items:center;gap:18px;padding:8px 18px 8px 8px;border-radius:20px}
  .prob-formas .prob-opcion-texto{font-size:17px;font-weight:620;letter-spacing:-.02em;color:var(--tinta)}
  .prob-formas .prob-banda{border-radius:13px}
}

/* ---------- reducir movimiento ---------- */
.prob-quieto .prob-zoom,.prob-quieto .prob-segmentos-pildora{transition:none}
.prob-quieto .prob-capa.entra,.prob-quieto .prob-seccion{animation:none}
@media (prefers-reduced-motion:reduce){
  .prob{transition:none}
  .prob-opcion{transition:none}
}
`;

export const cssPagina = `
body:has(.prob-pagina){background:${P.papel};overflow:hidden}
.prob-pagina{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden}

/* ---------- arriba ---------- */
.prob-arriba{position:absolute;z-index:5!important;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;
  padding:max(14px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) 0 max(18px,env(safe-area-inset-left));pointer-events:none}
.prob-arriba > *{pointer-events:auto}
.prob-volver{display:inline-flex;align-items:center;gap:10px;height:44px;padding:0 16px 0 12px;border-radius:999px;
  color:var(--tinta);text-decoration:none;background:${alfa(P.superficie, 0.6)};
  -webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);
  box-shadow:inset 0 0 0 1px var(--linea);transition:background-color .2s}
@media (hover:hover){
  .prob-volver:hover{background:${alfa(P.superficie, 0.9)}}
}
.prob-pagina .prob-escena{flex:1;min-height:0}

/* ---------- el panel ---------- */
.prob-panel{position:relative;z-index:4;display:flex;flex-direction:column;min-height:0;
  background:${alfa(P.superficie, 0.78)};-webkit-backdrop-filter:blur(26px) saturate(170%);backdrop-filter:blur(26px) saturate(170%);
  box-shadow:inset 0 0 0 1px ${alfa(P.espresso, 0.07)},0 30px 60px -30px ${alfa(P.espresso, 0.35)}}
/* ---------- pantalla ancha: escena a la izquierda, panel de cristal a la derecha ---------- */
@media (min-width:900px){
  .prob-pagina{flex-direction:row}
  .prob-pagina .prob-halo{--cx:calc((100% - 432px) / 2);--cy:50%}
  .prob-panel{width:400px;flex:none;margin:16px;border-radius:30px;margin-top:76px}
}
/* ---------- móvil: la escena arriba, el panel como una hoja ---------- */
@media (max-width:899.98px){
  /* La tarjeta no se mete por debajo del panel al acercarse: se recorta en su escena. */
  .prob-pagina .prob-escena{padding-top:60px;overflow:hidden}
  /* El panel mide lo que lleva (hasta un 62 % del alto) y la tarjeta se queda con el resto. */
  .prob-panel{flex:none;max-height:62%;border-radius:28px 28px 0 0}
}
@media (max-width:899.98px) and (orientation:landscape){
  .prob-pagina{flex-direction:row}
  .prob-panel{max-height:none;width:min(380px,50vw);border-radius:0}
}

`;

export const css = cssPiezas + cssPagina;
