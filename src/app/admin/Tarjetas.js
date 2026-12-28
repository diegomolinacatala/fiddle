"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { C, campo, botonSecundario } from "@/app/ui";
import CaraDelPase from "@/app/CaraDelPase";
import CaraPoster from "@/app/CaraPoster";
import CaraAlLlegar from "@/app/muestras/CaraAlLlegar";
import Icono from "@/app/Icono";
import SelectorColor from "@/app/SelectorColor";
import { MARCAS } from "@/lib/negocios";
import { premioDeMarca } from "@/lib/premioDeMarca";
import { vistaMarca, comoDataUri, ROTULO } from "./vistas";
import { DE_SIEMPRE, caraDeSiempre } from "./tarjetasDeSiempre";
import { css } from "./estiloTarjetas";

// ============================================================================
// PLATAFORMA → TARJETAS: LA TIENDA DE TARJETAS (26-12-2026, lo pidió Víctor)
// ----------------------------------------------------------------------------
// Todos los diseños de fiddle en baldas, uno al lado de otro: se coge uno, se le cambia de
// color, de estado y de tienda, y se deja. Arriba se teclea el nombre de una tienda y TODAS se
// ponen a su nombre: sirve para enseñársela a quien aún no es cliente. En producción es el único
// sitio donde salen los que aún no se ofrecen.
//
// Las baldas las da el servidor (lib/poster/galeria.js): un diseño nuevo sale solo en la suya. La
// de las de siempre se pinta aquí (tarjetasDeSiempre.js). El hueco del final de cada balda apunta
// una idea en el tablero de tareas (título con IDEA delante) y se queda dibujada a lápiz en su
// balda hasta que la tarea esté hecha: no hay otra lista que llevar.
// ============================================================================

const IDEA = "Tarjeta nueva";
const tituloDe = (balda, idea) => `${IDEA} · ${balda.titulo}: ${idea}`.replace(/\s+/g, " ").slice(0, 140);
const deBalda = (tareas, balda) => tareas.filter((t) => t.titulo.startsWith(`${IDEA} · ${balda.titulo}: `) && t.columna !== "hecha" && !t.archivada)
  .map((t) => ({ id: t.id, texto: t.nota || t.titulo.slice(`${IDEA} · ${balda.titulo}: `.length) }));

// El dibujo llega en dos imágenes: la tarjeta sin el nombre y, con `cabecera`, el icono y el nombre (que es
// lo único que cambia al teclear el de otra tienda: las tarjetas ni se vuelven a pedir).
const direccion = (carta, { estado = 0, paleta = null, grande = false, prueba = null, version, cabecera = false }) => {
  const q = new URLSearchParams({ d: carta.id, t: carta.tipo, e: String(estado), v: version });
  const p = paleta || (prueba?.accent ? "marca" : null);
  if (p) q.set("p", p);
  if (grande) q.set("g", "1");
  if (cabecera) q.set("c", "1");
  if (cabecera && prueba?.nombre) q.set("n", prueba.nombre);
  if (prueba?.marca) q.set("m", prueba.marca);
  if (prueba?.accent) q.set("a", prueba.accent);
  return `/api/admin/disenos/imagen?${q}`;
};
const coloresDe = (carta, paleta, prueba) => (carta.paletas.find((p) => p.id === (paleta || (prueba?.accent ? "marca" : carta.paleta))) || carta.paletas[0]).colores;

/** En la cartilla el premio va con el icono («Faltan 3 · pizza gratis»), y lo escribe Wallet encima del dibujo. */
function camposDe(carta, estado, marca) {
  const campos = carta.estados[estado]?.campos;
  if (!marca || carta.tipo !== "sellos" || !campos) return campos;
  return { ...campos, principales: campos.principales.map((f) => ({ ...f, value: String(f.value).split(carta.premio).join(premioDeMarca(marca)) })) };
}

/** Una carta, sea de la banda o a pantalla completa. `memo`: coger una no vuelve a pintar las otras cincuenta. */
const Cara = memo(function Cara({ carta, estado = 0, paleta = null, grande = false, prueba, version, qr }) {
  if (carta.deSiempre) {
    const { negocio, cliente } = caraDeSiempre(carta, estado, prueba);
    return <CaraDelPase negocio={negocio} cliente={cliente} qr={{ src: qr, codigo: cliente.codigo }} />;
  }
  const que = { estado, paleta, grande, prueba, version };
  const props = { src: direccion(carta, que), encima: direccion(carta, { ...que, cabecera: true }), campos: camposDe(carta, estado, prueba?.marca), paleta: coloresDe(carta, paleta, prueba), qr, codigo: "K7M", nombre: prueba?.nombre || carta.tienda, ancho: 400 };
  return grande ? <CaraPoster {...props} /> : <CaraAlLlegar {...props} />;
});

