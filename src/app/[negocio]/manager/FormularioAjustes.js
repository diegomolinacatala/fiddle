"use client";

import { useEffect, useId, useRef, useState } from "react";
import Icono from "@/app/Icono";
import Info from "@/app/Info";
import { FilaInterruptor } from "@/app/Interruptor";
import { MARCAS } from "@/lib/negocios";
import { comoDataUri } from "@/lib/apple/dibujo";
import { vistaMarca, ROTULO } from "@/app/admin/vistas";
import { C, campo, etiqueta, botonPequeno } from "@/app/ui";
import { Apartado, Segmentos, ayuda, opcion, paso } from "./EditorTarjeta";
import { CIFRAS, acotar, avisoDeAjuste, cabe, cambiarPieza, conDecimales, gruposDeAjustes, leerCifra, limites, piezaNueva, sePuedeAnadir, sePuedeQuitar, textoDeCifra } from "./programa";

// ============================================================================
// EL FORMULARIO DE UN TIPO DE TARJETA
// ----------------------------------------------------------------------------
// Sale entero de `tipo.ajustes` (lib/tipos/contrato.js): aquí no hay ningún tipo escrito. Un
// tipo nuevo trae sus ajustes y se edita sin tocar este fichero; una CLASE de ajuste nueva es
// un `case` en `Control`.
//
// El dinero se escribe en euros y se guarda en céntimos. Lo que el tipo vaya a cambiar al
// guardar (un nombre vacío, un importe que no cabe) se dice debajo antes de guardarlo.
//
// `config`  lo que se está escribiendo, tal cual
// `limpia`  la misma, ya normalizada por el tipo: lo que se guardaría
// ============================================================================

export default function FormularioAjustes({ ajustes, config, limpia, onChange, accent, tema }) {
  return gruposDeAjustes(ajustes, limpia).map((g, i) => (
    <Apartado key={g.grupo || i} titulo={g.grupo} sinRaya={i === 0}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
        {g.ajustes.map((a) => (
          <Ajuste key={a.clave} ajuste={a} valor={config[a.clave]} aviso={avisoDeAjuste(a, config[a.clave], limpia[a.clave])}
            onChange={(v) => onChange(a.clave, v)} accent={accent} tema={tema} />
        ))}
      </div>
    </Apartado>
  ));
}

/** Un ajuste con su nombre, su (?) y su aviso. */
function Ajuste({ ajuste: a, valor, aviso = null, onChange, accent, tema }) {
  const id = useId();
  if (a.tipo === "interruptor") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <FilaInterruptor on={valor === true} onClick={() => onChange(valor !== true)} accent={accent} titulo={a.titulo} style={{ flex: 1, minWidth: 0 }} />
        {a.ayuda && <Info etiqueta={`Qué es «${a.titulo}»`}>{a.ayuda}</Info>}
      </div>
    );
  }
  // Un título de verdad para lo que es UN campo; para una lista o unos botones, solo texto.
  const Titulo = ["lista", "opciones", "marca"].includes(a.tipo) ? "div" : "label";
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <Titulo {...(Titulo === "label" ? { htmlFor: id } : { id })} style={{ ...etiqueta, margin: 0 }}>{a.titulo}</Titulo>
        {a.ayuda && <Info etiqueta={`Qué es «${a.titulo}»`}>{a.ayuda}</Info>}
      </div>
      <Control ajuste={a} id={id} valor={valor} onChange={onChange} accent={accent} tema={tema} />
      {aviso && <p role="status" style={{ ...ayuda, color: C.ojoTexto }}>{aviso}</p>}
    </div>
  );
}

