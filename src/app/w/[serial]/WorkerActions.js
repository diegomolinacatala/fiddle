"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Deslizar from "@/app/Deslizar";
import Icono from "@/app/Icono";
import { C, aviso, legible, tinte, botonSecundario } from "@/app/ui";
import { svgMarca, comoDataUri } from "@/lib/apple/dibujo";
import { singular } from "@/lib/acciones";

// ============================================================================
// LOS BOTONES DE LA CAJA. Solo pintan: qué pasa al pulsar (al instante, y la
// petición detrás) lo decide TarjetaCaja.
//
// UN BLOQUE POR CARTILLA (18-12-2026, lo pidió Víctor: con tres cartillas y un
// premio guardado de cada una, la ficha eran tres recuadros de premio, tres
// líneas de cuenta y tres botones, y no cabía en la pantalla). Cada bloque lleva
// TODO lo de su cartilla, y nada de otra:
//   - la fila que suma, de lado a lado, con su dibujo, su nombre y su cuenta
//     («Cookie 3/8  +»). El "−" de la izquierda quita uno: pequeño, porque
//     corregir es la excepción y con prisa se pulsa el que no es;
//   - con la cartilla llena, en vez de sumar, el premio: «Dar ahora» o «Guardar»;
//   - si tiene premios guardados de ESA cartilla, una fila más con su dibujo y
//     cuántos: tocarla usa uno. Así no hay que leer cuál es de cuál.
// Los textos que explicaban qué hace cada botón se quitaron: dar, guardar y usar
// se deshacen unos segundos (lib/acciones.js), que enseña más que una frase.
//
// ABAJO, FIJO (el muelle): lo que acaba de pasar y «Escanear al siguiente». El
// aviso flota: antes salía bajo los botones y empujaba «Escanear al siguiente»
// justo cuando iba el pulgar. Va con createPortal: un padre con vidrio atrapa a
// los `position: fixed`. En la vista previa del manager (`demo`) va en su sitio.
//
// «Deshacer cambios» va tras los bloques: con algo hecho en la ficha, la deja
// como al escanearla (lib/deshacer.js). Se DESLIZA, no se pulsa (app/Deslizar.js).
// ============================================================================

// Lo que tarda en irse un aviso que solo confirma. Un error se queda hasta tocarlo.
const MS_AVISO = 2600;

export default function WorkerActions({
  filas, cartillas = [], premios = [], tema = null, accent = C.texto, ejecutar, toast,
  grande = false, onDeshacer, deshacerCambios = null, demo = false, siguiente = null,
}) {
  if (!filas.length && !premios.length) {
    return <p style={{ color: C.suave, fontSize: 14, marginTop: 18 }}>El manager no ha activado ninguna acción.</p>;
  }
  const alto = grande ? 76 : 62;
  const sueltas = filas.filter((f) => f.tipo !== "cartilla");
  // Un bloque por cartilla que tenga algo que hacer: su fila, su premio o las dos.
  const bloques = cartillas
    .map((c) => ({ c, fila: filas.find((f) => f.cartilla === c.indice) || null, premio: premios.find((p) => p.indice === c.indice) || null }))
    .filter((b) => b.fila || b.premio);

  return (
    <div style={{ marginTop: 12 }}>
      <style>{CSS_CAJA}</style>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
        {bloques.map((b) => (
          <Bloque key={b.c.indice} {...b} tema={tema} accent={accent} ejecutar={ejecutar} alto={alto} grande={grande} unica={cartillas.length === 1} />
        ))}
        {sueltas.map((f) => (
          <button key={f.key} type="button" onClick={() => ejecutar(f.key)} style={botonFila(accent, alto, grande)}>
            <Icono nombre={f.icon} tam={grande ? 24 : 21} grosor={2.2} />
            <span>{f.label}</span>
          </button>
        ))}
      </div>
      {deshacerCambios && (
        <Deslizar
          titulo="Desliza para deshacer cambios"
          texto={deshacerCambios.como ? `Vuelve a ${deshacerCambios.como}` : null}
          etiqueta="Deshacer cambios: deja la tarjeta como al escanearla"
          icono="deshacer"
          onConfirmar={deshacerCambios.onClick}
          style={{ marginTop: 12 }}
        />
      )}
      <Muelle demo={demo} toast={toast} onDeshacer={onDeshacer} siguiente={siguiente} tema={tema} accent={accent} />
    </div>
  );
}

