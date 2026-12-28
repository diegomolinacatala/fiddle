"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { avanceDe } from "@/lib/primerosPasos";
import { NumeroVisto } from "@/app/useVisto";
import { estadoDeTienda, resumenHorario } from "@/lib/horario";
import QrImagen from "@/app/QrImagen";
import PaseVista from "@/app/PaseVista";
import GrabarTag from "./GrabarTag";
import { confirmarTarjetas } from "./confirmarTarjetas";
import { clienteDeVista } from "./clienteDeVista";
import { normalizarCaja } from "@/lib/caja";
import { aparte, useAdelantar } from "@/app/aparte";
import Bloque from "../Bloque";
import { useGestion } from "../MarcoGestion";
import Icono from "@/app/Icono";
import Info from "@/app/Info";
import { conAbierto, tiene } from "@/lib/planes";
import { conPrograma, daPremios, tipoDe } from "@/lib/tipos/motor";
import { C, panel, h2, botonPrimario, botonSecundario, legible, RADIO } from "@/app/ui";

// Los tipos de tarjeta nuevos (lib/tipos) tienen su vista previa y su editor. Aparte: una tienda
// de puntos no se los baja.
const VistaConEjemplos = dynamic(() => import("./VistaConEjemplos"));
// Y lo que se abre con un toque: los editores solos pesaban más que la pantalla. Se adelantan
// con la pantalla ya quieta (useAdelantar), para que el toque no espere.
const EditorPrograma = aparte(() => import("./EditorPrograma"));
const EditorTarjeta = aparte(() => import("./EditorTarjeta"));
const EditorCaja = aparte(() => import("./EditorCaja"));
const Horario = aparte(() => import("./Horario"));
const MapaUbicacion = aparte(() => import("./MapaUbicacion"));
// Solo en algunas tiendas: la del dueño y las que están en sus primeros pasos.
const TarjetaDueno = dynamic(() => import("./TarjetaDueno"));
const AvisoPrimerosPasos = dynamic(() => import("./AvisoPrimerosPasos"));
const Recorrido = aparte(() => import("@/app/Recorrido"), { opcional: true });

