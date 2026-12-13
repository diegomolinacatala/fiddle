"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { tintaSobre } from "@/lib/tareas";

// ============================================================================
// LAS PIEZAS DE LOS TABLEROS DEL ADMIN (Tareas y CRM)
// ----------------------------------------------------------------------------
// Las dos pantallas de Víctor y Diego que tapan el admin entero (/admin/tareas y
// /admin/crm) se arman con lo mismo: iconos, ventanas, el aviso de abajo con
// «Deshacer», las opciones en botones y los estilos `tk-…`. Desde el 13-12-2026
// llevan el vidrio del resto de la app (lo pidió Víctor): el fondo de color de
// `EstiloModerno`, que la página pone, y paneles translúcidos con sus variables
// (`--c-panel`, `--vidrio-filo`…). Lo de cada tablero va en su fichero.
// ============================================================================

export const SEGUNDOS_DESHACER = 6;

export const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "");
/** «hoy», «ayer», «hace 5 días», «hace 3 sem», «hace 2 meses». */
export function hace(iso) {
  const dias = Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  if (!Number.isFinite(dias)) return "";
  if (dias < 1) return "hoy";
  if (dias < 2) return "ayer";
  if (dias < 14) return `hace ${dias} días`;
  if (dias < 60) return `hace ${Math.round(dias / 7)} sem`;
  return `hace ${Math.round(dias / 30)} meses`;
}

// Mover, borrar o terminar se ven deslizarse a su sitio (View Transitions): cada
// tarjeta del tablero lleva su `view-transition-name`. Sin soporte, al momento.
export function conTransicion(fn) {
  if (typeof document === "undefined" || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return fn();
  document.startViewTransition(() => flushSync(fn));
}
export const nombreDeTransicion = (id) => `tk-${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}`;
export const plano = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");


// ------------------------------------------------------------- iconos
export const TRAZOS = {
  volver: "M15 5l-7 7 7 7",
  mas: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  cerrar: "M6 6l12 12M18 6L6 18",
  archivo: "M4 5h16v4H4zM6 9v10h12V9M10 13h4",
  papelera: "M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6",
  subir: "M12 19V5M6 11l6-6 6 6",
  devolver: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  nota: "M5 7h14M5 12h14M5 17h8",
  lupa: "M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM16 16l4.5 4.5",
  etiqueta: "M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8.4 8.4h.01",
  chispa: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z",
  fichas: "M8 4h11a1 1 0 0 1 1 1v13M5 7h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z",
  reloj: "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2",
  izquierda: "M19 12H5M11 6l-6 6 6 6",
  derecha: "M5 12h14M13 6l6 6-6 6",
  arriba: "M12 19V5M6 11l6-6 6 6",
  queda: "M6 4h12v16l-6-4-6 4z",
  estrella: "M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z",
  telefono: "M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z",
  correo: "M4 6h16v12H4zM4 7l8 6 8-6",
  tienda: "M4 9l1.5-5h13L20 9M4 9h16M4 9a2.7 2.7 0 0 0 5.3 0a2.7 2.7 0 0 0 5.4 0a2.7 2.7 0 0 0 5.3 0M5.5 11.5V20h13v-8.5M10 20v-5h4v5",
  calendario: "M5 5.5h14v14H5zM5 10h14M9 3.5v4M15 3.5v4",
  hoy: "M12 4.5v2M12 17.5v2M4.5 12h2M17.5 12h2M6.7 6.7l1.4 1.4M15.9 15.9l1.4 1.4M6.7 17.3l1.4-1.4M15.9 8.1l1.4-1.4M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z",
  columnas: "M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v11h-4z",
  lista: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  grafica: "M4 20h16M7 16v-5M12 16V7M17 16v-8",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  ojo: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z",
};
export function Ico({ n, s = 16 }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, display: "block" }}>
      <path d={TRAZOS[n]} />
    </svg>
  );
}


// Sobre una tarjeta rellena el avatar va en claro con la letra del color de cada uno
// (el azul de Víctor encima del azul de «Producto» no se vería).
export function Avatar({ persona, tam = 22, claro = false }) {
  return (
    <span
      className="tk-avatar" title={persona.nombre}
      style={{ width: tam, height: tam, fontSize: Math.round(tam * 0.48), background: claro ? "rgb(255 255 255 / 0.94)" : persona.color, color: claro ? persona.color : "#fff" }}
    >
      {persona.inicial}
    </span>
  );
}

