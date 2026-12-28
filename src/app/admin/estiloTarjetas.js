import { C } from "@/app/ui";

// Las baldas de Tarjetas.js. La madera va por trozos, uno debajo de cada carta: así la balda se
// desliza con ellas y llega siempre de lado a lado (`.tj-resto` pone la que falta).
export const css = `
.tj{--canto:#c4935c;--tabla:#e6c79c;--tabla2:#cda371;--papel:#fffdf7;--lapiz:rgba(60,45,30,.45)}
:root[data-tema=oscuro] .tj{--canto:#4d3826;--tabla:#7b5c3f;--tabla2:#634830;--papel:#efe6d6;--lapiz:rgba(255,240,220,.42)}
.tj button{font:inherit;color:inherit;cursor:pointer}
.tj button:focus-visible,.tj a:focus-visible,.tj-mesa button:focus-visible{outline:2px solid ${C.azul};outline-offset:3px}

.tj-mostrador{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:16px;border-radius:14px;background:${C.panel};border:1px solid ${C.borde}}
.tj-nombre{flex:1 1 220px;display:grid;gap:6px;font-size:13px;color:${C.suave}}
.tj-boton{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 14px;border-radius:10px;border:1px solid ${C.bordeFuerte};background:${C.panel};font-size:14px!important;font-weight:600;white-space:nowrap}
.tj-boton:disabled{opacity:.5}
.tj-boton img{border-radius:6px}
.tj-color{display:inline-flex;align-items:center;min-height:42px}
.tj-cuantas{margin-left:auto;align-self:center;font-size:13px;color:${C.suave};font-variant-numeric:tabular-nums}
.tj-iconos{flex:1 0 100%;display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px}
.tj-iconos button{aspect-ratio:1;padding:0;display:grid;place-items:center;border-radius:10px;border:2px solid transparent;background:#fff}
.tj-iconos button[aria-checked=true]{border-color:${C.azul}}

.tj-saltos{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:14px -1rem 0;padding:2px 1rem}
.tj-saltos::-webkit-scrollbar{display:none}
.tj-saltos a{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 13px;border-radius:10px;border:1px solid ${C.borde};background:${C.panel};color:${C.texto};text-decoration:none;font-size:14px;font-weight:560}
.tj-saltos small{font-size:12px;color:${C.suave};font-variant-numeric:tabular-nums}

.tj-balda{margin-top:34px;scroll-margin-top:12px}
.tj-balda h2{margin:0;font-size:21px;letter-spacing:-.02em;font-weight:660}
.tj-frase{margin:5px 0 0;font-size:14.5px;line-height:1.45;color:${C.suave};max-width:38em;text-wrap:pretty}
.tj-fila{display:flex;align-items:flex-end;list-style:none;margin:0 -1rem;padding:30px 1rem 12px;overflow-x:auto;scrollbar-width:none}
.tj-fila::-webkit-scrollbar{display:none}
.tj-fila li{flex:0 0 clamp(172px,46vw,224px);min-width:0}
.tj-fila .tj-resto{flex:1 0 0}
.tj-resto .tj-etiqueta{visibility:hidden}
/* will-change: cada tarjeta, en su propia capa. Van torcidas, y sin esto el navegador volvía a pintar entera cada una mientras se desliza la página. */
.tj-cara{will-change:transform;display:block;width:calc(100% - 26px)!important;margin:0 auto -3px;padding:0;border:0;background:none;text-align:left;box-sizing:border-box;transform-origin:50% 100%;transition:transform .28s cubic-bezier(.2,.9,.3,1.25);animation:tj-asoma .5s cubic-bezier(.2,.9,.3,1.2) backwards}
.tj-fila li:nth-child(4n+1) .tj-cara{rotate:-1.5deg}
.tj-fila li:nth-child(4n+2) .tj-cara{rotate:.9deg}
.tj-fila li:nth-child(4n+3) .tj-cara{rotate:-.5deg}
.tj-fila li:nth-child(4n) .tj-cara{rotate:1.7deg}
.tj-fila li:nth-child(2) .tj-cara{animation-delay:.05s}.tj-fila li:nth-child(3) .tj-cara{animation-delay:.1s}.tj-fila li:nth-child(4) .tj-cara{animation-delay:.15s}.tj-fila li:nth-child(5) .tj-cara{animation-delay:.2s}
@media (hover:hover){.tj-cara:hover{transform:translateY(-16px) scale(1.03)}}
.tj-cara:active{transform:translateY(-6px) scale(.985)}
.tj-cara .cara-pase{pointer-events:none}
@keyframes tj-asoma{from{transform:translateY(34px);opacity:0}}
.tj-tabla{position:relative;height:17px;background:linear-gradient(180deg,var(--tabla) 0 5px,var(--tabla2) 5.5px,var(--canto));box-shadow:0 16px 18px -10px rgba(50,28,10,.42)}
.tj-fila li:first-child .tj-tabla{border-radius:4px 0 0 4px}
.tj-resto .tj-tabla{border-radius:0 4px 4px 0}
.tj-etiqueta{position:relative;display:block;width:max-content;max-width:calc(100% - 30px);margin:-8px auto 0;padding:4px 10px 5px;border-radius:3px;background:var(--papel);color:#33261a;font-size:12.5px;font-weight:640;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 5px rgba(50,28,10,.28);height:20px;box-sizing:content-box}
.tj-etiqueta.tj-lapiz{font-weight:520;opacity:.78}
.tj-hueso,.tj-hueco,.tj-idea{aspect-ratio:318/448;border-radius:16px}
.tj-hueso{background:${C.hueso};animation:tj-late 1.3s ease-in-out infinite alternate}
@keyframes tj-late{to{opacity:.45}}
.tj .tj-hueco,.tj .tj-idea{display:grid;place-content:center;justify-items:center;gap:8px;border:2px dashed var(--lapiz);color:${C.suave};font-size:14px;font-weight:560;text-align:center;text-decoration:none}
.tj .tj-idea{border-style:solid;border-width:1.5px;padding:18px;background:repeating-linear-gradient(180deg,transparent 0 23px,rgba(120,150,200,.24) 23px 24px),var(--papel);color:#33405a;font-size:14px;line-height:24px;font-weight:520;overflow:hidden}
.tj .tj-idea span{display:-webkit-box;-webkit-line-clamp:9;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.tj form.tj-hueco{place-content:stretch;grid-template-rows:1fr auto;justify-items:stretch;padding:12px;background:var(--papel);color:#33261a}
.tj form.tj-hueco:hover,.tj form.tj-hueco:active{transform:none}
.tj-hueco textarea{resize:none;border:0;background:none;outline:none;font:inherit;font-size:16px;line-height:1.35;color:#33261a;text-align:left;min-width:0}
.tj-hueco button{min-height:40px;border:0;border-radius:10px;background:#33261a;color:#fff!important;font-size:14px!important;font-weight:640}
.tj-hueco button:disabled{opacity:.4}

.tj-mesa{position:fixed;inset:0;z-index:1400;display:grid;place-items:center;overflow-y:auto;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:rgba(24,17,12,.62);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);animation:tj-luz .2s}
@keyframes tj-luz{from{opacity:0}}
.tj-dialogo{position:relative;display:grid;grid-template-columns:minmax(0,340px) minmax(0,330px);gap:44px;align-items:center;max-width:100%;outline:none;color:#fff}
.tj-mano{perspective:1100px}
.tj-gira{position:relative;transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .18s ease-out;animation:tj-coge .42s cubic-bezier(.2,.9,.3,1.15)}
.tj-gira .cara-pase{width:100%!important}
@keyframes tj-coge{from{transform:translateY(60px) rotate(-4deg) scale(.9);opacity:0}}
.tj-gira>i{position:absolute;inset:0;border-radius:16px;pointer-events:none;opacity:var(--b,0);transition:opacity .25s;background:radial-gradient(circle at var(--bx,50%) var(--by,0%),rgba(255,255,255,.3),transparent 46%);mix-blend-mode:soft-light}
.tj-ficha h2{margin:2px 0 0;font-size:34px;letter-spacing:-.03em;font-weight:680;line-height:1.05}
.tj-ficha .tj-frase{color:rgba(255,255,255,.82);font-size:16px;margin-top:10px}
.tj-de{margin:0;font-size:14px;color:rgba(255,255,255,.72)}
.tj-grupo{margin-top:22px}
.tj-grupo>span{display:block;font-size:13px;color:rgba(255,255,255,.72);margin-bottom:8px}
.tj-grupo>div{display:flex;flex-wrap:wrap;gap:8px}
.tj-mesa button{font:inherit;cursor:pointer}
.tj-opcion{min-height:40px;padding:0 13px;border-radius:10px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);color:#fff;font-size:14px!important;font-weight:560}
.tj-opcion[aria-pressed=true]{background:#fff;color:#1b1410;border-color:#fff}
.tj-paleta{width:44px;height:44px;padding:0;border:0;background:none;display:grid;place-items:center}
.tj-paleta i{width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(255,255,255,.4)}
.tj-paleta[aria-pressed=true] i{box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),0 0 0 3px rgba(40,28,20,1),0 0 0 5px #fff}
.tj-mesa .tj-boton{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.28);color:#fff}
.tj-pie{display:flex;gap:8px;margin-top:28px}
.tj-cerrar{position:absolute;top:-8px;right:-8px;width:44px;height:44px;padding:0!important;display:grid;place-items:center;border-radius:50%!important;background:rgba(255,255,255,.14)!important;border-color:rgba(255,255,255,.28)!important;color:#fff!important}
@media (max-width:759px){
  .tj-mesa{place-items:start center}
  .tj-dialogo{grid-template-columns:minmax(0,1fr);gap:22px;width:min(340px,100%);padding:54px 0 20px}
  .tj-mano{width:min(280px,82%);margin:0 auto}
  .tj-cerrar{top:0;right:0}
  .tj-ficha h2{font-size:28px}
  .tj-cuantas{margin-left:0}
}
@media (prefers-reduced-motion:reduce){.tj *,.tj-mesa,.tj-mesa *{animation:none!important;transition:none!important}}
`;