export default function Tarjetas({ accent, flash }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [tareas, setTareas] = useState([]);
  const [prueba, setPrueba] = useState(null); // { nombre?, marca?, accent? }: la tienda con la que se enseñan
  const [abierta, setAbierta] = useState(null); // índice en `todas`
  const [qr, setQr] = useState(null);

  useEffect(() => {
    QRCode.toDataURL("https://www.fiddle.es", { width: 300, margin: 0, errorCorrectionLevel: "M" }).then(setQr).catch(() => {});
    fetch("/api/admin/disenos").then(async (r) => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudieron cargar");
      setDatos(d);
    }).catch((e) => setError(String(e?.message || e)));
    // Las ideas son un extra: si el tablero no contesta, las baldas salen igual.
    fetch("/api/admin/tareas").then((r) => (r.ok ? r.json() : null)).then((d) => d && setTareas(d.tareas)).catch(() => {});
  }, []);

  const baldas = useMemo(() => (datos ? [
    { id: "siempre", titulo: "Las de siempre", frase: "La tarjeta con la banda de puntos. Es la que llevan hoy todas las tiendas.", cartas: DE_SIEMPRE },
    ...datos.baldas,
  ] : []), [datos]);
  const todas = useMemo(() => baldas.flatMap((b) => b.cartas.map((carta) => ({ carta, balda: b }))), [baldas]);
  const cerrar = useCallback(() => setAbierta(null), []);

  async function apuntar(balda, idea) {
    const r = await fetch("/api/admin/tareas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titulo: tituloDe(balda, idea), nota: idea, columna: "pendiente" }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { flash(d?.error || "Sin conexión: no se ha apuntado"); return false; }
    setTareas((t) => [...t, d]);
    flash("Idea apuntada en Tareas");
    return true;
  }

  if (error) return <p style={{ color: C.mal }}>{error}</p>;

  return (
    <div className="tj">
      <style>{css}</style>
      <Mostrador prueba={prueba} setPrueba={setPrueba} sorpresas={datos?.sorpresas || []} accent={accent} cuantas={todas.length} />
      {datos && (
        <nav className="tj-saltos" aria-label="Baldas">
          {baldas.map((b) => <a key={b.id} href={`#balda-${b.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(`balda-${b.id}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}>{b.titulo}<small>{b.cartas.length}</small></a>)}
        </nav>
      )}
      {!datos && [0, 1].map((i) => <div key={i} className="tj-balda" aria-hidden="true"><ul className="tj-fila">{[0, 1, 2, 3].map((j) => <li key={j}><div className="tj-cara"><div className="tj-hueso" /></div><div className="tj-tabla" /><span className="tj-etiqueta tj-lapiz" /></li>)}<li className="tj-resto"><div className="tj-tabla" /><span className="tj-etiqueta" /></li></ul></div>)}
      {baldas.map((b) => (
        <section key={b.id} id={`balda-${b.id}`} className="tj-balda" aria-label={b.titulo}>
          <h2>{b.titulo}</h2>
          <p className="tj-frase">{b.frase}</p>
          <ul className="tj-fila">
            {b.cartas.map((carta) => (
              <li key={carta.id}>
                <button type="button" className="tj-cara" aria-label={`Coger ${carta.nombre}`} onClick={() => setAbierta(todas.findIndex((x) => x.carta === carta))}>
                  <Cara carta={carta} prueba={prueba} version={datos.version} qr={qr} />
                </button>
                <div className="tj-tabla" /><span className="tj-etiqueta" aria-hidden="true">{carta.nombre}</span>
              </li>
            ))}
            {deBalda(tareas, b).map((i) => (
              <li key={i.id}>
                <a className="tj-cara tj-idea" href="/admin/tareas" title="Verla en Tareas"><span>{i.texto}</span></a>
                <div className="tj-tabla" /><span className="tj-etiqueta tj-lapiz">Por dibujar</span>
              </li>
            ))}
            <Hueco balda={b} onApuntar={apuntar} />
            <li className="tj-resto" aria-hidden="true"><div className="tj-tabla" /><span className="tj-etiqueta" /></li>
          </ul>
        </section>
      ))}
      {abierta != null && todas[abierta] && (
        <Mesa lista={todas} i={abierta} ir={setAbierta} cerrar={cerrar} prueba={prueba} setPrueba={setPrueba} sorpresas={datos.sorpresas} version={datos.version} qr={qr} />
      )}
    </div>
  );
}

