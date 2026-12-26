"use client";

import Icono from "@/app/Icono";
import { C, RADIO, legible, panel, tinte } from "@/app/ui";
import { svgMarca, comoDataUri } from "@/lib/apple/dibujo";
import { euros } from "@/lib/tipos/contrato";
import { junto, textoDe } from "./programa";

// ============================================================================
// LAS PIEZAS DE LA CAJA DE LOS TIPOS NUEVOS. Solo pintan lo que les llega: ninguna sabe
// de qué tipo es la tarjeta. Qué pasa al pulsar lo decide CajaPrograma.
// Todo cabe en un móvil de 360 px y se usa con el pulgar: nada que haya que tocar mide
// menos de 44 px, y el teclado es nuestro (el del móvil taparía el botón que dice el resultado).
// ============================================================================

// ------------------------------------------------------------------ cómo está la tarjeta
const SITUACION = { premio: "Premio listo", gastada: "Gastada", caducada: "Caducada" };

/** `breve`: en una pantalla baja, solo la cifra (se ha abierto otra casilla y hace falta el sitio). */
export function Estado({ vista, tema, accent, grande = false, breve = false }) {
  const { piezas, meta, nivel } = vista;
  const chips = [nivel && nivel.nombre !== vista.titular ? nivel.nombre : null, SITUACION[vista.estado]].filter(Boolean);
  return (
    <section aria-label="Cómo está su tarjeta" className={breve ? "caja-breve" : undefined} style={{ background: accent, color: "#fff", borderRadius: 18, padding: "13px 16px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 20 }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 11, fontWeight: 650, letterSpacing: 0.8, textTransform: "uppercase", opacity: 0.85 }}>{vista.etiqueta}</span>
        {chips.map((t) => <span key={t} style={chip}>{t}</span>)}
      </div>
      {/* Con `key`, la cifra da un brinco al cambiar: se ve que ha entrado sin leer nada. */}
      <div key={vista.titular} className="caja-tic" style={{ fontSize: grande ? 46 : 40, fontWeight: 750, lineHeight: 1.12, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", transformOrigin: "left center" }}>
        {vista.titular}{vista.unidad && <span style={{ fontSize: "0.52em", fontWeight: 650, marginLeft: 6, opacity: 0.9, letterSpacing: 0 }}>{vista.unidad}</span>}
      </div>
      {vista.detalle && <div style={{ fontSize: 13.5, opacity: 0.88, marginTop: 1 }}>{vista.detalle}</div>}
      {piezas && <Piezas {...piezas} tema={tema} />}
      {!piezas && vista.progreso !== null && <Barra parte={vista.progreso} marcas={vista.marcas} />}
      {meta && (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, marginTop: 7 }}>
          <span style={{ ...corta, opacity: 0.88 }}>{meta.nombre}</span>
          <span style={{ fontWeight: 650, whiteSpace: "nowrap" }}>{meta.falta}</span>
        </div>
      )}
    </section>
  );
}

function Barra({ parte, marcas }) {
  const pct = (p) => `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(parte * 100)} aria-label="Camino a lo siguiente"
      style={{ position: "relative", height: 8, borderRadius: 4, background: "rgba(255,255,255,.26)", marginTop: 10 }}>
      <div style={{ width: pct(parte), height: "100%", borderRadius: 4, background: "#fff", transition: "width .4s cubic-bezier(.2,.8,.2,1)" }} />
      {marcas?.map((m) => (
        <span key={m.parte} title={m.nombre} aria-hidden="true"
          style={{ position: "absolute", left: pct(m.parte), top: -2, width: 4, height: 12, marginLeft: -4, borderRadius: 2, background: "#fff", opacity: m.hecho ? 1 : 0.55 }} />
      ))}
    </div>
  );
}

function Piezas({ llenas, total, dibujos, nombres, hechas, tema }) {
  const hecha = (i) => (hechas ? hechas.includes(i) : i < llenas);
  const lado = total <= 8 ? 26 : total <= 10 ? 23 : 19;
  // En filas parejas: diez, en una; dieciséis, ocho y ocho. Nunca una suelta abajo.
  const enFila = Math.ceil(total / Math.ceil(total / 12));
  return (
    <div role="img" aria-label={`${llenas} de ${total}`} style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 9, maxWidth: enFila * (lado + 5) }}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} title={nombres?.[i] || undefined}
          style={{ width: lado, height: lado, borderRadius: "50%", display: "grid", placeItems: "center", boxSizing: "border-box",
            border: "1.5px solid rgba(255,255,255,.75)", background: hecha(i) ? (dibujos ? "rgba(255,255,255,.28)" : "#fff") : "transparent" }}>
          {dibujos?.[i] && (
            <img alt="" width={lado - 8} height={lado - 8} style={{ display: "block", opacity: hecha(i) ? 1 : 0.45 }}
              src={comoDataUri(svgMarca({ ...tema, marca: dibujos[i] }, 64, { fondo: null, color: "#ffffff", escala: 0.92 }))} />
          )}
        </span>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ el importe
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "borrar"];

// Con el ratón la tecla no se queda el foco: el Intro del teclado de verdad volvería a pulsarla.
const sinFoco = (e) => e.preventDefault();

// En una pantalla baja las teclas encogen (nunca de 44 px): el botón que dice el resultado tiene
// que verse sin bajar, que con el móvil en una mano no se baja.
const altoTecla = (alto) => `clamp(44px, 7.2svh, ${alto}px)`;

/** Las doce teclas. Sin `coma`, su hueco vacío (el PIN). */
export function Teclas({ onTecla, alto = 52, coma = true, quieto = false }) {
  return (
    <div role="group" aria-label="Teclado" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
      {TECLAS.map((t) => (t === "," && !coma ? <span key={t} /> : (
        <button key={t} type="button" disabled={quieto} onMouseDown={sinFoco} onClick={() => onTecla(t)}
          aria-label={t === "borrar" ? "Borrar" : t === "," ? "Coma" : t} style={{ ...tecla, minHeight: altoTecla(alto) }}>
          {t === "borrar" ? <Icono nombre="retroceso" tam={22} grosor={2.2} /> : t}
        </button>
      )))}
    </div>
  );
}

export function Importe({ entrada, texto, onTecla, onPoner, accent, alto, quieto }) {
  const rapidos = entrada.rapidos || [];
  return (
    <div style={{ ...panel, padding: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, padding: "0 6px 6px" }}>
        <span style={{ fontSize: 13.5, color: C.suave, fontWeight: 550, lineHeight: 1.25 }}>{entrada.etiqueta}</span>
        <output aria-live="polite" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.15, whiteSpace: "nowrap", letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", color: texto ? C.texto : C.tenue }}>
          {texto || "0"} €
        </output>
      </div>
      {rapidos.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {rapidos.map((c) => (
            <button key={c} type="button" disabled={quieto} onMouseDown={sinFoco} onClick={() => onPoner(textoDe(c))} aria-pressed={texto === textoDe(c)}
              style={{ ...rapido, ...(texto === textoDe(c) ? { borderColor: accent, background: tinte(accent, 12), color: legible(accent) } : null) }}>
              {euros(c)}
            </button>
          ))}
        </div>
      )}
      <Teclas onTecla={onTecla} alto={alto} quieto={quieto} />
    </div>
  );
}

// ------------------------------------------------------------------ cuántos
const cifra = { fontSize: 34, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" };
export function Cantidad({ entrada, valor, onPoner, alto, quieto }) {
  const min = entrada.min ?? 1, max = entrada.max ?? 999;
  const boton = (icono, etiqueta, nuevo) => (
    <button type="button" aria-label={etiqueta} disabled={quieto || nuevo < min || nuevo > max} onMouseDown={sinFoco} onClick={() => onPoner(nuevo)}
      style={{ ...tecla, width: 72, minHeight: alto + 6, opacity: nuevo < min || nuevo > max ? 0.35 : 1 }}>
      <Icono nombre={icono} tam={24} grosor={2.4} />
    </button>
  );
  return (
    <div style={{ ...panel, padding: 10, display: "flex", alignItems: "center", gap: 10 }}>
      {boton("menos", "Uno menos", valor - 1)}
      <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
        {/* De uno en uno no se llega de 340 a 0: con un rango grande, el número se escribe. */}
        {max - min > 99
          ? <input type="text" inputMode="numeric" value={valor} aria-label={entrada.etiqueta} disabled={quieto} onFocus={(e) => e.target.select()}
              onChange={(e) => onPoner(Math.min(max, Number(e.target.value.replace(/\D/g, "")) || 0))} style={{ ...cifra, width: "100%", textAlign: "center", border: 0, background: "transparent", color: "inherit", fontFamily: "inherit", padding: 0 }} />
          : <output aria-live="polite" style={{ ...cifra, display: "block" }}>{valor}</output>}
        <span style={{ fontSize: 13, color: C.suave }}>{entrada.etiqueta}</span>
      </div>
      {boton("mas", "Uno más", valor + 1)}
    </div>
  );
}

// ------------------------------------------------------------------ cuál
/** Filas grandes. Tocar una la abre con su botón dentro: el que dice qué va a pasar, bajo el mismo pulgar. */
export function Opciones({ entrada, elegida, onElegir, accent, quieto, children }) {
  return (
    <div role="group" aria-label={entrada.etiqueta} style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 13.5, color: C.suave, fontWeight: 550, padding: "0 4px" }}>{entrada.etiqueta}</div>
      {entrada.opciones.map((o) => {
        const apagada = o.listo === false, abierta = !apagada && o.valor === elegida;
        return (
          <div key={o.valor} style={{ borderRadius: 16, border: `1.5px solid ${abierta ? accent : C.borde}`, background: apagada ? "transparent" : C.panel }}>
            <button type="button" disabled={apagada || quieto} aria-expanded={abierta} onClick={() => onElegir(abierta ? null : o.valor)} style={{ ...opcion, color: apagada ? C.suave : C.texto, cursor: apagada ? "default" : "pointer" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 16, fontWeight: 650, lineHeight: 1.25 }}>{o.titulo}</span>
                {o.detalle && <span style={{ display: "block", fontSize: 13.5, color: C.suave, marginTop: 1 }}>{o.detalle}</span>}
              </span>
              {!apagada && <span style={{ color: legible(accent), display: "inline-flex", transform: abierta ? "rotate(90deg)" : "none", transition: "transform .15s" }}><Icono nombre="adelante" tam={18} grosor={2.2} /></span>}
            </button>
            {abierta && <div style={{ padding: "0 8px 8px" }}>{children}</div>}
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ los botones
/**
 * El botón de una acción: qué es y, debajo, qué va a pasar («Usa 1 € y cobra 11 €») o por qué
 * no se puede. `lleno`: el principal, del color de la tienda.
 */
export function BotonAccion({ titulo, icono, linea, motivo, lleno = false, ocupado = false, quieto = false, flecha = false, alto = 64, onClick, refBoton }) {
  const apagado = motivo !== null, porque = apagado && motivo ? motivo : null;
  return (
    <button ref={refBoton} type="button" disabled={apagado || (quieto && !ocupado)} aria-busy={ocupado || undefined} onClick={ocupado ? undefined : onClick}
      style={{
        ...accion, minHeight: alto, cursor: apagado ? "default" : "pointer", opacity: apagado && !porque ? 0.45 : quieto && !ocupado ? 0.6 : 1,
        ...(porque ? { background: "transparent", color: C.suave, border: `1.5px dashed ${C.bordeFuerte}` }
          : lleno ? { background: "var(--caja-accent)", color: "#fff", border: "1.5px solid transparent" }
          : { background: C.panel, color: "var(--caja-letra)", border: "1.5px solid var(--caja-accent)" }),
      }}>
      {!ocupado && <Icono nombre={icono} tam={20} grosor={2.2} />}
      <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <span style={{ display: "block", fontSize: 16.5, fontWeight: 700, lineHeight: 1.2 }}>{junto(titulo)}</span>
        {(porque || linea) && <span style={{ display: "block", fontSize: 13, fontWeight: 550, lineHeight: 1.25, marginTop: 2, opacity: porque ? 1 : 0.92 }}>{junto(porque || linea)}</span>}
      </span>
      {flecha && <Icono nombre="adelante" tam={18} grosor={2.2} />}
    </button>
  );
}

/** Lo de vez en cuando (recargar, corregir): se lee, pero no compite con lo de cada visita. */
export function BotonPequeno({ icono, titulo, motivo = null, quieto = false, ocupado = false, onClick, ...resto }) {
  return (
    <button type="button" disabled={motivo !== null || (quieto && !ocupado)} aria-busy={ocupado || undefined} onClick={ocupado ? undefined : onClick} {...resto}
      style={{ ...pequeno, cursor: motivo !== null ? "default" : "pointer", color: motivo !== null ? C.suave : C.texto }}>
      {!ocupado && <Icono nombre={icono} tam={16} grosor={2} />}
      <span>{junto(titulo)}{motivo ? <span style={{ display: "block", fontSize: 12, fontWeight: 500 }}>{junto(motivo)}</span> : null}</span>
    </button>
  );
}

// ------------------------------------------------------------------ el detalle, plegado
export function Detalle({ grupos }) {
  const con = (grupos || []).filter((g) => g.filas?.length);
  if (!con.length) return null;
  return (
    <details className="caja-detalle" style={{ marginTop: 14 }}>
      <summary style={plegable}>
        <span style={{ flex: 1 }}>{con.length === 1 ? con[0].titulo : "Su tarjeta"}</span>
        <span className="caja-detalle-flecha" aria-hidden="true"><Icono nombre="adelante" tam={16} /></span>
      </summary>
      {con.map((g) => (
        <div key={g.titulo} style={{ marginTop: 4 }}>
          {con.length > 1 && <div style={{ fontSize: 13, fontWeight: 650, padding: "10px 2px 2px" }}>{g.titulo}</div>}
          {g.filas.map((f, i) => (
            <div key={i} style={{ padding: "8px 2px", borderBottom: `1px solid ${C.borde}`, fontSize: 14 }}>
              <div style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ minWidth: 0, color: f.hecho === false ? C.suave : C.texto }}>{f.titulo}</span>
                {f.valor ? <span style={{ fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{f.valor}</span>
                  : f.hecho ? <Icono nombre="check" tam={16} grosor={2.4} /> : null}
              </div>
              {f.detalle && <div style={{ fontSize: 13, color: C.suave }}>{f.detalle}</div>}
              {typeof f.progreso === "number" && (
                <div style={{ height: 5, borderRadius: 3, background: C.borde, marginTop: 6 }}>
                  <div style={{ height: "100%", borderRadius: 3, background: "var(--caja-accent)", width: `${Math.round(Math.max(0, Math.min(1, f.progreso)) * 100)}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </details>
  );
}

export const CSS_PROGRAMA = `
.caja-detalle summary::-webkit-details-marker { display: none }
.caja-detalle-flecha { display: inline-flex; transform: rotate(90deg); transition: transform .2s }
.caja-detalle[open] .caja-detalle-flecha { transform: rotate(-90deg) }
/* Pantalla baja (un móvil pequeño, o con la barra del navegador): con un importe a medias, lo que
   flota taparía justo el botón de cobrar. Se quita hasta que se acaba; para irse está la flecha. */
@media (max-height: 760px) { .caja-a-medias { display: none !important } }
/* Y el premio que ya se puede dar baja un puesto: arriba empujaría el teclado fuera. */
@media (max-height: 700px) { .caja-tras-importe { order: 1 } .caja-lo-ultimo { order: 2 } .caja-breve > :not(:nth-child(2)) { display: none !important } }
`;

const corta = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const chip = { flexShrink: 0, padding: "3px 9px", borderRadius: 8, background: "rgba(255,255,255,.22)", fontSize: 12, fontWeight: 650, whiteSpace: "nowrap" };
// Sin `C.panel`: el vidrio le pone un desenfoque a cada una, y doce a la vez van a tirones en un móvil viejo.
// `manipulation`: dos toques seguidos en la misma tecla son dos cifras, no un zoom.
const tecla = {
  display: "grid", placeItems: "center", border: 0, borderRadius: 12, cursor: "pointer", touchAction: "manipulation", userSelect: "none", WebkitUserSelect: "none",
  background: tinte(C.texto, 7), color: C.texto, fontSize: 23, fontWeight: 600, fontVariantNumeric: "tabular-nums", padding: 0,
};
const rapido = {
  flex: "1 0 auto", minHeight: 44, padding: "0 12px", borderRadius: RADIO.boton, border: `1.5px solid ${C.bordeFuerte}`, touchAction: "manipulation",
  background: "transparent", color: C.texto, fontSize: 15, fontWeight: 650, cursor: "pointer", whiteSpace: "nowrap",
};
const opcion = { width: "100%", display: "flex", alignItems: "center", gap: 10, minHeight: 60, padding: "9px 14px", border: 0, borderRadius: 16, background: "transparent", textAlign: "left", font: "inherit" };
const accion = { width: "100%", minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 16, font: "inherit", touchAction: "manipulation" };
const pequeno = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 44, padding: "6px 13px", borderRadius: RADIO.boton,
  border: `1px solid ${C.bordeFuerte}`, background: C.panel, fontSize: 14, fontWeight: 600, textAlign: "left", lineHeight: 1.2,
};
const plegable = {
  display: "flex", alignItems: "center", gap: 8, cursor: "pointer", listStyle: "none", padding: "10px 2px",
  fontSize: 12, fontWeight: 600, color: C.tenue, textTransform: "uppercase", letterSpacing: 0.8, borderBottom: `1px solid ${C.borde}`,
};
