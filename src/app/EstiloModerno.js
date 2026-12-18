// ============================================================================
// EL ASPECTO MODERNO DE LAS PANTALLAS DEL PERSONAL (vidrio, como iOS 26)
// ----------------------------------------------------------------------------
// Sale de la maqueta del móvil (app/maqueta), que gustó. No cambia QUÉ hay en
// cada pantalla ni dónde: solo cómo se ve.
//   - Paneles translúcidos sobre un fondo de color y ventanas que entran
//     deslizándose, en el ordenador y en el móvil (desde el 11-12-2026 es el único
//     aspecto: `data-estilo="moderno"` lo pone siempre temprano.js).
//   - En el móvil, además, las pestañas del panel del dueño en una barra que flota
//     abajo, al alcance del pulgar.
// Con VIDRIO = false (temprano.js) no se pinta nada y vuelve el aspecto de antes.
// Lo pone `<EstiloModerno acento=… />` en cada pantalla del personal (panel del
// dueño, caja, ficha /w, admin, login, invitación, recuperar). NO en /home, /alta,
// los primeros pasos (llevan el diseño de la web) ni en lo del cliente (/<slug>,
// /p, /privacidad), que va con los colores de su tienda. Una pantalla nueva del
// personal = ponerlo también. Tareas y CRM (/admin/tareas, /admin/crm) tapan la
// pantalla con sus piezas (app/admin/tablero.js), pero también lo ponen y beben de él.
// Va todo en CSS, sin tocar las pantallas: los colores de `C` son variables, así
// que basta con darles otro valor aquí, y el vidrio se pone a lo que pinta su
// fondo con `C.panel` (en el estilo en línea sale como `var(--c-panel)`) y a los
// paneles de radio 14 (`panel` de ui.js). La página (`pagina`, de 100vh) se
// vuelve transparente para que se vea el fondo; las capas fijas con `C.fondo`
// (el editor de la tarjeta) llevan el fondo de color y entran subiendo. Lo del
// cliente (`.claro`: la tarjeta en el editor) se queda como es.
// ============================================================================

import { VIDRIO } from "@/app/temprano";

export const MOVIL = "(max-width: 759px)";

// El vidrio, de día y de noche. `S` es el selector de donde se aplica y `N`, el
// mismo de noche.
const vidrio = (S, N) => `
${S} {
  --c-panel: rgba(255,255,255,.5);
  --c-panelSuave: rgba(255,255,255,.34);
  --c-borde: rgba(70,45,30,.11);
  --c-bordeFuerte: rgba(70,45,30,.2);
  --vidrio-filo: rgba(255,255,255,.9);
  --vidrio-barra: rgba(255,255,255,.7);
  --vidrio-elegido: #fff;
  --vidrio-sombra: inset 0 1px 0 rgba(255,255,255,.95), 0 10px 30px rgba(70,40,25,.10);
  --vidrio-brillo: linear-gradient(150deg, rgba(255,255,255,.55), rgba(255,255,255,0) 55%);
  --fondo-vidrio:
    radial-gradient(110% 55% at 0% 0%, color-mix(in srgb, var(--acento) 30%, transparent), transparent 62%),
    radial-gradient(80% 45% at 100% 22%, #f1b97a80, transparent 62%),
    radial-gradient(90% 55% at 15% 100%, #9ec7aa70, transparent 62%),
    radial-gradient(70% 40% at 95% 85%, color-mix(in srgb, var(--acento) 18%, transparent), transparent 60%),
    #f3ece5;
  background: var(--fondo-vidrio) !important;
  background-attachment: fixed !important;
}
${N} {
  --c-panel: rgba(44,46,54,.5);
  --c-panelSuave: rgba(255,255,255,.05);
  --c-borde: rgba(255,255,255,.08);
  --c-bordeFuerte: rgba(255,255,255,.16);
  --vidrio-filo: rgba(255,255,255,.14);
  --vidrio-barra: rgba(30,31,37,.72);
  --vidrio-elegido: rgba(255,255,255,.16);
  --vidrio-sombra: inset 0 1px 0 rgba(255,255,255,.10), 0 10px 30px rgba(0,0,0,.4);
  --vidrio-brillo: linear-gradient(150deg, rgba(255,255,255,.07), rgba(255,255,255,0) 55%);
  --fondo-vidrio:
    radial-gradient(110% 55% at 0% 0%, color-mix(in srgb, var(--acento) 55%, transparent), transparent 62%),
    radial-gradient(80% 45% at 100% 22%, #7a522466, transparent 62%),
    radial-gradient(90% 55% at 15% 100%, #24503655, transparent 62%),
    #111215;
  background: var(--fondo-vidrio) !important;
  background-attachment: fixed !important;
}
/* La página deja ver el fondo; las capas que tapan la pantalla llevan el mismo fondo y entran subiendo. */
${S} [style*="min-height:100vh"], ${S} [style*="min-height: 100vh"] { background: transparent !important; }
${S} [style*="position:fixed"][style*="var(--c-fondo)"], ${S} [style*="position: fixed"][style*="var(--c-fondo)"] {
  background: var(--fondo-vidrio) !important; animation: vd-sube .36s cubic-bezier(.2,.8,.2,1);
}
${S} [style*="var(--c-panel)"]:not(.claro *), ${S} .ed-panel {
  -webkit-backdrop-filter: blur(26px) saturate(190%);
  backdrop-filter: blur(26px) saturate(190%);
}
/* Las ventanas: entran creciendo un poco, con el fondo de detrás desenfocado. */
${S} dialog::backdrop { background: rgba(10,10,14,.32); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
${S} dialog[open] > div, ${S} .ed-panel, ${S} [role="dialog"]:not([style*="position:fixed"]):not([style*="position: fixed"]), ${S} .selector-color {
  animation: vd-aparece .24s cubic-bezier(.2,.8,.2,1);
}
/* Al cambiar de pestaña, lo de debajo de la cabecera entra suave (la cabecera se queda). */
${S} .gestion > div > header ~ * { animation: vd-entra .3s cubic-bezier(.2,.8,.2,1); }
/* El esqueleto no entra subiendo (subía él y luego la página: dos saltos) y espera un momento
   antes de asomar: si la página llega enseguida, no se llega a ver el gris. */
${S} .gestion > div > header ~ [aria-busy="true"] { animation: vd-espera .28s .14s both; }
${S} .ed-panel { border-color: var(--vidrio-filo) !important; box-shadow: var(--vidrio-sombra), 0 12px 32px rgba(16,20,28,.12) !important; border-radius: 22px; }
${S} [style*="border-radius:14px"]:not(.claro *), ${S} [style*="border-radius: 14px"]:not(.claro *) {
  border-radius: 22px !important;
  border-color: var(--vidrio-filo) !important;
  box-shadow: var(--vidrio-sombra) !important;
  background-image: var(--vidrio-brillo) !important;
}
${S} button:not(.claro *), ${S} a:not(.claro *) { transition: transform .16s cubic-bezier(.2,.8,.2,1), filter .16s, background-color .2s; }
${S} button:not(:disabled):not(.claro *):active, ${S} a:not(.claro *):active { transform: scale(.97); filter: brightness(.97); }
`;

