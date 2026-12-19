"use client";

import { useState } from "react";
import { C, panel, campo, etiqueta, h2, botonPrimario } from "@/app/ui";

const NOMBRES = { qr: "Falta el QR (día 2)", clientes: "Sin clientes (día 7)", ayuda: "¿Te echamos una mano? (día 21)" };
const fecha = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

// Los correos al dueño (lib/correosDueno.js): a dónde van si la tienda no entra con un
// correo (La Delicantería) y qué se le ha mandado ya.
export default function CorreosTienda({ slug, negocio: n, accent, flash, onGuardado }) {
  const [correo, setCorreo] = useState(n.correoDueno || "");
  const [guardando, setGuardando] = useState(false);
  const enviados = n.correosEnviados || {};
  const lineas = [
    enviados.bienvenida && `Bienvenida: ${fecha(enviados.bienvenida)}`,
    ...Object.entries(enviados.recordatorios || {}).map(([id, iso]) => `${NOMBRES[id] || id}: ${fecha(iso)}`),
    enviados.resumen && `Último resumen: ${enviados.resumen}`,
  ].filter(Boolean);

  async function guardar() {
    setGuardando(true);
    try {
      const r = await fetch("/api/admin/negocios", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, correoDueno: correo }),
      });
      const datos = await r.json();
      if (!r.ok) return flash(datos.error || "No se pudo guardar");
      setCorreo(datos.correoDueno || "");
      onGuardado(datos.correoDueno);
      flash(datos.correoDueno ? "Correo del dueño guardado" : "Quitado: van al correo de su login");
    } catch {
      flash("Sin conexión: no se ha guardado");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section style={panel}>
      <h2 style={h2}>Correos al dueño</h2>
      <p style={{ fontSize: 13, color: n.correosApagados ? C.mal : C.suave, margin: "0 0 4px", lineHeight: 1.4 }}>
        {n.correosApagados ? "Los ha apagado el dueño." : lineas.length ? lineas.join(" · ") : "Aún no se le ha mandado ninguno."}
      </p>
      <label style={etiqueta}>Correo (si no entra con uno; vacío = el de su login)</label>
      <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="dueno@tienda.es" style={campo} />
      <button type="button" onClick={guardar} disabled={guardando} aria-busy={guardando || undefined} style={{ ...botonPrimario(accent), marginTop: 14 }}>
        {guardando ? "Guardando…" : "Guardar correo"}
      </button>
    </section>
  );
}
