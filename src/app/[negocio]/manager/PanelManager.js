"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { enPruebas } from "@/lib/primerosPasos";
import { NumeroVisto } from "@/app/useVisto";
import { estadoDeTienda, resumenHorario } from "@/lib/horario";
import QrImagen from "@/app/QrImagen";
import PaseVista from "@/app/PaseVista";
import GrabarTag from "./GrabarTag";
import Horario from "./Horario";
import MapaUbicacion from "./MapaUbicacion";
import EditorTarjeta from "./EditorTarjeta";
import EditorCaja from "./EditorCaja";
import TarjetaDueno from "./TarjetaDueno";
import AvisoPrimerosPasos from "./AvisoPrimerosPasos";
import { confirmarTarjetas } from "./confirmarTarjetas";
import { normalizarCaja } from "@/lib/caja";
import Recorrido from "@/app/Recorrido";
import Bloque from "../Bloque";
import { useGestion } from "../MarcoGestion";
import Icono from "@/app/Icono";
import { conAbierto, tiene } from "@/lib/planes";
import { C, panel, h2, botonPrimario, botonSecundario, legible, RADIO } from "@/app/ui";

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
export default function PanelManager({ negocio, inicial, reloj = false, recorridoVisto, tarjetaDueno = null, tapUrl, hoy }) {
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

  // Cliente de ejemplo a medida de la cartilla que se está editando: con dos
  // cartillas, las dos a medias (antes solo se rellenaba la primera).
  const clienteVista = useMemo(() => {
    const aMedias = (meta) => Math.max(1, Math.round((meta || 1) * 0.6));
    return {
      serial: "ejemplo-0000-0000-0000-000000000000",
      codigo: "ABC",
      nombre: "Cliente",
      sellos: aMedias(n?.cartillas?.[0]?.meta ?? n?.meta),
      sellos2: n?.cartillas?.[1] ? aMedias(n.cartillas[1].meta) - 1 : 0,
      premios: 0,
    };
  }, [n?.meta, n?.cartillas]);

  async function confirmarDiseno(data = n) {
    setEditando(false);
    setN(data);
    if (enPruebas(data)) {
      try {
        const res = await fetch(`/api/primeros-pasos?b=${negocio}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hecho: "tarjeta" }),
        });
        if (!res.ok) throw new Error();
        const { primerosPasos } = await res.json();
        setN((anterior) => ({ ...anterior, primerosPasos }));
      } catch {
        flash("No se pudo marcar el diseño como confirmado. Vuelve a intentarlo.");
        return;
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
  const esCupon = n.tipo === "descuento";
  const mapaCambiado = JSON.stringify(ubicacion) !== JSON.stringify(guardada);

  return (
    <>
        {/* Solo las tiendas nuevas (lib/primerosPasos.js): lo que les falta y el botón para seguir. */}
        {n.primerosPasos && (
          <AvisoPrimerosPasos slug={negocio} negocio={n} accent={accent} onCambio={(pp) => setN((a) => ({ ...a, primerosPasos: pp }))} />
        )}

        {hoy && !enPruebas(n) && (
          <section style={{ ...panel, marginTop: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ ...h2, margin: 0 }}>Hoy</h2>
              <Link href={`/${negocio}/crm#actividad`} style={{ color: legible(accent), fontSize: 14 }}>Ver actividad →</Link>
            </div>
            <dl style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, margin: "14px 0 0", alignItems: "end" }}>
              {[["visitas", "Visitas"], ["altas", "Altas"], ["premios", "Premios entregados"]].map(([clave, titulo]) => (
                <div key={clave}>
                  <dt style={{ fontSize: 13, color: C.suave }}>{titulo}</dt>
                  <dd style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 650 }}>
                    <NumeroVisto id={`${negocio}:hoy:${clave}`} valor={hoy[clave]} />
                  </dd>
                </div>
              ))}
            </dl>
            {hoy.media != null && <p style={{ ...texto, margin: "12px 0 0" }}>
              Este mismo día de la semana, a esta hora, la media de las últimas cuatro semanas es de {hoy.media} {hoy.media === 1 ? "visita" : "visitas"}.
            </p>}
          </section>
        )}

        <div style={grid}>
          {/* ------------------------------------------------ la tienda */}
          <section style={{ ...panel, paddingTop: 6, paddingBottom: 6 }}>
            {/* Sellos, premio, colores, logo… todo lo que se VE en la tarjeta se
                cambia tocándolo en ella, en el editor. Aquí solo el resumen. */}
            <Bloque
              primero data-recorrido="cartilla" accent={accent} icono="cartera" titulo="Tu tarjeta"
              resumen={esCupon
                ? `Cupón · ${n.premio}`
                : (n.cartillas || [{ meta: n.meta, premio: n.premio }]).map((c) => `${c.meta} puntos · ${c.premio}`).join(" — ")}
              accion={{ texto: "Editar tarjeta", icono: "editar", onClick: () => setEditando(true) }}
            />
            {/* La caja: qué puede hacer y cómo se ve, en su editor con vista previa. */}
            <Bloque
              data-recorrido="botones-caja" accent={accent} icono="movil" titulo="La caja" resumen={resumenCaja(n)}
              accion={{ texto: "Editar vista de caja", icono: "editar", onClick: () => setEditandoCaja(true) }}
            />
            <Bloque
              id="horario" data-recorrido="horario" accent={accent} icono="reloj" titulo="Horario"
              resumen={n.horario ? resumenHorario(n.horario) : "Sin horario: no se pueden enviar avisos a una hora ni decir si estás abierto."}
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
              resumen={!tiene(n, "ubicacion")
                // Se puede poner igual: se guarda y vale en cuanto su plan lo lleve (lib/planes.js).
                ? "El aviso al pasar cerca no va en tu plan (Ajustes → Tu plan)."
                : guardada ? "Puesta: el iPhone saca la tarjeta al pasar cerca." : "Sin poner: la tarjeta no aparece sola al acercarse."}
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

          {/* ------------------------------------------------ vista previa */}
          <section style={panel} data-recorrido="vista-previa">
            <h2 style={h2}>Vista previa del pase</h2>
            <PaseVista negocio={n} cliente={clienteVista} qrTexto={`${origin}/w/${clienteVista.serial}`} estado={estadoVista} />
            {n.horario && !reloj && conAbierto(n) && (
              <p style={{ ...texto, margin: "10px 0 0" }}>
                Con el reloj de los avisos en marcha, el pase dirá también si la tienda está abierta.
              </p>
            )}
          </section>

          {/* ------------------------------------------------ el mostrador y, debajo, lo del dueño */}
          <div style={{ display: "grid", gap: 20, minWidth: 0 }}>
          <section style={panel} data-recorrido="tag">
            <h2 style={h2}>QR y tag del mostrador</h2>
            <p style={texto}>
              {n.pedirNombre
                ? "Quien lo toque o escanee escribe su nombre y se lleva su tarjeta."
                : "Quien lo toque o escanee se lleva su tarjeta, sin escribir nada."}
            </p>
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
          <EditorTarjeta
            inicial={n}
            slug={negocio}
            origin={origin}
            estado={estadoReloj}
            onCerrar={() => setEditando(false)}
            onGuardado={confirmarDiseno}
            onConfirmarDiseno={enPruebas(n) ? () => confirmarDiseno() : undefined}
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
        <Recorrido recorrido="manager" accent={accent} visto={recorridoVisto || Boolean(n.primerosPasos)} />
    </>
  );
}

