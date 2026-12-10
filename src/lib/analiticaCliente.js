// ============================================================================
// LO QUE HACE EL NAVEGADOR PARA LA CUENTA DE LA WEB (lib/analitica.js)
// ----------------------------------------------------------------------------
// Solo navegador, sin imports del servidor: lo usan Analitica.js, /alta y la demo.
// Nada de esto lanza: una cuenta de visitas nunca rompe la página.
// ============================================================================

import { CLAVE_YO, CLAVE_REF, CLAVE_REF_RECORDADO, refDeParametros, leerRef, leerRefRecordado, textoRefRecordado } from "./analitica";

const guardado = (almacen, clave) => {
  try { return window[almacen].getItem(clave); } catch { return null; }
};

/** ¿Es este dispositivo nuestro? Entonces no cuenta. */
export const esYo = () => guardado("localStorage", CLAVE_YO) === "1";

/** Marca (o desmarca) este dispositivo como nuestro. */
export function marcarYo(si) {
  try {
    if (si) window.localStorage.setItem(CLAVE_YO, "1");
    else window.localStorage.removeItem(CLAVE_YO);
  } catch { /* sin almacenamiento: contará, qué le vamos a hacer */ }
}

/** El `ref` con que llegó esta pestaña o, si no trajo, el que este dispositivo recuerda (DIAS_REF). */
export const refGuardado = () =>
  leerRef(guardado("sessionStorage", CLAVE_REF)) || leerRefRecordado(guardado("localStorage", CLAVE_REF_RECORDADO));

/**
 * Lo que trae la URL al llegar: `?yo=1|0` marca el dispositivo y `?ref=` se queda en
 * la pestaña y, DIAS_REF días, en el dispositivo. Los dos se quitan de la barra (replaceState): quien copie el enlace no
 * se lleva nuestro `ref` ni el `yo` a otra persona.
 */
export function leerLlegada() {
  try {
    const url = new URL(window.location.href);
    const yo = url.searchParams.get("yo");
    if (yo === "1") marcarYo(true);
    if (yo === "0") marcarYo(false);
    const ref = refDeParametros(url.searchParams);
    if (ref) {
      window.sessionStorage.setItem(CLAVE_REF, ref);
      try { window.localStorage.setItem(CLAVE_REF_RECORDADO, textoRefRecordado(ref)); } catch { /* solo esta pestaña */ }
    }
    let cambio = false;
    for (const p of ["yo", "ref", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
      if (url.searchParams.has(p)) { url.searchParams.delete(p); cambio = true; }
    }
    if (cambio) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch { /* da igual */ }
}

/** Manda un evento, salvo que este dispositivo sea nuestro. */
export function apuntar(tipo, datos = {}) {
  if (typeof window === "undefined" || esYo()) return;
  try {
    const cuerpo = JSON.stringify({ tipo, ruta: window.location.pathname, ref: refGuardado(), ...datos });
    if (navigator.sendBeacon?.("/api/web", cuerpo)) return;
    fetch("/api/web", { method: "POST", body: cuerpo, keepalive: true }).catch(() => {});
  } catch { /* da igual */ }
}

/** Un objetivo cumplido: `alta` o `interesado`. */
export const marcarMeta = (meta) => apuntar("meta", { que: meta });
