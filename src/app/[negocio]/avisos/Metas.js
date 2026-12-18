"use client";

import Link from "next/link";
import { useState } from "react";
import Icono from "@/app/Icono";
import Bloque from "../Bloque";
import TextoAviso from "./TextoAviso";
import { EstadoReloj } from "./Automaticos";
import { METAS, reglasDeMetas } from "@/lib/metasAvisos";
import { candidatos, renderTexto, varsDeEjemplo, variablesDesconocidas } from "@/lib/automatizaciones";
import { resumenHorario } from "@/lib/horario";
import { confirmar } from "@/app/Dialogo";
import { C, panel, h2, botonPrimario, botonPequeno, RADIO, legible } from "@/app/ui";

// ============================================================================
// AVISOS → AUTOMÁTICOS: lo que el dueño quiere conseguir, un interruptor cada cosa
// ----------------------------------------------------------------------------
// Cuatro metas (lib/metasAvisos.js), cada una dicha en una frase. Ni disparos,
// ni días, ni horas, ni pausas: eso lo pone fiddle y se explica en una línea.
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
  const reglas = reglasDeMetas(n.metasAvisos);
  const [editando, setEditando] = useState(null); // clave de la meta cuyo texto se cambia
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(null);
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
    const m = METAS.find((x) => x.clave === regla.meta);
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
    <div style={{ display: "grid", gap: 14 }}>
      <div>
        <h2 style={{ ...h2, margin: "0 0 4px", fontSize: "1.05rem" }}>¿Qué quieres conseguir?</h2>
        <p style={{ margin: 0, color: C.suave, fontSize: 14, lineHeight: 1.45 }}>
          Enciende lo que quieras y fiddle se encarga del resto: a cada cliente le llega justo antes de la hora a la que suele venir (y, si siempre viene los mismos días, uno de esos días), con la tienda abierta y como mucho un aviso por semana.
        </p>
      </div>

      {n.enPruebas && <p style={linea}><Icono nombre="alerta" tam={16} /> Puedes dejarlos encendidos; empiezan a salir cuando actives la tienda.</p>}
      <LineaHorario slug={slug} n={n} />
      {alguna && <EstadoReloj ultimo={datos.reloj.ultimo} aMano={false} />}

      <section style={{ ...panel, padding: "4px 16px" }} data-recorrido="avisos-automaticos">
        {reglas.map((regla, i) => {
          const m = METAS.find((x) => x.clave === regla.meta);
          const muestra = candidatos(regla, contextos)[0];
          const vars = muestra ? muestra.vars : varsDeEjemplo(regla, n);
          const llegaria = conteos[regla.id]?.llegaria ?? 0;
          const abierto = editando === regla.meta;
          return (
            <Bloque
              key={regla.id} primero={i === 0} icono={m.icon} titulo={m.titulo} accent={accent} abierto={abierto}
              interruptor={{ on: regla.activa, onClick: () => alternar(regla), disabled: Boolean(ocupado) }}
              resumen={(
                <>
                  <span style={{ display: "block" }}>{m.frase}</span>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 6 }}>
                    <span style={cita}>«{renderTexto(regla.texto, vars)}»</span>
                    {!abierto && (
                      <button type="button" onClick={() => abrirTexto(regla)} aria-label={`Cambiar el texto de «${m.titulo}»`} title="Cambiar el texto" style={lapiz(accent)}>
                        <Icono nombre="editar" tam={14} />
                      </button>
                    )}
                  </span>
                  <span style={{ display: "block", marginTop: 6, color: C.tenue, fontSize: 12.5 }}>
                    {regla.activa
                      ? llegaria ? `Encendido · ahora le llegaría a ${llegaria}` : "Encendido · ahora mismo no le toca a nadie"
                      : llegaria ? `Apagado · le llegaría a ${llegaria}` : "Apagado"}
                  </span>
                </>
              )}
            >
              <EditorTexto
                regla={regla} meta={m} valor={texto} onChange={setTexto} vars={vars} ejemplo={varsDeEjemplo(regla, n)}
                encajan={candidatos(regla, contextos)} accent={accent} ocupado={ocupado === "texto"}
                onGuardar={(t) => guardarTexto(regla, t)} onCancelar={() => setEditando(null)}
              />
            </Bloque>
          );
        })}
      </section>

      <p style={{ margin: "4px 0 0", color: C.tenue, fontSize: 12.5, lineHeight: 1.5 }}>
        Si alguien encaja en dos, le llega el de más arriba. Cada uno, una sola vez hasta que vuelve a pasar por caja.
        {" "}
        <button type="button" onClick={onMedida} style={enlaceDiscreto}>Reglas a medida</button>
      </p>
    </div>
  );
}

function EditorTexto({ regla, meta, valor, onChange, vars, ejemplo, encajan, accent, ocupado, onGuardar, onCancelar }) {
  const malas = variablesDesconocidas(valor);
  const propio = valor.trim() && valor.trim() !== meta.texto;
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <TextoAviso id={`texto-${regla.id}`} valor={valor} onChange={onChange} vars={vars} ejemplo={ejemplo} encajan={encajan} accent={accent} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" aria-busy={ocupado} disabled={ocupado || !valor.trim() || malas.length > 0 || valor.trim() === regla.texto}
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
        <span>Solo salen con la tienda abierta: <strong style={{ color: C.texto, fontWeight: 600 }}>{resumenHorario(n.horario)}</strong>.</span>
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
const cita = { color: C.texto, fontStyle: "italic" };
const lapiz = (accent) => ({
  display: "inline-grid", placeItems: "center", width: 26, height: 26, borderRadius: 8, border: `1px solid ${C.borde}`,
  background: C.panel, color: legible(accent), cursor: "pointer", padding: 0,
});
const enlaceDiscreto = {
  background: "none", border: "none", padding: 0, font: "inherit", color: C.tenue, textDecoration: "underline", cursor: "pointer",
};