/** "Suma y quita · da premios · +2 · vuelve al escáner": lo que hace la caja, en una línea. */
function resumenCaja(n) {
  const caja = normalizarCaja(n.caja);
  const a = n.acciones || [];
  const partes = n.tipo === "descuento"
    ? [a.includes("canjear") && "aplica el descuento"]
    : [
        a.includes("sellar") && (a.includes("restar") ? "suma y quita puntos" : "suma puntos"),
        a.includes("canjear") && (caja.guardarPremios ? "da o guarda premios" : "da premios"),
        caja.sumarDos && "botón +2",
      ];
  partes.push(a.includes("confirmar") && "confirma visitas", vueltaAlEscaner(caja));
  const lista = partes.filter(Boolean);
  return lista.length ? `${lista[0].charAt(0).toUpperCase()}${lista.join(" · ").slice(1)}.` : "No tiene ningún botón activado.";
}

/** Las dos maneras de volver sola al escáner, en un trozo y sin repetir «vuelve». */
function vueltaAlEscaner(caja) {
  if (caja.volverAlEscaner && caja.volverSinTocar) return "vuelve sola al escáner al sumar o si nadie la toca";
  if (caja.volverAlEscaner) return "vuelve sola al escáner";
  return caja.volverSinTocar && "vuelve al escáner si nadie la toca";
}

const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 20, marginTop: 20, alignItems: "start" };
const texto = { color: C.suave, fontSize: 13, margin: "-6px 0 10px" };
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
