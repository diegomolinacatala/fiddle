"use client";

import { useState } from "react";
import { MAX_PAUSA, PAUSA_POR_DEFECTO } from "@/lib/automatizaciones";
import { conPrograma } from "@/lib/tipos/motor";
import { C, panel, campo, h2, botonPequeno } from "@/app/ui";

export default function Limites({ negocio, ocupado, guardar, flash, children }) {
  const [pausa, setPausa] = useState(negocio.pausaAvisos);
  return (
    <section style={panel}>
      <h2 style={h2}>Pausa entre promociones</h2>
      <form style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }} onSubmit={async e => {
        e.preventDefault();
        if (await guardar({ pausaAvisos: Number(pausa) })) flash("Pausa guardada");
      }}>
        <label htmlFor="pausa">Días entre dos promociones a la misma persona</label>
        <input style={{ ...campo, width: 84 }} id="pausa" type="number" min={PAUSA_POR_DEFECTO} max={MAX_PAUSA}
          required value={pausa} onChange={e => setPausa(e.target.value)} />
        <button style={botonPequeno} disabled={ocupado || Number(pausa) === negocio.pausaAvisos}>Guardar</button>
      </form>
      <p style={{ color: C.suave, fontSize: 14 }}>De 7 a 30 días. {conPrograma(negocio) ? "Lo que se hace en la caja no cuenta." : "Los puntos y premios de caja no cuentan."}</p>
      <ul style={{ color: C.suave, fontSize: 14 }}>{children}</ul>
    </section>
  );
}
