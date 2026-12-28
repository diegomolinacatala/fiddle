"use client";

import Link from "next/link";
import { useState } from "react";
import Icono from "@/app/Icono";
import Info from "@/app/Info";
import Bloque from "../Bloque";
import TextoAviso from "./TextoAviso";
import EstadoReloj from "./EstadoReloj";
import { leFalta, metasDe, reglasDeMetas } from "@/lib/metasAvisos";
import { enlaceDeResena, resenaLegible } from "@/lib/resenas";
import { candidatos, renderTexto, varsDeEjemplo, variablesDesconocidas } from "@/lib/automatizaciones";
import { resumenHorario } from "@/lib/horario";
import { confirmar } from "@/app/Dialogo";
import { confirmarTarjetas } from "../manager/confirmarTarjetas";
import { C, panel, h2, botonPrimario, botonPequeno, campo, etiqueta, RADIO, legible } from "@/app/ui";

// ============================================================================
// AVISOS → AUTOMÁTICOS: lo que el dueño quiere conseguir, un interruptor cada cosa
// ----------------------------------------------------------------------------
// Las metas (lib/metasAvisos.js), cada una dicha en una frase. Ni disparos,
// ni días, ni horas, ni pausas: eso lo pone fiddle y se explica en una línea.
// La de las reseñas pide además su enlace de Google (lib/resenas.js): aquí se pone y
// se cambia, y sin él no se enciende. Se ve en la información de la tarjeta.
// Lo único que se puede tocar además del interruptor es el texto (el lápiz),
// y volver al nuestro con un toque.
//
// Debajo de todo, discreto, «Reglas a medida»: lo de antes (Automáticos y
// Programados), para quien quiera algo muy concreto. No se anuncia: está para
// quien lo busca.
// ============================================================================