// ------------------------------------------------------------- el aviso de abajo
// Con una ventana abierta, todo lo de fuera queda inerte (showModal): el aviso se pinta
// DENTRO de la última abierta, o su «Deshacer» no se podría tocar.
export function Aviso({ dicho, raiz, abiertas, onDeshacer }) {
  const [destino, setDestino] = useState(null);
  useLayoutEffect(() => {
    const abiertos = raiz.current?.querySelectorAll("dialog[open]");
    setDestino(abiertos?.length ? abiertos[abiertos.length - 1] : raiz.current);
  }, [abiertas, raiz]);
  if (!destino) return null;
  return createPortal(
    <div className="tk-dicho" role="status">
      <span>{dicho.texto}</span>
      {dicho.deshacer && (
        <>
          <button type="button" className="tk-dicho-boton" onClick={onDeshacer}>Deshacer <kbd className="tk-tecla">Z</kbd></button>
          <i className="tk-dicho-tiempo" style={{ animationDuration: `${SEGUNDOS_DESHACER}s` }} />
        </>
      )}
    </div>,
    destino,
  );
}


// ------------------------------------------------------------- ventanas
// En un <dialog>: Escape cierra y el foco queda dentro. Tocar fuera solo cierra si no
// se ha cambiado nada: perder una nota escrita por rozar el fondo no compensa.
export function Ventana({ titulo, pista, cambiado = false, onCerrar, children, ancho = 540 }) {
  const ref = useRef(null);
  // De layout: el aviso de abajo busca la ventana abierta justo después de pintar.
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    d?.querySelector("[data-foco]")?.focus();
  }, []);
  return (
    <dialog
      ref={ref} className="tk-ventana" style={{ width: `min(${ancho}px, calc(100% - 28px))` }}
      onCancel={(e) => { e.preventDefault(); onCerrar(); }}
      onClick={(e) => { if (e.target === ref.current && !cambiado) onCerrar(); }}
    >
      <div className="tk-ventana-caja">
        <header className="tk-ventana-cabeza">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>{titulo}</h2>
            {pista && <p>{pista}</p>}
          </div>
          <button type="button" className="tk-icono" onClick={onCerrar} aria-label="Cerrar"><Ico n="cerrar" s={18} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Opciones({ opciones, valor, onCambio }) {
  return (
    <div className="tk-opciones">
      {opciones.map((o) => {
        const activa = valor === o.id;
        return (
          <button
            key={String(o.id)} type="button" className="tk-opcion" aria-pressed={activa} onClick={() => onCambio(o.id)}
            style={activa && o.color ? { background: o.color, color: tintaSobre(o.color), borderColor: "transparent" } : undefined}
          >
            {o.contenido || o.nombre}
          </button>
        );
      })}
    </div>
  );
}


// ------------------------------------------------------------- estilos
// Todo cuelga de `.tk`. Desde el 13-12-2026 con el vidrio de la app: el fondo de
// color (`--fondo-vidrio`, de EstiloModerno) y paneles translúcidos con las variables
// `--c-…` y `--vidrio-…`; sin ellas (VIDRIO apagado), papel cálido de día y carbón de
// noche. La pantalla tapa la página entera (`position: fixed`): el tablero no enseña
// nada de la app. Archivar y borrar al pasar el ratón; con el dedo (`hover: none`) no
// salen, que se tocarían al ir a abrir la tarea, y están dentro de ella.
export const CSS_TABLERO = `
  .tk {
    --fondo: #f3ece5; --tinta: var(--c-texto, #1c1b19); --suave: var(--c-suave, #615d55); --tenue: var(--c-tenue, #9a958b);
    --lista: var(--c-panelSuave, #e7e4dc); --panel: var(--vidrio-barra, #ffffff); --raya: var(--c-borde, rgb(28 27 25 / 0.1));
    --velo: rgb(28 27 25 / 0.06); --sombra: 0 1px 2px rgb(28 27 25 / 0.06), 0 6px 16px -8px rgb(70 40 25 / 0.22);
    --filo: var(--vidrio-filo, rgb(255 255 255 / 0.9)); --brillo: var(--vidrio-brillo, none); --hondo: var(--vidrio-sombra, var(--sombra));
    --cristal: blur(26px) saturate(190%);
    --mal: #c2410c; --foco: #2563eb; --boton: var(--acento, #1f4d3a);
    position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column;
    background: var(--fondo-vidrio, var(--fondo)); background-attachment: fixed; color: var(--tinta);
    font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Inter, Roboto, sans-serif;
    -webkit-font-smoothing: antialiased; color-scheme: light;
  }
  :root[data-tema="oscuro"] .tk {
    --fondo: #111215; --velo: rgb(255 255 255 / 0.07); --sombra: 0 1px 2px rgb(0 0 0 / 0.4), 0 6px 14px -6px rgb(0 0 0 / 0.6);
    --mal: #fb923c; --foco: #7aa7ff; --boton: color-mix(in srgb, var(--acento, #1f4d3a), #fff 18%); color-scheme: dark;
  }
  /* Un panel de vidrio: lo que flota sobre el fondo de color. */
  .tk-barra, .tk-lista, .tk-muelle, .tk-ventana-caja {
    border: 1px solid var(--filo); box-shadow: var(--hondo); background-image: var(--brillo);
    -webkit-backdrop-filter: var(--cristal); backdrop-filter: var(--cristal);
  }
  .tk *, .tk *::before, .tk *::after { box-sizing: border-box; }
  .tk button { font: inherit; color: inherit; cursor: pointer; }
  .tk :focus-visible { outline: 2px solid var(--foco); outline-offset: 2px; }
  .tk i { font-style: normal; }
  .tk-punto { display: inline-block; width: 9px; height: 9px; border-radius: 3px; flex-shrink: 0; }

  /* ---------- la barra ---------- */
  .tk-barra { display: flex; align-items: center; gap: 10px; padding: 8px 12px; margin: 14px 18px 12px; border-radius: 22px; background-color: var(--c-panel, var(--panel)); flex-shrink: 0; }
  .tk-volver { display: inline-flex; align-items: center; gap: 2px; height: 34px; padding: 0 10px 0 6px; margin-left: -6px; border-radius: 10px; color: var(--suave); text-decoration: none; font-weight: 600; font-size: 13px; }
  .tk-volver:hover { background: var(--velo); color: var(--tinta); }
  .tk-titulo { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin: 0 8px 0 2px; }
  .tk-filtros { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; padding: 3px; }
  .tk-filtros::-webkit-scrollbar { display: none; }
  .tk-gente { display: flex; gap: 4px; }
  .tk-persona { border: 0; background: none; padding: 0; border-radius: 50%; display: grid; opacity: 0.55; transition: opacity 0.15s, box-shadow 0.15s; }
  .tk-persona:hover { opacity: 0.85; }
  .tk-persona[aria-pressed="true"] { opacity: 1; box-shadow: 0 0 0 2px var(--fondo), 0 0 0 4px var(--tinta); }
  .tk-gente:not(:has([aria-pressed="true"])) .tk-persona { opacity: 1; }
  .tk-raya { width: 1px; height: 20px; background: var(--raya); margin: 0 6px; flex-shrink: 0; }
  .tk-chip { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 11px; border-radius: 99px; border: 1px solid var(--raya); background: transparent; color: var(--suave); font-size: 12.5px; font-weight: 600; white-space: nowrap; flex-shrink: 0; transition: background 0.15s, color 0.15s; }
  .tk-chip i { width: 8px; height: 8px; border-radius: 50%; }
  .tk-chip:hover { background: var(--velo); color: var(--tinta); }
  .tk-chip-quitar { border-style: dashed; }
  .tk-busca { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border-radius: 12px; background: var(--panel); border: 1px solid var(--raya); color: var(--suave); width: 170px; flex-shrink: 0; transition: width 0.2s, box-shadow 0.15s; }
  .tk-busca:focus-within { width: 220px; box-shadow: 0 0 0 2px var(--foco); color: var(--tinta); }
  .tk-busca input { border: 0; background: none; outline: none; font: inherit; color: var(--tinta); width: 100%; min-width: 0; }
  .tk-busca input::placeholder { color: var(--tenue); }
  .tk-icono { position: relative; display: inline-grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: 10px; background: transparent; color: var(--suave); flex-shrink: 0; }
  .tk-icono:hover { background: var(--velo); color: var(--tinta); }
  .tk-icono b { position: absolute; top: 2px; right: 1px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 99px; background: var(--tinta); color: var(--fondo); font-size: 10px; font-weight: 700; line-height: 16px; text-align: center; }
  .tk-icono-mini { width: 28px; height: 28px; border-radius: 8px; }
  .tk-peligro, .tk-peligro:hover { color: var(--mal); }

  /* ---------- las listas ---------- */
  .tk-tablero { flex: 1; min-height: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(272px, 1fr); grid-template-rows: minmax(0, 1fr); gap: 14px; padding: 2px 18px 18px; overflow-x: auto; align-items: start; }
  .tk-lista { display: flex; flex-direction: column; max-height: 100%; min-width: 0; background-color: var(--lista); border-radius: 24px; padding: 6px; transition: box-shadow 0.15s; }
  .tk-lista[data-encima] { box-shadow: var(--hondo), 0 0 0 2px var(--boton); }
  .tk-lista-cabeza { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 2px 4px 2px 10px; flex-shrink: 0; }
  .tk-lista-cabeza h2 { font-size: 14px; font-weight: 700; letter-spacing: -0.01em; margin: 0; }
  .tk-cuenta { font-size: 12px; font-weight: 600; color: var(--tenue); font-variant-numeric: tabular-nums; flex: 1; }
  .tk-lista-cuerpo { display: flex; flex-direction: column; gap: 8px; padding: 2px 4px 6px; min-height: 44px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--raya) transparent; }
  .tk-vacia { margin: 8px 6px; font-size: 13px; color: var(--tenue); text-align: center; }
  .tk-hueco { border-radius: 12px; background: var(--velo); border: 1.5px dashed var(--tenue); flex-shrink: 0; }
  .tk-fantasma { height: 62px; border-radius: 12px; background: var(--velo); animation: tk-late 1.2s ease-in-out infinite alternate; }
  @keyframes tk-late { to { opacity: 0.45; } }
  .tk-anadir { display: flex; align-items: center; gap: 6px; width: 100%; height: 36px; padding: 0 10px; border: 0; border-radius: 12px; background: transparent; color: var(--suave); font-weight: 600; font-size: 13px; flex-shrink: 0; }
  .tk-anadir:hover { background: var(--velo); color: var(--tinta); }
  .tk-nueva { padding: 2px 4px 4px; flex-shrink: 0; }
  .tk-nueva textarea { display: block; width: 100%; resize: none; border: 0; outline: none; border-radius: 12px; padding: 10px 12px; background: var(--panel); color: var(--tinta); font: inherit; font-weight: 550; box-shadow: var(--sombra), 0 0 0 2px var(--foco); }
  .tk-nueva-pie { display: flex; align-items: center; gap: 4px; margin-top: 8px; }

  /* ---------- la tarjeta ---------- */
  .tk-carta { position: relative; flex-shrink: 0; border-radius: 16px; padding: 10px 12px 9px; background: var(--panel); border: 1px solid var(--filo); color: var(--tinta); box-shadow: var(--sombra); cursor: grab; transition: transform 0.12s ease, box-shadow 0.12s ease; user-select: none; }
  .tk-carta:hover { transform: translateY(-1px); }
  .tk-carta:active { cursor: grabbing; }
  .tk-carta[data-rellena] {
    color: var(--t);
    background: linear-gradient(180deg, rgb(255 255 255 / 0.13), rgb(255 255 255 / 0) 55%), var(--c);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.14), 0 8px 16px -10px var(--c); border-color: color-mix(in srgb, #fff 35%, var(--c));
  }
  .tk-carta[data-hecha] { color: var(--suave); box-shadow: none; background: color-mix(in srgb, var(--panel) 62%, transparent); }
  .tk-carta[data-arrastrada] { display: none; }
  .tk-carta[data-suelta] { cursor: pointer; }
  .tk-carta-titulo { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.35; letter-spacing: -0.005em; overflow-wrap: anywhere; }
  .tk-carta[data-hecha] .tk-carta-titulo { font-weight: 500; }
  .tk-carta-pie { display: flex; align-items: center; gap: 8px; margin-top: 8px; min-height: 22px; font-size: 11.5px; font-weight: 600; }
  .tk-carta-etiqueta { display: inline-flex; align-items: center; gap: 5px; opacity: 0.82; letter-spacing: 0.02em; }
  .tk-carta-dato { display: inline-flex; align-items: center; gap: 3px; opacity: 0.75; }
  .tk-avatares { display: inline-flex; flex-shrink: 0; }
  .tk-avatares > * + * { margin-left: -6px; }
  .tk-avatar { display: inline-grid; place-items: center; border-radius: 50%; font-weight: 800; flex-shrink: 0; letter-spacing: 0; }
  .tk-acciones { position: absolute; top: 6px; right: 6px; display: flex; gap: 1px; padding: 2px; border-radius: 10px; background: rgb(24 24 27 / 0.78); color: #fff; backdrop-filter: blur(6px); opacity: 0; transform: translateY(-2px); pointer-events: none; transition: opacity 0.12s, transform 0.12s; }
  .tk-carta:hover .tk-acciones, .tk-carta:focus-within .tk-acciones { opacity: 1; transform: none; pointer-events: auto; }
  .tk-accion { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: transparent; }
  .tk-accion:hover { background: rgb(255 255 255 / 0.2); }
  .tk-en-mano { position: fixed; top: -2000px; left: -2000px; transform: rotate(3deg); pointer-events: none; }
  .tk-en-mano .tk-acciones { display: none; }

  /* dentro de un montón abierto: los botones, a la vista */
  .tk-carta-botones { display: flex; align-items: center; gap: 2px; margin: 10px -4px -2px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
  .tk-carta-botones .tk-accion:hover, .tk-subir:hover { background: color-mix(in srgb, currentColor 16%, transparent); }
  .tk-subir { display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px 0 7px; border: 0; border-radius: 8px; background: color-mix(in srgb, currentColor 10%, transparent); font-size: 12.5px; font-weight: 700; }
  .tk-abanico { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; align-items: start; max-height: min(64vh, 620px); overflow-y: auto; padding: 4px 2px 6px; margin: 0 -2px; }
  .tk-abanico .tk-carta { animation: tk-sale 0.28s cubic-bezier(0.2, 0.9, 0.3, 1.15) backwards; }
  .tk-abanico .tk-carta:nth-child(2) { animation-delay: 0.03s; } .tk-abanico .tk-carta:nth-child(3) { animation-delay: 0.06s; }
  .tk-abanico .tk-carta:nth-child(4) { animation-delay: 0.09s; } .tk-abanico .tk-carta:nth-child(n+5) { animation-delay: 0.12s; }
  @keyframes tk-sale { from { opacity: 0; transform: translateY(14px) scale(0.94); } }

  /* ---------- el muelle: lo de Claude, en montones ---------- */
  .tk-muelle { flex-shrink: 0; display: flex; align-items: center; gap: 22px; padding: 10px 18px 12px; margin: 0 18px 16px; border-radius: 24px; background-color: var(--c-panel, var(--panel)); }
  .tk-muelle-rotulo { display: grid; gap: 2px; flex-shrink: 0; max-width: 150px; }
  .tk-muelle-nombre { white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; font-weight: 700; letter-spacing: -0.01em; }
  .tk-muelle-pista { font-size: 12px; color: var(--tenue); line-height: 1.3; }
  .tk-montones { display: flex; gap: 16px; overflow-x: auto; padding: 22px 8px 4px; margin: -14px 0 0; scrollbar-width: none; flex: 1; min-width: 0; }
  .tk-montones::-webkit-scrollbar { display: none; }
  .tk-monton { --c: var(--panel); --t: var(--tinta); position: relative; flex: 0 0 196px; height: 76px; padding: 0; border: 0; background: none; text-align: left; }
  .tk-monton-cara, .tk-monton-capa { position: absolute; inset: 0; border-radius: 12px; background: var(--c); transition: transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.2); }
  .tk-monton-cara { display: flex; flex-direction: column; gap: 4px; padding: 9px 11px; color: var(--t); background: linear-gradient(180deg, rgb(255 255 255 / 0.13), rgb(255 255 255 / 0) 55%), var(--c); box-shadow: 0 1px 2px rgb(0 0 0 / 0.14), 0 8px 14px -10px rgb(0 0 0 / 0.5); }
  .tk-monton-capa[data-n="2"] { transform: translateY(-7px) scale(0.93); filter: brightness(0.84); }
  .tk-monton-capa[data-n="3"] { transform: translateY(-14px) scale(0.86); filter: brightness(0.68); }
  .tk-monton:hover .tk-monton-cara { transform: translateY(2px); }
  .tk-monton:hover .tk-monton-capa[data-n="2"] { transform: translateY(-10px) rotate(-3deg) scale(0.96); }
  .tk-monton:hover .tk-monton-capa[data-n="3"] { transform: translateY(-16px) rotate(4deg) scale(0.93); }
  .tk-monton-cabeza { display: flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 700; letter-spacing: 0.02em; opacity: 0.85; }
  .tk-monton-nombre { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tk-monton-cuenta { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 99px; background: color-mix(in srgb, currentColor 18%, transparent); font-size: 11.5px; line-height: 20px; text-align: center; font-variant-numeric: tabular-nums; }
  .tk-monton-titulo { font-size: 13px; font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

  /* ---------- ventanas ---------- */
  .tk-ventana { margin: auto; border: 0; padding: 0; background: transparent; color: var(--tinta); max-width: none; max-height: calc(100% - 28px); overflow: visible; }
  .tk-ventana::backdrop { background: rgb(10 10 14 / 0.32); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
  .tk-ventana[open] .tk-ventana-caja { animation: tk-entra 0.2s cubic-bezier(0.2, 0.9, 0.3, 1.1); }
  @keyframes tk-entra { from { opacity: 0; transform: translateY(10px) scale(0.98); } }
  .tk-ventana-caja { background-color: var(--panel); border-radius: 26px; padding: 18px 20px 18px; box-shadow: 0 24px 70px rgb(0 0 0 / 0.35); max-height: calc(100vh - 28px); overflow-y: auto; }
  .tk-ventana-cabeza { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 14px; }
  .tk-ventana-cabeza h2 { display: flex; align-items: center; gap: 8px; margin: 4px 0 0; font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
  .tk-ventana-cabeza h2 .tk-cuenta { flex: none; font-size: 14px; }
  .tk-ventana-cabeza p { margin: 3px 0 0; font-size: 12.5px; color: var(--tenue); }
  .tk-ventana-pie { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 20px; }
  .tk-rotulo { display: block; margin: 16px 0 7px; font-size: 11.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--tenue); }
  .tk-campo { display: block; width: 100%; border: 1px solid var(--c-bordeFuerte, var(--raya)); border-radius: 12px; padding: 10px 12px; background: var(--c-panel, var(--panel)); color: var(--tinta); font: inherit; outline: none; resize: vertical; }
  .tk-campo:focus { border-color: transparent; box-shadow: 0 0 0 2px var(--foco); }
  .tk-campo::placeholder { color: var(--tenue); }
  .tk-campo-titulo { font-size: 18px; font-weight: 700; letter-spacing: -0.015em; line-height: 1.3; resize: none; }
  .tk-opciones { display: flex; flex-wrap: wrap; gap: 6px; }
  .tk-opcion { display: inline-flex; align-items: center; gap: 7px; height: 32px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--raya); background: transparent; color: var(--suave); font-size: 13px; font-weight: 600; }
  .tk-opcion:hover { background: var(--velo); color: var(--tinta); }
  .tk-opcion[aria-pressed="true"] { background: var(--tinta); color: var(--fondo); border-color: transparent; }
  .tk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 36px; padding: 0 16px; border: 0; border-radius: 12px; background: var(--boton); color: #fff !important; font-weight: 700; font-size: 13.5px; white-space: nowrap; }
  .tk-btn:hover { filter: brightness(1.25); }
  .tk-btn:disabled { opacity: 0.35; cursor: default; filter: none; }
  .tk-btn-suave { background: transparent; color: var(--suave) !important; padding: 0 11px; font-weight: 600; }
  .tk-btn-suave:hover { background: var(--velo); color: var(--tinta) !important; filter: none; }
  .tk-btn-suave.tk-peligro, .tk-btn-suave.tk-peligro:hover { color: var(--mal) !important; }
  .tk-filas { display: grid; gap: 2px; }
  .tk-fila { display: flex; align-items: center; gap: 10px; padding: 7px 0; }
  .tk-fila-titulo { font-weight: 600; overflow-wrap: anywhere; }
  .tk-fila-dato { font-size: 12px; color: var(--tenue); }
  .tk-fila .tk-cuenta { flex: none; min-width: 20px; text-align: right; }
  .tk-muestra { width: 36px; height: 36px; border: 0; border-radius: 11px; flex-shrink: 0; }
  .tk-paleta { display: flex; flex-wrap: wrap; gap: 7px; margin: 4px 0 8px 46px; }
  .tk-paleta button { width: 26px; height: 26px; border: 0; border-radius: 50%; padding: 0; }
  .tk-paleta button[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--fondo), 0 0 0 4px currentColor; }
  .tk-error { margin: 0 22px 10px; padding: 10px 14px; border-radius: 12px; background: color-mix(in srgb, var(--mal) 12%, transparent); color: var(--mal); font-weight: 600; display: flex; align-items: center; gap: 10px; }
  .tk-dicho { position: fixed; left: 50%; bottom: 26px; z-index: 60; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 7px 8px 7px 16px; min-height: 38px; border-radius: 99px; background: var(--tinta); color: var(--fondo); font-weight: 600; font-size: 13px; box-shadow: 0 10px 30px rgb(0 0 0 / 0.3); animation: tk-sube 0.22s cubic-bezier(0.2, 0.9, 0.3, 1.2); white-space: nowrap; overflow: hidden; }
  .tk-dicho > span:only-child { padding-right: 8px; }
  .tk-dicho-boton { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 6px 0 11px; border: 0; border-radius: 99px; background: color-mix(in srgb, var(--fondo) 16%, transparent); color: var(--fondo) !important; font-weight: 700; font-size: 12.5px; }
  .tk-dicho-boton:hover { background: color-mix(in srgb, var(--fondo) 26%, transparent); }
  .tk-dicho-boton .tk-tecla { border-color: color-mix(in srgb, var(--fondo) 30%, transparent); color: inherit; opacity: 0.75; }
  .tk-dicho-tiempo { position: absolute; left: 0; bottom: 0; height: 2px; width: 100%; background: color-mix(in srgb, var(--fondo) 45%, transparent); transform-origin: left; animation: tk-gasta linear forwards; }
  @keyframes tk-gasta { to { transform: scaleX(0); } }
  @keyframes tk-sube { from { opacity: 0; transform: translate(-50%, 12px) scale(0.96); } }

  /* ---------- teclas y «Repasar» ---------- */
  .tk-tecla { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 5px; border: 1px solid var(--raya); font: 600 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--tenue); flex-shrink: 0; }
  .tk-busca:focus-within .tk-tecla { display: none; }
  .tk-repasar { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px 0 10px; border: 0; border-radius: 10px; background: var(--velo); color: var(--tinta); font-weight: 700; font-size: 13px; flex-shrink: 0; transition: background 0.15s, transform 0.15s; }
  .tk-repasar:hover { background: var(--raya); }
  .tk-repasar:active { transform: scale(0.97); }
  .tk-repasar b { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; background: var(--tinta); color: var(--fondo); font-size: 11px; line-height: 18px; text-align: center; }
  .tk .tk-repasar-muelle { height: 30px; margin-top: 6px; justify-self: start; background: var(--tinta); color: var(--fondo); }
  .tk .tk-repasar-muelle:hover { background: var(--tinta); filter: brightness(1.25); }

  /* ---------- el mazo ---------- */
  .tk-progreso { height: 4px; border-radius: 99px; background: var(--velo); overflow: hidden; margin: -4px 0 16px; }
  .tk-progreso i { display: block; height: 100%; background: var(--tinta); border-radius: inherit; transition: width 0.3s ease; }
  .tk-mazo { position: relative; height: min(46vh, 360px); min-height: 260px; margin-bottom: 16px; }
  .tk-mazo-fin { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 6px; text-align: center; color: var(--suave); animation: tk-entra 0.3s ease-out; }
  .tk-mazo-fin strong { font-size: 18px; color: var(--tinta); }
  .tk-ficha { position: absolute; inset: 0 0 14px; display: flex; flex-direction: column; padding: 16px 18px 14px; border-radius: 22px; background: var(--c-panel, var(--panel)); -webkit-backdrop-filter: var(--cristal); backdrop-filter: var(--cristal); color: var(--tinta); box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 14px 34px -14px rgb(0 0 0 / 0.4); border-top: 6px solid var(--c); transition: transform 0.32s cubic-bezier(0.2, 0.9, 0.3, 1.05), opacity 0.25s ease; user-select: none; overflow: hidden; }
  .tk-ficha[data-arriba] { cursor: grab; touch-action: none; }
  .tk-ficha[data-arriba]:active { cursor: grabbing; }
  .tk-ficha-cabeza { display: flex; align-items: center; gap: 8px; min-height: 24px; }
  .tk-ficha-etiqueta { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.02em; color: var(--suave); }
  .tk-ficha-etiqueta .tk-punto { background: var(--c); }
  .tk-ficha-titulo { margin: 10px 0 8px; font-size: 21px; font-weight: 750; line-height: 1.25; letter-spacing: -0.02em; overflow-wrap: anywhere; }
  .tk-ficha-nota { flex: 1; min-height: 0; margin: 0; overflow-y: auto; white-space: pre-wrap; font-size: 14px; line-height: 1.5; color: var(--suave); touch-action: pan-y; overflow-wrap: anywhere; }
  .tk-ficha-nota[data-vacia] { color: var(--tenue); font-style: italic; }
  .tk-ficha-pie { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--raya); font-size: 12px; font-weight: 600; color: var(--tenue); }
  .tk-sello { position: absolute; padding: 4px 12px; border: 3px solid currentColor; border-radius: 10px; font-size: 20px; font-weight: 900; letter-spacing: 0.04em; text-transform: uppercase; pointer-events: none; background: color-mix(in srgb, var(--panel) 80%, transparent); }
  .tk-sello[data-lado="derecha"] { top: 22px; left: 18px; transform: rotate(-12deg); }
  .tk-sello[data-lado="izquierda"] { top: 22px; right: 18px; transform: rotate(12deg); }
  .tk-sello[data-lado="arriba"] { bottom: 46px; left: 50%; transform: translateX(-50%); }
  .tk [data-tono="bien"] { --tono: #2f9e44; } .tk [data-tono="mal"] { --tono: var(--mal); } .tk [data-tono="neutro"] { --tono: var(--suave); }
  .tk-sello { color: var(--tono); }
  .tk-decidir { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .tk-decision { display: grid; justify-items: center; gap: 3px; padding: 10px 6px 8px; border: 1.5px solid var(--filo); border-radius: 18px; background: var(--panel); color: var(--tono) !important; font-weight: 700; font-size: 13px; transition: transform 0.15s, background 0.15s, border-color 0.15s; }
  .tk-decision span { color: var(--tinta); }
  .tk-decision:hover:not(:disabled), .tk-decision[data-cerca] { border-color: var(--tono); background: color-mix(in srgb, var(--tono) 10%, var(--panel)); transform: translateY(-1px); }
  .tk-decision[data-cerca] { transform: scale(1.04); }
  .tk-decision:disabled { opacity: 0.35; cursor: default; }

  .tk button:not(:disabled):active, .tk a:active { transform: scale(0.97); }
  .tk button, .tk a { transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1), background-color 0.2s, filter 0.16s; }

  /* ---------- moverse a su sitio ---------- */
  ::view-transition-group(*) { animation-duration: 0.3s; animation-timing-function: cubic-bezier(0.2, 0.9, 0.3, 1); }
  ::view-transition-old(root), ::view-transition-new(root) { animation: none; }

  @media (hover: none) { .tk-acciones { display: none; } .tk-carta:hover { transform: none; } .tk-tecla { display: none; } }
  @media (prefers-reduced-motion: reduce) { .tk *, .tk *::before { animation: none !important; transition: none !important; } }
  @media (max-width: 899px) {
    .tk-barra { flex-wrap: wrap; padding: 10px 12px; margin: 10px 10px 10px; gap: 8px; }
    .tk-titulo { flex: 1; }
    .tk-filtros { order: 5; flex: 0 0 100%; }
    .tk-busca, .tk-busca:focus-within { order: 4; flex: 0 0 100%; width: auto; }
    .tk-tablero { grid-auto-columns: min(84vw, 320px); padding: 4px 14px 14px; gap: 10px; scroll-snap-type: x mandatory; scroll-padding: 0 14px; }
    .tk-lista { scroll-snap-align: start; }
    .tk-muelle { flex-direction: column; align-items: stretch; gap: 0; padding: 10px 14px 12px; margin: 0 10px 10px; }
    .tk-muelle-rotulo { display: flex; align-items: baseline; gap: 8px; max-width: none; }
    .tk-monton { flex-basis: 170px; }
    .tk-repasar-muelle { margin: 0 0 0 auto; }
    .tk-dicho { bottom: max(16px, env(safe-area-inset-bottom)); }
  }
`;
