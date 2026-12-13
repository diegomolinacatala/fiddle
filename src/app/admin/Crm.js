"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEnVivo } from "@/app/useEnVivo";
import {
  SEGUNDOS_DESHACER, fechaCorta, conTransicion, nombreDeTransicion, Ico, Avatar, Aviso, Ventana, Opciones, CSS_TABLERO,
} from "@/app/admin/tablero";
import {
  ETAPAS, PRIORIDADES, RESPONSABLES, PERSONAS, TIPOS_A_MANO, MAX,
  conEstado, agenda, cifras, coincide, ordenar, etapaDe, nombreDeEtapa, nombreDeTipo,
} from "@/lib/cartera";
import EnLaApp from "@/app/admin/crm/EnLaApp";

// ============================================================================
// EL CRM DE VÍCTOR Y DIEGO (/admin/crm)
// ----------------------------------------------------------------------------
// Las cafeterías con las que hablamos y en qué punto está cada una (lib/cartera.js).
// Va a la par con `Tiendas/` del vault (`npm run cartera`). Se arma con las piezas de
// los tableros del admin (app/admin/tablero.js), con el vidrio de la app.
//
// Es sobre todo para MIRAR (13-12-2026, lo pidió Víctor): lo apunta Claude, que junta
// el vault, nuestras conversaciones y el grupo de WhatsApp. A mano: crear una
// cafetería, moverla de etapa (arrastrando o en su ficha), el próximo paso y apuntar
// algo que pasó. Nada más.
//
// - «Hoy»: lo que toca, de lo que importa (se pasó la fecha, hoy, esta semana, se
//   enfrían, sin próximo paso) y las tiendas que se dieron de alta solas sin ficha.
// - «Embudo»: una columna por etapa; se arrastra para cambiarla.
// - «Lista»: todas, en una tabla que se ordena.
// - «En fiddle»: las tiendas de la app comparadas (lo que antes era /admin/crm).
// - Las de «No volvemos» y las cerradas no salen salvo con «Todas»: visitamos muchas
//   cafeterías a las que no vamos a volver.
// - La ficha guarda al cerrar, como una tarea. Borrar algo del historial no pregunta:
//   el aviso de abajo lleva «Deshacer».
// - Teclas: N cafetería nueva, / buscar, Z deshacer.
// ============================================================================

const SEGUNDOS_EN_VIVO = 10;
const VISTAS = [
  { id: "hoy", nombre: "Hoy", icono: "hoy" },
  { id: "embudo", nombre: "Embudo", icono: "columnas" },
  { id: "lista", nombre: "Lista", icono: "lista" },
  { id: "app", nombre: "En fiddle", icono: "grafica" },
];
const CLAVE_VISTA = "fiddle:crm-vista";

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const diaCorto = (f) => (f ? fechaCorta(`${f}T12:00:00`) : "");
const euros = (n) => `${Math.round(n).toLocaleString("es-ES")} €`;
const personaDe = (id) => PERSONAS.find((p) => p.id === id) || null;
const esDe = (c, quien) => quien === "todas" || c.quien === quien || c.quien === "ambos";
function sinTexto(dias) {
  if (dias == null) return "";
  if (dias === 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 14) return `hace ${dias} días`;
  if (dias < 60) return `hace ${Math.round(dias / 7)} sem`;
  return `hace ${Math.round(dias / 30)} meses`;
}