function Control({ ajuste: a, id, valor, onChange, accent, tema }) {
  switch (a.tipo) {
    case "euros":
    case "numero":
    case "porcentaje":
      return <Cifra ajuste={a} id={id} valor={valor} onChange={onChange} />;
    case "opciones":
      return a.opciones.length <= 3
        ? <Segmentos valor={valor} opciones={a.opciones.map((o) => [o.valor, o.titulo])} onChange={onChange} />
        : (
          <select aria-labelledby={id} value={valor} onChange={(e) => onChange(a.opciones.find((o) => String(o.valor) === e.target.value).valor)} style={campo}>
            {a.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.titulo}</option>)}
          </select>
        );
    case "marca":
      return <ElegirMarca id={id} valor={valor} onChange={onChange} tema={tema} />;
    case "lista":
      return <Lista ajuste={a} valor={valor || []} onChange={onChange} accent={accent} tema={tema} />;
    default:
      return <input id={id} value={valor ?? ""} maxLength={a.max} onChange={(e) => onChange(e.target.value)} style={campo} />;
  }
}

/**
 * Una cifra (un número, un tanto por ciento o un importe). Se escribe con libertad y solo pasa a la
 * config lo que cabe entre el mínimo y el máximo: acotando en cada tecla, con un mínimo de 10 no
 * había forma de escribir «750». Al salir de la casilla se queda en lo más cerca que valga.
 */
function Cifra({ ajuste: a, id, valor, onChange, etiqueta: nombre = null }) {
  const esDinero = a.tipo === "euros";
  const enTexto = (n) => textoDeCifra(n, a);
  const [texto, setTexto] = useState(() => enTexto(valor));
  const puesto = useRef(valor); // lo último que salió de aquí: lo que cambie por fuera («Deshacer todo») se vuelve a leer
  useEffect(() => {
    if (valor !== puesto.current) { puesto.current = valor; setTexto(enTexto(valor)); }
    // `enTexto` solo depende de la clase de ajuste, que no cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  const poner = (n) => { puesto.current = n; if (n !== valor) onChange(n); };
  function escribir(t) {
    setTexto(t);
    const n = leerCifra(t, a);
    if (cabe(n, a)) poner(n);
  }
  function salir() {
    const n = leerCifra(texto, a);
    const vale = n === null ? valor : acotar(n, a);
    setTexto(enTexto(vale));
    poner(vale);
  }
  const mover = (signo) => { const n = acotar(valor + signo * (a.paso || 1), a); setTexto(enTexto(n)); poner(n); };

  const mal = !cabe(leerCifra(texto, a), a);
  const sufijo = esDinero ? "€" : a.tipo === "porcentaje" ? "%" : a.sufijo;
  const cual = nombre || a.titulo;
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        {!esDinero && <button type="button" onClick={() => mover(-1)} disabled={valor <= (a.min ?? 0)} style={{ ...paso, color: C.texto }} aria-label={`${cual}: menos`}>−</button>}
        <input id={id} aria-label={id ? undefined : cual} value={texto} inputMode={conDecimales(a) ? "decimal" : "numeric"} autoComplete="off" aria-invalid={mal || undefined}
          onChange={(e) => escribir(e.target.value)} onBlur={salir} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          style={{ ...campo, width: esDinero ? 104 : 74, textAlign: esDinero ? "right" : "center", padding: "8px 8px", ...(mal ? { borderColor: C.mal } : null) }} />
        {!esDinero && <button type="button" onClick={() => mover(1)} disabled={valor >= (a.max ?? Infinity)} style={{ ...paso, color: C.texto }} aria-label={`${cual}: más`}>+</button>}
        {sufijo && <span style={{ fontSize: 14, color: C.suave }}>{sufijo}</span>}
      </div>
      {mal && <p role="status" style={{ ...ayuda, color: C.mal }}>{limites(a)}</p>}
    </div>
  );
}

/** Una lista: una fila por pieza si solo tiene un campo (los importes), una tarjeta si tiene varios. */
function Lista({ ajuste: a, valor: lista, onChange, accent, tema }) {
  const caja = useRef(null);
  const [nueva, setNueva] = useState(0); // cuántas se han añadido: al sumar una, a escribir en ella
  useEffect(() => {
    if (nueva) [...caja.current.querySelectorAll(":scope > [data-pieza]")].at(-1)?.querySelector("input")?.focus();
  }, [nueva]);

  const quitar = (i) => onChange(lista.filter((_, j) => j !== i));
  const poner = (i) => (clave, v) => onChange(cambiarPieza(lista, i, clave, v));
  const nombre = a.uno || "elemento";
  const botonQuitar = (i) => (
    <button type="button" onClick={() => quitar(i)} disabled={!sePuedeQuitar(a, lista)} aria-label={`Quitar ${nombre} ${i + 1}`}
      title={sePuedeQuitar(a, lista) ? "Quitar" : `Como poco, ${a.min}`} style={{ ...quitarPieza, opacity: sePuedeQuitar(a, lista) ? 1 : 0.35, cursor: sePuedeQuitar(a, lista) ? "pointer" : "default" }}>
      <Icono nombre="cerrar" tam={14} />
    </button>
  );
  const unCampo = a.campos.length === 1 ? a.campos[0] : null;

  return (
    <div ref={caja} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
      {lista.map((p, i) => (unCampo ? (
        <div key={p.id || i} data-pieza style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
          {CIFRAS.includes(unCampo.tipo)
            ? <Cifra ajuste={unCampo} valor={p[unCampo.clave]} onChange={(v) => poner(i)(unCampo.clave, v)} etiqueta={`${unCampo.titulo} ${i + 1}`} />
            : <div style={{ flex: 1, minWidth: 0 }}><Ajuste ajuste={{ ...unCampo, titulo: `${unCampo.titulo} ${i + 1}` }} valor={p[unCampo.clave]} onChange={(v) => poner(i)(unCampo.clave, v)} accent={accent} tema={tema} /></div>}
          {botonQuitar(i)}
        </div>
      ) : (
        <div key={p.id || i} data-pieza style={pieza}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
            <strong style={{ fontSize: 13, fontWeight: 650 }}>{nombre[0].toUpperCase()}{nombre.slice(1)} {i + 1}</strong>
            {botonQuitar(i)}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))", gap: 12 }}>
            {a.campos.map((c) => (
              <Ajuste key={c.clave} ajuste={c} valor={p[c.clave]} onChange={(v) => poner(i)(c.clave, v)} accent={accent} tema={tema} />
            ))}
          </div>
        </div>
      )))}
      {sePuedeAnadir(a, lista) && (
        <button type="button" onClick={() => { onChange([...lista, piezaNueva(a)]); setNueva((n) => n + 1); }} style={anadir}>
          <Icono nombre="mas" tam={14} /> Añadir {nombre}
        </button>
      )}
    </div>
  );
}

