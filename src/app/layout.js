import { C, hojaDeColores } from "./ui";
import { TEMA_TEMPRANO } from "./temprano";
import { ICONOS_WEB, appleWebApp } from "@/lib/marcaFiddle";

export const metadata = {
  title: "Fiddle",
  description: "Tarjetas de fidelización en Apple Wallet y Android",
  icons: ICONOS_WEB,
  appleWebApp: appleWebApp(),
};

export const viewport = { width: "device-width", initialScale: 1 };

// Base para toda la app. Lo que se repetía en cada pantalla (caja de los
// elementos, tipografía de inputs, foco visible) se pone una sola vez aquí, con
// los colores de día y de noche (ui.js).
const base = `${hojaDeColores}
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: ${C.fondo}; color: ${C.texto};
         font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
         -webkit-font-smoothing: antialiased; }
  input, button, textarea, select { font: inherit; }
  @media (pointer: coarse) { :root { --toque: 42px; } }
  /* Los desplegables, con nuestra flecha y no la del navegador (la lista al abrirlos sí es
     la del sistema: en el móvil es la rueda de siempre, que es lo que se espera). */
  select { -webkit-appearance: none; appearance: none; padding-right: 2.1rem !important; cursor: pointer;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none' stroke='%238b929e' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1.5l5 5 5-5'/%3E%3C/svg%3E") !important;
    background-repeat: no-repeat !important; background-position: right .75rem center !important; background-size: 12px 8px !important; }
  input[type="date"], input[type="time"] { -webkit-appearance: none; appearance: none; min-height: 2.5rem; }
  input[type="date"]::-webkit-calendar-picker-indicator, input[type="time"]::-webkit-calendar-picker-indicator { opacity: .55; cursor: pointer; }
  a { color: inherit; }
  :focus-visible { outline: 2px solid ${C.azul}; outline-offset: 2px; }
  summary { list-style-position: outside; }
  /* Un botón que espera al servidor lleva aria-busy: gira a la izquierda del texto y no
     se ve apagado. Con mala cobertura, un botón gris y quieto parecía la página rota. */
  /* Donde el giro no va junto al texto (subir una imagen), un <span className="giro">. */
  :is(button, a)[aria-busy="true"] { cursor: progress !important; opacity: 1 !important; }
  /* Dos reglas iguales y no una lista: un navegador sin :has() tiraría la lista entera. */
  .giro {
    display: inline-block; flex-shrink: 0; width: 1em; height: 1em; vertical-align: -0.15em;
    border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent;
    animation: espera 0.7s linear infinite; }
  :is(button, a)[aria-busy="true"]:not(:has(.giro))::before {
    content: ""; margin-right: 0.5em;
    display: inline-block; flex-shrink: 0; width: 1em; height: 1em; vertical-align: -0.15em;
    border-radius: 50%; border: 2px solid currentColor; border-top-color: transparent;
    animation: espera 0.7s linear infinite; }
  @keyframes espera { to { transform: rotate(360deg) } }
  @media (prefers-reduced-motion: reduce) { .giro { animation-duration: 1.6s } }
  @media (prefers-reduced-motion: reduce) { :is(button, a)[aria-busy="true"]::before { animation-duration: 1.6s } }
  /* La tarjeta (CaraDelPase) mide en puntos que encogen con ella; sin container queries, a px. */
  @supports not (width: 1cqw) { .cara-pase { --pt: 1px !important; } }
  /* Las preguntas van en una ventana nuestra (app/Dialogo.js), nunca en la del navegador. */
  dialog.ventana::backdrop { background: rgb(15 18 22 / 0.5); }
  /* Un cliente que llega con la pantalla abierta entra en la lista y se ilumina un momento. */
  .fila-nueva { animation: fila-nueva 2.4s ease-out both; }
  .fila-nueva > td { animation: fila-entra 0.45s cubic-bezier(.2,.8,.3,1) both; }
  @keyframes fila-nueva { from { background: var(--fila-nueva, rgb(0 0 0 / 0.06)) } }
  @keyframes fila-entra { from { transform: translateY(-10px); opacity: 0 } }
  @media (prefers-reduced-motion: reduce) {
    .fila-nueva > td { animation: none; }
  }
`;

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: TEMA_TEMPRANO pone data-tema antes de React, a propósito.
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_TEMPRANO }} />
        <style>{base}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