export default function Crm() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [vista, setVista] = useState("hoy");
  const [quien, setQuien] = useState("todas");
  const [todas, setTodas] = useState(false);
  const [busca, setBusca] = useState("");
  const [abierta, setAbierta] = useState(null); // id de la cuenta en la ficha
  const [creando, setCreando] = useState(false);
  const [dicho, setDicho] = useState(null);
  const [orden, setOrden] = useState({ campo: "prioridad", sube: true });
  const [arrastrada, setArrastrada] = useState(null);
  const [encima, setEncima] = useState(null);
  const enVuelo = useRef(0);
  const raiz = useRef(null);
  const busqueda = useRef(null);
  const hoy = hoyLocal();

  useEffect(() => {
    const v = localStorage.getItem(CLAVE_VISTA);
    if (VISTAS.some((x) => x.id === v)) setVista(v);
  }, []);
  const elegirVista = (v) => { setVista(v); try { localStorage.setItem(CLAVE_VISTA, v); } catch { /* sin sitio */ } };

  const decir = useCallback((texto, deshacer = null) => setDicho({ texto, n: Date.now(), deshacer }), []);
  useEffect(() => {
    if (!dicho) return undefined;
    const t = setTimeout(() => setDicho(null), dicho.deshacer ? SEGUNDOS_DESHACER * 1000 : 2600);
    return () => clearTimeout(t);
  }, [dicho]);
  const deshacerDicho = useCallback(() => {
    if (!dicho?.deshacer) return;
    setDicho(null);
    dicho.deshacer();
  }, [dicho]);

  const cargar = useCallback(async ({ callado = false } = {}) => {
    try {
      const r = await fetch("/api/admin/cartera", { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo cargar");
      if (enVuelo.current === 0) setDatos(d);
      setError(null);
    } catch (e) {
      if (!callado) setError(String(e?.message || e));
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  // Lo que apunta el otro (o Claude al sincronizar) aparece solo.
  useEnVivo({ url: "/api/admin/cartera?huella=1", huella: datos?.huella, alCambiar: () => cargar({ callado: true }), cada: SEGUNDOS_EN_VIVO * 1000, activo: Boolean(datos) });

  async function pedir(url, method, cuerpo) {
    enVuelo.current++;
    try {
      const r = await fetch(url, { method, headers: cuerpo ? { "Content-Type": "application/json" } : undefined, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo guardar");
      return d;
    } finally {
      enVuelo.current--;
    }
  }
  const ponCuenta = (c) => setDatos((d) => ({ ...d, cuentas: d.cuentas.some((x) => x.id === c.id) ? d.cuentas.map((x) => (x.id === c.id ? c : x)) : [...d.cuentas, c] }));
  const ponActividad = (a) => a && setDatos((d) => ({ ...d, actividades: [a, ...d.actividades.filter((x) => x.id !== a.id)] }));
  const quitaActividad = (id) => setDatos((d) => ({ ...d, actividades: d.actividades.filter((x) => x.id !== id) }));

  /** Guarda cambios de una cuenta; se pinta al momento y vuelve si falla. */
  async function cambiar(cuenta, cambios, { animar = false } = {}) {
    const pinta = () => ponCuenta({ ...cuenta, ...cambios });
    if (animar) conTransicion(pinta); else pinta();
    try {
      const r = await pedir(`/api/admin/cartera?id=${encodeURIComponent(cuenta.id)}`, "PATCH", cambios);
      ponCuenta(r.cuenta);
      ponActividad(r.actividad);
      return r;
    } catch (e) {
      ponCuenta(cuenta);
      decir(e.message);
      return null;
    }
  }
  function moverEtapa(cuenta, etapa) {
    if (cuenta.etapa === etapa) return;
    const antes = cuenta;
    cambiar(cuenta, { etapa }, { animar: true }).then((r) => {
      if (!r) return;
      decir(`A «${nombreDeEtapa(etapa)}»`, async () => {
        // Deshacer quita también la línea que dejó en el historial.
        if (r.actividad) { quitaActividad(r.actividad.id); pedir(`/api/admin/cartera/actividad?id=${encodeURIComponent(r.actividad.id)}`, "DELETE").catch(() => null); }
        const v = await cambiar(r.cuenta, { etapa: antes.etapa }, { animar: true });
        if (v?.actividad) { quitaActividad(v.actividad.id); pedir(`/api/admin/cartera/actividad?id=${encodeURIComponent(v.actividad.id)}`, "DELETE").catch(() => null); }
      });
    });
  }

  async function crear(cuerpo) {
    const c = await pedir("/api/admin/cartera", "POST", cuerpo);
    ponCuenta(c);
    setCreando(false);
    setAbierta(c.id);
  }
  async function desdeAlta(alta) {
    try {
      const c = await pedir(`/api/admin/cartera?alta=${encodeURIComponent(alta.slug)}`, "POST");
      setDatos((d) => ({ ...d, cuentas: [...d.cuentas, c], altas: d.altas.filter((x) => x.slug !== alta.slug) }));
      setAbierta(c.id);
    } catch (e) {
      decir(e.message);
    }
  }
  async function apuntar(cuerpo) {
    const a = await pedir("/api/admin/cartera/actividad", "POST", cuerpo);
    ponActividad(a);
    return a;
  }
  function borrarActividad(a) {
    quitaActividad(a.id);
    const hecho = pedir(`/api/admin/cartera/actividad?id=${encodeURIComponent(a.id)}`, "DELETE").then(() => true, (e) => { ponActividad(a); decir(e.message); return false; });
    decir("Quitado del historial", () => hecho.then(async (ok) => {
      if (!ok) return;
      ponActividad(a);
      try { ponActividad(await pedir(`/api/admin/cartera/actividad?id=${encodeURIComponent(a.id)}`, "PATCH", { borrada: false })); } catch (e) { quitaActividad(a.id); decir(e.message); }
    }));
  }

  // ------------------------------------------------------------- lo que se ve
  const cuentas = useMemo(() => (datos ? conEstado(datos.cuentas, datos.actividades, { hoy }) : []), [datos, hoy]);
  const visibles = useMemo(() => cuentas.filter((c) => esDe(c, quien) && coincide(c, busca) && (todas || busca.trim() || (c.prioridad !== "baja" && etapaDe(c.etapa).abierta))), [cuentas, quien, busca, todas]);
  const grupos = useMemo(() => agenda(visibles, { hoy }), [visibles, hoy]);
  const numeros = useMemo(() => cifras(cuentas.filter((c) => esDe(c, quien))), [cuentas, quien]);
  const actividadesDe = useMemo(() => {
    const por = new Map();
    for (const a of datos?.actividades || []) {
      if (!por.has(a.cuenta)) por.set(a.cuenta, []);
      por.get(a.cuenta).push(a);
    }
    for (const l of por.values()) l.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (a.creado < b.creado ? 1 : -1)));
    return por;
  }, [datos]);
  const ficha = abierta ? cuentas.find((c) => c.id === abierta) : null;
  const ocultas = cuentas.filter((c) => esDe(c, quien) && (c.prioridad === "baja" || !etapaDe(c.etapa).abierta)).length;

  // ------------------------------------------------------------- teclas
  useEffect(() => {
    function alTeclear(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (raiz.current?.querySelector("dialog[open]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && dicho?.deshacer) { e.preventDefault(); deshacerDicho(); }
      else if (k === "n") { e.preventDefault(); setCreando(true); }
      else if (k === "/") { e.preventDefault(); busqueda.current?.focus(); }
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  });

  const etapasDelEmbudo = ETAPAS.filter((e) => e.abierta || todas);

  return (
    <div className="tk cr" ref={raiz}>
      <style>{CSS_TABLERO + CSS_CRM}</style>

      <header className="tk-barra">
        <a className="tk-volver" href="/admin" title="Volver a fiddle"><Ico n="volver" s={18} /><span>fiddle</span></a>
        <h1 className="tk-titulo">CRM</h1>
        <nav className="cr-vistas" aria-label="Vista">
          {VISTAS.map((v) => (
            <button key={v.id} type="button" aria-pressed={vista === v.id} onClick={() => elegirVista(v.id)}>
              <Ico n={v.icono} s={15} /><span>{v.nombre}</span>
            </button>
          ))}
        </nav>
        <div className="tk-filtros">
          <div className="tk-gente">
            {PERSONAS.map((p) => (
              <button key={p.id} type="button" className="tk-persona" aria-pressed={quien === p.id} title={`Las de ${p.nombre}`} onClick={() => setQuien(quien === p.id ? "todas" : p.id)}>
                <Avatar persona={p} tam={28} />
              </button>
            ))}
          </div>
          <span className="tk-raya" />
          <button type="button" className="tk-chip" aria-pressed={todas} onClick={() => setTodas(!todas)} title="Incluye las de «No volvemos», en pausa y las que no siguen">
            <Ico n="ojo" s={14} /> {todas ? "Todas" : `Todas (+${ocultas})`}
          </button>
        </div>
        <label className="tk-busca">
          <Ico n="lupa" s={15} />
          <input ref={busqueda} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar cafetería" />
          <kbd className="tk-tecla">/</kbd>
        </label>
        <button type="button" className="tk-btn" onClick={() => setCreando(true)}><Ico n="mas" s={16} /> Nueva</button>
      </header>

      {error && <div className="tk-error">{error} <button type="button" className="tk-btn-suave tk-btn" onClick={() => cargar()}>Reintentar</button></div>}

      {datos && vista !== "app" && (
        <div className="cr-cifras">
          {ETAPAS.filter((e) => e.abierta).map((e) => (
            <span key={e.id} className="cr-cifra" style={{ "--c": e.color }}>
              <i /> {e.nombre} <b>{numeros.porEtapa[e.id] || 0}</b>
            </span>
          ))}
          <span className="cr-cifra cr-cifra-dinero" title="Lo que suman las cuotas de los clientes al mes">{euros(numeros.mensual)}/mes</span>
          {numeros.prometido > 0 && <span className="cr-cifra" title="Lo que pagarían las que quieren pagar">+{euros(numeros.prometido)} si pagan</span>}
        </div>
      )}

      {!datos && !error && <div className="cr-cuerpo"><div className="tk-fantasma" style={{ height: 180 }} /></div>}

      {datos && vista === "hoy" && (
        <div className="cr-cuerpo cr-hoy">
          {datos.altas.length > 0 && (
            <section className="cr-panel">
              <h2>Se dieron de alta solas <span className="tk-cuenta">{datos.altas.length}</span></h2>
              <p className="cr-pista">Aún no están en el CRM. Entran en «Probando», con quien la dio de alta.</p>
              {datos.altas.map((a) => (
                <div key={a.slug} className="cr-fila">
                  <Ico n="tienda" s={16} />
                  <span className="cr-fila-nombre">{a.nombre}</span>
                  <span className="cr-fila-dato">/{a.slug} · {fechaCorta(a.fecha)}{a.ref ? ` · ${a.ref}` : ""}</span>
                  <button type="button" className="tk-btn cr-btn-mini" onClick={() => desdeAlta(a)}><Ico n="mas" s={14} /> Al CRM</button>
                </div>
              ))}
            </section>
          )}
          {grupos.map((g) => (
            <section key={g.id} className="cr-panel" data-grupo={g.id}>
              <h2>{g.nombre} <span className="tk-cuenta">{g.cuentas.length}</span></h2>
              <p className="cr-pista">{g.pista}</p>
              {g.cuentas.map((c) => <Fila key={c.id} cuenta={c} hoy={hoy} onAbrir={() => setAbierta(c.id)} />)}
            </section>
          ))}
          {!grupos.length && !datos.altas.length && (
            <div className="cr-vacio">
              <Ico n="check" s={28} />
              <strong>Nada pendiente</strong>
              <span>{datos.cuentas.length ? "Todo lo que importa tiene su próximo paso con fecha." : "Aún no hay cafeterías: «Nueva» o `npm run cartera` con el vault."}</span>
            </div>
          )}
        </div>
      )}

      {datos && vista === "embudo" && (
        <div className="tk-tablero cr-embudo">
          {etapasDelEmbudo.map((e) => {
            const lista = visibles.filter((c) => c.etapa === e.id).sort(ordenar);
            return (
              <section
                key={e.id} className="tk-lista" style={{ "--c": e.color }} data-encima={encima === e.id ? "" : undefined}
                onDragOver={(ev) => { if (!arrastrada) return; ev.preventDefault(); ev.dataTransfer.dropEffect = "move"; if (encima !== e.id) setEncima(e.id); }}
                onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) setEncima(null); }}
                onDrop={(ev) => { ev.preventDefault(); const c = cuentas.find((x) => x.id === arrastrada); setArrastrada(null); setEncima(null); if (c) moverEtapa(c, e.id); }}
              >
                <header className="tk-lista-cabeza">
                  <i className="cr-punto" />
                  <h2>{e.nombre}</h2>
                  <span className="tk-cuenta">{lista.length}</span>
                </header>
                <div className="tk-lista-cuerpo">
                  {lista.map((c) => (
                    <Carta
                      key={c.id} cuenta={c} hoy={hoy} arrastrada={arrastrada === c.id}
                      onAbrir={() => setAbierta(c.id)}
                      onEmpezar={(ev) => { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", c.id); setTimeout(() => setArrastrada(c.id), 0); }}
                      onAcabar={() => { setArrastrada(null); setEncima(null); }}
                    />
                  ))}
                  {!lista.length && <p className="tk-vacia">Ninguna</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {datos && vista === "lista" && (
        <div className="cr-cuerpo">
          <Tabla cuentas={visibles} orden={orden} onOrden={setOrden} onAbrir={(c) => setAbierta(c.id)} />
        </div>
      )}

      {vista === "app" && <div className="cr-cuerpo cr-app"><EnLaApp /></div>}

      {ficha && (
        <Ficha
          key={ficha.id} cuenta={ficha} hoy={hoy} actividades={actividadesDe.get(ficha.id) || []} tiendas={datos.tiendas}
          onGuardar={(cambios) => cambiar(ficha, cambios)}
          onApuntar={apuntar} onBorrarActividad={borrarActividad}
          onCerrar={() => setAbierta(null)}
        />
      )}
      {creando && <Nueva yo={datos?.yo} onCrear={crear} onCerrar={() => setCreando(false)} />}
      {dicho && <Aviso dicho={dicho} raiz={raiz} abiertas={`${abierta}|${creando}`} onDeshacer={deshacerDicho} />}
    </div>
  );
}

// ------------------------------------------------------------- piezas
function Etapa({ id }) {
  const e = etapaDe(id);
  return <span className="cr-etapa" style={{ "--c": e.color }}>{e.nombre}</span>;
}

/** Cuándo toca el próximo paso: en rojo si ya pasó. */
function Cuando({ cuenta, hoy }) {
  if (!cuenta.proxima_fecha) return null;
  const tono = cuenta.proxima_fecha < hoy ? "mal" : cuenta.proxima_fecha === hoy ? "hoy" : "";
  return <span className="cr-cuando" data-tono={tono || undefined}><Ico n="calendario" s={13} />{cuenta.proxima_fecha === hoy ? "hoy" : diaCorto(cuenta.proxima_fecha)}</span>;
}

function Fila({ cuenta: c, hoy, onAbrir }) {
  const p = personaDe(c.quien);
  return (
    <button type="button" className="cr-fila cr-fila-boton" onClick={onAbrir}>
      {c.prioridad === "alta" ? <span className="cr-estrella" title="Importante"><Ico n="estrella" s={15} /></span> : <span className="cr-hueco" />}
      <span className="cr-fila-nombre">{c.nombre}</span>
      <Etapa id={c.etapa} />
      <span className="cr-fila-paso">{c.proximo || <i>Sin próximo paso</i>}</span>
      <Cuando cuenta={c} hoy={hoy} />
      <span className="cr-fila-dato" title="Lo último apuntado">{c.diasSin != null ? sinTexto(c.diasSin) : ""}</span>
      {p ? <Avatar persona={p} tam={22} /> : c.quien === "ambos" ? <span className="tk-avatares">{PERSONAS.map((x) => <Avatar key={x.id} persona={x} tam={22} />)}</span> : <span className="cr-hueco" />}
    </button>
  );
}

function Carta({ cuenta: c, hoy, arrastrada, onAbrir, onEmpezar, onAcabar }) {
  const p = personaDe(c.quien);
  return (
    <article
      className="tk-carta cr-carta" draggable onDragStart={onEmpezar} onDragEnd={onAcabar} onClick={onAbrir}
      data-arrastrada={arrastrada ? "" : undefined} data-fria={c.fria ? "" : undefined}
      style={{ viewTransitionName: nombreDeTransicion(`cr${c.id}`) }}
      tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onAbrir(); }}
    >
      <p className="tk-carta-titulo">
        {c.prioridad === "alta" && <span className="cr-estrella" title="Importante"><Ico n="estrella" s={13} /></span>} {c.nombre}
      </p>
      {c.proximo && <p className="cr-carta-paso">{c.proximo}</p>}
      <div className="tk-carta-pie">
        <Cuando cuenta={c} hoy={hoy} />
        {c.negocio && <span className="tk-carta-dato" title={`En fiddle: /${c.negocio}`}><Ico n="tienda" s={13} /></span>}
        <span className="tk-carta-dato" style={{ flex: 1 }} title="Lo último apuntado">{c.fria ? "se enfría · " : ""}{sinTexto(c.diasSin)}</span>
        {p ? <Avatar persona={p} tam={20} /> : c.quien === "ambos" ? <span className="tk-avatares">{PERSONAS.map((x) => <Avatar key={x.id} persona={x} tam={20} />)}</span> : null}
      </div>
    </article>
  );
}

const COLUMNAS_TABLA = [
  { id: "nombre", nombre: "Cafetería", valor: (c) => c.nombre.toLowerCase() },
  { id: "etapa", nombre: "Etapa", valor: (c) => ETAPAS.findIndex((e) => e.id === c.etapa) },
  { id: "prioridad", nombre: "", valor: (c) => ({ alta: 0, media: 1, baja: 2 })[c.prioridad] },
  { id: "proximo", nombre: "Próximo paso", valor: (c) => (c.proximo || "~").toLowerCase() },
  { id: "proxima_fecha", nombre: "Cuándo", valor: (c) => c.proxima_fecha || "9999" },
  { id: "diasSin", nombre: "Último", valor: (c) => c.diasSin ?? 1e9 },
  { id: "quien", nombre: "Quién", valor: (c) => c.quien || "~" },
  { id: "plan", nombre: "Plan", valor: (c) => (c.plan || "~").toLowerCase() },
];

function Tabla({ cuentas, orden, onOrden, onAbrir }) {
  const col = COLUMNAS_TABLA.find((x) => x.id === orden.campo) || COLUMNAS_TABLA[0];
  const lista = [...cuentas].sort((a, b) => {
    const x = col.valor(a);
    const y = col.valor(b);
    const r = x < y ? -1 : x > y ? 1 : a.nombre.localeCompare(b.nombre, "es");
    return orden.sube ? r : -r;
  });
  return (
    <section className="cr-panel cr-tabla-caja">
      <table className="cr-tabla">
        <thead>
          <tr>
            {COLUMNAS_TABLA.map((x) => (
              <th key={x.id} aria-sort={orden.campo === x.id ? (orden.sube ? "ascending" : "descending") : undefined}>
                <button type="button" onClick={() => onOrden({ campo: x.id, sube: orden.campo === x.id ? !orden.sube : true })}>
                  {x.nombre || <Ico n="estrella" s={13} />}{orden.campo === x.id ? (orden.sube ? " ↑" : " ↓") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lista.map((c) => (
            <tr key={c.id} onClick={() => onAbrir(c)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") onAbrir(c); }}>
              <td className="cr-tabla-nombre">{c.nombre}{c.negocio && <span className="cr-tabla-tienda"> /{c.negocio}</span>}</td>
              <td><Etapa id={c.etapa} /></td>
              <td>{c.prioridad === "alta" ? <span className="cr-estrella"><Ico n="estrella" s={14} /></span> : c.prioridad === "baja" ? <span className="cr-tenue">—</span> : ""}</td>
              <td className="cr-tabla-paso">{c.proximo || ""}</td>
              <td>{c.proxima_fecha ? diaCorto(c.proxima_fecha) : ""}</td>
              <td className="cr-tenue">{sinTexto(c.diasSin)}</td>
              <td>{RESPONSABLES.find((r) => r.id === c.quien)?.nombre || ""}</td>
              <td className="cr-tenue">{c.plan || ""}{c.cuota ? ` · ${euros(c.cuota)}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!lista.length && <p className="tk-vacia">Ninguna con estos filtros.</p>}
    </section>
  );
}

// ------------------------------------------------------------- la ficha
const QUIENES = [{ id: null, nombre: "Nadie" }, ...RESPONSABLES];
const DATOS = [
  { id: "sector", nombre: "Sector", pista: "cafetería de especialidad" },
  { id: "direccion", nombre: "Dirección" },
  { id: "origen", nombre: "Cómo llegó", pista: "visita, Instagram, alta sola…" },
  { id: "competencia", nombre: "Tarjeta que ya usa" },
  { id: "plan", nombre: "Plan", pista: "Pro, Básico…" },
];

function Ficha({ cuenta, hoy, actividades, tiendas, onGuardar, onApuntar, onBorrarActividad, onCerrar }) {
  const campos = ["nombre", "etapa", "prioridad", "quien", "proximo", "proxima_fecha", "negocio", "sector", "direccion", "origen", "competencia", "plan", "cuota", "motivo"];
  // Como estaba al abrirla: si el otro la cambia mientras, lo suyo no cuenta como cambio de aquí.
  const [inicial] = useState(() => Object.fromEntries(campos.map((k) => [k, cuenta[k] ?? (k === "cuota" ? "" : k === "quien" || k === "negocio" || k === "proxima_fecha" ? null : "")])));
  const [f, setF] = useState(inicial);
  const [error, setError] = useState(null);
  const pon = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const cambios = Object.fromEntries(campos.filter((k) => String(f[k] ?? "") !== String(inicial[k] ?? "")).map((k) => [k, f[k]]));
  const cambiado = Object.keys(cambios).length > 0;
  const [masDatos, setMasDatos] = useState(false);

  async function cerrar() {
    if (cambiado) {
      if (!String(f.nombre).trim()) { setError("Falta el nombre"); return; }
      const r = await onGuardar(cambios);
      if (!r) return;
    }
    onCerrar();
  }

  const cerrada = !etapaDe(f.etapa).abierta;
  const tienda = tiendas.find((t) => t.slug === f.negocio);
  return (
    <Ventana titulo={<><Etapa id={f.etapa} /> {f.nombre || "Sin nombre"}</>} pista={cambiado ? "Se guarda al cerrar" : cuenta.autor ? null : "Entró del vault"} cambiado={cambiado} onCerrar={cerrar} ancho={920}>
      <div className="cr-ficha">
        <div className="cr-ficha-izq">
          <span className="tk-rotulo">Etapa</span>
          <Opciones opciones={ETAPAS.map((e) => ({ id: e.id, nombre: e.nombre, color: e.color }))} valor={f.etapa} onCambio={(v) => pon("etapa", v)} />
          {(cerrada || f.motivo) && (
            <>
              <span className="tk-rotulo">Por qué {f.etapa === "pausada" ? "se paró" : "no sigue"}</span>
              <textarea className="tk-campo" rows={2} value={f.motivo || ""} onChange={(e) => pon("motivo", e.target.value)} maxLength={MAX.largo} placeholder="Ya usa otra tarjeta, no quiere pagar…" />
            </>
          )}
          <span className="tk-rotulo">Próximo paso</span>
          <div className="cr-paso">
            <input className="tk-campo" value={f.proximo || ""} onChange={(e) => pon("proximo", e.target.value)} maxLength={MAX.texto} placeholder="Pasar a mediodía, mandar el correo…" />
            <input className="tk-campo cr-fecha" type="date" value={f.proxima_fecha || ""} onChange={(e) => pon("proxima_fecha", e.target.value || null)} aria-label="Cuándo" />
          </div>
          <div className="cr-atajos">
            {[["Hoy", 0], ["Mañana", 1], ["En una semana", 7]].map(([n, d]) => (
              <button key={n} type="button" className="tk-chip" onClick={() => pon("proxima_fecha", sumaDias(hoy, d))}>{n}</button>
            ))}
            {f.proxima_fecha && <button type="button" className="tk-chip tk-chip-quitar" onClick={() => pon("proxima_fecha", null)}>Sin fecha</button>}
          </div>
          <div className="cr-dos">
            <div>
              <span className="tk-rotulo">Quién la lleva</span>
              <Opciones opciones={QUIENES} valor={f.quien} onCambio={(v) => pon("quien", v)} />
            </div>
            <div>
              <span className="tk-rotulo">Importancia</span>
              <Opciones opciones={PRIORIDADES} valor={f.prioridad} onCambio={(v) => pon("prioridad", v)} />
            </div>
          </div>

          <button type="button" className="cr-plegable" aria-expanded={masDatos} onClick={() => setMasDatos(!masDatos)}>
            <Ico n={masDatos ? "arriba" : "nota"} s={14} /> Más datos {tienda ? `· en fiddle como /${tienda.slug}` : ""}
          </button>
          {masDatos && (
            <div className="cr-datos">
              <label><span className="tk-rotulo">Nombre</span><input className="tk-campo" value={f.nombre} onChange={(e) => pon("nombre", e.target.value)} maxLength={MAX.nombre} /></label>
              {DATOS.map((d) => (
                <label key={d.id}><span className="tk-rotulo">{d.nombre}</span><input className="tk-campo" value={f[d.id] || ""} onChange={(e) => pon(d.id, e.target.value)} maxLength={MAX.texto} placeholder={d.pista} /></label>
              ))}
              <label><span className="tk-rotulo">Cuota (€/mes)</span><input className="tk-campo" inputMode="decimal" value={f.cuota ?? ""} onChange={(e) => pon("cuota", e.target.value)} placeholder="49" /></label>
              <label>
                <span className="tk-rotulo">Su tienda en fiddle</span>
                <select className="tk-campo" value={f.negocio || ""} onChange={(e) => pon("negocio", e.target.value || null)}>
                  <option value="">Ninguna</option>
                  {tiendas.map((t) => <option key={t.slug} value={t.slug}>{t.nombre} (/{t.slug})</option>)}
                </select>
              </label>
            </div>
          )}
          {error && <p className="cr-error">{error}</p>}

          {(cuenta.personas?.length > 0 || cuenta.resumen) && <span className="tk-rotulo">Del vault</span>}
          {cuenta.personas?.length > 0 && (
            <div className="cr-personas">
              {cuenta.personas.map((p) => (
                <div key={p.nombre} className="cr-persona">
                  <strong>{p.nombre}</strong>{p.rol && <span className="cr-tenue"> · {p.rol}</span>}
                  <div className="cr-persona-datos">
                    {p.telefono && /\d{6,}/.test(p.telefono.replace(/\s/g, "")) && <a href={`tel:${p.telefono.replace(/\s/g, "")}`}><Ico n="telefono" s={13} />{p.telefono}</a>}
                    {p.email && /@/.test(p.email) && <a href={`mailto:${p.email.split(" ")[0]}`}><Ico n="correo" s={13} />{p.email}</a>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {cuenta.resumen && <Resumen texto={cuenta.resumen} />}
          {tienda && (
            <div className="cr-enlaces">
              <a className="tk-chip" href={`/admin/${tienda.slug}`}><Ico n="tienda" s={14} /> Su ficha en el admin</a>
              <a className="tk-chip" href={`/${tienda.slug}/crm`}><Ico n="grafica" s={14} /> Sus clientes</a>
            </div>
          )}
        </div>

        <div className="cr-ficha-der">
          <Apuntar cuenta={cuenta} hoy={hoy} onApuntar={onApuntar} />
          <ol className="cr-historial">
            {actividades.map((a) => (
              <li key={a.id} data-tipo={a.tipo} data-futura={a.fecha > hoy ? "" : undefined}>
                <div className="cr-historial-cabeza">
                  <strong>{nombreDeTipo(a.tipo)}</strong>
                  <span>{diaCorto(a.fecha)}{a.autor && personaDe(a.autor) ? ` · ${personaDe(a.autor).nombre}` : !a.autor ? " · Claude" : ""}</span>
                  {!a.vault?.cita && <button type="button" className="tk-icono tk-icono-mini cr-quitar" title="Quitar" onClick={() => onBorrarActividad(a)}><Ico n="papelera" s={14} /></button>}
                </div>
                <p>{a.texto}</p>
              </li>
            ))}
            {!actividades.length && <li className="cr-tenue">Nada apuntado todavía.</li>}
          </ol>
        </div>
      </div>
    </Ventana>
  );
}

function sumaDias(dia, n) {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Resumen({ texto }) {
  const [entero, setEntero] = useState(false);
  const largo = texto.length > 420;
  return (
    <div className="cr-resumen">
      <p>{largo && !entero ? `${texto.slice(0, 420).trimEnd()}…` : texto}</p>
      {largo && <button type="button" className="tk-btn tk-btn-suave" onClick={() => setEntero(!entero)}>{entero ? "Menos" : "Leer entero"}</button>}
    </div>
  );
}

function Apuntar({ cuenta, hoy, onApuntar }) {
  const [tipo, setTipo] = useState("visita");
  const [texto, setTexto] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  async function enviar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    setOcupado(true);
    setError(null);
    try {
      await onApuntar({ cuenta: cuenta.id, tipo, texto, fecha });
      setTexto("");
      setFecha(hoy);
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <form className="cr-apuntar" onSubmit={enviar}>
      <span className="tk-rotulo" style={{ marginTop: 0 }}>Apuntar lo que pasó</span>
      <Opciones opciones={TIPOS_A_MANO} valor={tipo} onCambio={setTipo} />
      <textarea
        className="tk-campo" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={MAX.largo} placeholder="Qué dijo, qué quedamos…"
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) enviar(e); }}
      />
      <div className="cr-apuntar-pie">
        <input className="tk-campo cr-fecha" type="date" value={fecha} max={sumaDias(hoy, 365)} onChange={(e) => setFecha(e.target.value || hoy)} aria-label="Cuándo pasó" />
        <button type="submit" className="tk-btn" disabled={!texto.trim() || ocupado} aria-busy={ocupado || undefined}>Apuntar</button>
      </div>
      {error && <p className="cr-error">{error}</p>}
    </form>
  );
}

function Nueva({ yo, onCrear, onCerrar }) {
  const [f, setF] = useState({ nombre: "", etapa: "prospecto", prioridad: "media", quien: yo || null, proximo: "", origen: "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  const pon = (k, v) => setF((x) => ({ ...x, [k]: v }));
  async function crear(e) {
    e.preventDefault();
    setOcupado(true);
    setError(null);
    try { await onCrear(f); } catch (err) { setError(err.message); setOcupado(false); }
  }
  return (
    <Ventana titulo="Cafetería nueva" pista="Lo demás, en su ficha. Va al vault en la próxima sincronía." cambiado={Boolean(f.nombre)} onCerrar={onCerrar} ancho={560}>
      <form onSubmit={crear}>
        <input data-foco className="tk-campo tk-campo-titulo" value={f.nombre} onChange={(e) => pon("nombre", e.target.value)} maxLength={MAX.nombre} placeholder="Nombre de la cafetería" />
        <span className="tk-rotulo">Etapa</span>
        <Opciones opciones={ETAPAS.filter((e) => e.abierta).map((e) => ({ id: e.id, nombre: e.nombre, color: e.color }))} valor={f.etapa} onCambio={(v) => pon("etapa", v)} />
        <span className="tk-rotulo">Quién la lleva</span>
        <Opciones opciones={QUIENES} valor={f.quien} onCambio={(v) => pon("quien", v)} />
        <span className="tk-rotulo">Importancia</span>
        <Opciones opciones={PRIORIDADES} valor={f.prioridad} onCambio={(v) => pon("prioridad", v)} />
        <span className="tk-rotulo">Próximo paso</span>
        <input className="tk-campo" value={f.proximo} onChange={(e) => pon("proximo", e.target.value)} maxLength={MAX.texto} placeholder="Opcional" />
        <span className="tk-rotulo">Cómo llegó</span>
        <input className="tk-campo" value={f.origen} onChange={(e) => pon("origen", e.target.value)} maxLength={MAX.texto} placeholder="Visita, Instagram, nos la presentó…" />
        {error && <p className="cr-error">{error}</p>}
        <div className="tk-ventana-pie">
          <span style={{ flex: 1 }} />
          <button type="button" className="tk-btn tk-btn-suave" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="tk-btn" disabled={!f.nombre.trim() || ocupado} aria-busy={ocupado || undefined}>Crear</button>
        </div>
      </form>
    </Ventana>
  );
}

// ------------------------------------------------------------- estilos (lo del CRM; lo demás, CSS_TABLERO)
const CSS_CRM = `
  .cr-vistas { display: flex; gap: 2px; padding: 3px; border-radius: 99px; background: var(--velo); flex-shrink: 0; }
  .cr-vistas button { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 13px; border: 0; border-radius: 99px; background: transparent; color: var(--suave); font-weight: 600; font-size: 13px; }
  .cr-vistas button:hover { color: var(--tinta); }
  .cr-vistas button[aria-pressed="true"] { background: var(--vidrio-elegido, #fff); color: var(--tinta); box-shadow: 0 2px 8px rgb(0 0 0 / 0.1); }
  .tk-chip[aria-pressed="true"] { background: var(--tinta); color: var(--fondo); border-color: transparent; }

  .cr-cifras { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 22px 12px; flex-shrink: 0; }
  .cr-cifra { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 12px; border-radius: 99px; background: var(--c-panel, var(--panel)); border: 1px solid var(--filo); font-size: 12.5px; font-weight: 600; color: var(--suave); -webkit-backdrop-filter: var(--cristal); backdrop-filter: var(--cristal); }
  .cr-cifra i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
  .cr-cifra b { color: var(--tinta); font-variant-numeric: tabular-nums; }
  .cr-cifra-dinero { color: var(--tinta); font-weight: 700; }

  .cr-cuerpo { flex: 1; min-height: 0; overflow-y: auto; padding: 0 18px 24px; }
  .cr-hoy { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(560px, 100%), 1fr)); gap: 14px; align-content: start; }
  .cr-panel { border-radius: 24px; padding: 14px 12px 10px; background-color: var(--c-panel, var(--panel)); border: 1px solid var(--filo); box-shadow: var(--hondo); background-image: var(--brillo); -webkit-backdrop-filter: var(--cristal); backdrop-filter: var(--cristal); min-width: 0; }
  .cr-panel h2 { display: flex; align-items: center; gap: 8px; margin: 0 6px; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; }
  .cr-panel h2 .tk-cuenta { flex: none; }
  .cr-panel[data-grupo="vencidas"] h2 { color: var(--mal); }
  .cr-pista { margin: 2px 6px 8px; font-size: 12.5px; color: var(--tenue); }
  .cr-fila { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 8px; border: 0; border-radius: 14px; background: transparent; text-align: left; color: var(--tinta); }
  .cr-fila-boton:hover { background: var(--velo); }
  .cr-fila-nombre { font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 38%; flex-shrink: 0; }
  .cr-fila-paso { flex: 1; min-width: 0; font-size: 13px; color: var(--suave); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cr-fila-paso i { color: var(--tenue); }
  .cr-fila-dato { font-size: 12px; color: var(--tenue); white-space: nowrap; flex-shrink: 0; }
  .cr-hueco { width: 15px; flex-shrink: 0; }
  .cr-btn-mini { height: 30px; padding: 0 12px; font-size: 12.5px; margin-left: auto; }
  .cr-estrella { display: inline-flex; color: #e8a400; flex-shrink: 0; vertical-align: -2px; }
  .cr-estrella svg { fill: currentColor; }
  .cr-etapa { display: inline-flex; align-items: center; height: 22px; padding: 0 9px; border-radius: 99px; font-size: 11.5px; font-weight: 700; white-space: nowrap; flex-shrink: 0;
    background: color-mix(in srgb, var(--c) 16%, transparent); color: color-mix(in srgb, var(--c), var(--tinta) 30%); }
  .cr-cuando { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 650; color: var(--suave); white-space: nowrap; flex-shrink: 0; }
  .cr-cuando[data-tono="mal"] { color: var(--mal); }
  .cr-cuando[data-tono="hoy"] { color: var(--boton); }
  .cr-tenue { color: var(--tenue); }
  .cr-vacio { grid-column: 1 / -1; display: grid; justify-items: center; gap: 6px; padding: 60px 20px; color: var(--suave); text-align: center; }
  .cr-vacio strong { font-size: 18px; color: var(--tinta); }

  .cr-embudo .tk-lista-cabeza h2 { flex: none; }
  .cr-punto { width: 10px; height: 10px; border-radius: 50%; background: var(--c); flex-shrink: 0; }
  .cr-carta { cursor: pointer; }
  .cr-carta[draggable] { cursor: grab; }
  .cr-carta[data-fria] { border-color: color-mix(in srgb, var(--mal) 40%, var(--filo)); }
  .cr-carta-paso { margin: 4px 0 0; font-size: 12.5px; color: var(--suave); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

  .cr-tabla-caja { padding: 6px 6px 8px; overflow-x: auto; }
  .cr-tabla { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .cr-tabla th { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--raya); white-space: nowrap; }
  .cr-tabla th button { border: 0; background: none; padding: 0; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--tenue); display: inline-flex; align-items: center; }
  .cr-tabla th[aria-sort] button { color: var(--tinta); }
  .cr-tabla td { padding: 9px 8px; border-bottom: 1px solid var(--raya); vertical-align: middle; }
  .cr-tabla tbody tr { cursor: pointer; }
  .cr-tabla tbody tr:hover td { background: var(--velo); }
  .cr-tabla-nombre { font-weight: 650; white-space: nowrap; }
  .cr-tabla-tienda { font-weight: 500; font-size: 12px; color: var(--tenue); }
  .cr-tabla-paso { color: var(--suave); min-width: 200px; }

  .cr-app { color: var(--tinta); }
  .cr-app > .cr-enlaapp { width: min(1060px, 100%); margin: 0 auto; }

  .cr-ficha { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 22px; }
  .cr-ficha .tk-ventana-cabeza h2 { gap: 10px; }
  .cr-paso { display: flex; gap: 8px; }
  .cr-paso .tk-campo:first-child { flex: 1; }
  .cr-fecha { width: auto; flex-shrink: 0; }
  .cr-atajos { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
  .cr-dos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .cr-plegable { display: inline-flex; align-items: center; gap: 6px; margin-top: 16px; padding: 6px 10px 6px 6px; border: 0; border-radius: 10px; background: transparent; color: var(--suave); font-weight: 650; font-size: 13px; }
  .cr-plegable:hover { background: var(--velo); color: var(--tinta); }
  .cr-datos { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
  .cr-datos label:first-child { grid-column: 1 / -1; }
  .cr-personas { display: grid; gap: 8px; }
  .cr-persona { padding: 8px 12px; border-radius: 14px; background: var(--velo); font-size: 13.5px; }
  .cr-persona-datos { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 3px; }
  .cr-persona-datos a { display: inline-flex; align-items: center; gap: 5px; color: var(--suave); text-decoration: none; font-size: 12.5px; font-weight: 600; }
  .cr-persona-datos a:hover { color: var(--tinta); }
  .cr-resumen { margin-top: 8px; padding: 10px 12px; border-radius: 14px; background: var(--velo); font-size: 13px; line-height: 1.5; color: var(--suave); }
  .cr-resumen p { margin: 0 0 4px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .cr-enlaces { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
  .cr-enlaces a { text-decoration: none; }
  .cr-error { margin: 10px 0 0; color: var(--mal); font-weight: 600; font-size: 13px; }

  .cr-ficha-der { display: flex; flex-direction: column; min-width: 0; }
  .cr-apuntar { padding: 12px; border-radius: 18px; background: var(--velo); }
  .cr-apuntar .tk-opciones { margin-bottom: 8px; }
  .cr-apuntar .tk-opcion { height: 28px; padding: 0 10px; font-size: 12.5px; }
  .cr-apuntar-pie { display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; }
  .cr-historial { list-style: none; margin: 14px 0 0; padding: 0 0 0 14px; border-left: 2px solid var(--raya); display: grid; gap: 12px; max-height: min(52vh, 520px); overflow-y: auto; }
  .cr-historial li { position: relative; font-size: 13.5px; }
  .cr-historial li::before { content: ""; position: absolute; left: -20px; top: 5px; width: 10px; height: 10px; border-radius: 50%; background: var(--panel); border: 2px solid var(--tenue); }
  .cr-historial li[data-tipo="etapa"]::before { border-color: var(--boton); }
  .cr-historial li[data-tipo="visita"]::before, .cr-historial li[data-tipo="reunion"]::before { background: var(--boton); border-color: var(--boton); }
  .cr-historial li[data-futura] { opacity: 0.7; }
  .cr-historial-cabeza { display: flex; align-items: center; gap: 8px; }
  .cr-historial-cabeza span { font-size: 12px; color: var(--tenue); flex: 1; }
  .cr-historial p { margin: 2px 0 0; color: var(--suave); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.45; }
  .cr-quitar { opacity: 0; }
  .cr-historial li:hover .cr-quitar, .cr-quitar:focus-visible { opacity: 1; }
  @media (hover: none) { .cr-quitar { opacity: 0.6; } }

  @media (max-width: 899px) {
    .cr-vistas { order: 3; flex: 0 0 100%; justify-content: space-between; }
    .cr-vistas button { flex: 1; justify-content: center; padding: 0 6px; }
    .cr-cifras { padding: 0 12px 10px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
    .cr-cuerpo { padding: 0 10px 20px; }
    .cr-ficha { grid-template-columns: minmax(0, 1fr); }
    .cr-fila { flex-wrap: wrap; row-gap: 2px; }
    .cr-fila-nombre { max-width: none; flex: 1; }
    .cr-fila-paso { order: 5; flex: 0 0 100%; padding-left: 25px; }
    .cr-dos, .cr-datos { grid-template-columns: 1fr; }
  }
`;
