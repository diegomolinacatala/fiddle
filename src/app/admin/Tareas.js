"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { confirmar } from "@/app/Dialogo";
import {
  SEGUNDOS_DESHACER, fechaCorta, hace, conTransicion, nombreDeTransicion, plano, Ico, Avatar, Aviso, Ventana, Opciones, CSS_TABLERO,
} from "@/app/admin/tablero";
import { useEnVivo } from "@/app/useEnVivo";
import {
  COLUMNAS, HECHA, RESPONSABLES, PERSONAS, COLORES_ETIQUETA, MAX_TITULO, MAX_NOTA, MAX_NOMBRE_ETIQUETA, MAX_ETIQUETAS,
  porColumna, repartir, esDeClaude, tintaSobre, ordenEntre, esDe, personasDe, idDeEtiqueta, paraRepasar, DIAS_PARA_REPASAR,
} from "@/lib/tareas";

// ============================================================================
// EL TABLERO DE TAREAS (/admin/tareas)
// ----------------------------------------------------------------------------
// Un Trello de Víctor y Diego. Vive dentro de fiddle por comodidad, pero es una
// cosa APARTE (16-11-2026, lo pidió Víctor): pantalla completa, sin la cabecera del
// admin, con sus colores, sus iconos y sus piezas. Nada de `app/ui.js` ni de
// `app/Icono.js` aquí: lo que cambie en el resto de la app no tiene que moverlo.
// Lo único que comparte es el tema claro/oscuro (`data-tema` en <html>) y la
// pregunta de confirmación (`confirmar`).
//
// - Cuatro listas que ocupan la pantalla y se desplazan por dentro. La tarjeta se
//   rellena con el color de su etiqueta. Se arrastra (deja su hueco donde caería);
//   en el móvil la lista se cambia desde la tarea.
// - Abajo, «De Claude»: lo que entró del vault y nadie ha hecho suyo, en montones
//   por etiqueta. Un montón se abre y de ahí cada tarea sube al tablero.
// - Mover se pinta al momento y la petición va detrás; si falla, vuelve.
// - Nada pregunta «¿seguro?» (01-12-2026, lo pidió Víctor): borrar, archivar y subir
//   se hacen al momento y el aviso de abajo lleva «Deshacer» (o la tecla Z). Borrar
//   deja la tarea de lápida y `npm run tareas` borra su nota del vault.
// - «Repasar»: las de Claude, o las del tablero que nadie toca hace semanas, de una
//   en una como fichas: se deslizan (o tres botones, o las flechas) y «Atrás» deshace.
// - Teclas: N tarea nueva, / buscar, R repasar, Z deshacer.
// ============================================================================

const HECHAS_A_LA_VISTA = 10;
// Lo bastante a menudo para que se vea lo que mueve el otro casi al momento; cada
// pregunta es pequeña (la huella), y solo con el tablero a la vista.
const SEGUNDOS_EN_VIVO = 5;
const TINTA = "#1f2937"; // el botón de «confirmar», que es de la app y pide un color
const SIN_ETIQUETA = "·sin";

const viejaDesde = () => Date.now() - DIAS_PARA_REPASAR * 864e5;

const nombreDeColumna = (id) => COLUMNAS.find((c) => c.id === id)?.nombre || "";

