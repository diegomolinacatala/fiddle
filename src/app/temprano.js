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

// EL MODO (BotonTema): lo elige cada dispositivo y se guarda en él. Se pone
// antes de pintar: si esperase a React, cada carga daría un fogonazo blanco.
// Cuatro: claro (de partida: sin nada guardado, o si el navegador no deja leerlo),
// oscuro, automático (lo que diga el teléfono) y moderno, claro u oscuro: el vidrio
// del panel del dueño en el ordenador (en el móvil sale siempre, ver
// app/[negocio]/estiloModerno.js). Moderno no sigue al teléfono: con el ordenador
// en oscuro salía siempre oscuro y no había forma de verlo claro.
export const CLAVE_TEMA = "fiddle-tema";
export const MODOS_TEMA = ["claro", "oscuro", "auto", "moderno", "moderno-oscuro"];

/** Pone en <html> lo que pide el modo. Lo usan el script temprano (en texto) y BotonTema. */
export function aplicarModo(modo) {
  var raiz = document.documentElement;
  var oscuro = modo === "oscuro" || modo === "moderno-oscuro" || (modo === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  if (oscuro) raiz.dataset.tema = "oscuro"; else delete raiz.dataset.tema;
  if (modo === "moderno" || modo === "moderno-oscuro") raiz.dataset.estilo = "moderno"; else delete raiz.dataset.estilo;
}

export const TEMA_TEMPRANO = `
try { (${aplicarModo.toString()})(localStorage.getItem("${CLAVE_TEMA}") || "claro"); } catch (e) {}`;