/** Un dibujo de los de todos. Cerrado enseña el puesto; abierto, la rejilla. */
function ElegirMarca({ id, valor, onChange, tema }) {
  const [abierto, setAbierto] = useState(false);
  const nombre = ROTULO[valor] || valor;
  return (
    <div>
      <button type="button" aria-labelledby={id} aria-expanded={abierto} onClick={() => setAbierto((v) => !v)} style={{ ...botonPequeno, display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40 }}>
        <img src={comoDataUri(vistaMarca(tema, valor))} alt="" style={dibujo} /> {nombre}
      </button>
      {abierto && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))", gap: 4, marginTop: 8, maxHeight: 240, overflowY: "auto" }}>
          {MARCAS.filter((m) => m !== "texto").map((m) => (
            <button key={m} type="button" aria-pressed={m === valor} title={ROTULO[m] || m} aria-label={ROTULO[m] || m} onClick={() => { onChange(m); setAbierto(false); }}
              style={{ ...opcion(m === valor), padding: 4, justifyContent: "center", height: 44 }}>
              <img src={comoDataUri(vistaMarca(tema, m))} alt="" style={dibujo} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const dibujo = { height: 28, maxWidth: "100%", objectFit: "contain", display: "block" };
const pieza = { border: `1px solid ${C.borde}`, borderRadius: 12, padding: 12, background: C.panelSuave };
const quitarPieza = { width: 36, height: 36, flexShrink: 0, display: "grid", placeItems: "center", padding: 0, border: `1px solid ${C.borde}`, borderRadius: 8, background: C.panel, color: C.suave };
const anadir = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 42, padding: "8px 12px", borderRadius: 12, cursor: "pointer",
  border: `1.5px dashed ${C.bordeFuerte}`, background: "transparent", color: C.suave, fontSize: 13.5, fontWeight: 600,
};