export default function Tareas() {
  const [datos, setDatos] = useState(null); // { tareas, etiquetas, yo }
  const [error, setError] = useState(null);
  const [quien, setQuien] = useState("todas");
  const [deEtiqueta, setDeEtiqueta] = useState(null);
  const [busca, setBusca] = useState("");
  const [abierta, setAbierta] = useState(null); // la tarea en el editor
  const [anadiendo, setAnadiendo] = useState(null); // la lista donde se escribe una nueva
  const [pila, setPila] = useState(null); // el montón de Claude abierto (id de etiqueta o SIN_ETIQUETA)
  const [conEtiquetas, setConEtiquetas] = useState(false);
  const [conArchivo, setConArchivo] = useState(false);
  const [arrastrada, setArrastrada] = useState(null);
  const [destino, setDestino] = useState(null); // { columna, indice } donde caería
  const [todasHechas, setTodasHechas] = useState(false);
  const [dicho, setDicho] = useState(null); // el aviso de abajo: { texto, n, deshacer? }
  const [repaso, setRepaso] = useState(null); // { tipo: "claude" | "tablero", ids, titulo }
  const busqueda = useRef(null);
  // Con algo a medio guardar o una tarjeta en la mano, lo que traiga una recarga no se
  // pinta: lo primero aún no lo lleva y lo segundo movería el sitio donde se suelta.
  const enVuelo = useRef(0);
  const enLaMano = useRef(null);
  const alto = useRef(60); // lo que mide la tarjeta en la mano: su hueco es igual de alto
  const raiz = useRef(null);

  const decir = useCallback((texto, deshacer = null) => setDicho({ texto, n: Date.now(), deshacer }), []);
  useEffect(() => {
    if (!dicho) return undefined;
    const t = setTimeout(() => setDicho(null), dicho.deshacer ? SEGUNDOS_DESHACER * 1000 : 2600);
    return () => clearTimeout(t);
  }, [dicho]);
  const deshacerDicho = useCallback(() => {
    if (!dicho?.deshacer) return;
    setDicho(null);
    dicho.deshacer();
  }, [dicho]);

  const cargar = useCallback(async ({ callado = false } = {}) => {
    try {
      const r = await fetch("/api/admin/tareas", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudieron cargar");
      if (enVuelo.current === 0 && !enLaMano.current) setDatos(d);
      setError(null);
    } catch (e) {
      if (!callado) setError(String(e?.message || e));
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  // Lo que mueve el otro aparece solo: con el tablero a la vista, cada pocos segundos se
  // pregunta si cambió algo (tres consultas de una fila) y solo entonces se pide entero.
  useEnVivo({
    url: "/api/admin/tareas?huella=1",
    huella: datos?.huella,
    alCambiar: () => cargar({ callado: true }),
    cada: SEGUNDOS_EN_VIVO * 1000,
    activo: Boolean(datos),
  });

  async function pedir(url, method, cuerpo) {
    enVuelo.current++;
    try {
      const r = await fetch(url, {
        method,
        headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo guardar");
      return d;
    } finally {
      enVuelo.current--;
    }
  }
  const cambiar = (id, cuerpo) => pedir(`/api/admin/tareas?id=${encodeURIComponent(id)}`, "PATCH", cuerpo);

  const ponTarea = (t) => setDatos((d) => ({
    ...d,
    tareas: d.tareas.some((x) => x.id === t.id) ? d.tareas.map((x) => (x.id === t.id ? t : x)) : [...d.tareas, t],
  }));
  const quitaTarea = (id) => setDatos((d) => ({ ...d, tareas: d.tareas.filter((x) => x.id !== id) }));

  const etiquetas = datos?.etiquetas || [];
  const etiquetaDe = (id) => etiquetas.find((e) => e.id === id) || null;
  const pilas = useMemo(() => repartir(datos?.tareas || []), [datos]);
  const columnas = useMemo(() => porColumna(pilas.tablero), [pilas]);
  const buscado = plano(busca.trim());
  const seVe = (t) => (quien === "todas" || esDe(t, quien))
    && (!deEtiqueta || t.etiqueta === deEtiqueta)
    && (!buscado || plano(t.titulo).includes(buscado) || plano(t.nota).includes(buscado));

  // Lo de Claude, en montones por etiqueta (en el orden de las etiquetas; al final, lo que no lleva).
  const montones = useMemo(() => {
    const por = new Map();
    for (const t of pilas.deClaude.filter(seVe)) {
      const k = etiquetas.some((e) => e.id === t.etiqueta) ? t.etiqueta : SIN_ETIQUETA;
      if (!por.has(k)) por.set(k, []);
      por.get(k).push(t);
    }
    return [...etiquetas.map((e) => e.id), SIN_ETIQUETA].filter((k) => por.has(k)).map((k) => ({ id: k, etiqueta: etiquetaDe(k), tareas: por.get(k) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pilas, etiquetas, quien, deEtiqueta, buscado]);
  const monton = montones.find((m) => m.id === pila) || null;
  useEffect(() => { if (pila && !monton) setPila(null); }, [pila, monton]);

  /** Al final de su lista (en «Hecho», arriba: va por fecha). */
  const ordenAlFinal = (columna, sin) => ordenEntre(columnas[columna].filter((t) => t.id !== sin).at(-1)?.orden ?? null, null);
  /** Subir al tablero una de las de Claude es ponerle autor: el servidor dice quién. */
  const alSubir = (tarea) => (esDeClaude(tarea) ? { adoptar: true } : {});
  const yaSubida = (tarea) => (esDeClaude(tarea) ? { autor: datos.yo || "admin" } : {});

  async function mover(tarea, columna, orden, { animar = true } = {}) {
    const ahora = new Date().toISOString();
    const pinta = () => ponTarea({
      ...tarea, ...yaSubida(tarea), columna, orden,
      terminada: columna === HECHA ? (tarea.columna === HECHA ? tarea.terminada : ahora) : null,
    });
    if (animar) conTransicion(pinta); else pinta();
    try {
      ponTarea(await cambiar(tarea.id, { columna, orden, ...alSubir(tarea) }));
    } catch (e) {
      ponTarea(tarea);
      decir(e.message);
    }
  }
  /** Devuelve la tarea a como estaba (lista, orden y, si era de Claude, a Claude). */
  async function devolver(tarea, { animar = true } = {}) {
    const pinta = () => ponTarea(tarea);
    if (animar) conTransicion(pinta); else pinta();
    try {
      ponTarea(await cambiar(tarea.id, { columna: tarea.columna, orden: tarea.orden, ...(esDeClaude(tarea) ? { adoptar: false } : {}) }));
    } catch (e) {
      decir(e.message);
    }
  }
  const terminar = (t) => { mover(t, HECHA, t.orden); decir("Hecha", () => devolver(t)); };
  const reabrir = (t) => mover(t, COLUMNAS[0].id, ordenAlFinal(COLUMNAS[0].id, t.id));

  /** Una de las de Claude pasa al tablero, a la lista que ya tenía. Devuelve cómo deshacerlo. */
  function subir(tarea, { callado = false, animar = true } = {}) {
    const orden = ordenAlFinal(tarea.columna, tarea.id);
    const pinta = () => { ponTarea({ ...tarea, ...yaSubida(tarea), orden }); setAbierta(null); };
    if (animar) conTransicion(pinta); else pinta();
    const hecho = cambiar(tarea.id, { orden, adoptar: true }).then(ponTarea, (e) => { ponTarea(tarea); decir(e.message); });
    const deshacer = () => hecho.then(() => devolver(tarea, { animar }));
    if (!callado) decir(`En «${nombreDeColumna(tarea.columna)}»`, deshacer);
    return deshacer;
  }

  async function crear(columna, titulo) {
    try {
      ponTarea(await pedir("/api/admin/tareas", "POST", {
        titulo, columna, orden: ordenAlFinal(columna),
        // Con un filtro puesto, lo nuevo nace dentro de él: si no, desaparecería al crearlo.
        quien: quien !== "todas" ? quien : datos.yo,
        etiqueta: deEtiqueta,
      }));
      return true;
    } catch (e) {
      decir(e.message);
      return false;
    }
  }

  async function guardar(cambios) {
    const vieja = datos.tareas.find((t) => t.id === abierta.id);
    if (!vieja) throw new Error("Esa tarea ya no existe");
    const cuerpo = { ...cambios };
    if (cuerpo.columna !== vieja.columna) cuerpo.orden = ordenAlFinal(cuerpo.columna, vieja.id);
    ponTarea(await cambiar(vieja.id, cuerpo));
    setAbierta(null);
  }

  /** Archivar la quita de la vista (ni la borra ni toca el vault); `si` false la devuelve. */
  async function archivar(tarea, si = true) {
    conTransicion(() => { ponTarea({ ...tarea, archivada: si ? new Date().toISOString() : null }); setAbierta(null); });
    try {
      ponTarea(await cambiar(tarea.id, { archivada: si }));
      decir(si ? "Archivada" : "De vuelta en el tablero", si ? () => archivar(tarea, false) : null);
    } catch (e) {
      ponTarea(tarea);
      decir(e.message);
    }
  }

  /**
   * Sin preguntar: se quita al momento y el aviso lleva «Deshacer». El servidor la deja
   * de lápida y la próxima `npm run tareas` borra su nota del vault. Devuelve cómo deshacerlo.
   */
  function borrar(tarea, { callado = false, animar = true } = {}) {
    const quita = () => { quitaTarea(tarea.id); setAbierta(null); };
    if (animar) conTransicion(quita); else quita();
    const hecho = pedir(`/api/admin/tareas?id=${encodeURIComponent(tarea.id)}`, "DELETE")
      .then(() => true, (e) => { ponTarea(tarea); decir(e.message); return false; });
    // Si se deshace antes de que llegue el borrado, se espera: si no, llegaría después y ganaría.
    const deshacer = () => hecho.then((ok) => ok && restaurar(tarea, { animar }));
    if (!callado) decir("Borrada", deshacer);
    return deshacer;
  }
  async function restaurar(tarea, { animar = true } = {}) {
    const pinta = () => ponTarea(tarea);
    if (animar) conTransicion(pinta); else pinta();
    try {
      ponTarea(await cambiar(tarea.id, { borrada: false }));
    } catch (e) {
      quitaTarea(tarea.id);
      decir(e.message);
    }
  }

  /** Marcarla como vista: no cambia nada, pero `actualizado` se mueve y sale del repaso. */
  function sigue(tarea) {
    cambiar(tarea.id, { orden: tarea.orden }).then(ponTarea, (e) => decir(e.message));
  }

  async function guardarEtiquetas(lista) {
    const guardadas = await pedir("/api/admin/tareas/etiquetas", "PUT", lista);
    setDatos((d) => ({ ...d, etiquetas: guardadas }));
    if (deEtiqueta && !guardadas.some((e) => e.id === deEtiqueta)) setDeEtiqueta(null);
    setConEtiquetas(false);
    decir("Etiquetas guardadas");
  }

  // ------------------------------------------------------------- repasar
  const viejas = useMemo(() => paraRepasar(pilas.tablero.filter((t) => Date.parse(t.actualizado || t.creado) < viejaDesde())), [pilas]);
  /** Abre el repaso; false si no hay nada que repasar. */
  function repasarClaude(tareas = pilas.deClaude, titulo = "De Claude") {
    if (!tareas.length) return false;
    setRepaso({ tipo: "claude", ids: tareas.map((t) => t.id), titulo });
    return true;
  }
  function repasarTablero() {
    if (!viejas.length) return false;
    setRepaso({ tipo: "tablero", ids: viejas.map((t) => t.id), titulo: `Sin tocar hace ${DIAS_PARA_REPASAR}+ días` });
    return true;
  }
  const ACCIONES_DE_REPASO = {
    claude: {
      izquierda: { nombre: "Borrar", resumen: "borradas", icono: "papelera", tono: "mal", hacer: (t) => borrar(t, { callado: true, animar: false }) },
      arriba: { nombre: "Se queda", resumen: "se quedan", icono: "queda", tono: "neutro", hacer: () => null },
      derecha: { nombre: "Al tablero", resumen: "al tablero", icono: "subir", tono: "bien", hacer: (t) => subir(t, { callado: true, animar: false }) },
    },
    tablero: {
      izquierda: { nombre: "Borrar", resumen: "borradas", icono: "papelera", tono: "mal", hacer: (t) => borrar(t, { callado: true, animar: false }) },
      arriba: { nombre: "Sigue", resumen: "siguen", icono: "reloj", tono: "neutro", hacer: (t) => { sigue(t); return null; } },
      derecha: { nombre: "Hecha", resumen: "hechas", icono: "check", tono: "bien", hacer: (t) => { mover(t, HECHA, t.orden, { animar: false }); return () => devolver(t, { animar: false }); } },
    },
  };

  // ------------------------------------------------------------- teclas
  useEffect(() => {
    function alTeclear(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (raiz.current?.querySelector("dialog[open]")) return; // las ventanas llevan sus teclas
      const k = e.key.toLowerCase();
      if (k === "z" && dicho?.deshacer) { e.preventDefault(); deshacerDicho(); }
      else if (k === "n") { e.preventDefault(); setAnadiendo(COLUMNAS[0].id); }
      else if (k === "/") { e.preventDefault(); busqueda.current?.focus(); }
      else if (k === "r") { e.preventDefault(); if (!repasarClaude()) repasarTablero(); }
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  // ------------------------------------------------------------- arrastrar
  function alEmpezar(e, tarea) {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    alto.current = r.height;
    enLaMano.current = tarea.id;
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", tarea.id);
    // Lo que va bajo el cursor: la misma tarjeta, un poco girada, como al cogerla de una mesa.
    const copia = el.cloneNode(true);
    copia.classList.add("tk-en-mano");
    copia.style.width = `${r.width}px`;
    raiz.current?.appendChild(copia);
    e.dataTransfer.setDragImage(copia, e.clientX - r.left, e.clientY - r.top);
    // Esconderla ya cancelaría el arrastre: se quita de la lista en el siguiente turno.
    setTimeout(() => { copia.remove(); setArrastrada(tarea.id); }, 0);
  }
  function alAcabar() {
    enLaMano.current = null;
    setArrastrada(null);
    setDestino(null);
  }

  function alPasar(e, columna, cuantas) {
    if (!enLaMano.current) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    let indice = 0;
    if (columna !== HECHA) {
      const nodos = [...e.currentTarget.querySelectorAll("[data-tarea]:not([data-arrastrada])")];
      indice = nodos.findIndex((n) => { const r = n.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      if (indice < 0) indice = cuantas;
    }
    if (destino?.columna !== columna || destino?.indice !== indice) setDestino({ columna, indice });
  }

  function soltar(e, columna, visibles) {
    e.preventDefault();
    const tarea = datos.tareas.find((t) => t.id === enLaMano.current);
    const d = destino;
    alAcabar();
    if (!tarea || !d || d.columna !== columna) return;
    const resto = visibles.filter((t) => t.id !== tarea.id);
    const enSuSitio = !esDeClaude(tarea) && tarea.columna === columna
      && (columna === HECHA || visibles.findIndex((t) => t.id === tarea.id) === d.indice);
    if (enSuSitio) return;
    const orden = columna === HECHA ? tarea.orden : ordenEntre(resto[d.indice - 1]?.orden ?? null, resto[d.indice]?.orden ?? null);
    mover(tarea, columna, orden);
  }

  const filtrando = quien !== "todas" || deEtiqueta || buscado;

  return (
    <div className="tk" ref={raiz}>
      <style>{CSS_TABLERO}</style>

      <header className="tk-barra">
        <a className="tk-volver" href="/admin" title="Volver a fiddle"><Ico n="volver" s={18} /><span>fiddle</span></a>
        <h1 className="tk-titulo">Tareas</h1>

        <div className="tk-filtros">
          <div className="tk-gente">
            {PERSONAS.map((p) => (
              <button
                key={p.id} type="button" className="tk-persona" aria-pressed={quien === p.id}
                onClick={() => setQuien(quien === p.id ? "todas" : p.id)}
                title={quien === p.id ? "Ver las de todos" : `Solo las de ${p.nombre}`}
              >
                <Avatar persona={p} tam={26} />
              </button>
            ))}
          </div>
          <span className="tk-raya" />
          {etiquetas.map((e) => {
            const activa = deEtiqueta === e.id;
            return (
              <button
                key={e.id} type="button" className="tk-chip" aria-pressed={activa}
                onClick={() => setDeEtiqueta(activa ? null : e.id)}
                style={activa ? { background: e.color, color: tintaSobre(e.color), borderColor: "transparent" } : undefined}
              >
                <i style={{ background: activa ? "currentColor" : e.color }} />{e.nombre}
              </button>
            );
          })}
          {filtrando && (
            <button type="button" className="tk-chip tk-chip-quitar" onClick={() => { setQuien("todas"); setDeEtiqueta(null); setBusca(""); }}>
              <Ico n="cerrar" s={13} /> Quitar filtros
            </button>
          )}
        </div>

        <label className="tk-busca">
          <Ico n="lupa" s={15} />
          <input
            ref={busqueda} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar tareas"
            onKeyDown={(e) => { if (e.key === "Escape") { setBusca(""); e.currentTarget.blur(); } }}
          />
          <kbd className="tk-tecla">/</kbd>
        </label>
        {viejas.length > 0 && (
          <button type="button" className="tk-repasar" onClick={repasarTablero} title={`Tareas sin tocar hace más de ${DIAS_PARA_REPASAR} días: ¿siguen, están hechas o sobran?`}>
            <Ico n="reloj" s={15} /> Repasar <b>{viejas.length}</b>
          </button>
        )}
        <button type="button" className="tk-icono" onClick={() => setConEtiquetas(true)} title="Etiquetas" aria-label="Editar etiquetas"><Ico n="etiqueta" s={17} /></button>
        <button type="button" className="tk-icono" onClick={() => setConArchivo(true)} title="Archivo" aria-label="Archivo">
          <Ico n="archivo" s={17} />
          {pilas.archivadas.length > 0 && <b>{pilas.archivadas.length}</b>}
        </button>
      </header>

      {error && <div className="tk-error">{error} <button type="button" className="tk-btn tk-btn-suave" onClick={() => cargar()}>Reintentar</button></div>}

      {!datos && !error && (
        <div className="tk-tablero" aria-busy="true">
          {COLUMNAS.map((c, i) => (
            <section key={c.id} className="tk-lista">
              <header className="tk-lista-cabeza"><h2>{c.nombre}</h2></header>
              <div className="tk-lista-cuerpo">{Array.from({ length: 3 - (i % 2) }, (_, k) => <div key={k} className="tk-fantasma" />)}</div>
            </section>
          ))}
        </div>
      )}

      {datos && (
        <>
          <main className="tk-tablero">
            {COLUMNAS.map((col) => {
              const todas = columnas[col.id].filter(seVe);
              const ocultas = col.id === HECHA && !todasHechas ? Math.max(0, todas.length - HECHAS_A_LA_VISTA) : 0;
              const visibles = ocultas ? todas.slice(0, HECHAS_A_LA_VISTA) : todas;
              const sinLaArrastrada = visibles.filter((t) => t.id !== arrastrada);
              const encima = destino?.columna === col.id;
              const hueco = (i) => encima && destino.indice === i && <div key={`hueco-${i}`} className="tk-hueco" style={{ height: alto.current }} />;
              let k = 0;
              return (
                <section
                  key={col.id} aria-label={col.nombre} className="tk-lista" data-encima={encima || undefined}
                  onDragOver={(e) => alPasar(e, col.id, sinLaArrastrada.length)}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDestino(null); }}
                  onDrop={(e) => soltar(e, col.id, visibles)}
                >
                  <header className="tk-lista-cabeza">
                    <h2>{col.nombre}</h2>
                    <span className="tk-cuenta">{todas.length}</span>
                    {col.id !== HECHA && (
                      <button type="button" className="tk-icono tk-icono-mini" aria-label={`Añadir a ${col.nombre}`} title="Añadir tarea" onClick={() => setAnadiendo(anadiendo === col.id ? null : col.id)}>
                        <Ico n="mas" s={16} />
                      </button>
                    )}
                  </header>

                  <div className="tk-lista-cuerpo">
                    {visibles.flatMap((t) => {
                      const antes = t.id === arrastrada ? null : hueco(k++);
                      return [
                        antes,
                        <Carta
                          key={t.id} tarea={t} etiqueta={etiquetaDe(t.etiqueta)} arrastrada={t.id === arrastrada}
                          onAbrir={() => setAbierta(t)} onEmpezar={(e) => alEmpezar(e, t)} onAcabar={alAcabar}
                          onTerminar={() => (t.columna === HECHA ? reabrir(t) : terminar(t))}
                          onArchivar={() => archivar(t)} onBorrar={() => borrar(t)}
                        />,
                      ];
                    })}
                    {hueco(k)}
                    {!visibles.length && !encima && anadiendo !== col.id && (
                      <p className="tk-vacia">{filtrando ? "Nada con ese filtro" : col.id === HECHA ? "Lo terminado cae aquí" : col.id === COLUMNAS[0].id ? "Nada por hacer. Pulsa N para apuntar algo" : "Suelta aquí una tarea"}</p>
                    )}
                    {col.id === HECHA && todas.length > HECHAS_A_LA_VISTA && (
                      <button type="button" className="tk-anadir" style={{ justifyContent: "center" }} onClick={() => setTodasHechas(!todasHechas)}>
                        {todasHechas ? "Solo las últimas" : `Ver ${ocultas} más`}
                      </button>
                    )}
                  </div>

                  {col.id !== HECHA && (anadiendo === col.id
                    ? <Anadir onCrear={(titulo) => crear(col.id, titulo)} onCerrar={() => setAnadiendo(null)} />
                    : <button type="button" className="tk-anadir" onClick={() => setAnadiendo(col.id)}><Ico n="mas" s={15} /> Añadir tarea</button>)}
                </section>
              );
            })}
          </main>

          {/* Lo que apuntó Claude: montones por etiqueta, hasta que alguien lo sube. */}
          {pilas.deClaude.length > 0 && (
            <footer className="tk-muelle" aria-label="De Claude">
              <div className="tk-muelle-rotulo">
                <span className="tk-muelle-nombre"><Ico n="chispa" s={15} /> De Claude</span>
                <span className="tk-muelle-pista">{montones.reduce((n, m) => n + m.tareas.length, 0)} del vault, sin dueño todavía</span>
                <button type="button" className="tk-repasar tk-repasar-muelle" onClick={() => repasarClaude(montones.flatMap((m) => m.tareas))} title="De una en una: borrar, dejar o subir al tablero (R)">
                  <Ico n="fichas" s={15} /> Repasar
                </button>
              </div>
              <div className="tk-montones">
                {montones.map((m) => <Monton key={m.id} monton={m} onAbrir={() => setPila(m.id)} />)}
                {!montones.length && <p className="tk-vacia" style={{ margin: 0 }}>Nada con ese filtro</p>}
              </div>
            </footer>
          )}
        </>
      )}

      {monton && (
        <Ventana
          ancho={860} onCerrar={() => setPila(null)}
          titulo={<><i className="tk-punto" style={{ background: monton.etiqueta?.color || "var(--tenue)" }} />{monton.etiqueta?.nombre || "Sin etiqueta"} <span className="tk-cuenta">{monton.tareas.length}</span></>}
          pista="Lo apuntó Claude desde el vault. Sube al tablero lo que vayáis a hacer; archiva o borra el resto."
        >
          <button type="button" className="tk-repasar" style={{ marginBottom: 12 }} onClick={() => { const m = monton; setPila(null); repasarClaude(m.tareas, m.etiqueta?.nombre || "Sin etiqueta"); }}>
            <Ico n="fichas" s={15} /> Repasar de una en una
          </button>
          <div className="tk-abanico">
            {monton.tareas.map((t) => (
              <Carta
                key={t.id} tarea={t} etiqueta={monton.etiqueta} suelta
                pie={t.columna !== COLUMNAS[0].id ? nombreDeColumna(t.columna) : null}
                onAbrir={() => setAbierta(t)} onSubir={() => subir(t)} onArchivar={() => archivar(t)} onBorrar={() => borrar(t)}
              />
            ))}
          </div>
        </Ventana>
      )}
      {abierta && (
        <EditorTarea
          key={abierta.id} tarea={abierta} etiquetas={etiquetas}
          onGuardar={guardar} onBorrar={borrar} onArchivar={archivar} onSubir={subir} onCerrar={() => setAbierta(null)}
        />
      )}
      {conEtiquetas && <EditorEtiquetas etiquetas={etiquetas} tareas={datos?.tareas || []} onGuardar={guardarEtiquetas} onCerrar={() => setConEtiquetas(false)} />}
      {conArchivo && <Archivo tareas={pilas.archivadas} etiquetaDe={etiquetaDe} onDevolver={(t) => archivar(t, false)} onBorrar={borrar} onCerrar={() => setConArchivo(false)} />}

      {repaso && datos && (
        <Repaso
          key={repaso.ids.join()} titulo={repaso.titulo} acciones={ACCIONES_DE_REPASO[repaso.tipo]}
          tareas={repaso.ids.map((id) => datos.tareas.find((t) => t.id === id)).filter(Boolean)}
          etiquetaDe={etiquetaDe} onCerrar={() => setRepaso(null)}
        />
      )}

      {dicho && (
        <Aviso
          key={dicho.n} dicho={dicho} raiz={raiz} onDeshacer={deshacerDicho}
          abiertas={[abierta?.id, pila, conEtiquetas, conArchivo, repaso && "r"].join("|")}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------- una tarjeta
// El color de la etiqueta la rellena entera; lo terminado se queda en blanco con su
// punto de color: «Hecho» no puede pesar más que lo que queda por hacer.
// `suelta`: dentro de un montón abierto; no se arrastra y sus botones van a la vista
// (ahí la tarjeta está para decidir qué se hace con ella).
function Carta({ tarea, etiqueta, pie, suelta, arrastrada, onAbrir, onEmpezar, onAcabar, onTerminar, onSubir, onArchivar, onBorrar }) {
  const hecha = tarea.columna === HECHA;
  const color = etiqueta?.color;
  const rellena = Boolean(color) && !hecha;
  const accion = (fn) => (e) => { e.stopPropagation(); fn(); };
  const personas = personasDe(tarea.quien);
  const vieja = !hecha && !suelta && Date.parse(tarea.actualizado || tarea.creado) < viejaDesde();
  return (
    <article
      data-tarea={tarea.id}
      data-arrastrada={arrastrada || undefined}
      data-rellena={rellena || undefined}
      data-hecha={hecha || undefined}
      data-suelta={suelta || undefined}
      role="button" tabIndex={0}
      draggable={!suelta}
      onDragStart={suelta ? undefined : onEmpezar}
      onDragEnd={suelta ? undefined : onAcabar}
      onClick={onAbrir}
      // Solo la tarjeta: Enter sobre «Archivar» no abre además el editor.
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onAbrir(); } }}
      className="tk-carta"
      style={{ ...(rellena ? { "--c": color, "--t": tintaSobre(color) } : null), ...(suelta ? null : { viewTransitionName: nombreDeTransicion(tarea.id) }) }}
    >
      <p className="tk-carta-titulo">{tarea.titulo}</p>
      {(etiqueta || hecha || pie || tarea.nota || vieja || personas.length > 0) && (
        <div className="tk-carta-pie">
          {etiqueta && <span className="tk-carta-etiqueta">{!rellena && <i className="tk-punto" style={{ background: color }} />}{etiqueta.nombre}</span>}
          {hecha && <span className="tk-carta-dato"><Ico n="check" s={12} />{fechaCorta(tarea.terminada)}</span>}
          {pie && <span className="tk-carta-dato">{pie}</span>}
          {tarea.nota && <span className="tk-carta-dato" title="Tiene nota"><Ico n="nota" s={13} /></span>}
          {vieja && <span className="tk-carta-dato" title="Nadie la ha tocado desde entonces"><Ico n="reloj" s={12} />{hace(tarea.actualizado || tarea.creado)}</span>}
          <span style={{ flex: 1 }} />
          {personas.length > 0 && (
            <span className="tk-avatares" aria-label={RESPONSABLES.find((r) => r.id === tarea.quien)?.nombre}>
              {personas.map((p) => <Avatar key={p.id} persona={p} claro={rellena} />)}
            </span>
          )}
        </div>
      )}

      {suelta ? (
        <div className="tk-carta-botones">
          <button type="button" className="tk-subir" onClick={accion(onSubir)}><Ico n="subir" s={14} /> Al tablero</button>
          <span style={{ flex: 1 }} />
          <button type="button" className="tk-accion" aria-label="Archivar" title="Archivar" onClick={accion(onArchivar)}><Ico n="archivo" s={15} /></button>
          <button type="button" className="tk-accion" aria-label="Borrar" title="Borrar" onClick={accion(onBorrar)}><Ico n="papelera" s={15} /></button>
        </div>
      ) : (
        <div className="tk-acciones">
          <button type="button" className="tk-accion" aria-label={hecha ? "Reabrir" : "Terminar"} title={hecha ? "Reabrir" : "Terminar"} onClick={accion(onTerminar)}><Ico n={hecha ? "devolver" : "check"} s={15} /></button>
          <button type="button" className="tk-accion" aria-label="Archivar" title="Archivar" onClick={accion(onArchivar)}><Ico n="archivo" s={15} /></button>
          <button type="button" className="tk-accion" aria-label="Borrar" title="Borrar" onClick={accion(onBorrar)}><Ico n="papelera" s={15} /></button>
        </div>
      )}
    </article>
  );
}

// Un montón de las de Claude: la de arriba se lee y las de debajo asoman. Al pasar
// el ratón se abren en abanico; al tocarlo, se entra.
function Monton({ monton, onAbrir }) {
  const { etiqueta, tareas } = monton;
  const color = etiqueta?.color;
  return (
    <button
      type="button" className="tk-monton" onClick={onAbrir} data-rellena={color ? true : undefined}
      style={color ? { "--c": color, "--t": tintaSobre(color) } : undefined}
      aria-label={`${etiqueta?.nombre || "Sin etiqueta"}: ${tareas.length} tareas de Claude`}
    >
      {tareas.length > 2 && <span className="tk-monton-capa" data-n="3" />}
      {tareas.length > 1 && <span className="tk-monton-capa" data-n="2" />}
      <span className="tk-monton-cara">
        <span className="tk-monton-cabeza">
          <span className="tk-monton-nombre">{etiqueta?.nombre || "Sin etiqueta"}</span>
          <span className="tk-monton-cuenta">{tareas.length}</span>
        </span>
        <span className="tk-monton-titulo">{tareas[0].titulo}</span>
      </span>
    </button>
  );
}

/** Escribir una tarea nueva en su lista: Enter la crea y deja escribir la siguiente. */
function Anadir({ onCrear, onCerrar }) {
  const [titulo, setTitulo] = useState("");
  // Un ref y no un estado: dos Enter seguidos llegan antes de que se vuelva a pintar,
  // y con el estado se creaba la tarea dos veces.
  const ocupado = useRef(false);
  const caja = useRef(null);
  async function enviar(e) {
    e?.preventDefault();
    if (!titulo.trim() || ocupado.current) return;
    ocupado.current = true;
    if (await onCrear(titulo)) setTitulo("");
    ocupado.current = false;
    caja.current?.focus();
  }
  return (
    <form className="tk-nueva" onSubmit={enviar}>
      <textarea
        ref={caja} autoFocus rows={2} value={titulo} maxLength={MAX_TITULO} aria-label="Tarea nueva" placeholder="Qué hay que hacer"
        onChange={(e) => setTitulo(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCerrar();
          if (e.key === "Enter" && !e.shiftKey) enviar(e);
        }}
      />
      <div className="tk-nueva-pie">
        <button type="submit" className="tk-btn">Añadir</button>
        <button type="button" className="tk-icono" onClick={onCerrar} aria-label="Cerrar"><Ico n="cerrar" s={16} /></button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------- repasar, como fichas
// Una tarea cada vez, a pantalla: se lee entera (con su nota) y se decide de un gesto.
// Izquierda, arriba y derecha; con el ratón o el dedo se arrastra, y también hay tres
// botones y las flechas. «Atrás» (o Retroceso) deshace la última. La lista se fija al
// abrir: decidir no la reordena.
const UMBRAL = 110;
const LADOS = ["izquierda", "arriba", "derecha"];
const SALIDA = { izquierda: [-1, 0], derecha: [1, 0], arriba: [0, -1] };
const FLECHA = { izquierda: "←", arriba: "↑", derecha: "→" };
const ladoDe = ({ x, y }) => (x > UMBRAL ? "derecha" : x < -UMBRAL ? "izquierda" : y < -UMBRAL && -y > Math.abs(x) ? "arriba" : null);
const entre01 = (v) => Math.max(0, Math.min(1, v));

function Repaso({ titulo, tareas, acciones, etiquetaDe, onCerrar }) {
  const [lista] = useState(tareas);
  const [i, setI] = useState(0);
  const [hechas, setHechas] = useState([]); // [{ lado, deshacer }]
  const [tiron, setTiron] = useState(null); // { x, y } mientras se arrastra
  const [saliendo, setSaliendo] = useState(null);
  const inicio = useRef(null);
  const actual = lista[i];

  const decidir = useCallback((lado) => {
    if (!actual || saliendo) return;
    setSaliendo(lado);
    setTimeout(() => {
      const deshacer = acciones[lado].hacer(actual);
      setHechas((h) => [...h, { lado, deshacer }]);
      setI((n) => n + 1);
      setSaliendo(null);
      setTiron(null);
    }, 230);
  }, [actual, saliendo, acciones]);

  const atras = useCallback(() => {
    if (saliendo || !hechas.length) return;
    hechas.at(-1).deshacer?.();
    setHechas((h) => h.slice(0, -1));
    setI((n) => n - 1);
  }, [saliendo, hechas]);

  useEffect(() => {
    function alTeclear(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const lado = { ArrowLeft: "izquierda", ArrowRight: "derecha", ArrowUp: "arriba" }[e.key];
      if (lado) { e.preventDefault(); decidir(lado); }
      else if (e.key === "Backspace" || e.key.toLowerCase() === "z") { e.preventDefault(); atras(); }
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [decidir, atras]);

  const alBajar = (e) => {
    if (saliendo || e.button > 0) return;
    inicio.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTiron({ x: 0, y: 0 });
  };
  const alMover = (e) => inicio.current && setTiron({ x: e.clientX - inicio.current.x, y: e.clientY - inicio.current.y });
  const alSoltar = () => {
    if (!inicio.current) return;
    inicio.current = null;
    const lado = tiron && ladoDe(tiron);
    if (lado) decidir(lado);
    else setTiron(null);
  };

  // Dónde va la de arriba y cuánto se acerca a cada lado (los sellos y los botones se encienden).
  let x = tiron?.x ?? 0;
  let y = tiron?.y ?? 0;
  if (saliendo) {
    const [dx, dy] = SALIDA[saliendo];
    if (dx) x = dx * 720;
    if (dy) y = -720;
  }
  const cerca = {
    derecha: entre01(x / UMBRAL),
    izquierda: entre01(-x / UMBRAL),
    arriba: -y > Math.abs(x) ? entre01(-y / UMBRAL) : 0,
  };
  const cuenta = LADOS.map((l) => ({ l, n: hechas.filter((h) => h.lado === l).length })).filter((c) => c.n);

  return (
    <Ventana
      ancho={480} onCerrar={onCerrar}
      titulo={<><Ico n="fichas" s={18} /> {titulo}</>}
      pista={actual ? `${i + 1} de ${lista.length}` : `${lista.length} repasadas`}
    >
      <div className="tk-progreso"><i style={{ width: `${(i / Math.max(1, lista.length)) * 100}%` }} /></div>

      <div className="tk-mazo">
        {!actual && (
          <div className="tk-mazo-fin">
            <Ico n="check" s={28} />
            <strong>Repaso hecho</strong>
            <span>{cuenta.length ? cuenta.map((c) => `${c.n} ${acciones[c.l].resumen}`).join(" · ") : "Nada que repasar"}</span>
          </div>
        )}
        {lista.slice(i, i + 3).map((t, d) => ({ t, d })).reverse().map(({ t, d }) => {
          const arriba = d === 0;
          const etiqueta = etiquetaDe(t.etiqueta);
          const estilo = arriba
            ? { transform: `translate(${x}px, ${y}px) rotate(${x * 0.06}deg)`, transition: tiron && !saliendo ? "none" : undefined, opacity: saliendo ? 0 : 1 }
            : { transform: `translateY(${d * 14}px) scale(${1 - d * 0.05})`, opacity: 1 - d * 0.3 };
          return (
            <article
              key={t.id} className="tk-ficha" data-arriba={arriba || undefined} aria-hidden={!arriba || undefined}
              style={{ ...estilo, "--c": etiqueta?.color || "var(--tenue)" }}
              onPointerDown={arriba ? alBajar : undefined} onPointerMove={arriba ? alMover : undefined}
              onPointerUp={arriba ? alSoltar : undefined} onPointerCancel={arriba ? alSoltar : undefined}
            >
              <div className="tk-ficha-cabeza">
                <span className="tk-ficha-etiqueta"><i className="tk-punto" />{etiqueta?.nombre || "Sin etiqueta"}</span>
                <span style={{ flex: 1 }} />
                <span className="tk-avatares">{personasDe(t.quien).map((p) => <Avatar key={p.id} persona={p} />)}</span>
              </div>
              <h3 className="tk-ficha-titulo">{t.titulo}</h3>
              <p className="tk-ficha-nota" data-vacia={!t.nota || undefined}>{t.nota || "Sin nota"}</p>
              <div className="tk-ficha-pie">
                {nombreDeColumna(t.columna)} · creada {hace(t.creado)}
                {t.actualizado && hace(t.actualizado) !== hace(t.creado) ? ` · tocada ${hace(t.actualizado)}` : ""}
              </div>
              {arriba && LADOS.map((l) => (
                <span key={l} className="tk-sello" data-lado={l} data-tono={acciones[l].tono} style={{ opacity: saliendo === l ? 1 : cerca[l] }}>
                  {acciones[l].nombre}
                </span>
              ))}
            </article>
          );
        })}
      </div>

      <div className="tk-decidir">
        {LADOS.map((l) => (
          <button
            key={l} type="button" className="tk-decision" data-tono={acciones[l].tono} disabled={!actual}
            data-cerca={cerca[l] > 0.5 || saliendo === l || undefined} onClick={() => decidir(l)}
          >
            <Ico n={acciones[l].icono} s={20} />
            <span>{acciones[l].nombre}</span>
            <kbd className="tk-tecla">{FLECHA[l]}</kbd>
          </button>
        ))}
      </div>
      <div className="tk-ventana-pie" style={{ marginTop: 12 }}>
        <button type="button" className="tk-btn tk-btn-suave" onClick={atras} disabled={!hechas.length}><Ico n="devolver" s={15} /> Atrás</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="tk-btn" onClick={onCerrar}>{actual ? "Seguir luego" : "Cerrar"}</button>
      </div>
    </Ventana>
  );
}

function EditorTarea({ tarea, etiquetas, onGuardar, onBorrar, onArchivar, onSubir, onCerrar }) {
  const inicial = {
    titulo: tarea.titulo || "",
    nota: tarea.nota || "",
    // Una etiqueta que ya no existe se edita como «sin etiqueta».
    etiqueta: etiquetas.some((e) => e.id === tarea.etiqueta) ? tarea.etiqueta : null,
    quien: tarea.quien ?? null,
    columna: tarea.columna,
  };
  const [f, setF] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const cambiado = JSON.stringify(f) !== JSON.stringify(inicial);
  const deClaude = esDeClaude(tarea) && !tarea.archivada;
  const autor = PERSONAS.find((p) => p.id === tarea.autor)?.nombre || (tarea.autor ? tarea.autor : "Claude");

  async function enviar(e) {
    e?.preventDefault();
    if (!cambiado) return onCerrar();
    if (!f.titulo.trim()) return setError("Escribe qué hay que hacer");
    setOcupado(true);
    setError(null);
    try {
      await onGuardar(f);
    } catch (err) {
      setError(String(err?.message || err));
      setOcupado(false);
    }
  }

  return (
    // Cerrar guarda (Escape, la X o tocar fuera): perder lo escrito por cerrar no compensa,
    // y un botón más que pulsar tampoco.
    <Ventana titulo="Tarea" pista={`Creada el ${fechaCorta(tarea.creado)} por ${autor}${tarea.terminada ? ` · terminada el ${fechaCorta(tarea.terminada)}` : ""} · se guarda al cerrar`} onCerrar={() => (ocupado ? null : enviar())}>
      <form onSubmit={enviar} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) enviar(e); }}>
        <textarea
          className="tk-campo tk-campo-titulo" rows={2} value={f.titulo} maxLength={MAX_TITULO} aria-label="Qué hay que hacer"
          onChange={(e) => set("titulo", e.target.value.replace(/\n/g, " "))}
        />

        <span className="tk-rotulo">Etiqueta</span>
        <Opciones
          valor={f.etiqueta} onCambio={(v) => set("etiqueta", v)}
          opciones={[
            ...etiquetas.map((e) => ({ id: e.id, color: e.color, contenido: <><i className="tk-punto" style={{ background: f.etiqueta === e.id ? "currentColor" : e.color }} />{e.nombre}</> })),
            { id: null, nombre: "Ninguna" },
          ]}
        />

        <span className="tk-rotulo">Quién</span>
        <Opciones
          valor={f.quien} onCambio={(v) => set("quien", v)}
          opciones={[
            ...RESPONSABLES.map((r) => ({ id: r.id, contenido: <><span className="tk-avatares">{personasDe(r.id).map((p) => <Avatar key={p.id} persona={p} tam={18} />)}</span>{r.nombre}</> })),
            { id: null, nombre: "Sin decidir" },
          ]}
        />

        <span className="tk-rotulo">Lista</span>
        <Opciones valor={f.columna} onCambio={(v) => set("columna", v)} opciones={COLUMNAS} />

        <span className="tk-rotulo">Nota</span>
        <textarea
          className="tk-campo" rows={4} value={f.nota} maxLength={MAX_NOTA} aria-label="Nota"
          onChange={(e) => set("nota", e.target.value)} placeholder="Lo que haga falta saber"
        />

        {error && <div className="tk-error" style={{ margin: "12px 0 0" }}>{error}</div>}

        <div className="tk-ventana-pie">
          <button type="button" className="tk-btn tk-btn-suave tk-peligro" onClick={() => onBorrar(tarea)}><Ico n="papelera" s={15} /> Borrar</button>
          {!tarea.archivada && <button type="button" className="tk-btn tk-btn-suave" onClick={() => onArchivar(tarea)}><Ico n="archivo" s={15} /> Archivar</button>}
          <span style={{ flex: 1 }} />
          {/* Con el dedo no se arrastra: una de las de Claude se sube al tablero desde aquí. */}
          {deClaude && !cambiado
            ? <button type="button" className="tk-btn" onClick={() => onSubir(tarea)}><Ico n="subir" s={15} /> Al tablero</button>
            : <button type="submit" className="tk-btn" disabled={ocupado || !cambiado} aria-busy={ocupado || undefined}>Guardar</button>}
        </div>
      </form>
    </Ventana>
  );
}

// Lo archivado: fuera de la vista, sin borrar. Desde aquí vuelve a donde estaba o se borra del todo.
function Archivo({ tareas, etiquetaDe, onDevolver, onBorrar, onCerrar }) {
  return (
    <Ventana titulo="Archivo" pista="Lo archivado sale del tablero sin borrarse." onCerrar={onCerrar} ancho={520}>
      {!tareas.length && <p className="tk-vacia" style={{ padding: "26px 0" }}>Nada archivado todavía</p>}
      <div className="tk-filas">
        {tareas.map((t) => {
          const e = etiquetaDe(t.etiqueta);
          return (
            <div key={t.id} className="tk-fila">
              <i className="tk-punto" title={e?.nombre} style={{ background: e?.color || "var(--tenue)" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="tk-fila-titulo">{t.titulo}</div>
                <div className="tk-fila-dato">{nombreDeColumna(t.columna)} · archivada el {fechaCorta(t.archivada)}</div>
              </div>
              <button type="button" className="tk-btn tk-btn-suave" onClick={() => onDevolver(t)}><Ico n="devolver" s={15} /> Devolver</button>
              <button type="button" className="tk-icono tk-peligro" onClick={() => onBorrar(t)} aria-label={`Borrar «${t.titulo}»`} title="Borrar"><Ico n="papelera" s={16} /></button>
            </div>
          );
        })}
      </div>
    </Ventana>
  );
}

function EditorEtiquetas({ etiquetas, tareas, onGuardar, onCerrar }) {
  const [lista, setLista] = useState(etiquetas);
  const [paleta, setPaleta] = useState(null); // la que tiene los colores abiertos
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const cambiado = JSON.stringify(lista) !== JSON.stringify(etiquetas);
  const usos = (id) => tareas.filter((t) => t.etiqueta === id).length;
  const cambiar = (id, k, v) => setLista((l) => l.map((e) => (e.id === id ? { ...e, [k]: v } : e)));

  function nueva() {
    const color = COLORES_ETIQUETA.find((c) => !lista.some((e) => e.color === c)) || COLORES_ETIQUETA[0];
    const id = idDeEtiqueta(`nueva-${lista.length + 1}`, [...lista, ...etiquetas]);
    setLista((l) => [...l, { id, nombre: "", color }]);
    setPaleta(id);
  }

  async function quitar(e) {
    const n = usos(e.id);
    if (n) {
      const si = await confirmar({
        titulo: `Quitar «${e.nombre || "esta etiqueta"}»`,
        texto: `${n === 1 ? "Una tarea la lleva y se quedará" : `${n} tareas la llevan y se quedarán`} sin etiqueta.`,
        si: "Quitar", peligro: true, accent: TINTA,
      });
      if (!si) return;
    }
    setLista((l) => l.filter((x) => x.id !== e.id));
  }

  async function enviar(ev) {
    ev.preventDefault();
    setOcupado(true);
    setError(null);
    try {
      // Las nuevas toman el identificador de su nombre, que se lee mejor en la base.
      const usados = lista.filter((e) => etiquetas.some((x) => x.id === e.id));
      const final = lista.map((e) => {
        if (etiquetas.some((x) => x.id === e.id)) return e;
        const id = idDeEtiqueta(e.nombre, usados);
        usados.push({ id });
        return { ...e, id };
      });
      await onGuardar(final);
    } catch (err) {
      setError(String(err?.message || err));
      setOcupado(false);
    }
  }

  return (
    <Ventana titulo="Etiquetas" pista="El color dice de qué va cada tarea. Quitar una no borra ninguna tarea." cambiado={cambiado} onCerrar={onCerrar} ancho={460}>
      <form onSubmit={enviar}>
        <div className="tk-filas">
          {lista.map((e) => (
            <div key={e.id}>
              <div className="tk-fila">
                <button
                  type="button" className="tk-muestra" aria-label={`Color de ${e.nombre || "la etiqueta"}`} aria-expanded={paleta === e.id}
                  onClick={() => setPaleta(paleta === e.id ? null : e.id)} style={{ background: e.color }}
                />
                <input
                  className="tk-campo" value={e.nombre} maxLength={MAX_NOMBRE_ETIQUETA} placeholder="Nombre" aria-label="Nombre de la etiqueta"
                  autoFocus={!e.nombre} onChange={(ev) => cambiar(e.id, "nombre", ev.target.value)} style={{ margin: 0 }}
                />
                <span className="tk-cuenta" title="Tareas con esta etiqueta">{usos(e.id) || ""}</span>
                <button type="button" className="tk-icono tk-peligro" onClick={() => quitar(e)} aria-label={`Quitar ${e.nombre}`}><Ico n="papelera" s={16} /></button>
              </div>
              {paleta === e.id && (
                <div className="tk-paleta">
                  {COLORES_ETIQUETA.map((c) => (
                    <button key={c} type="button" aria-label={c} aria-pressed={e.color === c} onClick={() => { cambiar(e.id, "color", c); setPaleta(null); }} style={{ background: c, color: c }} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        {lista.length < MAX_ETIQUETAS && (
          <button type="button" className="tk-btn tk-btn-suave" style={{ marginTop: 10 }} onClick={nueva}><Ico n="mas" s={15} /> Nueva etiqueta</button>
        )}
        {error && <div className="tk-error" style={{ margin: "12px 0 0" }}>{error}</div>}
        <div className="tk-ventana-pie">
          <span style={{ flex: 1 }} />
          <button type="button" className="tk-btn tk-btn-suave" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="tk-btn" disabled={ocupado || !cambiado} aria-busy={ocupado || undefined}>Guardar</button>
        </div>
      </form>
    </Ventana>
  );
}

