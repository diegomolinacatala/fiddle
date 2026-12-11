// ============================================================================
// EL ASPECTO MODERNO DEL PANEL DEL DUEÑO (vidrio, como iOS 26)
// ----------------------------------------------------------------------------
// Sale de la maqueta del móvil (app/maqueta), que gustó. No cambia QUÉ hay en
// cada pantalla ni dónde: solo cómo se ve.
//   - En el móvil, siempre: paneles translúcidos sobre un fondo con el color de la
//     tienda, y las pestañas en una barra que flota abajo, al alcance del pulgar.
//   - En el ordenador, solo con el modo «Moderno» (BotonTema): el mismo vidrio con
//     las pestañas arriba, como siempre.
// Va todo en CSS sobre `.gestion` (MarcoGestion), sin tocar las pantallas: los
// colores de `C` son variables, así que basta con darles otro valor aquí. El
// vidrio se pone a lo que pinta su fondo con `C.panel` (en el estilo en línea
// sale como `var(--c-panel)`) y a los paneles de radio 14 (`panel` de ui.js).
// Lo del cliente (`.claro`: la tarjeta en el editor) vuelve a sus colores solo.
// Lo que flota abajo (los avisos, a 24 px) sube por encima de la barra.
// ============================================================================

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
  background:
    radial-gradient(110% 55% at 0% 0%, color-mix(in srgb, var(--acento) 30%, transparent), transparent 62%),
    radial-gradient(80% 45% at 100% 22%, #f1b97a80, transparent 62%),
    radial-gradient(90% 55% at 15% 100%, #9ec7aa70, transparent 62%),
    radial-gradient(70% 40% at 95% 85%, color-mix(in srgb, var(--acento) 18%, transparent), transparent 60%),
    #f3ece5 !important;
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
  background:
    radial-gradient(110% 55% at 0% 0%, color-mix(in srgb, var(--acento) 55%, transparent), transparent 62%),
    radial-gradient(80% 45% at 100% 22%, #7a522466, transparent 62%),
    radial-gradient(90% 55% at 15% 100%, #24503655, transparent 62%),
    #111215 !important;
  background-attachment: fixed !important;
}
${S} [style*="var(--c-panel)"], ${S} .ed-panel {
  -webkit-backdrop-filter: blur(26px) saturate(190%);
  backdrop-filter: blur(26px) saturate(190%);
}
${S} [style*="border-radius:14px"], ${S} [style*="border-radius: 14px"] {
  border-radius: 22px !important;
  border-color: var(--vidrio-filo) !important;
  box-shadow: var(--vidrio-sombra) !important;
  background-image: var(--vidrio-brillo) !important;
}
${S} button, ${S} a { transition: transform .16s cubic-bezier(.2,.8,.2,1), filter .16s, background-color .2s; }
${S} button:not(:disabled):active, ${S} a:active { transform: scale(.97); filter: brightness(.97); }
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
.gestion [style*="bottom:24px"], .gestion [style*="bottom: 24px"] { bottom: calc(96px + env(safe-area-inset-bottom)) !important; }
`;

export const HOJA_MODERNA = `
@media ${MOVIL} { ${vidrio(".gestion", ':root[data-tema="oscuro"] .gestion')} ${barraMovil} }
${vidrio(':root[data-estilo="moderno"] .gestion', ':root[data-estilo="moderno"][data-tema="oscuro"] .gestion')}
`;
