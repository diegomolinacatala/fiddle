"use client";

import { useState } from "react";
import Icono from "@/app/Icono";
import { confirmar } from "@/app/Dialogo";
import { TIPOS } from "@/lib/tipos/motor";
import { C, panel, h2, botonPrimario, botonSecundario } from "@/app/ui";
import ElegirTipo, { ElegirSector, fichaDeTipo, SECTOR_DE_PARTIDA } from "./ElegirTipo";

// ============================================================================
// EL TIPO DE TARJETA DE UNA TIENDA (solo el admin)
// ----------------------------------------------------------------------------
// Cambiarlo no borra nada (api/admin/negocios/cambioDeTipo.js), pero lo que lleva cada cliente
// deja de verse. Se pregunta una vez siempre y, si hay clientes con algo PAGADO por gastar, otra
// con cuántos y cuánto: eso lo cuenta el servidor, que sin ese segundo sí no lo cambia.
// ============================================================================

/** `nuevos`: ¿están abiertos los tipos de lib/tipos? Lo dice el servidor (x-tipos-nuevos). */
export default function TipoTienda({ n, nuevos, accent, flash, onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState(n.tipo);
  const [sector, setSector] = useState(SECTOR_DE_PARTIDA);
  const [guardando, setGuardando] = useState(false);
  const actual = fichaDeTipo(n.tipo), elegido = fichaDeTipo(tipo);
  // Si ya tuvo ese tipo, vuelve con lo que tenía puesto: el sector no pinta nada.
  const loTuvo = Boolean(n.programas?.[tipo]);

  async function mandar(confirmado) {
    const r = await fetch("/api/admin/negocios", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: n.slug, tipo, sector, ...(confirmado ? { confirmar: true } : {}) }),
    });
    return { r, d: await r.json().catch(() => ({})) };
  }

  async function cambiar() {
    const si = await confirmar({
      titulo: `¿Cambiar la tarjeta a «${elegido.nombre}»?`,
      texto: `Cambia la de todos sus clientes, en silencio. Lo que lleva cada uno en «${actual.nombre}» deja de verse, pero se guarda: vuelve si la tienda vuelve. En algún iPhone puede que la tarjeta no cambie hasta que vuelvan a escanear el QR.`,
      si: "Cambiar", accent,
    });
    if (!si) return;
    setGuardando(true);
    try {
      let { r, d } = await mandar(false);
      if (r.status === 409 && d.confirmar) {
        if (!(await confirmar({ titulo: "Hay clientes que salen perdiendo", texto: d.error, si: "Cambiar igualmente", peligro: true }))) return;
        ({ r, d } = await mandar(true));
      }
      if (!r.ok) { flash(d.error || "No se pudo cambiar"); return; }
      onCambio(d);
      setAbierto(false);
      flash(`Ahora es «${elegido.nombre}»: sus tarjetas se ponen al día en silencio`);
    } catch {
      flash("Sin conexión: no sabemos si se ha cambiado. Recarga la página.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section style={{ ...panel, ...(abierto ? { gridColumn: "1 / -1" } : null) }}>
      <h2 style={h2}>Tipo de tarjeta</h2>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ color: C.suave, display: "inline-flex" }}><Icono nombre={actual.icono} tam={22} /></span>
        <strong style={{ flex: 1, minWidth: 120, fontWeight: 650 }}>{actual.nombre}</strong>
        <button type="button" disabled={guardando} onClick={() => { setTipo(n.tipo); setAbierto((v) => !v); }} style={botonSecundario}>{abierto ? "Cancelar" : "Cambiar"}</button>
      </div>
      {abierto && (
        <div style={{ marginTop: 14 }}>
          <ElegirTipo valor={tipo} onChange={setTipo} nuevos={nuevos} accent={accent} />
          {tipo !== n.tipo && !loTuvo && <ElegirSector tipo={tipo} valor={sector} onChange={setSector} accent={accent} />}
          {tipo !== n.tipo && loTuvo && Object.hasOwn(TIPOS, tipo) && <p style={{ fontSize: 13.5, margin: "14px 0 0" }}>Ya la tuvo: vuelve como la dejó.</p>}
          {tipo !== n.tipo && (
            <button type="button" onClick={cambiar} disabled={guardando} aria-busy={guardando || undefined} style={{ ...botonPrimario(accent), marginTop: 14 }}>
              Cambiar a «{elegido.nombre}»
            </button>
          )}
        </div>
      )}
    </section>
  );
}
