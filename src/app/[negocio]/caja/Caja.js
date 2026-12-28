"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import QrScanner from "./QrScanner";
import QuienAtiende from "./QuienAtiende";
import LogoutButton from "@/app/LogoutButton";
import Icono from "@/app/Icono";
import { aparte } from "@/app/aparte";
import Novedad, { BotonNovedad } from "@/app/Novedad";
import AjustesRapidos from "./AjustesRapidos";
import { useInstalar } from "@/app/instalable";
import { normalizarCodigo } from "@/lib/codigo";
import { C, pagina, panel, titulo, subtitulo, botonSecundario, aviso, legible } from "@/app/ui";
import EstiloModerno from "@/app/EstiloModerno";

// Sale una vez en la vida de cada usuario: aparte, para que la caja de siempre no se lo baje.
const Recorrido = aparte(() => import("@/app/Recorrido"), { opcional: true });

// App de CAJA de un negocio (móvil, instalable). Escanea el pase; si el QR no se
// deja leer, se teclea el código de 3 caracteres que el cliente ve en su pase.
//
// Desde el 15-12-2026 la pantalla es solo eso (lo pidió Diego): el botón de escanear
// enorme, el código en una fila corta y los ajustes rápidos de este móvil. Se fueron
// «Hoy en la caja» (nadie volvía a una ficha desde ahí), la ayuda y el tema de la
// cabecera (el tema está en los ajustes rápidos).
//
// Si la tienda tiene plantilla (lib/plantilla.js), antes de nada se elige quién
// atiende desde este móvil: una vez al día, y «Cambiar» arriba para el relevo.
// Mientras no se elige, no sale el escáner: ningún sello sin nombre.
//
// La tienda, si hay alguien en la plantilla y si ya vio el recorrido llegan de la
// página (en el servidor). Antes la caja los pedía al abrirse: tres funciones de
// Vercel más cada vez, y la caja se abre tras cada cliente.
// `tienda` ({ nombre, accent, esPrograma, daPremios }) es lo justo, y `marca`, su icono ya pintado.
export default function Caja({ tienda, marca = null, reglasPin, conPlantilla, recorridoVisto, novedadVista = true, destello = false, cupo = null }) {
  const { negocio } = useParams();
  const router = useRouter();
  const { nombre, esPrograma } = tienda;
  const [valor, setValor] = useState("");
  const [error, setError] = useState(null);
  const [quien, setQuien] = useState(null); // lo que dice /api/plantilla/quien
  // Ya se sabe si hay que elegir: hasta entonces, sin cámara. Sin nadie en la
  // plantilla (o apagada) no hay nada que preguntar.
  const [listo, setListo] = useState(!conPlantilla);
  const [eligiendo, setEligiendo] = useState(false);
  const [perdido, setPerdido] = useState(false); // la ficha mandó aquí con un sello sin guardar
  const [volver, setVolver] = useState(null); // a dónde ir tras elegir (la ficha que se escaneó)
  const [guardando, setGuardando] = useState(false);
  const instalar = useInstalar();

  useEffect(() => {
    if (!negocio) return;
    // ?quien=1 lo manda la ficha (o «Cambiar»): a elegir aunque ya haya alguien.
    const q = new URLSearchParams(window.location.search);
    const destino = q.get("volver");
    setVolver(destino && /^\/w\/[0-9a-f-]{36}$/i.test(destino) ? destino : null);
    setPerdido(q.get("perdido") === "1");
    if (conPlantilla) cargarQuien(q.get("quien") === "1");
  }, [negocio, conPlantilla]);

  function cargarQuien(forzar = false) {
    fetch(`/api/plantilla/quien?b=${negocio}`).then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setQuien(d);
        if (d.elegir || (forzar && d.plantilla.length)) setEligiendo(true);
      })
      .catch(() => {})
      // Pase lo que pase (sin conexión también), la caja sale: quedarse sin escáner sería peor.
      .finally(() => setListo(true));
  }

  /** Se identifica (`{ id, pin }`) o elige su PIN (`{ id, nuevoPin }`). Devuelve el error en texto, o null si entró. */
  async function enviar(cuerpo) {
    setGuardando(true);
    try {
      const res = await fetch(`/api/plantilla/quien?b=${negocio}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return data.error || "No se pudo guardar. Vuelve a intentarlo.";
      setEligiendo(false);
      setPerdido(false);
      if (volver) {
        router.push(volver);
        return null;
      }
      window.history.replaceState(null, "", `/${negocio}/caja`);
      cargarQuien();
      return null;
    } catch {
      return "Sin conexión. Vuelve a intentarlo.";
    } finally {
      setGuardando(false);
    }
  }

  // El código de 3 caracteres que sale bajo el QR. Solo se busca entre los clientes
  // de ESTE negocio (lo hace el servidor), así que el mismo "K7M" de otra tienda
  // nunca se cuela aquí.
  async function abrir(e) {
    e?.preventDefault();
    setError(null);
    const codigo = normalizarCodigo(valor);
    if (!codigo) return setError("El código son 3 letras o números, los de debajo del QR.");
    try {
      const res = await fetch(`/api/clientes?b=${negocio}&codigo=${codigo}`);
      // Solo un 404 es «no existe»: con la sesión caducada o el servidor caído, no se sabe.
      if (!res.ok) return setError(res.status === 404 ? `Ningún pase de ${nombre || "esta tienda"} con el código ${codigo}.` : "No se ha podido buscar. Recarga la página y vuelve a intentarlo.");
      const cliente = await res.json();
      router.push(`/w/${cliente.serial}`);
    } catch {
      setError("Sin conexión. Vuelve a intentarlo.");
    }
  }

  const accent = tienda.accent || C.texto;
  const atiende = quien?.empleado || null;
  const hoy = quien?.hoy || null;

  return (
    <main style={pagina}>
      <EstiloModerno acento={accent} />
      <div style={{ width: "min(430px, 100%)" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            {marca}
            <div style={{ minWidth: 0 }}>
              <h1 style={{ ...titulo, fontSize: 18 }}>{nombre || "Caja"}</h1>
              {/* Solo con plantilla: quién atiende y el relevo. Sin ella, nada que decir. */}
              {atiende && !eligiendo && (
                <p style={{ ...subtitulo, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span>Atiende <strong style={{ color: C.texto, fontWeight: 600 }}>{atiende.nombre}</strong></span>
                  <button type="button" onClick={() => setEligiendo(true)} data-recorrido="cambiar-quien" style={cambiar}>Cambiar</button>
                </p>
              )}
              {eligiendo && <p style={subtitulo}>Antes de escanear, di quién eres.</p>}
            </div>
          </div>
          <div style={{ position: "relative", display: "flex", gap: 8, alignItems: "center" }}>
            {/* Qué ha cambiado en la caja: late hasta que alguien lo abre, y sigue ahí para el del otro turno. */}
            {!eligiendo && <BotonNovedad pantalla="caja" vista={novedadVista} destello={destello} accent={accent} />}
            <LogoutButton negocio={negocio} rol="caja" />
            {/* Tarjetas en uso del plan Gratis, solo cerca del límite: discreto, en la
                esquina bajo los botones (sin quitarle sitio al nombre), que es el móvil
                del mostrador; en rojo desde el 90 %. Nada que tocar aquí: el plan lo
                cambia el dueño en Ajustes. */}
            {cupo && (
              <span title={`${cupo.emitidas} de ${cupo.max} tarjetas del plan`} aria-label={`${cupo.emitidas} de ${cupo.max} tarjetas del plan`}
                style={{ position: "absolute", top: "100%", right: 2, marginTop: 4, fontSize: 11, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: cupo.alerta ? C.mal : C.tenue, fontWeight: cupo.alerta ? 600 : 400 }}>
                {cupo.emitidas}/{cupo.max}
              </span>
            )}
          </div>
        </header>

        {!listo ? null : eligiendo && quien ? (
          <div style={{ marginTop: 16 }}>
            {perdido && (
              <div role="alert" style={{ ...aviso(false), marginBottom: 10 }}>
                {esPrograma ? "Lo último" : "El último punto"} no se ha guardado: en este móvil nadie se había identificado (o pasaron las dos horas). Pon tu PIN y vuelve a {esPrograma ? "hacerlo" : "darlo"}.
              </div>
            )}
            {/* Con «Cambiar» ya hay alguien: a la lista directa, no a proponer al mismo. */}
            <QuienAtiende programa={esPrograma} plantilla={quien.plantilla} ultimo={atiende ? null : quien.ultimo} accent={accent} onEnviar={enviar} ocupado={guardando} reglas={reglasPin} />
            {error && <div role="alert" style={{ ...aviso(false), marginTop: 10 }}>{error}</div>}
            {atiende && (
              <button type="button" onClick={() => setEligiendo(false)} style={{ ...botonSecundario, width: "100%", marginTop: 10 }}>
                Seguir como {atiende.nombre}
              </button>
            )}
          </div>
        ) : (
          <>
            <div data-recorrido="escanear" style={{ marginTop: 16 }}><QrScanner accent={accent} /></div>

            {/* Si el QR no se lee: el código de debajo, en una fila corta. */}
            {/* El ejemplo, muy claro: en oscuro parecía un código ya escrito. */}
            <style>{`#codigo-caja::placeholder { color: var(--c-tenue); opacity: .4; font-weight: 500; }`}</style>
            <form onSubmit={abrir} data-recorrido="codigo" style={{ ...panel, ...filaCodigo }}>
              <label htmlFor="codigo-caja" style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.3, color: C.suave }}>
                ¿No lee el QR?<br /><span style={{ color: C.texto, fontWeight: 600 }}>Código de la tarjeta</span>
              </label>
              <input
                id="codigo-caja"
                value={valor}
                onChange={(e) => { setValor(e.target.value.toUpperCase()); setError(null); }}
                placeholder="ABC"
                maxLength={3}
                autoCapitalize="characters"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="go"
                aria-label="Código de 3 caracteres"
                style={campoCodigo}
              />
              <button type="submit" disabled={!valor.trim()} style={{ ...abrirCodigo, background: accent, opacity: valor.trim() ? 1 : 0.45 }}>Abrir</button>
            </form>
            {error && <div role="alert" style={{ ...aviso(false), marginTop: 8 }}>{error}</div>}

            <div style={{ marginTop: 12 }}><AjustesRapidos accent={accent} /></div>

            {/* Lo suyo de hoy: lo ve solo quien atiende, en su móvil. Los números del equipo son del manager. */}
            {atiende && hoy && (
              <div data-recorrido="hoy" style={{ ...panel, marginTop: 12, padding: "12px 16px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, fontWeight: 600, color: C.tenue, textTransform: "uppercase", letterSpacing: 0.8 }}>Hoy, {atiende.nombre}</span>
                <Cuenta n={hoy.sellos} uno={esPrograma ? "operación" : "punto"} varios={esPrograma ? "operaciones" : "puntos"} accent={accent} />
                <Cuenta n={hoy.clientes} uno="cliente" varios="clientes" />
                {tienda.daPremios && <Cuenta n={hoy.premios} uno={esPrograma ? "canje" : "premio"} varios={esPrograma ? "canjes" : "premios"} />}
                {hoy.quitados > 0 && <Cuenta n={hoy.quitados} uno="quitado" varios="quitados" color={C.mal} />}
              </div>
            )}

            {instalar.puede && !instalar.instalada && (
              <button onClick={instalar.instalar} style={{ ...botonSecundario, width: "100%", marginTop: 22, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Icono nombre="instalar" tam={18} /> Instalar la caja en este móvil
              </button>
            )}
          </>
        )}
        {/* El recorrido espera a que se elija quién atiende: sin escáner no hay nada que señalar. */}
        {!eligiendo && recorridoVisto !== true && <Recorrido recorrido="caja" accent={accent} visto={recorridoVisto} programa={esPrograma} />}
        {/* No sale sola: en el mostrador hay un cliente delante. La abre el destello de arriba. */}
        <Novedad pantalla="caja" accent={accent} vista={novedadVista} />
      </div>
    </main>
  );
}

function Cuenta({ n, uno, varios, accent, color }) {
  return (
    <span style={{ fontSize: 14, color: color || C.suave }}>
      <strong style={{ fontSize: 18, fontWeight: 650, color: color || (accent ? legible(accent) : C.texto) }}>{n}</strong> {n === 1 ? uno : varios}
    </span>
  );
}

const cambiar = { border: 0, background: "transparent", color: C.suave, textDecoration: "underline", cursor: "pointer", font: "inherit", fontSize: 13, padding: 0 };

const filaCodigo = { marginTop: 12, padding: "10px 10px 10px 16px", display: "flex", alignItems: "center", gap: 8 };
// Lo justo para tres caracteres grandes: el código se lee de un vistazo al teclearlo.
const campoCodigo = {
  width: "4.6em", flexShrink: 0, padding: "8px 6px", borderRadius: 12, border: `1.5px solid ${C.bordeFuerte}`,
  background: C.panelSuave, color: C.texto, fontSize: 22, fontWeight: 700, letterSpacing: "0.18em", textAlign: "center",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", textTransform: "uppercase", outline: "none",
};
const abrirCodigo = {
  flexShrink: 0, minHeight: 44, padding: "0 16px", borderRadius: 12, border: 0, color: "#fff",
  fontWeight: 650, fontSize: 15, cursor: "pointer",
};