// En el móvil: la barra de pestañas flota abajo con los iconos encima del nombre.
const barraMovil = `
.gestion { padding-bottom: calc(110px + env(safe-area-inset-bottom)) !important; }
.gestion-pestanas {
  position: fixed; left: 10px; right: 10px; bottom: max(10px, env(safe-area-inset-bottom)); z-index: 40;
  flex-wrap: nowrap !important; gap: 2px !important; padding: 5px; border-radius: 32px;
  background: var(--vidrio-barra); border: 1px solid var(--vidrio-filo);
  box-shadow: var(--vidrio-sombra), 0 14px 34px rgba(0,0,0,.16);
  -webkit-backdrop-filter: blur(26px) saturate(190%); backdrop-filter: blur(26px) saturate(190%);
}
.gestion-pestanas a {
  flex: 1 1 0; min-width: 0; flex-direction: column; justify-content: center; gap: 3px !important;
  padding: 7px 0 6px !important; margin: 0 !important; border: 0 !important; border-radius: 26px !important;
  background: transparent !important; color: var(--c-suave) !important; font-size: 11px !important; font-weight: 500 !important;
}
.gestion-pestanas a[aria-current="page"] {
  background: color-mix(in srgb, var(--acento) 15%, transparent) !important;
  color: color-mix(in srgb, var(--acento), #fff var(--c-aclarar)) !important; font-weight: 650 !important;
}
.gestion-pestanas a svg { width: 22px; height: 22px; }
/* Las pestañas de dentro (Resumen / Grupos…): una píldora de vidrio que se desliza, no dos filas de botones. */
.gestion-solapas {
  flex-wrap: nowrap !important; gap: 2px !important; padding: 4px; border-radius: 99px; overflow-x: auto; scrollbar-width: none; max-width: 100%;
  background: var(--c-panel); border: 1px solid var(--vidrio-filo); box-shadow: var(--vidrio-sombra);
  -webkit-backdrop-filter: blur(26px) saturate(190%); backdrop-filter: blur(26px) saturate(190%);
}
.gestion-solapas > button {
  flex: 1 0 auto; border: 0 !important; border-radius: 99px !important; background: transparent !important;
  color: var(--c-suave) !important; padding: 9px 14px !important; font-weight: 500 !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
}
.gestion-solapas > button[aria-selected="true"] {
  background: var(--vidrio-elegido) !important; color: color-mix(in srgb, var(--acento), #fff var(--c-aclarar)) !important;
  font-weight: 650 !important; box-shadow: 0 2px 8px rgba(0,0,0,.10);
}
[style*="bottom:24px"][style*="position:fixed"], [style*="bottom: 24px"][style*="position: fixed"] { bottom: calc(96px + env(safe-area-inset-bottom)) !important; }
`;

const movimiento = `
@keyframes vd-sube { from { transform: translateY(28px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes vd-aparece { from { transform: scale(.96) translateY(6px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes vd-espera { from { opacity: 0 } }
@keyframes vd-entra { from { transform: translateY(10px); opacity: 0 } to { transform: none; opacity: 1 } }
@media (prefers-reduced-motion: reduce) { body * { animation: none !important; transition: none !important; } }
`;

const HOJA = `
${movimiento}
@media ${MOVIL} { ${vidrio("body", ':root[data-tema="oscuro"] body')} ${barraMovil} }
${vidrio(':root[data-estilo="moderno"] body', ':root[data-estilo="moderno"][data-tema="oscuro"] body')}
`;

// El color del fondo, si la pantalla no es de una tienda (admin, login): el verde de fiddle.
const VERDE_FIDDLE = "#1f4d3a";

/** El vidrio en esta pantalla. `acento`: el color de la tienda, que tiñe el fondo. */
export default function EstiloModerno({ acento = VERDE_FIDDLE }) {
  if (!VIDRIO) return null;
  const color = /^#[0-9a-f]{6}$/i.test(acento || "") ? acento : VERDE_FIDDLE;
  return <style>{`body { --acento: ${color}; }${HOJA}`}</style>;
}
