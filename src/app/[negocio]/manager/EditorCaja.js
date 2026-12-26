"use client";

import { useEffect, useMemo, useState } from "react";
import TarjetaCaja from "@/app/w/[serial]/TarjetaCaja";
import Icono from "@/app/Icono";
import { FilaInterruptor } from "@/app/Interruptor";
import { LISTA_ACCIONES } from "@/lib/acciones";
import { OPCIONES_CAJA, normalizarCaja } from "@/lib/caja";
import { conPrograma, contexto, tipoDe } from "@/lib/tipos/motor";
import { C, botonPrimario, botonSecundario, chipCodigo } from "@/app/ui";
import { confirmar } from "@/app/Dialogo";

// ============================================================================
// EDITAR VISTA DE CAJA (manager)
// ----------------------------------------------------------------------------
// Lo que ve quien atiende al escanear una tarjeta. A la izquierda, qué puede
// hacer y cómo se le enseña; a la derecha, LA CAJA DE VERDAD (TarjetaCaja, en
// modo demo): se pulsa y se ve pasar, con un cliente de ejemplo que se puede
// poner a medias o con el premio listo. No guarda nada hasta "Guardar".
//
// Con un tipo de tarjeta nuevo (lib/tipos), QUÉ hace la caja lo dice el tipo (y su config, en
// «Editar tarjeta»): aquí solo queda cómo se ve, y los ejemplos son los de su tipo.
// ============================================================================

// Qué puede hacer la caja, dicho para quien no sabe cómo se llama por dentro.
const QUE_HACE = {
  sellar: { label: "Sumar puntos", descripcion: "La fila de cada cartilla: tocarla suma uno." },
  restar: { label: "Quitar uno", descripcion: "El «−» pequeño a la izquierda de la fila, para corregir." },
  canjear: { label: "Dar premios", descripcion: "Con la cartilla llena sale el recuadro del premio. En un cupón, aplicar el descuento." },
};

const EJEMPLOS = [["medias", "A medias"], ["listo", "Con el premio listo"], ["guardado", "Con un premio guardado"]];

