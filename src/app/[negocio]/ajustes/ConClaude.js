"use client";

import { useState } from "react";
import Bloque from "../Bloque";
import Icono from "@/app/Icono";
import { confirmar } from "@/app/Dialogo";
import { C, RADIO, botonPequeno } from "@/app/ui";

// ============================================================================
// CLAUDE (Ajustes → Accesos, docs/CONECTOR.md)
// ----------------------------------------------------------------------------
// Una fila: si está conectado y, plegado, la dirección que hay que copiar, dónde se pega y cómo
// se corta. Conectarlo se hace desde Claude, no desde aquí: esto no puede darle permiso a nadie.
// ============================================================================

const dia = (cuando) => new Date(cuando).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" });
const elDia = (iso) => (dia(iso) === dia(Date.now()) ? "hoy" : `el ${dia(iso)}`);

/**
 * @param {object} props
 * @param {{creado:string, usado:string|null}[]|null} props.conexiones  null: no se ha podido mirar
 * @param {boolean} props.enPlan  si su plan lo lleva. Si no, solo se puede cortar lo que quedara conectado.
 * @param {string|null} props.loLleva  el plan que sí
 */
export default function ConClaude({ slug, accent, direccion, conexiones: iniciales, enPlan, loLleva, flash }) {
  const [conexiones, setConexiones] = useState(iniciales);
  const [abierto, setAbierto] = useState(false);
  const [cortando, setCortando] = useState(false);
  const n = conexiones?.length ?? 0;
  const ultimo = conexiones?.map((c) => c.usado).filter(Boolean).sort().at(-1);

  async function copiar() {
    try { await navigator.clipboard.writeText(direccion); flash("Dirección copiada"); } catch { flash("Cópiala a mano: está seleccionada"); getSelection()?.selectAllChildren(document.getElementById("dir-claude")); }
  }

  async function desconectar() {
    if (!(await confirmar({ titulo: "¿Desconectar Claude?", texto: "Dejará de ver y de cambiar tu tienda en todos los sitios donde lo tengas conectado. Lo que ya cambió se queda como está.", si: "Desconectar", peligro: true }))) return;
    setCortando(true);
    try {
      const r = await fetch(`/api/conector?b=${slug}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setConexiones([]);
      flash("Claude desconectado");
    } catch (e) {
      flash(e instanceof TypeError ? "Sin conexión: sigue conectado" : e.message || "No se pudo desconectar");
    } finally {
      setCortando(false);
    }
  }

  return (
    <Bloque
      accent={accent} icono="destello" titulo="Claude"
      resumen={!enPlan ? `${loLleva ? `Va en el plan ${loLleva}` : "No va en tu plan"}${n ? ": conectado, pero no puede entrar" : ""}` : !conexiones ? "Ahora mismo no se puede mirar" : !n ? "Sin conectar"
        : `Conectado${n > 1 ? ` en ${n} sitios` : ` desde ${elDia(conexiones[0].creado)}`}${ultimo ? ` · usado ${elDia(ultimo)}` : ""}`}
      falta={enPlan && !conexiones}
      ayuda="Si usas Claude, puedes pedirle los cambios hablando: «pon el premio en un café gratis», «cierra a las 15:00 los sábados». No ve quiénes son tus clientes. Si cambias tu contraseña o cierras todas las sesiones, también se queda fuera."
      accion={!enPlan && !n ? null : { texto: abierto ? "Cerrar" : n ? "Ver" : "Conectar", icono: abierto ? "cerrar" : n ? "ajustes" : "mas", onClick: () => setAbierto((v) => !v) }}
      abierto={abierto}
    >
      <div style={{ display: "grid", gap: 12, maxWidth: 460 }}>
        {enPlan && <><div style={{ display: "grid", gap: 8, justifyItems: "start" }}>
          <code id="dir-claude" style={{ width: "100%", padding: "9px 11px", borderRadius: RADIO.boton, border: `1px solid ${C.borde}`, background: C.panelSuave, fontSize: 13, overflowWrap: "anywhere" }}>{direccion}</code>
          <button type="button" onClick={copiar} data-uso="Claude: copiar dirección" style={{ ...botonPequeno, minHeight: 40 }}><Icono nombre="copiar" tam={15} />Copiar dirección</button>
        </div>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 5, fontSize: 13.5, lineHeight: 1.45, color: C.texto }}>
          <li>En Claude, abre <a href="https://claude.ai/customize/connectors" target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600 }}>Conectores</a> y elige añadir uno personalizado.</li>
          <li>Pega la dirección y dale a conectar.</li>
          <li>Entra con tu cuenta de aquí y dale a «Permitir».</li>
        </ol></>}
        {n > 0 && (
          <button type="button" onClick={desconectar} disabled={cortando} aria-busy={cortando || undefined} data-uso="Claude: desconectar" style={{ ...botonPequeno, justifySelf: "start", minHeight: 40, color: C.mal }}>
            {cortando ? "Desconectando…" : "Desconectar"}
          </button>
        )}
      </div>
    </Bloque>
  );
}
