"use client";

import { useState, useEffect } from "react";
import { PLANES } from "@/app/home/datos";

export default function Cobro({ slug, plan }) {
  const [ocupado, cambiar] = useState(false);
  const [mensaje, avisar] = useState("");
  const [anual, periodo] = useState(false);
  async function abrir(accion) {
    cambiar(true);
    avisar("");
    try {
      const r = await fetch("/api/facturacion?b=" + slug, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion }),
      });
      const datos = await r.json();
      if (!r.ok) return avisar(datos.error);
      if (datos?.url) return window.location.assign(datos.url);
      if (datos?.plan && datos.plan !== plan.base) return window.location.reload();
      avisar(datos?.ocupada && plan.base === "gratis" ? "Pago pendiente de confirmación." : "Plan comprobado con Stripe.");
    } catch {
      avisar("No hemos podido comprobar tu suscripción. Inténtalo otra vez.");
    } finally {
      cambiar(false);
    }
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).get("cobro") === "volver") abrir("comprobar");
  }, []);

  const estilo = { padding: "10px 14px", borderRadius: 12, border: "1px solid currentColor", background: "transparent", color: "inherit", cursor: "pointer", fontWeight: 600 };
  return <div style={{ display: "grid", gap: 12 }}>
    {plan.prueba && <small>Modo de prueba · No se realizan cargos reales.</small>}
    {plan.altas && plan.base === "gratis" && <>
      <label>Facturación{" "}
        <select style={estilo} value={anual ? "anual" : "mes"} onChange={e => periodo(e.target.value === "anual")}>
          <option value="mes">Mensual</option><option value="anual">Anual · 2 meses gratis</option>
        </select>
      </label>
      {PLANES.filter(p => ["basico", "pro"].includes(p.id)).map(p =>
        <button key={p.id} style={estilo} disabled={ocupado} onClick={() => abrir(p.id + (anual ? "-anual" : "-mes"))}>
          {p.nombre} · {anual ? p.anual + " €/año" : p.precio + " €/mes"} + IVA
        </button>)}
      <small>Stripe mostrará el total antes de confirmar. La suscripción se renueva hasta que la canceles.
        {" "}Al contratar aceptas las <a href="/condiciones" target="_blank" rel="noopener">condiciones de fiddle</a>.
        {" "}<a href="https://stripe.com/es/privacy" target="_blank" rel="noopener noreferrer">Privacidad de Stripe</a>
      </small>
    </>}
    {plan.cliente && <>
      <button style={estilo} disabled={ocupado} onClick={() => abrir("portal")}>Gestionar suscripción y facturas</button>
      <button style={estilo} disabled={ocupado} onClick={() => abrir("comprobar")}>Comprobar pago</button>
    </>}
    <span role="status">{ocupado ? "Conectando con Stripe…" : mensaje}</span>
  </div>;
}