export default function EditorCaja({ negocio, slug, onCerrar, onGuardado }) {
  const [acciones, setAcciones] = useState(negocio.acciones);
  const [caja, setCaja] = useState(() => normalizarCaja(negocio.caja));
  const esPrograma = conPrograma(negocio);
  // Los ejemplos de la caja: los de la cartilla, o los que traiga su tipo.
  const deTipo = useMemo(() => (esPrograma ? tipoDe(negocio).ejemplos(negocio.programa, contexto(negocio)) : []), [negocio, esPrograma]);
  const ejemplos = esPrograma ? deTipo.map((e, i) => [i, e.nombre]) : EJEMPLOS;
  const [ejemplo, setEjemplo] = useState(esPrograma ? 0 : "medias");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const [vuelta, setVuelta] = useState(0); // para reiniciar la demo al cambiar algo

  const cambiado = JSON.stringify([acciones, caja]) !== JSON.stringify([negocio.acciones, normalizarCaja(negocio.caja)]);
  const esCupon = negocio.tipo === "descuento";

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, []);

  const borrador = useMemo(() => ({ ...negocio, acciones, caja }), [negocio, acciones, caja]);
  const cliente = useMemo(() => {
    const metas = (negocio.cartillas || [{ meta: negocio.meta }]).map((c) => c.meta);
    const base = { serial: "ejemplo", codigo: "ABC", nombre: "Marta", premios: 2, sellos: 0, sellos2: 0, guardados: 0, guardados2: 0, mensaje: null };
    if (esPrograma) return { ...base, premios: 0, programa: { [negocio.tipo]: deTipo[ejemplo].estado }, programa_v: 1 };
    if (esCupon) return { ...base, premios: 0 };
    if (ejemplo === "listo") return { ...base, sellos: metas[0], sellos2: metas[1] ? Math.round(metas[1] / 2) : 0 };
    if (ejemplo === "guardado") return { ...base, sellos: 2, sellos2: 1, guardados: 1 };
    return { ...base, sellos: Math.round(metas[0] * 0.6), sellos2: metas[1] ? Math.round(metas[1] * 0.3) : 0 };
  }, [negocio, ejemplo, esCupon, esPrograma, deTipo]);

  function toggleAccion(key) {
    setAcciones((p) => (p.includes(key) ? p.filter((a) => a !== key) : [...p, key]));
    setVuelta((v) => v + 1);
  }
  function toggleOpcion(key) {
    setCaja((p) => ({ ...p, [key]: !p[key] }));
    setVuelta((v) => v + 1);
  }

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(esPrograma ? { caja } : { acciones, caja }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "No se pudo guardar");
      onGuardado(data);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setGuardando(false);
    }
  }

  async function salir() {
    if (cambiado && !(await confirmar({ titulo: "¿Salir sin guardar?", texto: "Los cambios de la caja se pierden.", si: "Salir sin guardar", no: "Seguir editando", peligro: true }))) return;
    onCerrar();
  }

  const accent = negocio.tema.accent;
  // Las opciones que no tienen sentido en esta tienda no se enseñan.
  const opcionesVisibles = Object.entries(OPCIONES_CAJA).filter(([k]) => !((esCupon || esPrograma) && k === "guardarPremios"));

  return (
    <div style={capa} role="dialog" aria-modal="true" aria-label="Editar vista de caja">
      <style>{CSS}</style>
      <header style={barra}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ fontSize: 16 }}>Vista de la caja</strong>
        </div>
        <button type="button" onClick={salir} style={botonSecundario}>Cancelar</button>
        <button type="button" onClick={guardar} disabled={!cambiado || guardando} aria-busy={guardando || undefined}
          style={{ ...botonPrimario(accent), opacity: cambiado ? 1 : 0.5, cursor: cambiado ? "pointer" : "default" }}>
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </header>
      {error && <div style={{ background: C.malFondo, color: C.mal, padding: "8px 16px", fontSize: 14 }}>{error}</div>}

      <div className="caja-cuerpo">
        <section className="caja-opciones">
          {!esPrograma && (
            <>
              <h2 style={h2}>Qué puede hacer</h2>
              {LISTA_ACCIONES.filter((a) => QUE_HACE[a.key]).filter((a) => !(esCupon && ["sellar", "restar"].includes(a.key))).map((a) => (
                <FilaInterruptor key={a.key} style={{ marginTop: 8 }} on={acciones.includes(a.key)} onClick={() => toggleAccion(a.key)} accent={accent}
                  titulo={esCupon && a.key === "canjear" ? "Aplicar el descuento" : QUE_HACE[a.key].label} icono={a.icon} />
              ))}
            </>
          )}

          <h2 style={{ ...h2, marginTop: esPrograma ? 0 : 22 }}>Cómo se ve</h2>
          {opcionesVisibles.map(([k, o]) => (
            <FilaInterruptor key={k} style={{ marginTop: 8 }} on={caja[k]} onClick={() => toggleOpcion(k)} accent={accent} titulo={o.label} />
          ))}
        </section>

        <section className="caja-vista">
          {!esCupon && (
            <div style={{ display: "flex", gap: 4, padding: 3, background: C.panel, border: `1px solid ${C.borde}`, borderRadius: 10, marginBottom: 12, ...(esPrograma ? { flexWrap: "wrap" } : null) }}>
              {ejemplos.map(([id, texto]) => (
                <button key={id} type="button" onClick={() => { setEjemplo(id); setVuelta((v) => v + 1); }} style={{
                  flex: esPrograma ? "1 0 auto" : 1, padding: "6px 8px", borderRadius: 8, border: 0, fontSize: 12.5, cursor: "pointer",
                  background: ejemplo === id ? accent : "transparent", color: ejemplo === id ? "#fff" : C.suave, fontWeight: ejemplo === id ? 650 : 500,
                }}>{texto}</button>
              ))}
            </div>
          )}
          <div style={telefono}>
            {/* Como la cabecera de la ficha (w/[serial]/page.js): con «Apuntar el nombre», el nombre es un campo. */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px" }}>
              <span aria-hidden style={{ color: C.suave, display: "inline-flex" }}><Icono nombre="volver" tam={18} /></span>
              <span style={{ ...chipCodigo(accent), fontSize: 16, padding: "4px 9px" }}>ABC</span>
              <div style={{ minWidth: 0, flex: 1, lineHeight: 1.25 }}>
                <div style={{ fontSize: 16, fontWeight: 600, ...(caja.nombre ? { padding: "5px 9px", border: `1px solid ${C.bordeFuerte}`, borderRadius: 9, background: C.panel, color: C.tenue } : null) }}>{caja.nombre ? "Añadir nombre" : "9 visitas"}</div>
                <div style={{ fontSize: 12, color: C.tenue, paddingLeft: caja.nombre ? 9 : 0 }}>{caja.nombre ? "9 visitas · " : ""}{esPrograma ? "Última vez hace 12 min" : "Último punto hace 12 min"}</div>
              </div>
            </div>
            {/* La caja de verdad, sin guardar: lo que se pulse aquí no le pasa a nadie. */}
            <TarjetaCaja key={`${vuelta}-${ejemplo}`} serial="ejemplo" inicial={cliente} negocio={borrador} demo />
            {caja.historial && <div style={fantasma}>Actividad (plegada): al abrirla, cada {esPrograma ? "movimiento" : "punto"} con su fecha y hora</div>}
          </div>
        </section>
      </div>
    </div>
  );
}

const CSS = `
.caja-cuerpo { flex: 1; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 420px) minmax(0, 430px); gap: 28px; padding: 22px 20px 40px; justify-content: center; align-items: start; }
.caja-vista { position: sticky; top: 0; }
@media (max-width: 860px) {
  .caja-cuerpo { grid-template-columns: minmax(0, 1fr); padding: 16px; }
  .caja-vista { position: static; }
}
`;

const capa = { position: "fixed", inset: 0, zIndex: 1200, background: C.fondo, display: "flex", flexDirection: "column", color: C.texto };
const barra = { display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: C.panel, borderBottom: `1px solid ${C.borde}`, flexWrap: "wrap" };
const h2 = { fontSize: 13, fontWeight: 700, margin: 0, textTransform: "uppercase", letterSpacing: 0.6, color: C.suave };
const telefono = { background: C.fondo, border: `8px solid #1b1e23`, borderRadius: 28, padding: "18px 14px", boxShadow: "0 14px 34px rgba(16,20,28,.18)" };
const fantasma = { marginTop: 12, padding: "10px 12px", border: `1px dashed ${C.bordeFuerte}`, borderRadius: 10, fontSize: 13, color: C.tenue };
