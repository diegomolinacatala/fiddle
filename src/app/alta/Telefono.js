"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { banderaUrl, filtrarPaises, paisDe, separarPrefijo } from "@/lib/prefijos";

// El teléfono del alta con su prefijo delante, como en cualquier formulario: la
// bandera y «+34» abren la lista de países (con buscador: nombre o prefijo), y si se
// escribe o se pega el número entero («+52 55…») el país cambia solo.

const ALTO_OPCION = 44;

export default function Telefono({ pais, numero, onPais, onNumero, error, ayudaId }) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");
  const [activo, setActivo] = useState(0);
  const caja = useRef(null);
  const boton = useRef(null);
  const buscador = useRef(null);
  const lista = useRef(null);
  const numeroRef = useRef(null);

  const elegido = paisDe(pais);
  const opciones = useMemo(() => filtrarPaises(busca), [busca]);

  function abrir(conTexto = "") {
    setBusca(conTexto);
    setAbierto(true);
  }

  function cerrar(volverAlBoton = true) {
    setAbierto(false);
    if (volverAlBoton) boton.current?.focus();
  }

  function elegir(p) {
    onPais(p.iso);
    setAbierto(false);
    // Elegido el país, lo siguiente es escribir el número.
    // Tras quitar la lista (que tenía el foco); un rAF no corre con la pestaña oculta.
    setTimeout(() => numeroRef.current?.focus(), 0);
  }

  // Al abrir: el buscador con el foco y el país elegido a la vista.
  useEffect(() => {
    if (!abierto) return;
    buscador.current?.focus();
    const i = busca ? 0 : Math.max(0, opciones.findIndex((p) => p.iso === elegido.iso));
    setActivo(i);
    if (lista.current) lista.current.scrollTop = Math.max(0, i * ALTO_OPCION - ALTO_OPCION * 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  // Lo que se busca cambia la lista: arriba del todo, el primero marcado.
  useEffect(() => {
    if (!abierto || !busca) return;
    setActivo(0);
    if (lista.current) lista.current.scrollTop = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  // Tocar fuera la cierra.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto]);

  function mover(a) {
    const i = Math.max(0, Math.min(opciones.length - 1, a));
    setActivo(i);
    const el = lista.current?.children[i];
    el?.scrollIntoView?.({ block: "nearest" });
  }

  function teclaBuscador(e) {
    if (e.key === "ArrowDown") { e.preventDefault(); mover(activo + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); mover(activo - 1); }
    else if (e.key === "PageDown") { e.preventDefault(); mover(activo + 8); }
    else if (e.key === "PageUp") { e.preventDefault(); mover(activo - 8); }
    else if (e.key === "Enter") { e.preventDefault(); if (opciones[activo]) elegir(opciones[activo]); }
    else if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    else if (e.key === "Tab") setAbierto(false);
  }

  // Con el foco en la bandera, escribir ya busca: «5» «2» lleva a México.
  function teclaBoton(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); abrir(); }
    else if (e.key.length === 1 && /[\p{L}\d+]/u.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      abrir(e.key);
    }
  }

  function cambiaNumero(e) {
    const v = e.target.value;
    const s = separarPrefijo(v, { esperar: true });
    if (s) {
      onPais(s.iso);
      onNumero(s.nacional);
    } else {
      onNumero(v);
    }
  }

  const idLista = "telefono-paises";
  const idActivo = opciones[activo] ? `telefono-pais-${opciones[activo].iso}` : undefined;

  return (
    <div className="alta-tel" ref={caja}>
      <div className={`alta-tel-fila${error ? " invalido" : ""}`}>
        <button
          ref={boton}
          type="button"
          className="alta-tel-pais"
          onClick={() => (abierto ? cerrar(false) : abrir())}
          onKeyDown={teclaBoton}
          aria-haspopup="listbox"
          aria-expanded={abierto}
          aria-label={`Prefijo: ${elegido.nombre}, +${elegido.prefijo}. Cambiar`}
          data-clic="Alta: prefijo"
        >
          <img className="alta-tel-bandera" src={banderaUrl(elegido.iso)} alt="" width={20} height={20} />
          <span className="alta-tel-prefijo">+{elegido.prefijo}</span>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <input
          ref={numeroRef}
          id="telefono"
          type="tel"
          inputMode="tel"
          value={numero}
          onChange={cambiaNumero}
          autoComplete="tel"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "telefono-error" : ayudaId}
        />
      </div>

      {abierto && (
        <div className="alta-tel-panel">
          <input
            ref={buscador}
            type="text"
            className="alta-tel-busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={teclaBuscador}
            placeholder="País o prefijo (34, 52…)"
            aria-label="Buscar país o prefijo"
            role="combobox"
            aria-expanded="true"
            aria-controls={idLista}
            aria-activedescendant={idActivo}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
          <ul ref={lista} id={idLista} role="listbox" className="alta-tel-lista" aria-label="Países">
            {opciones.length === 0 && <li className="alta-tel-nada">Ningún país con eso</li>}
            {opciones.map((p, i) => (
              <li
                key={p.iso}
                id={`telefono-pais-${p.iso}`}
                role="option"
                aria-selected={p.iso === elegido.iso}
                className={`alta-tel-opcion${i === activo ? " activa" : ""}`}
                onPointerMove={() => activo !== i && setActivo(i)}
                onClick={() => elegir(p)}
              >
                <img className="alta-tel-bandera" src={banderaUrl(p.iso)} alt="" width={20} height={20} loading="lazy" decoding="async" />
                <span className="alta-tel-nombre">{p.nombre}</span>
                <span className="alta-tel-codigo">+{p.prefijo}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
