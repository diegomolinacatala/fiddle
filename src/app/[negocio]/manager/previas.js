// ============================================================================
// PEDIR LAS VISTAS PREVIAS (navegador, sin pantalla)
// ----------------------------------------------------------------------------
// Lo ya dibujado se recuerda un rato: las tarjetas de Apple y de Google enseñan EL MISMO dibujo y lo pedían
// dos veces, y volver a un diseño o deshacer un cambio lo volvía a dibujar. Dos que piden lo mismo esperan
// a la misma petición. Aparte de VistaPrograma.js para poder probarlo sin navegador.
// ============================================================================

export const ESPERA_LIMITE = 6000; // el servidor deja 120 al minuto: con prisa se espera y se repite
const A_LA_VEZ = 4; // miniaturas pedidas a la vez
const VALE = 5 * 60_000, MAX_HECHAS = 40;
const hechas = new Map(); // clave -> { promesa, dato, desde, esperan, corte, soloArte? }
const vigente = (clave) => { const h = hechas.get(clave); return h && Date.now() - h.desde < VALE ? h : null; };
/** El dibujo que ya se tiene de lo que se pide con esa clave (el cuerpo en JSON, o la ruta), o null. */
export const arteDe = (clave) => vigente(clave)?.dato || null;
/** Apunta un dibujo que ha llegado por otro camino. Sin los campos ni el catálogo: a quien los pida no le vale. */
export const apuntarArte = (clave, dato) => { if (!vigente(clave)) recordar(clave, { dato, desde: Date.now(), soloArte: true }); };
function recordar(clave, h) {
  hechas.delete(clave);
  hechas.set(clave, h);
  if (hechas.size > MAX_HECHAS) hechas.delete(hechas.keys().next().value);
  return h;
}

/**
 * POST /api/poster/previa (o, con `ruta`, GET de esa dirección, que da el mismo dibujo sin los campos). Lanza un Error con el texto para enseñar y
 * `estado` (429, 0 sin red). Al cortar con `signal` solo se corta la petición si nadie más la espera.
 */
export function pedirPrevia(cuerpo, signal, ruta = null) {
  const clave = ruta || JSON.stringify(cuerpo);
  let h = vigente(clave);
  if (!h || h.soloArte) {
    h = recordar(clave, { desde: Date.now(), esperan: 0, dato: null, corte: new AbortController() });
    h.promesa = pedir(ruta, clave, h.corte.signal).then((d) => {
      if (ruta) apuntarArte(JSON.stringify(cuerpo), d); // quien lo pida como borrador, también lo tiene
      return (h.dato = d);
    }, (e) => { if (hechas.get(clave) === h) hechas.delete(clave); throw e; });
    h.promesa.catch(() => {}); // si ya nadie la espera, que su corte no salga como un error suelto
  }
  if (!signal) return h.promesa;
  h.esperan++;
  return new Promise((ok, mal) => {
    const cortar = () => { mal(signal.reason); if (!--h.esperan && !h.dato) { if (hechas.get(clave) === h) hechas.delete(clave); h.corte.abort(); } };
    if (signal.aborted) return cortar();
    signal.addEventListener("abort", cortar, { once: true });
    h.promesa.then(ok, mal).finally(() => signal.removeEventListener("abort", cortar));
  });
}

/** Varias, de cuatro en cuatro: `pedidos` [{ id, cuerpo, ruta? }], y `alLlegar(id, dato)` con cada una. La que falla dos veces se deja. */
export async function pedirPrevias(pedidos, alLlegar, signal) {
  const cola = [...pedidos];
  const turno = async () => {
    for (let p = cola.shift(); p && !signal.aborted; p = cola.shift()) {
      for (let intento = 0; intento < 3 && !signal.aborted; intento++) {
        try { alLlegar(p.id, await pedirPrevia(p.cuerpo, signal, p.ruta)); break; } catch (e) {
          if (signal.aborted) return;
          if (e.estado === 429) await new Promise((ok) => setTimeout(ok, ESPERA_LIMITE));
          else if (intento) break;
        }
      }
    }
  };
  await Promise.all(Array.from({ length: A_LA_VEZ }, turno));
}

async function pedir(ruta, cuerpo, signal) {
  let r;
  try {
    r = ruta ? await fetch(ruta, { signal }) : await fetch("/api/poster/previa", { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo, signal });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw Object.assign(new Error("Sin conexión: la vista previa no se ha podido poner al día."), { estado: 0 });
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || "No se ha podido dibujar la tarjeta."), { estado: r.status });
  return data;
}