/**
 * El dibujo de una cartilla (la cookie, la taza): el mismo de sus casillas en la
 * tarjeta. Con una sola cartilla, la marca de la tienda.
 */
function Dibujo({ tema, marca, tam }) {
  if (!tema) return <Icono nombre="cartera" tam={tam * 0.7} grosor={2.2} />;
  const svg = svgMarca(marca ? { ...tema, marca } : tema, 96, { fondo: null, color: "#ffffff", escala: 0.86 });
  return <img src={comoDataUri(svg)} alt="" width={tam} height={tam} style={{ display: "block", flexShrink: 0 }} />;
}

function Bloque({ c, fila, premio, tema, accent, ejecutar, alto, grande, unica }) {
  const nombre = unica ? "Punto" : mayuscula(singular(c.nombre));
  const lista = premio?.completa;
  return (
    <section style={bloque(accent, lista)} aria-label={unica ? "Puntos" : c.nombre}>
      <div style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
        {fila?.restar && (
          <button type="button" onClick={() => ejecutar(fila.restar)} aria-label={`Quitar uno (${nombre.toLowerCase()})`} title="Quitar uno"
            style={{ ...menos(accent), minHeight: alto, width: grande ? 60 : 52 }}>
            <Icono nombre="menos" tam={grande ? 24 : 20} grosor={2.4} />
          </button>
        )}
        {lista ? (
          <div style={{ ...premioListo(accent), minHeight: alto }}>
            <Dibujo tema={tema} marca={c.marca} tam={grande ? 34 : 30} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 11, fontWeight: 650, letterSpacing: 0.7, textTransform: "uppercase", opacity: 0.85 }}>Premio listo</span>
              <span style={{ display: "block", fontSize: grande ? 18 : 16, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mayuscula(c.premio)}</span>
            </span>
            <Cuenta c={c} grande={grande} />
          </div>
        ) : fila ? (
          <button type="button" onClick={() => ejecutar(fila.key)} aria-label={`${fila.label} (${c.sellos} de ${c.meta})`}
            style={{ ...sumar(accent), minHeight: alto, fontSize: grande ? 19 : 17 }}>
            <Dibujo tema={tema} marca={c.marca} tam={grande ? 34 : 30} />
            <span style={{ flex: 1, textAlign: "left", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombre}</span>
            <Cuenta c={c} grande={grande} />
            <span style={mas}><Icono nombre="mas" tam={grande ? 24 : 20} grosor={2.6} /></span>
          </button>
        ) : (
          <div style={{ ...premioListo(accent), minHeight: alto, background: C.panel, color: C.texto }}>
            <span style={{ flex: 1, fontSize: 16, fontWeight: 650 }}>{nombre}</span>
            <Cuenta c={c} grande={grande} />
          </div>
        )}
      </div>

      {lista && (
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button type="button" onClick={() => ejecutar(premio.acciones.dar)} style={{ ...botonPremio(true, accent), minHeight: alto - 8 }}>
            <Icono nombre="regalo" tam={20} grosor={2.2} /> Dar ahora
          </button>
          {premio.acciones.guardar && (
            <button type="button" onClick={() => ejecutar(premio.acciones.guardar)} style={{ ...botonPremio(false, accent), minHeight: alto - 8 }}>
              Guardar
            </button>
          )}
        </div>
      )}

      <Guardados n={premio?.guardados || 0} c={c} tema={tema} accent={accent} onUsar={() => ejecutar(premio.acciones.usar)} />
    </section>
  );
}

