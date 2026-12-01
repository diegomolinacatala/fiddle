"use client";

import { useEffect, useState } from "react";
import { confirmar, ensenarParaCopiar } from "@/app/Dialogo";
import { C, panel, h2, campo, etiqueta, botonPrimario, botonSecundario, botonPequeno } from "@/app/ui";

// ============================================================================
// PLATAFORMA → CORREOS
// ----------------------------------------------------------------------------
// Saber si una cafetería abrió el correo que le mandamos a mano (01-12-2026, lo pidió
// Víctor). Se apunta aquí a quién va, se copia su píxel (una imagen transparente de
// 1x1 que es solo suya, /api/abierto/<id>) y se pega al final del correo en Gmail
// antes de mandarlo. Cada vez que su correo carga la imagen, cuenta una apertura.
//
// Una apertura es una pista, no una prueba: el Mail del iPhone baja las imágenes
// aunque nadie lo abra, quien tiene las imágenes apagadas no cuenta nunca, y si lo
// abrimos nosotros desde «Enviados» también cuenta (Gmail lo pide sin nuestra sesión).
// ============================================================================

const fecha = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const urlPixel = (id) => `${window.location.origin}/api/abierto/${id}.gif`;
const htmlPixel = (id) => `<img src="${urlPixel(id)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">`;

// El enlace a la web: siempre lleva a /home?ref=correo y apunta el clic (/api/ir/<id>).
const urlEnlace = (id) => `${window.location.origin}/api/ir/${id}`;
const htmlEnlace = (id) => `<a href="${urlEnlace(id)}">www.fiddle.es</a>`;

// Gmail pega una imagen o un enlace si llega como HTML; con el texto suelto pegaría la etiqueta.
async function copiarHtml(html, texto, titulo, accent) {
  try {
    await navigator.clipboard.write([new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([texto], { type: "text/plain" }),
    })]);
    return true;
  } catch {
    await ensenarParaCopiar({ titulo, valor: html, accent });
    return false;
  }
}
const copiarPixel = (id, accent) => copiarHtml(htmlPixel(id), urlPixel(id), "Copia el píxel", accent);
const copiarEnlace = (id, accent) => copiarHtml(htmlEnlace(id), urlEnlace(id), "Copia el enlace", accent);

function Estado({ c }) {
  return (
    <>
      {c.clics > 0 && (
        <div style={{ color: C.ok, fontWeight: 600 }}>
          Tocó el enlace {c.clics === 1 ? "1 vez" : `${c.clics} veces`}
          <span style={{ color: C.suave, fontWeight: 400 }}> · la primera el {fecha(c.clicado)}</span>
        </div>
      )}
      {!c.aperturas ? <div style={{ color: C.tenue }}>Sin abrir</div> : (
        <div style={{ color: c.clics ? C.suave : C.ok, fontWeight: c.clics ? 400 : 600 }}>
          Abierto {c.aperturas === 1 ? "1 vez" : `${c.aperturas} veces`}
          <span style={{ color: C.suave, fontWeight: 400 }}> · la primera el {fecha(c.abierto)}{c.aperturas > 1 ? `, la última el ${fecha(c.ultima)}` : ""}</span>
        </div>
      )}
    </>
  );
}

export default function Correos({ accent, flash }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  const [para, setPara] = useState("");
  const [asunto, setAsunto] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    fetch("/api/admin/correos").then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudieron cargar");
      setLista(d);
    }).catch((e) => setError(String(e?.message || e)));
  }, []);

  async function crear(ev) {
    ev.preventDefault();
    if (!para.trim()) return flash("Di a quién se lo mandas");
    setOcupado(true);
    try {
      const r = await fetch("/api/admin/correos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ para, asunto }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo crear");
      setLista((l) => [d, ...(l || [])]);
      setPara("");
      setAsunto("");
      if (await copiarPixel(d.id, accent)) flash("Píxel copiado: pégalo al final del correo");
    } catch (e) {
      flash(String(e?.message || e));
    } finally {
      setOcupado(false);
    }
  }

  async function borrar(c) {
    const si = await confirmar({ titulo: "Borrar este correo", texto: `Se borra el de ${c.para}. Su píxel deja de contar.`, si: "Borrar", peligro: true, accent });
    if (!si) return;
    const r = await fetch(`/api/admin/correos?id=${encodeURIComponent(c.id)}`, { method: "DELETE" });
    if (!r.ok) return flash("No se pudo borrar");
    setLista((l) => l.filter((x) => x.id !== c.id));
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <form onSubmit={crear} style={panel}>
        <h2 style={h2}>Un correo nuevo</h2>
        <p style={{ fontSize: 14, color: C.suave, marginTop: 0 }}>
          Al crearlo se copia su píxel. En Gmail, escribe el correo, pega (Ctrl+V) al final, debajo de la
          firma, y mándalo. No se ve: es una imagen transparente de un punto. Si además quieres saber si
          entra en la web, «Copiar el enlace» da un enlace a www.fiddle.es que cuenta los clics: es más
          fiable que la apertura. Uno por correo: con el mismo en dos, no sabrías cuál se abrió.
        </p>
        <label style={etiqueta} htmlFor="correo-para">Para</label>
        <input id="correo-para" value={para} onChange={(e) => setPara(e.target.value)} placeholder="Café del Mercado, hola@cafedelmercado.es" style={campo} maxLength={120} />
        <label style={etiqueta} htmlFor="correo-asunto">Asunto (para acordarte)</label>
        <input id="correo-asunto" value={asunto} onChange={(e) => setAsunto(e.target.value)} placeholder="Tarjetas de fidelización para tu cafetería" style={campo} maxLength={120} />
        <button type="submit" aria-busy={ocupado || undefined} disabled={ocupado} style={{ ...botonPrimario(accent), marginTop: 14 }}>
          Crear y copiar el píxel
        </button>
      </form>

      {error && <p style={{ color: C.mal }}>{error}</p>}
      {!lista && !error && <p style={{ color: C.suave }}>Cargando…</p>}
      {lista?.length === 0 && <p style={{ color: C.suave }}>Aún no has mandado ningún correo con píxel.</p>}
      {lista?.map((c) => (
        <div key={c.id} style={{ ...panel, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontWeight: 650, overflowWrap: "anywhere" }}>{c.para}</div>
            {c.asunto && <div style={{ fontSize: 13, color: C.suave, overflowWrap: "anywhere" }}>{c.asunto}</div>}
            <div style={{ fontSize: 13, marginTop: 4, display: "grid", gap: 2 }}><Estado c={c} /></div>
            <div style={{ fontSize: 12, color: C.tenue, marginTop: 2 }}>Creado el {fecha(c.creado)}</div>
          </div>
          <button type="button" style={botonPequeno} onClick={async () => { if (await copiarPixel(c.id, accent)) flash("Píxel copiado"); }}>Copiar el píxel</button>
          <button type="button" style={botonPequeno} onClick={async () => { if (await copiarEnlace(c.id, accent)) flash("Enlace copiado"); }}>Copiar el enlace</button>
          <button type="button" style={{ ...botonSecundario, color: C.mal }} onClick={() => borrar(c)}>Borrar</button>
        </div>
      ))}
    </div>
  );
}
