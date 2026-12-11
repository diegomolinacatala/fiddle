"use client";

import { useEffect, useState } from "react";
import { C, panel, h2, campo, botonPequeno, solapa } from "@/app/ui";
import { leerRef } from "@/lib/analitica";
import { esYo, marcarYo } from "@/lib/analiticaCliente";

// ============================================================================
// PLATAFORMA → WEB
// ----------------------------------------------------------------------------
// Lo que pasa en la web de fiddle (/home, la demo, /alta; lib/analitica.js): cuánta
// gente, qué mira, qué toca, de qué enlace llega y cuántos acaban dejando su contacto
// o dándose de alta. Sin nombres: no hay ninguno que enseñar.
// Abajo, el que arma los enlaces con `?ref=` y si ESTE dispositivo cuenta.
// ============================================================================

const RANGOS = [[7, "7 días"], [30, "30 días"], [90, "90 días"]];

function Cifra({ valor, texto }) {
  return (
    <div style={{ ...panel, padding: 14 }}>
      <div style={{ fontSize: 26, fontWeight: 700 }}>{valor}</div>
      <div style={{ fontSize: 13, color: C.suave }}>{texto}</div>
    </div>
  );
}

function Lista({ titulo, filas, vacio, columnas }) {
  return (
    <div style={panel}>
      <h2 style={h2}>{titulo}</h2>
      {!filas.length ? <p style={{ color: C.suave, fontSize: 14, margin: 0 }}>{vacio}</p> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr>{columnas.map(([, t], i) => <th key={t} style={{ textAlign: i ? "right" : "left", color: C.tenue, fontWeight: 500, padding: "4px 0" }}>{t}</th>)}</tr>
            </thead>
            <tbody>
              {filas.map((f, n) => (
                <tr key={n} style={{ borderTop: `1px solid ${C.borde}` }}>
                  {columnas.map(([k], i) => (
                    <td key={k} style={{ padding: "6px 0", textAlign: i ? "right" : "left", overflowWrap: "anywhere", paddingRight: i ? 0 : 12 }}>{f[k]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Una barra por día, con las personas de ese día.
function PorDia({ dias }) {
  const max = Math.max(1, ...dias.map((d) => d.visitantes));
  const total = dias.reduce((s, d) => s + d.visitantes, 0);
  return (
    <div style={panel}>
      <h2 style={h2}>Personas cada día</h2>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 90 }} role="img"
        aria-label={`${total} visitas en ${dias.length} días`}>
        {dias.map((d) => (
          <div key={d.dia} title={`${new Date(d.dia).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}: ${d.visitantes}`}
            style={{ flex: 1, minWidth: 2, height: `${Math.max(2, (100 * d.visitantes) / max)}%`, background: d.visitantes ? C.azul : C.hueso, borderRadius: 2 }} />
        ))}
      </div>
    </div>
  );
}

// La demo, paso a paso: una barra por paso, con cuántos llegaron y qué parte del
// primero es. Donde la barra cae de golpe es donde se va la gente.
function Embudo({ pasos }) {
  if (!pasos?.length) return null;
  const primero = Math.max(1, pasos[0].n);
  return (
    <div style={panel}>
      <h2 style={h2}>La demo, paso a paso</h2>
      <p style={{ fontSize: 14, color: C.suave, marginTop: 0 }}>Cuántas personas llegaron a cada paso de «Prueba la demo».</p>
      <div style={{ display: "grid", gap: 6 }}>
        {pasos.map((p) => (
          <div key={p.nombre} style={{ display: "grid", gridTemplateColumns: "minmax(110px, 150px) 1fr auto", gap: 10, alignItems: "center", fontSize: 14 }}>
            <span>{p.nombre}</span>
            <div style={{ background: C.hueso, borderRadius: 4, height: 14 }}>
              <div style={{ width: `${Math.round((100 * p.n) / primero)}%`, background: C.azul, height: "100%", borderRadius: 4 }} />
            </div>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{p.n} · {Math.round((100 * p.n) / primero)} %</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EnlaceConRef({ flash }) {
  const [nombre, setNombre] = useState("");
  const ref = leerRef(nombre);
  const enlace = ref && typeof window !== "undefined" ? `${window.location.origin}/?ref=${ref}` : null;
  return (
    <div style={panel}>
      <h2 style={h2}>Enlace para saber de dónde llegan</h2>
      <p style={{ fontSize: 14, color: C.suave, marginTop: 0 }}>
        Uno por sitio donde lo pongas (la bio de Instagram, un cartel, un correo). Lo que llegue por él
        sale arriba en «De qué enlace», con sus altas.
      </p>
      <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="instagram, cartel-ruzafa, correo-diciembre…" style={campo} maxLength={40} />
      {enlace && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
          <code style={{ fontSize: 14, overflowWrap: "anywhere" }}>{enlace}</code>
          <button type="button" style={botonPequeno} onClick={() => navigator.clipboard.writeText(enlace).then(() => flash("Copiado"), () => flash("No se pudo copiar"))}>
            Copiar
          </button>
        </div>
      )}
    </div>
  );
}

function EsteDispositivo() {
  const [yo, setYo] = useState(null);
  useEffect(() => setYo(esYo()), []);
  if (yo === null) return null;
  const cambiar = () => { marcarYo(!yo); setYo(!yo); };
  return (
    <div style={panel}>
      <h2 style={h2}>Nuestros dispositivos no cuentan</h2>
      <p style={{ fontSize: 14, color: C.suave, marginTop: 0 }}>
        {yo ? "Este no cuenta." : "Este cuenta como una visita más."} Todo el que entra en /admin queda
        fuera solo. Para un móvil que nunca entra aquí, abre en él <code>/home?yo=1</code> una vez
        (en cada navegador que uses). <code>?yo=0</code> lo vuelve a contar.
      </p>
      <button type="button" style={botonPequeno} onClick={cambiar}>{yo ? "Contar este" : "No contar este"}</button>
    </div>
  );
}

export default function Web({ flash }) {
  const [dias, setDias] = useState(30);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setDatos(null);
    fetch(`/api/admin/web?dias=${dias}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo cargar");
      setDatos(d);
    }).catch((e) => setError(String(e?.message || e)));
  }, [dias]);

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {RANGOS.map(([n, t]) => (
          <button key={n} type="button" onClick={() => setDias(n)} aria-current={dias === n ? "true" : undefined} style={solapa(dias === n)}>{t}</button>
        ))}
      </div>

      {error && <p style={{ color: C.mal }}>{error}</p>}
      {!datos && !error && <p style={{ color: C.suave }}>Cargando…</p>}
      {datos && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            <Cifra valor={datos.visitas} texto="visitas (una persona, un día)" />
            <Cifra valor={`${datos.enMovil} %`} texto="desde el móvil" />
            <Cifra valor={datos.interesados} texto="dejaron su contacto en la demo" />
            <Cifra valor={datos.altas} texto="se dieron de alta" />
          </div>
          <PorDia dias={datos.porDia} />
          <Lista titulo="De qué enlace (?ref=)" filas={datos.refs} vacio="Nadie ha llegado aún por un enlace con ?ref=."
            columnas={[["ref", "Enlace"], ["visitas", "Visitas"], ["interesados", "Contacto"], ["altas", "Altas"]]} />
          <Embudo pasos={datos.pasos} />
          <Lista titulo="Qué miran" filas={datos.paginas} vacio="Sin visitas en estos días."
            columnas={[["nombre", "Página"], ["n", "Vistas"]]} />
          <Lista titulo="Qué tocan" filas={datos.clics} vacio="Nadie ha tocado nada aún."
            columnas={[["nombre", "Botón o enlace"], ["n", "Veces"]]} />
          <Lista titulo="Desde qué web llegan" filas={datos.origenes} vacio="Todos escribieron la dirección o venían de una app."
            columnas={[["nombre", "Web"], ["n", "Vistas"]]} />
          <Lista titulo="Desde qué país" filas={datos.paises} vacio="Aún no hay visitas con país (se apunta desde el 11-12-2026)."
            columnas={[["nombre", "País"], ["n", "Visitas"]]} />
        </>
      )}

      <EnlaceConRef flash={flash} />
      <EsteDispositivo />
    </div>
  );
}