/**
 * La fila de los premios guardados de una cartilla. Al usar el último NO desaparece
 * de golpe: se apaga y se pliega en `MS_SALIDA`. De golpe, la fila de la cartilla de
 * abajo subía justo bajo el dedo (un segundo toque daba lo que no era) y no se veía
 * de dónde había salido el premio. Mientras se va, no se puede tocar.
 */
const MS_SALIDA = 420;
function Guardados({ n, c, tema, accent, onUsar }) {
  const [saliendo, setSaliendo] = useState(0);
  const [antes, setAntes] = useState(n);
  if (n !== antes) {
    setAntes(n);
    setSaliendo(n === 0 && antes > 0 ? antes : 0);
  }
  useEffect(() => {
    if (!saliendo) return undefined;
    const t = setTimeout(() => setSaliendo(0), MS_SALIDA);
    return () => clearTimeout(t);
  }, [saliendo]);
  const visto = n || saliendo;
  if (!visto) return null;
  return (
    <div className={n ? undefined : "caja-sale"} style={{ display: "grid", animationDuration: `${MS_SALIDA}ms` }}>
      <div style={{ overflow: "hidden", minHeight: 0 }}>
        <button type="button" onClick={n ? onUsar : undefined} disabled={!n} style={guardado(accent)}
          aria-label={`Usar un premio guardado: ${c.premio}. Tiene ${n}`}>
          <span key={n} className="caja-tic" style={insignia(accent)}><Dibujo tema={tema} marca={c.marca} tam={26} /></span>
          <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
            <span style={{ display: "block", fontSize: 15.5, fontWeight: 700, color: C.texto, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{mayuscula(c.premio)}</span>
            <span style={{ display: "block", fontSize: 13, color: C.suave }}>{visto === 1 ? "1 guardado" : `${visto} guardados`}</span>
          </span>
          <span style={usar(accent)}>Usar</span>
        </button>
      </div>
    </div>
  );
}

/** «3/8». Con `key`, la cifra da un brinco al cambiar: se ve que el punto ha entrado sin leer nada. */
function Cuenta({ c, grande }) {
  return (
    <span key={c.sellos} className="caja-tic" style={{ fontSize: grande ? 24 : 21, fontWeight: 700, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
      {c.sellos}<span style={{ opacity: 0.6, fontWeight: 600 }}>/{c.meta}</span>
    </span>
  );
}

// EL MUELLE: lo que acaba de pasar y a por el siguiente. En la ficha de verdad,
// pegado abajo y por encima de todo; en la vista previa del manager, en su sitio.
// `parado`: hay dinero en marcha (CajaPrograma) y falta saber qué cobrar: no se va aún.
export function Muelle({ demo, toast, onDeshacer, siguiente, tema, accent, parado = false, aMedias = false }) {
  const [listo, setListo] = useState(false);
  const [visto, setVisto] = useState(null);
  useEffect(() => { setListo(true); }, []);
  // Un aviso que solo confirma se va solo; con «Deshacer» o con un error, se queda.
  useEffect(() => {
    if (demo || !toast || !toast.ok || toast.deshacer) return undefined;
    const t = setTimeout(() => setVisto(toast), MS_AVISO);
    return () => clearTimeout(t);
  }, [toast, demo]);
  const aLaVista = toast && toast !== visto ? toast : null;

  const avisoCaja = aLaVista && (
    <div role="status" className="caja-aviso" onClick={aLaVista.deshacer ? undefined : () => setVisto(aLaVista)}
      style={{ ...(aLaVista.premio ? avisoPremio(accent) : aviso(aLaVista.ok)), position: "relative", overflow: "hidden", fontWeight: 600, ...(demo ? null : flotante) }}>
      {aLaVista.premio ? <PremioDado key={`premio-${aLaVista.id}`} premio={aLaVista.premio} msg={aLaVista.msg} tema={tema} accent={accent} /> : aLaVista.msg}
      {aLaVista.detalle && <div style={{ fontSize: 13, opacity: 0.8, marginTop: 2, fontWeight: 500 }}>{aLaVista.detalle}</div>}
      {aLaVista.deshacer && <Deshacer key={aLaVista.id} segundos={aLaVista.deshacer} onDeshacer={onDeshacer} />}
    </div>
  );
  const boton = (
    <>
      <Icono nombre="camara" tam={19} /> Escanear al siguiente
    </>
  );

  if (demo) {
    return (
      <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
        {avisoCaja}
        <div style={{ ...botonSiguiente, opacity: 0.7 }}>{boton}</div>
      </div>
    );
  }
  if (!listo) return <div style={{ height: ALTO_MUELLE }} />;
  return (
    <>
      {/* El hueco que tapa el muelle: lo último de la ficha no queda debajo. */}
      <div aria-hidden="true" style={{ height: ALTO_MUELLE }} />
      {createPortal(
        <div style={muelle}>
          <div style={{ width: "min(430px, 100%)", display: "grid", gap: 8, pointerEvents: "auto" }}>
            {avisoCaja}
            {siguiente && (parado
              ? <span aria-disabled="true" style={{ ...botonSiguiente, color: C.tenue }}>{boton}</span>
              : <a href={siguiente} className={aMedias ? "caja-a-medias" : undefined} style={botonSiguiente}>{boton}</a>)}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

// EL PREMIO QUE ACABA DE SALIR, con su dibujo, que entra con un brinco (una vez,
// sin sonido). Lo de debajo dice qué se hizo; `msg` entero va para el lector de
// pantalla. Va con `key` del aviso: dos premios seguidos, dos brincos.
function PremioDado({ premio, msg, tema, accent }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span className="caja-premio" style={{ ...insignia(accent), width: 46, height: 46, borderRadius: 14 }}>
        <Dibujo tema={tema} marca={premio.marca} tam={30} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 11, fontWeight: 650, letterSpacing: 0.7, textTransform: "uppercase", opacity: 0.8 }}>
          {premio.guardado ? "Guardado para otro día" : "Entregado"}
        </span>
        <span style={{ display: "block", fontSize: 18, fontWeight: 750, color: C.texto, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {mayuscula(premio.nombre)}
        </span>
      </span>
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{msg}</span>
    </div>
  );
}

// DESHACER, dentro del mismo aviso que confirma el premio: donde ya está mirando
// quien lo dio. Un botón de verdad (no un enlace) y, bajo el aviso, una barra que
// se vacía en `segundos`: se ve que el plazo corre sin una cuenta atrás que meta
// prisa. Al acabar, TarjetaCaja quita esto y el aviso se queda como siempre.
// Con «reducir movimiento», la barra no se mueve: el aviso cambia igual al acabar.
// Va con `key` del premio en espera: un segundo premio seguido estrena su barra.
export const CSS_CAJA = `
@keyframes caja-deshacer { from { transform: scaleX(1) } to { transform: scaleX(0) } }
.caja-deshacer { transform-origin: left; animation: caja-deshacer linear forwards; }
@keyframes caja-tic { from { transform: scale(1.5) } to { transform: scale(1) } }
.caja-tic { display: inline-block; animation: caja-tic .32s cubic-bezier(.2,.8,.2,1); }
@keyframes caja-aviso { from { transform: translateY(10px); opacity: 0 } to { transform: none; opacity: 1 } }
.caja-aviso { animation: caja-aviso .2s cubic-bezier(.2,.8,.2,1); }
@keyframes caja-premio { 0% { transform: scale(.3) rotate(-14deg); opacity: 0 } 60% { transform: scale(1.14) rotate(4deg); opacity: 1 } 100% { transform: none } }
.caja-premio { animation: caja-premio .45s cubic-bezier(.2,.8,.2,1); }
@keyframes caja-sale { from { grid-template-rows: 1fr; opacity: 1 } 35% { opacity: .35 } to { grid-template-rows: 0fr; opacity: 0 } }
.caja-sale { animation: caja-sale ease-in forwards; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .caja-deshacer, .caja-tic, .caja-aviso, .caja-premio, .caja-sale { animation: none } }
`;
function Deshacer({ segundos, onDeshacer }) {
  return (
    <>
      <style>{CSS_CAJA}</style>
      <button type="button" onClick={onDeshacer} style={botonDeshacer}>Deshacer</button>
      <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "currentColor", opacity: 0.15 }} />
      <div aria-hidden="true" className="caja-deshacer" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "currentColor", animationDuration: `${segundos}s` }} />
    </>
  );
}

const mayuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : "");

const ALTO_MUELLE = 78;
const muelle = {
  position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60, pointerEvents: "none",
  display: "grid", justifyItems: "center",
  // Sin fondo propio: una capa fija con `C.fondo` es, para el vidrio, una pantalla entera
  // (EstiloModerno la pinta y la hace entrar subiendo). El botón ya lleva su vidrio.
  padding: "0 16px calc(14px + env(safe-area-inset-bottom))",
};
// El aviso, sobre el botón y sin empujar nada: opaco y con sombra, que flota.
const flotante = { boxShadow: "0 10px 28px rgba(16,20,28,.22)", cursor: "pointer" };
const botonSiguiente = {
  ...botonSecundario,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
  textDecoration: "none", minHeight: 52, fontSize: 15, fontWeight: 600, borderRadius: 14,
  boxShadow: "0 8px 24px rgba(16,20,28,.16)",
};

const bloque = (accent, lista) => ({
  padding: lista ? 8 : 0, borderRadius: 18,
  background: lista ? tinte(accent, 9) : "transparent",
  outline: lista ? `2px solid ${accent}` : 0,
});
const sumar = (accent) => ({
  flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "0 10px 0 14px",
  borderRadius: 16, border: 0, background: accent, color: "#fff", fontWeight: 700, cursor: "pointer",
  boxShadow: `0 2px 0 ${tinte(accent, 33)}`,
});
const mas = {
  width: 38, height: 38, borderRadius: 12, flexShrink: 0, display: "grid", placeItems: "center",
  background: "rgba(255,255,255,.2)",
};
const menos = (accent) => ({
  flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 16, cursor: "pointer",
  border: `1.5px solid ${tinte(accent, 33)}`, background: C.panel, color: legible(accent),
});
const premioListo = (accent) => ({
  flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "0 16px 0 14px",
  borderRadius: 16, background: accent, color: "#fff",
});
const botonPremio = (principal, accent) => ({
  flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
  padding: "0 12px", borderRadius: 16, cursor: "pointer", fontSize: 16, fontWeight: 700,
  border: principal ? 0 : `1.5px solid ${accent}`,
  background: principal ? accent : C.panel, color: principal ? "#fff" : legible(accent),
});
const guardado = (accent) => ({
  width: "100%", marginTop: 8, display: "flex", alignItems: "center", gap: 12,
  minHeight: 58, padding: "8px 10px", borderRadius: 16, cursor: "pointer",
  border: `1.5px dashed ${tinte(accent, 55)}`, background: tinte(accent, 7),
});
const insignia = (accent) => ({
  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
  display: "grid", placeItems: "center", background: accent,
});
const usar = (accent) => ({
  flexShrink: 0, padding: "9px 18px", borderRadius: 12, background: accent, color: "#fff", fontSize: 15, fontWeight: 700,
});
// El aviso de un premio va con los colores de la tienda, como la fila de guardados
// de la que sale, no con el verde de «hecho»: el verde se comía el dibujo.
const avisoPremio = (accent) => ({
  padding: "10px 12px", borderRadius: 16, fontSize: 14,
  background: C.panel, color: legible(accent), border: `1.5px solid ${tinte(accent, 40)}`,
});
const botonDeshacer = {
  display: "block", width: "100%", marginTop: 8, minHeight: 44, borderRadius: 10, cursor: "pointer",
  border: "1.5px solid currentColor", background: C.panel, color: "inherit", fontWeight: 700, fontSize: 15,
};
const botonFila = (accent, alto, grande) => ({
  display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
  minHeight: alto, padding: "0 16px", borderRadius: 16, border: 0,
  background: accent, color: "#fff", fontWeight: 700, fontSize: grande ? 18 : 16, cursor: "pointer",
});
