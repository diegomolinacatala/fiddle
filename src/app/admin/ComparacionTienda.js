"use client";

import { useState } from "react";
import { FilaInterruptor } from "@/app/Interruptor";
import { C, panel, h2 } from "@/app/ui";
import { PORCENTAJES, PORCENTAJE_POR_DEFECTO, MINIMO_ENVIO } from "@/lib/comparacion";

// El GRUPO DE COMPARACIÓN de los avisos (lib/comparacion.js): en cada envío, una
// parte al azar se queda sin el aviso y luego se comparan sus visitas. Solo lo
// enciende el admin, después de explicárselo al dueño: hasta entonces la tienda
// no ve nada de esto. Apagarlo no borra lo ya medido; al volver, sigue sumando.
export default function ComparacionTienda({ slug, comparacion, accent, flash, onCambio }) {
  const [guardando, setGuardando] = useState(false);
  const on = comparacion?.activo === true;
  const porcentaje = comparacion?.porcentaje ?? PORCENTAJE_POR_DEFECTO;

  async function guardar(nueva) {
    setGuardando(true);
    try {
      const r = await fetch("/api/admin/negocios", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, comparacion: nueva }),
      });
      const d = await r.json();
      if (!r.ok) return flash(d.error || "No se pudo guardar");
      onCambio(d.comparacion);
      flash(d.comparacion?.activo ? `Comparación encendida: ${d.comparacion.porcentaje} % sin el aviso` : "Comparación apagada");
    } catch {
      flash("Sin conexión: no se ha guardado");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section style={panel}>
      <h2 style={h2}>Comparar los avisos</h2>
      <FilaInterruptor
        on={on}
        onClick={() => guardar({ activo: !on, porcentaje })}
        disabled={guardando}
        accent={accent}
        icono="diana"
        titulo={on ? `Encendida: ${porcentaje} % se queda sin el aviso` : "Apagada para esta tienda"}
        texto={on
          ? `En cada envío de ${MINIMO_ENVIO} personas o más (a mano o automático) una parte al azar no lo recibe. En Avisos → Enviados la tienda ve cuántas visitas trajo de verdad.`
          : "Los avisos salen a todos, como siempre. La tienda ve cuántos volvieron en 48 h, sin comparar."}
      />
      {on && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }} role="group" aria-label="Qué parte se queda sin el aviso">
          {PORCENTAJES.map((p) => (
            <button
              key={p}
              type="button"
              disabled={guardando || p === porcentaje}
              aria-pressed={p === porcentaje}
              onClick={() => guardar({ activo: true, porcentaje: p })}
              style={{
                padding: "6px 12px", borderRadius: 999, fontSize: 13, cursor: p === porcentaje ? "default" : "pointer",
                border: `1px solid ${p === porcentaje ? accent : C.borde}`,
                background: p === porcentaje ? accent : "transparent",
                color: p === porcentaje ? "#fff" : C.texto,
              }}
            >
              {p} %
            </button>
          ))}
        </div>
      )}
      <p style={{ fontSize: 12.5, color: C.tenue, margin: "10px 0 0", lineHeight: 1.4 }}>
        Explícaselo antes al dueño: quien queda fuera no recibe ese aviso. La promo para todos no se compara (va en todas las tarjetas a la vez).
      </p>
    </section>
  );
}
