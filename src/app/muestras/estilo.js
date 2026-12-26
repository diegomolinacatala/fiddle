import { C } from "@/app/ui";

// El estilo de las dos páginas de /muestras. Manda la tarjeta: fondo liso y poco más. En
// clases y no en línea porque lleva :active, foco y rejillas que cambian con el ancho.
export const css = `
.mu{min-height:100dvh;background:${C.fondo};color:${C.texto};-webkit-text-size-adjust:100%;overflow-x:clip}
.mu-dentro{width:min(1120px,100%);margin:0 auto;box-sizing:border-box;
  padding:calc(18px + env(safe-area-inset-top)) calc(20px + env(safe-area-inset-right)) calc(56px + env(safe-area-inset-bottom)) calc(20px + env(safe-area-inset-left))}
.mu h1{font-size:clamp(30px,8.4vw,44px);line-height:1.05;letter-spacing:-.035em;font-weight:680;margin:0;text-wrap:balance}
.mu h2{font-size:22px;line-height:1.15;letter-spacing:-.02em;font-weight:660;margin:0}
.mu h3{font-size:18px;letter-spacing:-.015em;font-weight:640;margin:0}
.mu a{color:inherit;text-decoration:none}
.mu a:focus-visible,.mu button:focus-visible{outline:2px solid ${C.texto};outline-offset:3px;border-radius:12px}
.mu-frase{font-size:17px;line-height:1.45;margin:12px 0 0;max-width:34em;text-wrap:pretty}
.mu-sec{margin-top:52px;scroll-margin-top:16px}
.mu-saltos{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}
.mu-saltos a{display:inline-flex;align-items:center;min-height:44px;padding:0 15px;border-radius:12px;background:${C.panel};border:1px solid ${C.borde};font-size:15px;font-weight:560}
.mu-saltos a:active{background:${C.fondo}}
.mu-fila{display:flex;align-items:center;gap:8px}

.mu-tipos{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(152px,100%),1fr));gap:26px 14px;margin-top:28px;list-style:none;padding:0}
.mu-tipo{display:block;transition:transform .18s ease-out}
.mu-tipo:active{transform:scale(.97)}
.mu-tipo b{display:block;font-size:16px;font-weight:640;letter-spacing:-.01em;margin:12px 2px 0}
.mu-tipo span{display:block;font-size:13px;color:${C.suave};margin:2px 2px 0}

.mu-disenos{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:48px 32px;margin-top:22px}
.mu-pie{display:grid;justify-items:center;gap:14px;margin-top:18px;text-align:center}
.mu-paletas{display:flex;flex-wrap:wrap;justify-content:center;gap:2px}
.mu-paleta{width:46px;height:46px;padding:0;border:0;background:none;display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mu-paleta i{display:block;width:30px;height:30px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(128,128,128,.35);transition:box-shadow .16s ease-out}
.mu-paleta[aria-pressed=true] i{box-shadow:inset 0 0 0 1px rgba(128,128,128,.35),0 0 0 3px ${C.fondo},0 0 0 5px ${C.texto}}
.mu-web{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font-size:15px;font-weight:560;text-decoration:underline!important;text-underline-offset:3px;text-decoration-color:${C.borde}!important}

.mu-estados{display:flex;gap:18px;margin:20px -20px 0;padding:4px 20px 30px;overflow-x:auto;scroll-snap-type:x proximity;scroll-padding:20px;scrollbar-width:none;list-style:none}
.mu-estados::-webkit-scrollbar{display:none}
.mu-estados li{flex:0 0 min(232px,72vw);scroll-snap-align:start}
.mu-estados b{display:block;font-size:16px;font-weight:620;margin:14px 2px 0}
.mu-enlaces{display:flex;gap:18px;margin:0 2px}
.mu-enlaces .mu-web{padding:0}

.mu-lista{list-style:none;margin:16px 0 0;padding:0;background:${C.panel};border:1px solid ${C.borde};border-radius:16px;overflow:hidden;max-width:560px}
.mu-lista li+li{border-top:1px solid ${C.borde}}
.mu-lista a{display:flex;align-items:center;gap:14px;min-height:56px;padding:0 16px;font-size:16px;font-weight:560}
.mu-lista a:active{background:${C.fondo}}
.mu-lista svg:last-child{margin-left:auto;color:${C.suave}}
@media (prefers-reduced-motion:reduce){.mu *{transition:none!important}}
`;