// ------------------------------------------------------------- arriba: a nombre de quién
function Mostrador({ prueba, setPrueba, sorpresas, accent, cuantas }) {
  const [nombre, setNombre] = useState("");
  const [iconos, setIconos] = useState(false);
  const [color, setColor] = useState(null); // el que se arrastra; llega a las cartas al soltarlo
  const ultima = useRef("");
  const poner = (cambio) => setPrueba((p) => { const n = { ...p, ...cambio }; return Object.values(n).some(Boolean) ? n : null; });

  // Con una pausa al teclear: cada nombre son treinta cabeceras en el servidor.
  useEffect(() => {
    const limpio = nombre.trim();
    if (limpio === ultima.current) return;
    const t = setTimeout(() => { ultima.current = limpio; poner({ nombre: limpio || null }); }, 250);
    return () => clearTimeout(t);
  }, [nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!color) return;
    const t = setTimeout(() => { poner({ accent: color }); setColor(null); }, 450);
    return () => clearTimeout(t);
  }, [color]); // eslint-disable-line react-hooks/exhaustive-deps

  const sorpresa = () => {
    const otras = sorpresas.filter((s) => s.nombre !== prueba?.nombre), s = otras[Math.floor(Math.random() * otras.length)];
    if (!s) return;
    ultima.current = s.nombre; setNombre(s.nombre); setPrueba({ ...s });
  };
  const tema = { accent: prueba?.accent || accent, cardBg: "#ffffff" };

  return (
    <div className="tj-mostrador">
      <label className="tj-nombre">
        <span>Ponlas a nombre de</span>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={40} placeholder="una tienda" style={campo} autoComplete="off" />
      </label>
      <button type="button" className="tj-boton" aria-expanded={iconos} onClick={() => setIconos((x) => !x)}>
        {prueba?.marca ? <img src={comoDataUri(vistaMarca(tema, prueba.marca))} alt="" width={22} height={22} /> : <Icono nombre="estrella" tam={16} />} Icono
      </button>
      <span className="tj-color"><SelectorColor valor={color || prueba?.accent || accent} onChange={setColor} etiqueta="Color de la tienda" /></span>
      <button type="button" className="tj-boton" onClick={sorpresa} disabled={!sorpresas.length}><Icono nombre="destello" tam={16} /> Sorpréndeme</button>
      {prueba && <button type="button" className="tj-boton" onClick={() => { ultima.current = ""; setNombre(""); setPrueba(null); setIconos(false); }}><Icono nombre="deshacer" tam={16} /> Como estaban</button>}
      {cuantas > 0 && <span className="tj-cuantas">{cuantas} tarjetas</span>}
      {iconos && (
        <div className="tj-iconos" role="radiogroup" aria-label="Icono">
          {MARCAS.filter((m) => m !== "texto").map((m) => (
            <button key={m} type="button" role="radio" aria-checked={prueba?.marca === m} title={ROTULO[m] || m} aria-label={ROTULO[m] || m} onClick={() => poner({ marca: prueba?.marca === m ? null : m })}>
              <img src={comoDataUri(vistaMarca(tema, m))} alt="" width={30} height={30} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- el hueco para la próxima
function Hueco({ balda, onApuntar }) {
  const [texto, setTexto] = useState(null); // null: cerrado
  const [ocupado, setOcupado] = useState(false);
  async function enviar(e) {
    e.preventDefault();
    const idea = texto.trim();
    if (!idea || ocupado) return;
    setOcupado(true);
    if (await onApuntar(balda, idea)) setTexto(null);
    setOcupado(false);
  }
  return (
    <li>
      {texto == null
        ? <button type="button" className="tj-cara tj-hueco" onClick={() => setTexto("")}><Icono nombre="mas" tam={26} /><span>La próxima</span></button>
        : (
          <form className="tj-cara tj-hueco" onSubmit={enviar}>
            <textarea autoFocus value={texto} maxLength={400} onChange={(e) => setTexto(e.target.value)} placeholder="Cómo te la imaginas" aria-label={`Idea para ${balda.titulo}`}
              onKeyDown={(e) => { if (e.key === "Escape") setTexto(null); if (e.key === "Enter" && !e.shiftKey) enviar(e); }} />
            <button type="submit" disabled={!texto.trim()} aria-busy={ocupado}>Apuntar</button>
          </form>
        )}
      <div className="tj-tabla" /><span className="tj-etiqueta tj-lapiz" aria-hidden="true">Hueco libre</span>
    </li>
  );
}

// ------------------------------------------------------------- una carta en la mano
function Mesa({ lista, i, ir, cerrar, prueba, setPrueba, sorpresas, version, qr }) {
  const { carta, balda } = lista[i];
  const [estado, setEstado] = useState(0);
  const [paleta, setPaleta] = useState(null);
  // Un diseño con versiones (Pista: partidos, o partidos y cervezas) es UNA tarjeta: se cambia aquí, sin perder cómo va.
  const actual = carta.estados[estado] || carta.estados[0], versiones = [...new Set(carta.estados.map((e) => e.version).filter(Boolean))];
  const ponVersion = (v) => setEstado(Math.max(0, carta.estados.findIndex((e) => e.version === v && e.nombre === actual.nombre)));
  const dialogo = useRef(null), mano = useRef(null);
  const mover = useCallback((d) => ir((x) => (x + d + lista.length) % lista.length), [ir, lista.length]);

  useEffect(() => { setEstado(0); setPaleta(null); }, [carta]);
  useEffect(() => {
    const antes = document.activeElement;
    dialogo.current?.focus({ preventScroll: true });
    const barra = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = barra; antes?.focus?.(); };
  }, []);
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === "Escape") cerrar();
      if (e.key === "ArrowRight") mover(1);
      if (e.key === "ArrowLeft") mover(-1);
      if (e.key === "Tab") { // el foco no se va a las baldas de debajo
        const f = [...dialogo.current.querySelectorAll("button")], a = document.activeElement;
        if (e.shiftKey && (a === f[0] || a === dialogo.current)) { e.preventDefault(); f.at(-1).focus(); }
        else if (!e.shiftKey && a === f.at(-1)) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [cerrar, mover]);

  // Se inclina hacia el ratón, con su brillo. Con el dedo no: ahí se desliza la página.
  const inclinar = (e) => {
    if (e.pointerType !== "mouse" || !mano.current) return;
    const r = mano.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    mano.current.style.cssText = `--ry:${((x - 0.5) * 16).toFixed(1)}deg;--rx:${((0.5 - y) * 12).toFixed(1)}deg;--bx:${(x * 100).toFixed(0)}%;--by:${(y * 100).toFixed(0)}%;--b:1`;
  };
  const soltar = () => { if (mano.current) mano.current.style.cssText = ""; };
  const sorpresa = () => { const s = sorpresas.filter((x) => x.nombre !== prueba?.nombre); setPrueba({ ...s[Math.floor(Math.random() * s.length)] }); setPaleta(null); };

  return createPortal(
    <div className="tj-mesa" onPointerDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div ref={dialogo} className="tj-dialogo" role="dialog" aria-modal="true" aria-label={carta.nombre} tabIndex={-1}>
        <div className="tj-mano" onPointerMove={inclinar} onPointerLeave={soltar}>
          <div ref={mano} key={carta.id + balda.id} className="tj-gira"><Cara carta={carta} estado={estado} paleta={paleta} grande prueba={prueba} version={version} qr={qr} /><i aria-hidden="true" /></div>
        </div>
        <div className="tj-ficha">
          <p className="tj-de">{balda.titulo}</p>
          <h2>{carta.nombre}</h2>
          <p className="tj-frase">{carta.idea}</p>
          {versiones.length > 1 && <Grupo titulo="Qué cuenta">{versiones.map((v) => <button key={v} type="button" className="tj-opcion" aria-pressed={v === actual.version} onClick={() => ponVersion(v)}>{v}</button>)}</Grupo>}
          <Grupo titulo="Cómo va">{carta.estados.map((e, k) => e.version === actual.version && <button key={k} type="button" className="tj-opcion" aria-pressed={k === estado} onClick={() => setEstado(k)}>{e.nombre}</button>)}</Grupo>
          {carta.paletas && (
            <Grupo titulo="Colores">
              {carta.paletas.map((p) => (
                <button key={p.id} type="button" className="tj-paleta" title={p.id === "marca" ? "Los de la tienda" : p.nombre} aria-label={p.id === "marca" ? "Los de la tienda" : p.nombre} aria-pressed={(paleta || (prueba?.accent ? "marca" : carta.paleta)) === p.id} onClick={() => setPaleta(p.id)}>
                  <i style={{ background: p.id === "marca" && prueba?.accent ? prueba.accent : `linear-gradient(135deg,${p.colores.fondo} 50%,${p.colores.acento} 50%)` }} />
                </button>
              ))}
            </Grupo>
          )}
          <div className="tj-pie">
            <button type="button" className="tj-boton" aria-label="La anterior" onClick={() => mover(-1)}><Icono nombre="volver" tam={16} /></button>
            <button type="button" className="tj-boton" aria-label="La siguiente" onClick={() => mover(1)}><Icono nombre="adelante" tam={16} /></button>
            <button type="button" className="tj-boton" onClick={sorpresa}><Icono nombre="destello" tam={16} /> Otra tienda</button>
          </div>
        </div>
        <button type="button" className="tj-cerrar" style={botonSecundario} aria-label="Dejarla en su balda" onClick={cerrar}><Icono nombre="cerrar" tam={18} /></button>
      </div>
    </div>,
    document.body,
  );
}

const Grupo = ({ titulo, children }) => <div className="tj-grupo" role="group" aria-label={titulo}><span>{titulo}</span><div>{children}</div></div>;