export default function Metas({ slug, datos, onDatos, flash, onMedida }) {
  const { negocio: n, contextos, conteos } = datos;
  const accent = n.tema.accent;
  const metas = metasDe(n);
  const reglas = reglasDeMetas(n.metasAvisos, n);
  const [editando, setEditando] = useState(null); // clave de la meta cuyo texto se cambia
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(null);
  const [enlace, setEnlace] = useState(null); // lo que se escribe en el enlace de las reseñas; null: cerrado
  const alguna = reglas.some((r) => r.activa);

  async function guardar(cambio, que) {
    setOcupado(que);
    try {
      const r = await fetch(`/api/automatizaciones?b=${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metas: cambio }),
      });
      const data = await r.json();
      if (!r.ok) { flash(data.error || "No se pudo guardar"); return false; }
      onDatos(data);
      return true;
    } catch {
      flash("Sin conexión: no se ha guardado");
      return false;
    } finally {
      setOcupado(null);
    }
  }

  async function alternar(regla) {
    const m = metas.find((x) => x.clave === regla.meta);
    if (leFalta(m, n)) return setEnlace((e) => (e === null ? "" : null));
    if (!regla.activa) {
      const ya = conteos[regla.id]?.llegaria ?? 0;
      const ok = await confirmar({
        titulo: `¿Encender «${m.titulo}»?`,
        texto: `${ya ? `Ahora mismo le llegaría a ${ya} ${ya === 1 ? "cliente" : "clientes"}` : "Ahora mismo no le llegaría a nadie"}. Luego, a cada uno que encaje, una vez, antes de la hora a la que suele venir.`,
        si: "Encender", accent,
      });
      if (!ok) return;
    }
    if (await guardar({ [regla.meta]: { activa: !regla.activa } }, regla.id)) {
      flash(regla.activa ? `«${m.titulo}» apagado` : `«${m.titulo}» encendido`);
    }
  }

  // El enlace sale en la tarjeta de todos: se guarda como lo demás de ella y, la primera vez, enciende la meta.
  async function guardarEnlace() {
    const primera = !n.contacto?.resena, quitar = !enlace.trim(), regla = reglas.find((x) => x.meta === "resena");
    const ya = conteos[regla.id]?.llegaria ?? 0;
    const seguir = primera ? await confirmar({
      titulo: "¿Empezar a pedir reseñas?",
      texto: `${ya ? `Ahora mismo encajan ${ya} ${ya === 1 ? "cliente" : "clientes"}: les llegará a unos pocos cada día, una sola vez a cada uno` : "Le llegará a cada cliente una sola vez, tras su tercera visita"}. El enlace se añade a la tarjeta de todos, en silencio.`,
      si: "Encender", accent,
    }) : await confirmarTarjetas(accent);
    if (!seguir) return;
    setOcupado("enlace");
    try {
      const r = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resena: enlace.trim() || null }),
      });
      const data = await r.json();
      if (!r.ok) return flash(data.error || "No se pudo guardar");
    } catch {
      return flash("Sin conexión: no se ha guardado");
    } finally {
      setOcupado(null);
    }
    if (await guardar({ resena: { activa: !quitar && (primera || regla.activa) } }, "enlace")) {
      flash(quitar ? "Enlace quitado: ya no se piden reseñas" : primera ? "Enlace guardado: ya se piden reseñas" : "Enlace guardado");
      setEnlace(null);
    }
  }

  function abrirTexto(regla) {
    setEditando(regla.meta);
    setTexto(regla.texto);
  }

  async function guardarTexto(regla, nuevo) {
    if (await guardar({ [regla.meta]: { texto: nuevo } }, "texto")) {
      flash(nuevo === null ? "Vuelve a ir nuestro texto" : "Texto guardado");
      setEditando(null);
    }
  }

  return (
    // Estrecho a propósito: a todo el ancho del ordenador, cada fila era una línea de 1100 px.
    <div style={{ display: "grid", gap: 14, maxWidth: 720 }}>
      <h2 style={{ ...h2, margin: 0, fontSize: "1.05rem", display: "flex", alignItems: "center", gap: 8 }}>
        ¿Qué quieres conseguir?
        <Info etiqueta="Cómo funcionan">
          Enciende lo que quieras y fiddle se encarga del resto: a cada cliente le llega justo antes de la hora a la que suele venir (y, si siempre viene los mismos días, uno de esos días), con la tienda abierta y como mucho un aviso por semana. Si alguien encaja en dos, le llega el de más arriba; cada uno, una sola vez hasta que vuelve a pasar por caja.
        </Info>
      </h2>

      <LineaHorario slug={slug} n={n} />
      {alguna && <EstadoReloj ultimo={datos.reloj.ultimo} aMano={false} />}

      <section style={{ ...panel, padding: "4px 16px" }} data-recorrido="avisos-automaticos">
        {reglas.map((regla, i) => {
          const m = metas.find((x) => x.clave === regla.meta);
          const muestra = candidatos(regla, contextos)[0];
          const vars = muestra ? muestra.vars : varsDeEjemplo(regla, n);
          const llegaria = conteos[regla.id]?.llegaria ?? 0;
          const abierto = editando === regla.meta;
          const falta = leFalta(m, n), conEnlace = Boolean(m.necesita) && enlace !== null;
          return (
            <Bloque
              key={regla.id} primero={i === 0} icono={m.icon} titulo={m.titulo} accent={accent} abierto={abierto || conEnlace}
              interruptor={{ on: regla.activa, onClick: () => alternar(regla), disabled: Boolean(ocupado) }}
              ayuda={m.frase}
              resumen={(
                <>
                  {/* Lo que le llega, como lo verá: un globo de aviso, y se toca para cambiarlo. */}
                  {!abierto && !conEnlace && !falta && (
                    <button type="button" onClick={() => abrirTexto(regla)} aria-label={`Cambiar el texto de «${m.titulo}»`} title="Cambiar el texto" style={globo}>
                      <span style={{ flex: 1, minWidth: 0 }}>{renderTexto(regla.texto, vars)}</span>
                      <span style={{ color: legible(accent), display: "inline-flex", flexShrink: 0 }}><Icono nombre="editar" tam={14} /></span>
                    </button>
                  )}
                  {falta && !conEnlace && <span>Falta el enlace de tus reseñas</span>}
                  {m.necesita && !falta && !abierto && !conEnlace && (
                    <button type="button" onClick={() => setEnlace(n.contacto.resena)} style={{ ...enlaceDiscreto, display: "block", marginTop: 7, fontSize: 12.5 }}>
                      {resenaLegible(n.contacto.resena)}
                    </button>
                  )}
                  {!falta && llegaria > 0 && (
                    <span style={{ display: "block", marginTop: 6, color: C.tenue, fontSize: 12.5 }}>
                      {regla.activa ? `Ahora le llegaría a ${llegaria}` : `Le llegaría a ${llegaria}`}
                    </span>
                  )}
                </>
              )}
            >
              {conEnlace ? (
                <EnlaceDeResenas
                  valor={enlace} onChange={setEnlace} guardado={n.contacto?.resena || ""} accent={accent}
                  ocupado={ocupado === "enlace"} onGuardar={guardarEnlace} onCancelar={() => setEnlace(null)}
                />
              ) : (
              <EditorTexto
                regla={regla} meta={m} valor={texto} onChange={setTexto} vars={vars} ejemplo={varsDeEjemplo(regla, n)}
                negocio={n} encajan={candidatos(regla, contextos)} accent={accent} ocupado={ocupado === "texto"}
                // El nuestro no se guarda como suyo: si un día cambia, cambia aquí también.
                onGuardar={(t) => guardarTexto(regla, t === m.texto ? null : t)} onCancelar={() => setEditando(null)}
              />
              )}
            </Bloque>
          );
        })}
      </section>

      <p style={{ margin: "4px 0 0", color: C.tenue, fontSize: 12.5 }}>
        <button type="button" onClick={onMedida} style={enlaceDiscreto}>Reglas a medida</button>
      </p>
    </div>
  );
}

/** El enlace que da Google para dejar una reseña de esta tienda. Vacío, se quita. */
function EnlaceDeResenas({ valor, onChange, guardado, accent, ocupado, onGuardar, onCancelar }) {
  const t = valor.trim(), mal = t && !enlaceDeResena(t);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div>
        <label htmlFor="enlace-resenas" style={{ ...etiqueta, marginTop: 0, display: "flex", alignItems: "center", gap: 6 }}>
          Tu enlace de reseñas
          <Info etiqueta="Dónde está">
            En un ordenador, busca tu negocio en Google con la cuenta que lo lleva: Leer reseñas → Consigue más reseñas → Copiar.
          </Info>
        </label>
        <input id="enlace-resenas" value={valor} onChange={(e) => onChange(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="https://g.page/r/…/review" maxLength={500} aria-invalid={mal || undefined} style={campo} />
        {mal && <p style={{ fontSize: 12.5, color: C.mal, margin: "6px 0 0", lineHeight: 1.45 }}>Ese no es un enlace de reseñas de Google. Suele empezar por g.page/r/…</p>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" aria-busy={ocupado} disabled={ocupado || mal || (!t && !guardado) || t === guardado} onClick={onGuardar} style={botonPrimario(accent)}>
          {!guardado ? "Guardar y encender" : t ? "Guardar enlace" : "Quitar el enlace"}
        </button>
        <button type="button" onClick={onCancelar} style={botonPequeno}>Cancelar</button>
      </div>
    </div>
  );
}

function EditorTexto({ regla, meta, negocio, valor, onChange, vars, ejemplo, encajan, accent, ocupado, onGuardar, onCancelar }) {
  const malas = variablesDesconocidas(valor);
  const reparo = meta.reparo?.(valor);
  const propio = valor.trim() && valor.trim() !== meta.texto;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <TextoAviso id={`texto-${regla.id}`} valor={valor} onChange={onChange} vars={vars} ejemplo={ejemplo} negocio={negocio} encajan={encajan} accent={accent} sinFrases={Boolean(meta.reparo)} />
      {reparo && <p style={{ fontSize: 13, color: C.mal, margin: 0, lineHeight: 1.45 }}>{reparo}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" aria-busy={ocupado} disabled={ocupado || !valor.trim() || malas.length > 0 || Boolean(reparo) || valor.trim() === regla.texto}
          onClick={() => onGuardar(valor.trim())} style={botonPrimario(accent)}>Guardar texto</button>
        {(regla.texto !== meta.texto || propio) && (
          <button type="button" disabled={ocupado} onClick={() => onGuardar(null)} style={botonPequeno}>Volver al nuestro</button>
        )}
        <button type="button" onClick={onCancelar} style={botonPequeno}>Cancelar</button>
      </div>
    </div>
  );
}

/** Sin horario no sale nada solo: se dice arriba, con el enlace para ponerlo. */
export function LineaHorario({ slug, n }) {
  return (
    <p style={linea}>
      <Icono nombre="reloj" tam={16} />
      {n.horario ? (
        <span title="Los avisos solo salen con la tienda abierta"><strong style={{ color: C.texto, fontWeight: 600 }}>{resumenHorario(n.horario)}</strong></span>
      ) : (
        <span><strong style={{ color: C.texto, fontWeight: 600 }}>Sin horario no sale ninguno solo.</strong> Pon cuándo abre la tienda.</span>
      )}
      <Link href={`/${slug}/manager#horario`} style={{ marginLeft: "auto", color: legible(n.tema.accent), fontWeight: 600, whiteSpace: "nowrap" }}>
        {n.horario ? "Cambiar horario" : "Poner horario"}
      </Link>
    </p>
  );
}

const linea = {
  display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: 0, fontSize: 13.5, color: C.suave,
  padding: "10px 13px", border: `1px solid ${C.borde}`, borderRadius: RADIO.boton, background: C.panel,
};
const globo = {
  display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 460, marginTop: 6, minHeight: 40,
  padding: "8px 12px", borderRadius: "4px 14px 14px 14px", border: `1px solid ${C.borde}`, background: C.panelSuave,
  color: C.texto, font: "inherit", fontSize: 13.5, textAlign: "left", cursor: "pointer",
};
const enlaceDiscreto = {
  background: "none", border: "none", padding: 0, font: "inherit", color: C.tenue, textDecoration: "underline", cursor: "pointer",
};
