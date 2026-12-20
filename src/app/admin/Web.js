"use client";

import { useEffect, useState } from "react";
import { C, panel, h2, campo, botonPequeno, solapa, tinte } from "@/app/ui";
import Info from "@/app/Info";
import { leerRef } from "@/lib/analitica";
import { esYo, marcarYo } from "@/lib/analiticaCliente";

// ============================================================================
// PLATAFORMA → WEB
// ----------------------------------------------------------------------------
// Lo que pasa en la web de fiddle (/home, la demo, /alta; lib/analitica.js), de arriba
// abajo como se lee (20-12-2026, lo pidió Víctor: antes eran listas sin conclusión):
// las cuatro cifras del camino, lo que dicen los números, el camino entero, qué canal
// trae altas, dónde se va la gente de la demo y del alta. Lo de detalle, plegado.
// Sin nombres: no hay ninguno que enseñar.
// Abajo, el que arma los enlaces con `?ref=` y si ESTE dispositivo cuenta.
// ============================================================================

const RANGOS = [[7, "7 días"], [30, "30 días"], [90, "90 días"]];

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const fecha = (dia) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const num = { fontVariantNumeric: "tabular-nums" };

// La flecha contra el periodo anterior: solo si había datos entonces (lo decide el servidor).
function Cambio({ ahora, antes }) {
  if (antes == null) return null;
  const d = ahora - antes;
  if (!d) return <span style={{ fontSize: 13, color: C.tenue }}>= que antes</span>;
  return (
    <span style={{ fontSize: 13, fontWeight: 600, color: d > 0 ? C.ok : C.mal }}>
      {d > 0 ? "↑" : "↓"} {Math.abs(d)} <span style={{ fontWeight: 400, color: C.tenue }}>vs {antes}</span>
    </span>
  );
}

// Las cuatro cifras del camino: llegan → prueban la demo → abren el alta → se dan de alta.
// Cada una dice qué parte es de las visitas: el camino se lee de izquierda a derecha.
function Cifras({ d }) {
  const a = d.anterior;
  const cifras = [
    { valor: d.visitas, texto: "visitas", antes: a?.visitas, info: "Una persona en un día. La misma persona otro día es otra visita: no se la puede seguir." },
    { valor: d.prueban, texto: "prueban la demo", parte: pct(d.prueban, d.visitas), antes: a?.prueban },
    { valor: d.abrenAlta, texto: "abren el alta", parte: pct(d.abrenAlta, d.visitas), antes: a?.abrenAlta },
    { valor: d.convierten, texto: "se dan de alta o dejan contacto", parte: pct(d.convierten, d.visitas), antes: a?.convierten, fuerte: true,
      info: `${d.altas} ${d.altas === 1 ? "alta" : "altas"} y ${d.interesados} ${d.interesados === 1 ? "contacto" : "contactos"} de la demo.` },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
      {cifras.map((c) => (
        <div key={c.texto} style={{ ...panel, padding: 14, display: "grid", gap: 2, alignContent: "start" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 28, fontWeight: 700, color: c.fuerte ? C.ok : C.texto, ...num }}>{c.valor}</span>
            {c.parte != null && <span style={{ fontSize: 15, color: C.suave, ...num }}>{c.parte} %</span>}
          </div>
          <div style={{ fontSize: 13, color: C.suave, display: "flex", alignItems: "center", gap: 4 }}>
            {c.texto}{c.info && <Info tam={16}>{c.info}</Info>}
          </div>
          <Cambio ahora={c.valor} antes={c.antes} />
        </div>
      ))}
    </div>
  );
}

const TONO = { bien: C.ok, mal: C.mal, ojo: C.ojo, nada: C.tenue };

