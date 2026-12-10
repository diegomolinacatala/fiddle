"use client";

import { useEffect, useState } from "react";
import { C, panel, h2, botonPequeno } from "@/app/ui";

// ============================================================================
// /admin/<slug> → Uso: cómo usa la tienda su panel y su caja (lib/uso.js) y lo que
// guardó (auditoria). Para ver si una tienda nueva arranca o se ha quedado atascada.
// ============================================================================

const cuando = (iso) => (iso ? new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "nunca");
const duracion = (min) => (min < 1 ? "un momento" : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);
const ROL = { manager: "Panel", caja: "Caja" };
const VISITAS_A_LA_VISTA = 8;

export default function UsoTienda({ slug }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState(null);
  const [todas, setTodas] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/uso?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json().then((j) => (r.ok ? setD(j) : setError(j.error || "No se pudo cargar"))))
      .catch(() => setError("Sin conexión"));
  }, [slug]);

  const fila = { margin: "4px 0", fontSize: 14 };
  const suave = { color: C.suave, fontSize: 13 };

  return (
    <section style={panel}>
      <h2 style={h2}>Uso del panel</h2>
      {error && <p style={{ ...fila, color: C.mal }}>{error}</p>}
      {!d && !error && <p style={suave}>Cargando…</p>}
      {d && (
        <>
          <p style={{ ...suave, marginTop: 0 }}>Últimos {d.dias} días. Sin contar nuestras sesiones ni nuestros dispositivos.</p>
          <p style={fila}>
            <strong>Panel:</strong> {d.uso.manager.visitas} visita{d.uso.manager.visitas === 1 ? "" : "s"} en {d.uso.manager.dias} día{d.uso.manager.dias === 1 ? "" : "s"} · última {cuando(d.uso.manager.ultima)}
          </p>
          <p style={fila}>
            <strong>Caja:</strong> {d.uso.caja.visitas} visita{d.uso.caja.visitas === 1 ? "" : "s"} en {d.uso.caja.dias} día{d.uso.caja.dias === 1 ? "" : "s"} · última {cuando(d.uso.caja.ultima)}
          </p>
          {d.uso.visitas.length > 0 && <p style={suave}>{d.uso.enMovil} % desde el móvil.</p>}

          {d.uso.pantallas.length > 0 && (
            <>
              <h3 style={{ ...h2, fontSize: 13.5, marginTop: 14, marginBottom: 6 }}>Pantallas del panel</h3>
              <p style={{ ...fila, lineHeight: 1.6 }}>{d.uso.pantallas.map((p) => `${p.nombre} ×${p.n}`).join(" · ")}</p>
            </>
          )}
          {d.uso.acciones.length > 0 && (
            <>
              <h3 style={{ ...h2, fontSize: 13.5, marginTop: 14, marginBottom: 6 }}>Lo que tocó</h3>
              <p style={{ ...fila, lineHeight: 1.6 }}>{d.uso.acciones.map((a) => `${a.nombre} ×${a.n}`).join(" · ")}</p>
            </>
          )}

          {d.uso.visitas.length > 0 && (
            <>
              <h3 style={{ ...h2, fontSize: 13.5, marginTop: 14, marginBottom: 6 }}>Visitas</h3>
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {(todas ? d.uso.visitas : d.uso.visitas.slice(0, VISITAS_A_LA_VISTA)).map((v) => (
                  <li key={`${v.rol}${v.desde}`} style={{ padding: "6px 0", borderTop: `1px solid ${C.borde}`, fontSize: 13.5 }}>
                    <strong>{ROL[v.rol]}</strong> · {cuando(v.desde)} · {duracion(v.minutos)} · {v.movil ? "móvil" : "ordenador"}
                    {v.pantallas.length > 0 && <div style={suave}>{v.pantallas.join(" → ")}</div>}
                    {v.acciones.length > 0 && <div style={suave}>Tocó: {v.acciones.join(", ")}</div>}
                  </li>
                ))}
              </ul>
              {d.uso.visitas.length > VISITAS_A_LA_VISTA && (
                <button type="button" onClick={() => setTodas((x) => !x)} style={{ ...botonPequeno, marginTop: 8 }}>
                  {todas ? "Ver menos" : `Ver las ${d.uso.visitas.length}`}
                </button>
              )}
            </>
          )}
          {d.uso.visitas.length === 0 && <p style={suave}>Aún no ha entrado en el panel (o lo hizo antes de que esto se apuntara).</p>}

          {d.hechos.length > 0 && (
            <>
              <h3 style={{ ...h2, fontSize: 13.5, marginTop: 14, marginBottom: 6 }}>Lo que guardó</h3>
              <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                {d.hechos.map((h, i) => (
                  <li key={i} style={{ fontSize: 13, padding: "3px 0" }}>
                    <span style={{ color: C.suave }}>{cuando(h.ts)} · {ROL[h.rol]}</span> · {h.accion}{h.detalle ? `: ${h.detalle}` : ""}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