// La pestaña TIENDA: cómo es la tarjeta (cartillas y premios), qué botones
// tiene la caja, cuándo abre y dónde está la tienda, y el tag/QR del mostrador.
// Debajo del QR, plegada, la tarjeta de Wallet del dueño (si la tienda la tiene).
// La vista previa enseña, mientras se edita, cómo queda el pase.
//
// A la izquierda, una fila por cosa, todas con la misma forma (Bloque.js): lo
// que se pone una vez (horario, mapa) va plegado y se abre con su botón. Lo de
// la cuenta (la contraseña de la caja) vive en Ajustes; lo que se les DICE a los
// clientes, en Avisos; la lista de clientes, en Clientes. Cada cosa en un solo
// sitio. Llega con el negocio ya cargado en el servidor (page.js).
export default function PanelManager({ negocio, inicial, reloj = false, recorridoVisto, tarjetaDueno = null, tapUrl, hoy, pantallaCompleta = false }) {
  const [n, setN] = useState(inicial);
  // Una sola ubicación (la tienda). Se guarda entera para no perder su `texto`.
  const guardada = n.ubicaciones?.[0] || null;
  const [ubicacion, setUbicacion] = useState(guardada);
  const [msg, setMsg] = useState(null);
  const [origin, setOrigin] = useState("");
  const [abierto, setAbierto] = useState(null); // "horario" | "mapa" | null: lo plegado que está abierto
  const [editando, setEditando] = useState(false);
  const [editandoCaja, setEditandoCaja] = useState(false);
  const [guardandoMapa, setGuardandoMapa] = useState(false);
  const temporizador = useRef(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    // El enlace de Avisos ("Poner horario") llega con #horario: abierto y a la vista.
    if (window.location.hash === "#horario") {
      setAbierto("horario");
      requestAnimationFrame(() => document.getElementById("horario")?.scrollIntoView({ behavior: "smooth" }));
    }
  }, []);

  // La cabecera es del layout: lo que cambie aquí de la marca o el nombre se lo pasamos.
  const gestion = useGestion();
  useEffect(() => {
    gestion?.actualizar((c) => (c.nombre === n.nombre && c.tema === n.tema ? c : { ...c, nombre: n.nombre, tema: n.tema }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.nombre, n.tema]);

  function flash(m) {
    setMsg(m);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setMsg(null), 3000);
  }
  // Cuántos teléfonos se enteraron: iPhone (APNs) y Android (avisos web + Google Wallet).
  const resumenAviso = (a) => {
    if (!a) return "";
    const partes = [];
    if (a.proveedor === "apple") partes.push(`${a.enviadas}/${a.total} iPhone`);
    const android = (a.web || 0) + (a.google || 0);
    if (android) partes.push(`${android} Android`);
    return partes.length ? ` · avisados: ${partes.join(", ")}` : "";
  };
  const plegar = (que) => setAbierto((a) => (a === que ? null : que));

  const clienteVista = useMemo(() => clienteDeVista({ meta: n?.meta, cartillas: n?.cartillas }), [n?.meta, n?.cartillas]);

  const porConfirmar = Boolean(n?.primerosPasos) && !avanceDe(n)?.hechos.includes("tarjeta");

  async function confirmarDiseno(data = n) {
    setEditando(false);
    setN(data);
    // En los primeros pasos, guardar o confirmar el diseño cuenta como el paso «Tu tarjeta».
    if (porConfirmar) {
      try {
        const res = await fetch(`/api/primeros-pasos?b=${negocio}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hecho: "tarjeta" }),
        });
        if (!res.ok) throw new Error();
        const { primerosPasos } = await res.json();
        setN((anterior) => ({ ...anterior, primerosPasos }));
      } catch {
        console.warn("[manager] no se apuntó el paso de la tarjeta");
      }
    }
    flash(data === n ? "Diseño confirmado" : `Tarjeta guardada${resumenAviso(data.aviso)}`);
  }

  /** Guarda una pieza suelta de la tienda (PUT /api/negocio). Devuelve lo guardado o null. */
  async function guardarPieza(cambios) {
    try {
      const res = await fetch(`/api/negocio?b=${negocio}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
      });
      const data = await res.json();
      if (!res.ok) { flash(data.error || "No se pudo guardar"); return null; }
      return data;
    } catch {
      flash("Sin conexión: no se ha guardado");
      return null;
    }
  }

  async function guardarUbicacion() {
    if (!(await confirmarTarjetas(accent))) return;
    setGuardandoMapa(true);
    const data = await guardarPieza({ ubicaciones: ubicacion ? [ubicacion] : [] });
    setGuardandoMapa(false);
    if (!data) return;
    setN(data);
    setAbierto(null);
    flash(`Ubicación guardada${resumenAviso(data.aviso)}`);
  }

  async function copiarTap() {
    try { await navigator.clipboard.writeText(tapUrl); flash("Enlace copiado"); }
    catch { flash(tapUrl); }
  }

  // El estado del pase con la hora de la tienda. `origin` vacío = aún en el
  // servidor: sin hora, para que el HTML de servidor y el del navegador casen.
  // Sin mirar si está apagada: el editor la necesita para enseñar qué pasa al encenderla.
  const estadoReloj = reloj && origin ? estadoDeTienda({ ...n, tema: { ...n.tema, abierto: true } }, Date.now()) : null;
  const estadoVista = conAbierto(n) ? estadoReloj : null; // apagado o fuera de su plan (lib/planes.js)
  const accent = n.tema.accent;
  // `tapUrl` llega del servidor (urlTap en lib/url.js): www.fiddle.es, salvo las
  // tiendas con el QR ya impreso con la dirección de antes.
  const esPrograma = conPrograma(n);
  const Editor = esPrograma ? EditorPrograma : EditorTarjeta;
  useAdelantar(Editor, EditorCaja, Horario);
  const mapaCambiado = JSON.stringify(ubicacion) !== JSON.stringify(guardada);

  return (
    <>
        {/* Solo las tiendas nuevas (lib/primerosPasos.js): lo que les falta y el botón para seguir. */}
        {n.primerosPasos && (
          <AvisoPrimerosPasos slug={negocio} negocio={n} accent={accent} onCambio={(pp) => setN((a) => ({ ...a, primerosPasos: pp }))} />
        )}

        {/* Hoy, en UNA línea: lo que se mira de pasada no merece un panel entero encima de la tarjeta. */}
        {hoy && (
          <Link href={`/${negocio}/crm#actividad`} style={hoyFila} data-uso="Tienda: hoy">
            <strong style={{ fontWeight: 650 }}>Hoy</strong>
            {[["visitas", "visita", "visitas"], ["altas", "alta", "altas"], ...(!esPrograma ? [["premios", "premio", "premios"]] : daPremios(n) ? [["premios", "canje", "canjes"]] : [])].map(([clave, uno, varios]) => (
              <span key={clave} style={{ color: C.suave, whiteSpace: "nowrap" }}>
                <strong style={{ fontSize: 18, fontWeight: 650, color: C.texto }}><NumeroVisto id={`${negocio}:hoy:${clave}`} valor={hoy[clave]} /></strong> {hoy[clave] === 1 ? uno : varios}
              </span>
            ))}
            {hoy.media != null && <span style={{ color: C.tenue, fontSize: 13, whiteSpace: "nowrap" }} title="La media de visitas de este día de la semana a esta hora, en las últimas cuatro semanas">lo normal a esta hora: {hoy.media}</span>}
            <span style={{ marginLeft: "auto", color: legible(accent), display: "inline-flex" }}><Icono nombre="adelante" tam={16} /></span>
          </Link>
        )}

        <div style={grid}>
          {/* ------------------------------------------------ la tarjeta: lo primero, y se edita desde aquí.
              Todo lo que se VE en ella se cambia tocándolo en el editor. */}
          <section style={{ ...panel, minWidth: 0 }} data-recorrido="vista-previa">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
              <h2 style={{ ...h2, margin: 0 }}>Tu tarjeta</h2>
              <button type="button" onClick={() => setEditando(true)} data-recorrido="cartilla" data-uso="Editar tarjeta"
                style={{ ...botonPrimario(accent), display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40 }}>
                <Icono nombre="editar" tam={15} /> Editar
              </button>
            </div>
            {esPrograma
              ? <VistaConEjemplos negocio={n} origin={origin} estado={estadoVista} />
              : <PaseVista guardada negocio={n} cliente={clienteVista} qrTexto={`${origin}/w/${clienteVista.serial}`} estado={estadoVista} />}
          </section>

          {/* ------------------------------------------------ la tienda */}
          <section style={{ ...panel, paddingTop: 6, paddingBottom: 6, minWidth: 0 }}>
            {/* La caja: qué puede hacer y cómo se ve, en su editor con vista previa. */}
            <Bloque
              primero data-recorrido="botones-caja" accent={accent} icono="movil" titulo="La caja" resumen={resumenCaja(n)}
              accion={{ texto: "Editar vista de caja", icono: "editar", onClick: () => setEditandoCaja(true) }}
            />
            <Bloque
              id="horario" data-recorrido="horario" accent={accent} icono="reloj" titulo="Horario"
              resumen={n.horario ? resumenHorario(n.horario) : "Sin poner"}
              ayuda="Con el horario, los avisos salen solo con la tienda abierta y la tarjeta puede decir si estás abierto."
              falta={!n.horario} abierto={abierto === "horario"}
              accion={{
                texto: abierto === "horario" ? "Cerrar" : n.horario ? "Cambiar horario" : "Poner horario",
                icono: abierto === "horario" ? "cerrar" : "editar",
                onClick: () => plegar("horario"),
              }}
            >
              <Horario
                slug={negocio} inicial={n.horario} accent={accent} flash={flash}
                onGuardado={(data) => { setN(data); setAbierto(null); }}
              />
            </Bloque>
            <Bloque
              data-recorrido="ubicacion" accent={accent} icono="ubicacion" titulo="Ubicación"
              // Se puede poner igual: se guarda y vale en cuanto su plan lo lleve (lib/planes.js).
              resumen={!tiene(n, "ubicacion") ? "No va en tu plan" : guardada ? "Puesta" : "Sin poner"}
              ayuda="Con la ubicación puesta, el iPhone enseña la tarjeta en la pantalla de bloqueo al pasar cerca de la tienda."
              abierto={abierto === "mapa"}
              accion={{
                texto: abierto === "mapa" ? (mapaCambiado ? "Descartar" : "Cerrar") : guardada ? "Cambiar" : "Elegir en el mapa",
                icono: abierto === "mapa" ? "cerrar" : "ubicacion",
                onClick: () => { setUbicacion(guardada); plegar("mapa"); },
              }}
            >
              <MapaUbicacion valor={ubicacion} onChange={(v) => setUbicacion(v && { ...ubicacion, ...v })} accent={accent} flash={flash} />
              <button type="button" onClick={guardarUbicacion} disabled={!mapaCambiado || guardandoMapa} aria-busy={guardandoMapa || undefined}
                style={{ ...botonPrimario(accent), marginTop: 12, opacity: mapaCambiado ? 1 : 0.45 }}>
                Guardar ubicación
              </button>
            </Bloque>
          </section>

          {/* ------------------------------------------------ el mostrador y, debajo, lo del dueño */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 20, minWidth: 0 }}>
          <section style={panel} data-recorrido="tag">
            <h2 style={{ ...h2, display: "flex", alignItems: "center", gap: 8 }}>
              QR del mostrador
              <Info etiqueta="Qué es el QR del mostrador">
                {n.pedirNombre
                  ? "Quien lo toque o escanee escribe su nombre y se lleva su tarjeta."
                  : "Quien lo toque o escanee se lleva su tarjeta, sin escribir nada."}
              </Info>
            </h2>
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              {origin && <QrImagen texto={tapUrl} lado={104} style={{ border: `1px solid ${C.borde}`, borderRadius: 10, padding: 6 }} />}
              {/* El enlace con su botón de copiar, como un campo: no hace falta otro botón. */}
              <div style={enlace}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12.5, color: C.suave }} title={tapUrl}>
                  {tapUrl}
                </span>
                <button type="button" onClick={copiarTap} aria-label="Copiar el enlace" title="Copiar el enlace" style={botonCopiar}>
                  <Icono nombre="copiar" tam={16} />
                </button>
              </div>
            </div>
            {/* Carteles, tarjetas y el triángulo del mostrador, en PDF (lib/imprimibles). */}
            <Link href={`/${negocio}/imprimir`} style={{ ...botonSecundario, display: "inline-flex", alignItems: "center", gap: 8, marginTop: 12, textDecoration: "none" }} data-uso="Tienda: imprimir para el mostrador">
              <Icono nombre="descargar" tam={16} /> Imprimir para el mostrador
            </Link>
            <GrabarTag url={origin ? tapUrl : null} accent={accent} />
            {/* «Pedir el nombre al escanear» y «Abierto hasta…» viven en Ajustes (31-10-2026). */}
          </section>
          {/* Plegada en una línea: lo que se toca poco no debe pesar al lado del QR. */}
          {tarjetaDueno && <TarjetaDueno slug={negocio} negocio={n} tarjeta={tarjetaDueno} accent={accent} flash={flash} />}
          </div>
        </div>

        {editando && (
          <Editor
            inicial={n}
            slug={negocio}
            origin={origin}
            estado={estadoReloj}
            onCerrar={() => setEditando(false)}
            onGuardado={confirmarDiseno}
            pantallaCompleta={pantallaCompleta}
            onConfirmarDiseno={porConfirmar ? () => confirmarDiseno() : undefined}
          />
        )}
        {editandoCaja && (
          <EditorCaja
            negocio={n}
            slug={negocio}
            onCerrar={() => setEditandoCaja(false)}
            onGuardado={(data) => { setN(data); setEditandoCaja(false); flash("Vista de la caja guardada"); }}
          />
        )}
        {msg && <div role="status" style={toast}>{msg}</div>}
        {/* Una tienda con primeros pasos ya ha tenido su presentación: los globos no salen
            solos encima (el (?) de la cabecera los sigue abriendo). */}
        <Recorrido recorrido="manager" accent={accent} visto={recorridoVisto || Boolean(n.primerosPasos)} programa={esPrograma} />
    </>
  );
}