function Lecturas({ lecturas }) {
  return (
    <div style={panel}>
      <h2 style={h2}>Lo que dicen los números</h2>
      {!lecturas.length ? (
        <p style={{ color: C.suave, fontSize: 14, margin: 0 }}>Aún pocos datos para sacar conclusiones.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
          {lecturas.map((l) => (
            <li key={l.texto} style={{ display: "grid", gridTemplateColumns: "10px 1fr", gap: 10, alignItems: "baseline", fontSize: 15, lineHeight: 1.4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: TONO[l.tono] || C.tenue, transform: "translateY(-1px)" }} />
              <span>{l.texto}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Un embudo: cada barra sobre la primera (nunca pasa del 100 %) y, entre dos, cuántos se
// van. La caída más grande va en rojo: es lo primero que hay que mirar. Sin `caidas`
// (el camino, donde se puede saltar un escalón) solo las barras.
function Embudo({ pasos, minimo = 5, caidas = true }) {
  const primero = Math.max(1, pasos[0]?.n || 0);
  let peor = -1;
  let maxPerdidos = 0;
  pasos.forEach((p, i) => {
    if (!i || pasos[i - 1].n < minimo) return;
    const perdidos = pasos[i - 1].n - p.n;
    if (perdidos > maxPerdidos) { maxPerdidos = perdidos; peor = i; }
  });
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {pasos.map((p, i) => {
        const ancho = Math.min(100, pct(p.n, primero));
        const perdidos = i ? pasos[i - 1].n - p.n : 0;
        return (
          <div key={p.nombre}>
            {caidas && i > 0 && perdidos > 0 && (
              <div style={{ fontSize: 12, color: i === peor ? C.mal : C.tenue, fontWeight: i === peor ? 600 : 400, padding: "0 0 2px 2px" }}>
                ↓ se van {perdidos} ({pct(perdidos, pasos[i - 1].n)} %)
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "minmax(110px, 170px) minmax(0, 1fr) 76px", gap: 10, alignItems: "center", fontSize: 14 }}>
              <span style={{ overflowWrap: "anywhere" }}>{p.nombre}</span>
              <div style={{ background: C.hueso, borderRadius: 4, height: 18, overflow: "hidden" }}>
                <div style={{ width: `${ancho}%`, minWidth: p.n ? 3 : 0, background: C.azul, height: "100%", borderRadius: 4 }} />
              </div>
              <span style={{ textAlign: "right", ...num }}>
                <b>{p.n}</b> <span style={{ color: C.tenue }}>{pct(p.n, primero)} %</span>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Camino({ d }) {
  const pasos = [
    { nombre: "Llegan", n: d.visitas },
    { nombre: "Prueban la demo", n: d.prueban },
    { nombre: "Abren el alta", n: d.abrenAlta },
    { nombre: "Alta o contacto", n: d.convierten },
  ];
  return (
    <div style={panel}>
      <h2 style={{ ...h2, display: "flex", alignItems: "center", gap: 6 }}>
        El camino
        <Info>Cada visita cuenta en cada escalón al que llegó. Se puede abrir el alta sin pasar por la demo, así que un escalón no sale siempre del anterior.</Info>
      </h2>
      <Embudo pasos={pasos} caidas={false} />
    </div>
  );
}

// Cada canal con su camino: una visita del canal que más trae no vale nada si nadie se queda.
function Canales({ canales, total }) {
  if (!canales.length) return null;
  const max = Math.max(1, ...canales.map((c) => c.visitas));
  const celda = { padding: "7px 0 7px 12px", textAlign: "right", whiteSpace: "nowrap", ...num };
  return (
    <div style={panel}>
      <h2 style={{ ...h2, display: "flex", alignItems: "center", gap: 6 }}>
        De dónde llegan
        <Info>El ?ref= del enlace si lo traía; si no, la web de la que venía. «Sin saber»: escribieron la dirección o venían de una app que no lo dice (Instagram en su navegador, WhatsApp…).</Info>
      </h2>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ color: C.tenue }}>
              <th style={{ textAlign: "left", fontWeight: 500, padding: "4px 0" }}>Canal</th>
              <th style={{ ...celda, fontWeight: 500 }}>Visitas</th>
              <th style={{ ...celda, fontWeight: 500 }}>Demo</th>
              <th style={{ ...celda, fontWeight: 500 }}>Altas</th>
              <th style={{ ...celda, fontWeight: 500 }}>Convierte</th>
            </tr>
          </thead>
          <tbody>
            {canales.map((c) => {
              const conv = pct(c.convierten, c.visitas);
              return (
                <tr key={c.canal} style={{ borderTop: `1px solid ${C.borde}` }}>
                  <td style={{ padding: "7px 0", minWidth: 150 }}>
                    <div style={{ overflowWrap: "anywhere", color: c.canal === "Sin saber" ? C.suave : C.texto }}>{c.canal}</div>
                    <div style={{ background: C.hueso, height: 4, borderRadius: 2, marginTop: 4 }}>
                      <div style={{ width: `${pct(c.visitas, max)}%`, height: "100%", borderRadius: 2, background: tinte(C.azul, 70) }} />
                    </div>
                  </td>
                  <td style={celda}>{c.visitas} <span style={{ color: C.tenue }}>{pct(c.visitas, total)} %</span></td>
                  <td style={celda}>{c.demo ? `${pct(c.demo, c.visitas)} %` : <span style={{ color: C.tenue }}>—</span>}</td>
                  <td style={celda}>{c.altas + c.interesados || <span style={{ color: C.tenue }}>0</span>}</td>
                  <td style={{ ...celda, fontWeight: 600, color: !c.convierten ? C.tenue : conv >= 5 ? C.ok : C.texto }}>{c.convierten ? `${conv} %` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Demo({ demo }) {
  const pasos = demo.pasos;
  if (!pasos.length || !pasos[0].n) {
    return (
      <div style={panel}>
        <h2 style={h2}>La demo, paso a paso</h2>
        <p style={{ color: C.suave, fontSize: 14, margin: 0 }}>
          Nadie ha hecho aún la demo de ahora{demo.otras ? ` (${demo.otras} hicieron versiones anteriores, que no se mezclan)` : ""}.
        </p>
      </div>
    );
  }
  return (
    <div style={panel}>
      <h2 style={{ ...h2, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        La demo, paso a paso
        <span style={{ fontWeight: 400, color: C.tenue, fontSize: 13 }}>
          desde el {fecha(demo.desde)} · {demo.convierten} de {pasos[0].n} acabaron en alta o contacto
        </span>
        <Info>
          Solo la demo de ahora: cuando cambian sus pasos, las versiones anteriores no se mezclan
          {demo.otras ? ` (${demo.otras} ${demo.otras === 1 ? "visita" : "visitas"} con otra versión en estas fechas)` : ""}.
          Un paso cuenta a quien llegó a él o más allá.
        </Info>
      </h2>
      {pasos[0].n < 10 && <p style={{ fontSize: 13, color: C.ojoTexto, margin: "0 0 10px" }}>Aún pocas personas: cada una mueve mucho los porcentajes.</p>}
      <Embudo pasos={pasos} />
    </div>
  );
}

function Formulario({ f }) {
  if (!f.abren) return null;
  const pasos = [
    { nombre: "Lo abren", n: f.abren },
    { nombre: "Escriben algo", n: Math.max(f.escriben, f.terminan) },
    { nombre: "Lo terminan", n: f.terminan },
  ];
  return (
    <div style={panel}>
      <h2 style={h2}>El alta</h2>
      <Embudo pasos={pasos} minimo={3} />
      {(f.dejan.length > 0 || f.fallos > 0) && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12, fontSize: 13 }}>
          {f.dejan.map((x) => (
            <span key={x.nombre} style={{ padding: "3px 8px", borderRadius: 999, background: C.ojoFondo, color: C.ojoTexto }}>
              la dejan tras «{x.nombre}»: {x.n}
            </span>
          ))}
          {f.fallos > 0 && <span style={{ padding: "3px 8px", borderRadius: 999, background: C.malFondo, color: C.mal }}>fallaron al enviar: {f.fallos}</span>}
        </div>
      )}
    </div>
  );
}

// Una barra por día con sus visitas; los días con alta o contacto llevan su punto verde.
function PorDia({ dias }) {
  const max = Math.max(1, ...dias.map((d) => d.visitantes));
  const mejor = dias.reduce((m, d) => (d.visitantes > (m?.visitantes || 0) ? d : m), null);
  return (
    <div style={panel}>
      <h2 style={{ ...h2, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
        Visitas cada día
        {mejor && <span style={{ fontWeight: 400, color: C.tenue, fontSize: 13 }}>el mejor, {fecha(mejor.dia)} con {mejor.visitantes} · <span style={{ color: C.ok }}>●</span> día con alta</span>}
      </h2>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 110 }} role="img"
        aria-label={`${dias.reduce((s, d) => s + d.visitantes, 0)} visitas en ${dias.length} días`}>
        {dias.map((d) => (
          <div key={d.dia} title={`${fecha(d.dia)}: ${d.visitantes} visitas${d.convierten ? `, ${d.convierten} con alta o contacto` : ""}`}
            style={{ flex: 1, minWidth: 2, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: 3 }}>
            {d.convierten > 0 && <span style={{ width: 6, height: 6, borderRadius: 3, background: C.ok, flex: "none" }} />}
            <div style={{ width: "100%", height: `${Math.max(2, (100 * d.visitantes) / max)}%`, background: d.visitantes ? C.azul : C.hueso, borderRadius: 2 }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.tenue, marginTop: 4 }}>
        <span>{fecha(dias[0].dia)}</span><span>{fecha(dias.at(-1).dia)}</span>
      </div>
    </div>
  );
}

function Lista({ titulo, filas, vacio, columna }) {
  const max = Math.max(1, ...filas.map((f) => f.n));
  return (
    <div>
      <h3 style={{ fontSize: 14, fontWeight: 650, margin: "0 0 8px" }}>{titulo}</h3>
      {!filas.length ? <p style={{ color: C.suave, fontSize: 14, margin: 0 }}>{vacio}</p> : (
        <div style={{ display: "grid", gap: 4 }}>
          {filas.map((f) => (
            <div key={f.nombre} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, fontSize: 13, position: "relative", padding: "3px 6px" }}>
              <div style={{ position: "absolute", inset: 0, width: `${pct(f.n, max)}%`, background: C.azulFondo, borderRadius: 4 }} />
              <span style={{ position: "relative", overflowWrap: "anywhere" }}>{f.nombre}</span>
              <span style={{ position: "relative", ...num }}>{f.n}</span>
            </div>
          ))}
        </div>
      )}
      {columna && <div style={{ fontSize: 12, color: C.tenue, marginTop: 4 }}>{columna}</div>}
    </div>
  );
}

// Lo de detalle: sirve para buscar algo concreto, no para leerlo cada día. Plegado.
function Detalle({ d }) {
  return (
    <details style={panel}>
      <summary style={{ cursor: "pointer", fontWeight: 650, fontSize: "0.95rem" }}>Más detalle: páginas, toques, webs y países</summary>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, marginTop: 14 }}>
        <Lista titulo="Por dónde entran" filas={d.entradas} vacio="Sin visitas." columna="visitas que empezaron en esa página" />
        <Lista titulo="Qué páginas ven" filas={d.paginas} vacio="Sin visitas." columna="visitas que la vieron" />
        <Lista titulo="Qué tocan" filas={d.clics} vacio="Nadie ha tocado nada aún." columna="visitas que lo tocaron" />
        <Lista titulo="Desde qué web" filas={d.origenes} vacio="Todos escribieron la dirección o venían de una app." columna="visitas" />
        <Lista titulo="Desde qué país" filas={d.paises} vacio="Aún no hay visitas con país." columna="visitas" />
      </div>
    </details>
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
        sale arriba en «De dónde llegan», con sus altas.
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
    setError(null);
    fetch(`/api/admin/web?dias=${dias}`).then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo cargar");
      setDatos(d);
    }).catch((e) => setError(String(e?.message || e)));
  }, [dias]);

  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {RANGOS.map(([n, t]) => (
          <button key={n} type="button" onClick={() => setDias(n)} aria-current={dias === n ? "true" : undefined} style={solapa(dias === n)}>{t}</button>
        ))}
      </div>

      {error && <p style={{ color: C.mal }}>{error}</p>}
      {!datos && !error && <p style={{ color: C.suave }}>Cargando…</p>}
      {datos && (
        <>
          <Cifras d={datos} />
          <Lecturas lecturas={datos.lecturas} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: 12 }}>
            <Camino d={datos} />
            <PorDia dias={datos.porDia} />
          </div>
          <Canales canales={datos.canales} total={datos.visitas} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: 12 }}>
            <Demo demo={datos.demo} />
            <Formulario f={datos.formulario} />
          </div>
          <Detalle d={datos} />
        </>
      )}

      <EnlaceConRef flash={flash} />
      <EsteDispositivo />
    </div>
  );
}
