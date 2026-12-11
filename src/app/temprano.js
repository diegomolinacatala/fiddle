// ============================================================================
// SCRIPTS QUE VAN ANTES DE REACT
// ----------------------------------------------------------------------------
// Chrome avisa UNA vez de que la página se puede instalar (beforeinstallprompt)
// y a veces lo hace antes de que React arranque. Este script en línea lo recoge
// y lo deja en `window.__instalar` para el hook useInstalar (app/instalable.js).
// Módulo aparte, sin "use client": lo importan páginas de servidor.
// ============================================================================

export const CAPTURAR_INSTALAR = `
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__instalar = e;
  window.dispatchEvent(new Event("instalable"));
});`;

export const REGISTRAR_SW = `
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {});`;

// EL MODO (BotonTema): claro u oscuro, de un toque, lo elige cada dispositivo y se
// guarda en él. Se pone antes de pintar: si esperase a React, cada carga daría un
// fogonazo blanco. Claro de partida (sin nada guardado, o si no se puede leer).
// Desde el 11-12-2026 (lo pidió Víctor) el aspecto es SIEMPRE el vidrio
// (app/EstiloModerno.js, `data-estilo="moderno"`). El de antes no se ofrece pero
// no se ha borrado: con VIDRIO = false vuelve tal cual, en el ordenador y en el
// móvil. Lo guardado con el menú de cuatro de antes ("auto", "moderno",
// "moderno-oscuro") se sigue leyendo.
export const VIDRIO = true;
export const CLAVE_TEMA = "fiddle-tema";

/** ¿Este modo guardado es oscuro? */
export function esOscuro(modo) {
  return modo === "oscuro" || modo === "moderno-oscuro"
    || (modo === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

/** Pone en <html> lo que pide el modo. Lo usan el script temprano (en texto) y BotonTema. */
export function aplicarModo(modo, vidrio) {
  var raiz = document.documentElement;
  var oscuro = modo === "oscuro" || modo === "moderno-oscuro"
    || (modo === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (oscuro) raiz.dataset.tema = "oscuro"; else delete raiz.dataset.tema;
  if (vidrio) raiz.dataset.estilo = "moderno"; else delete raiz.dataset.estilo;
}

export const TEMA_TEMPRANO = `
try { (${aplicarModo.toString()})(localStorage.getItem("${CLAVE_TEMA}") || "claro", ${VIDRIO}); } catch (e) {}`;