/** "Suma y quita puntos · da o guarda premios": lo que hace la caja, en una línea. */
function resumenCaja(n) {
  // En los tipos nuevos los botones los pone el tipo: no hay nada que encender.
  if (conPrograma(n)) return tipoDe(n).nombre;
  const caja = normalizarCaja(n.caja);
  const a = n.acciones || [];
  const partes = n.tipo === "descuento"
    ? [a.includes("canjear") && "aplica el descuento"]
    : [
        a.includes("sellar") && (a.includes("restar") ? "suma y quita puntos" : "suma puntos"),
        a.includes("canjear") && (caja.guardarPremios ? "da o guarda premios" : "da premios"),
      ];
  const lista = partes.filter(Boolean);
  return lista.length ? `${lista[0].charAt(0).toUpperCase()}${lista.join(" · ").slice(1)}.` : "No tiene ningún botón activado.";
}

const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 20, marginTop: 20, alignItems: "start" };
const hoyFila = {
  ...panel, marginTop: 20, padding: "12px 18px", display: "flex", alignItems: "baseline", flexWrap: "wrap",
  columnGap: 18, rowGap: 4, fontSize: 14, color: C.texto, textDecoration: "none",
};
const enlace = {
  flex: "1 1 170px", minWidth: 0, display: "flex", alignItems: "center", gap: 6, padding: "4px 4px 4px 10px",
  border: `1px solid ${C.bordeFuerte}`, borderRadius: RADIO.boton, background: C.panelSuave,
};
const botonCopiar = {
  width: 34, height: 34, flexShrink: 0, display: "grid", placeItems: "center", padding: 0, cursor: "pointer",
  border: `1px solid ${C.borde}`, borderRadius: 8, background: C.panel, color: C.texto,
};
const toast = {
  position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
  background: C.toastFondo, color: C.toastTexto, padding: "10px 18px", borderRadius: 10,
  fontWeight: 500, maxWidth: "90vw", textAlign: "center", boxShadow: "0 6px 20px rgba(16,20,28,.25)",
};
