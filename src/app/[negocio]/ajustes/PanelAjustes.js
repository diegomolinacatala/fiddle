"use client";

import { useEffect, useState } from "react";
import { NumeroVisto } from "@/app/useVisto";
import ClaveNueva from "@/app/ClaveNueva";
import CambiarClave from "./CambiarClave";
import Cobro from "./Cobro";
import ConClaude from "./ConClaude";
import Bloque from "../Bloque";
import { avanceDe } from "@/lib/primerosPasos";
import { C, panel, etiqueta, solapa } from "@/app/ui";
import { MESES_SIN_USO, legalCompleto } from "@/lib/legal";
import { confirmar } from "@/app/Dialogo";
import { confirmarTarjetas } from "../manager/confirmarTarjetas";
import { tiene } from "@/lib/planes";
import { MAX_AMIGOS, conAmigos, opcionesDePuntos, puedeTenerAmigos, textoPuntos } from "@/lib/amigos";
import { conPrograma } from "@/lib/tipos/cual";
import { PLANES, enlaceWhatsApp } from "@/app/home/datos";

// ============================================================================
// AJUSTES — lo de la cuenta
// ----------------------------------------------------------------------------
// Antes la contraseña de la caja vivía en Tienda, debajo del horario, a la
// vista cada vez que se entraba a cambiar la tarjeta. Es lo de "se va un
// empleado": se toca casi nunca y no debe estar en medio. Las mismas filas que
// en Tienda (Bloque.js). Aquí también la propia contraseña del dueño (dando la
// actual) y «Cerrar todas las sesiones», que es lo de la cuenta. Y, arriba,
// «● Abierto hasta…» en la tarjeta: es donde lo busca el dueño (31-10-2026), no
// dentro del horario ni al fondo del editor de la tarjeta.
// ============================================================================

export default function PanelAjustes({ slug, negocio: n, plan = null, usuarios, esAdmin = false, reloj = false, claude = null, amigosVenidos = 0 }) {
  const esPrograma = conPrograma(n);
  const abiertoEnPlan = tiene(n, "abierto");
  const [enPase, setEnPase] = useState(n.tema.abierto !== false);
  const [guardandoEnPase, setGuardandoEnPase] = useState(false);
  const [pedirNombre, setPedirNombre] = useState(Boolean(n.pedirNombre));
  const [correos, setCorreos] = useState(!n.correosApagados);
  const [amigos, setAmigos] = useState(n.amigos);
  const [guardandoAmigos, setGuardandoAmigos] = useState(false);
  const [claveCaja, setClaveCaja] = useState(null); // contraseña nueva de la caja, se ve una vez
  const [cambiandoClave, setCambiandoClave] = useState(false); // el formulario de «Cambiar mi contraseña»
  const [msg, setMsg] = useState(null);
  const [origin, setOrigin] = useState("");
  const accent = n.tema.accent;

  useEffect(() => setOrigin(window.location.origin), []);
  function flash(m) { setMsg(m); setTimeout(() => setMsg(null), 3000); }

  // Un ordenador ajeno donde se quedó abierta, un móvil perdido: fuera todos, sin
  // cambiar contraseñas. La sesión de quien lo pide se vuelve a firmar en el servidor.
  async function cerrarSesiones() {
    if (!(await confirmar({
      titulo: "¿Cerrar la sesión en todos los dispositivos?",
      texto: "También en el móvil de la caja: habrá que volver a entrar en todos con las contraseñas de siempre. Aquí sigues dentro.",
      si: "Cerrar las sesiones", accent,
    }))) return;
    try {
      const res = await fetch(`/api/sesiones?b=${slug}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) return flash(data.error || "No se pudieron cerrar");
      flash("Sesiones cerradas en los demás dispositivos");
    } catch {
      flash("Sin conexión: no se han cerrado");
    }
  }

  // Un empleado que se va, un móvil perdido: contraseña nueva y la vieja deja de valer.
  async function cambiarClaveCaja() {
    if (!(await confirmar({
      titulo: "¿Cambiar la contraseña de la caja?",
      texto: "La actual dejará de valer y los móviles que tengan la caja abierta se quedarán fuera. Tendrás que escribir la nueva en el móvil de la caja.",
      si: "Cambiarla", accent,
    }))) return;
    try {
      const res = await fetch(`/api/accesos/caja?b=${slug}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) return flash(data.error || "No se pudo cambiar");
      setClaveCaja(data);
    } catch {
      flash("Sin conexión: no se ha cambiado");
    }
  }

  // Se guarda al tocarlo, tras avisar: pone al día la tarjeta de todos los clientes.
  async function cambiarEnPase() {
    const on = !enPase;
    if (!(await confirmarTarjetas(accent))) return;
    setGuardandoEnPase(true);
    try {
      const res = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tema: { abierto: on } }),
      });
      const data = await res.json();
      if (!res.ok) return flash(data.error || "No se pudo guardar");
      setEnPase(data.tema?.abierto !== false);
      flash(on ? (esPrograma ? "En Android y en la tarjeta web se verá si estás abierto" : "La tarjeta dirá si estás abierto") : "La tarjeta ya no dice si estás abierto");
    } catch {
      flash("Sin conexión: no se ha guardado");
    } finally {
      setGuardandoEnPase(false);
    }
  }

  // No sale en el pase: se guarda al tocarlo, sin preguntar.
  async function cambiarPedirNombre() {
    const on = !pedirNombre;
    setPedirNombre(on);
    try {
      const res = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedirNombre: on }),
      });
      const data = await res.json();
      if (!res.ok) { setPedirNombre(!on); return flash(data.error || "No se pudo guardar"); }
      setPedirNombre(Boolean(data.pedirNombre));
      flash(on ? "Al escanear se pedirá el nombre" : "Al escanear irán directos a la Wallet");
    } catch {
      setPedirNombre(!on);
      flash("Sin conexión: no se ha guardado");
    }
  }

  // «Invita a un amigo» (lib/amigos.js): sale en la tarjeta de todos, así que pregunta antes.
  async function cambiarAmigos(nuevo) {
    const seguir = nuevo.activo ? await confirmarTarjetas(accent) : await confirmar({
      titulo: "¿Apagar las invitaciones?", texto: "Se quitan de la tarjeta de todos, en silencio. Quien ya sacó la suya invitado tendrá sus puntos cuando venga.", si: "Apagarlas", accent,
    });
    if (!seguir) return;
    setGuardandoAmigos(true);
    try {
      const res = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amigos: nuevo }),
      });
      const data = await res.json();
      if (!res.ok) return flash(data.error || "No se pudo guardar");
      setAmigos(data.amigos);
      flash(nuevo.activo ? `Invitaciones encendidas: ${textoPuntos(nuevo.puntos)} para cada uno` : "Invitaciones apagadas");
    } catch {
      flash("Sin conexión: no se ha guardado");
    } finally {
      setGuardandoAmigos(false);
    }
  }

  // Recordatorios y resumen del mes (lib/correosDueno.js): se guarda al tocarlo, como el nombre.
  async function cambiarCorreos() {
    const on = !correos;
    setCorreos(on);
    try {
      const res = await fetch(`/api/negocio?b=${slug}`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ correosApagados: !on }),
      });
      const data = await res.json();
      if (!res.ok) { setCorreos(!on); return flash(data.error || "No se pudo guardar"); }
      setCorreos(!data.correosApagados);
      flash(on ? "Te llegará el resumen de cada mes" : "Ya no te mandaremos correos");
    } catch {
      setCorreos(!on);
      flash("Sin conexión: no se ha guardado");
    }
  }
  // A dónde van: el que puso fiddle o el correo con el que entras.
  const correoDestino = n.correoDueno || (usuarios?.manager?.includes("@") ? usuarios.manager : null);

  const urlCaja = `${origin}/${slug}/caja`;
  async function copiarCaja() {
    try { await navigator.clipboard.writeText(urlCaja); flash("Enlace de la caja copiado"); } catch { flash(urlCaja); }
  }

  const delPlan = plan ? textoDelPlan(plan, slug) : null;
  return (
    <>
      {/* Cuatro grupos, cada uno con lo suyo. En cada fila, a la vista, CÓMO ESTÁ; el para
          qué sirve va tras su (?) (app/Info.js). Antes era una sola columna de párrafos. */}
      <div style={rejilla}>
        <Grupo titulo="Tienda">
          {n.primerosPasos && <FilaPrimerosPasos slug={slug} negocio={n} accent={accent} />}
          <Bloque
            primero={!n.primerosPasos} data-recorrido="abierto" accent={accent} icono="reloj" titulo="«● Abierto hasta…» en la tarjeta"
            ayuda={esPrograma
              ? "La tarjeta dice si estás abierto y hasta qué hora en Android y en la tarjeta web. En la del iPhone no sale."
              : reloj
              ? "La tarjeta dice si estás abierto y hasta qué hora. En el iPhone, sobre los puntos; en Android, en los detalles y en la tarjeta web."
              : "La tarjeta dice si estás abierto y hasta qué hora. En la tarjeta web ya sale; en Wallet, cuando el reloj de los avisos esté en marcha."}
            resumen={!abiertoEnPlan ? "No va en tu plan" : !n.horario ? "Falta tu horario (en Tienda)" : null}
            interruptor={{ on: abiertoEnPlan && Boolean(n.horario) && enPase, disabled: !abiertoEnPlan || !n.horario || guardandoEnPase, onClick: cambiarEnPase }}
          />
          <Bloque
            data-recorrido="pedir-nombre" accent={accent} icono="clientes" titulo="Pedir el nombre al escanear"
            ayuda="Un paso más antes de la Wallet, pero la caja sabe quién es cada uno. El nombre no sale en su tarjeta y se guarda cifrado. Apagado, van directos a la Wallet."
            interruptor={{ on: pedirNombre, onClick: cambiarPedirNombre }}
          />
          {puedeTenerAmigos(n) && (
            <Bloque
              accent={accent} icono="invitar" titulo="Invita a un amigo"
              ayuda={`Quien ya ha venido lleva en su tarjeta un enlace para compartir. Cuando su amigo viene por primera vez y le sumáis su primer punto, ganan los dos, en la primera cartilla. Cuenta una vez por amigo nuevo y ${MAX_AMIGOS} como mucho por cliente.`}
              resumen={!tiene(n, "amigos") ? "No va en tu plan" : amigosVenidos ? `${amigosVenidos === 1 ? "Ha venido 1 amigo" : `Han venido ${amigosVenidos} amigos`}` : null}
              interruptor={{ on: conAmigos({ ...n, amigos }), disabled: !tiene(n, "amigos") || guardandoAmigos, onClick: () => cambiarAmigos({ puntos: amigos?.puntos ?? 1, activo: !conAmigos({ ...n, amigos }) }) }}
              abierto={conAmigos({ ...n, amigos })}
            >
              <div role="group" aria-label="Puntos para cada uno" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginLeft: 52 }}>
                <span style={{ fontSize: 13, color: C.suave, flexBasis: "100%" }}>Puntos para cada uno</span>
                {opcionesDePuntos(n).map((p) => (
                  <button key={p} type="button" aria-label={textoPuntos(p)} aria-pressed={amigos?.puntos === p} disabled={guardandoAmigos || amigos?.puntos === p}
                    onClick={() => cambiarAmigos({ activo: true, puntos: p })} style={{ ...solapa(amigos?.puntos === p, accent), minWidth: 42, justifyContent: "center" }}>{p}</button>
                ))}
              </div>
            </Bloque>
          )}
          <Bloque
            accent={accent} icono="correo" titulo="Correos de fiddle"
            ayuda="El resumen de cada mes (visitas, clientes nuevos, premios) y, al empezar, algún recordatorio. Nunca a tus clientes: solo a ti."
            resumen={!correoDestino ? "Sin correo: escríbenos y lo ponemos" : correos ? correoDestino : "Apagados"}
            interruptor={{ on: correos && Boolean(correoDestino), disabled: !correoDestino, onClick: cambiarCorreos }}
          />
        </Grupo>

        {/* Plan y Privacidad comparten columna: sueltos, Privacidad caía sola a otra fila. */}
        <div style={{ display: "grid", gap: 22, minWidth: 0 }}>
        {plan && (
          <Grupo titulo="Plan">
            <Bloque
              primero id="plan" accent={accent} icono="estrella" titulo={plan.regaloHasta
                ? `${plan.nombre}, de regalo hasta el ${new Date(plan.regaloHasta).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}`
                : plan.nombre}
              resumen={delPlan.resumen} ayuda={delPlan.ayuda}
              accion={plan.cobro ? null : mejoraDe(plan, n.nombre)}
              abierto={plan.cobro}
              children={plan.cobro && <Cobro slug={slug} plan={plan} />}
            />
          </Grupo>
        )}

        {/* Privacidad es de la cuenta, no de la tarjeta: por eso aquí y no en Tienda. */}
        <Grupo titulo="Privacidad">
          <Bloque
            primero accent={accent} icono="candado" titulo="Los datos de tus clientes"
            falta={!legalCompleto(n.legal)}
            resumen={legalCompleto(n.legal)
              ? (n.legal.email ? `Contacto en el aviso: ${n.legal.email}` : "Tus datos legales están en el aviso")
              : "Faltan tus datos legales (razón social, NIF y email): se ponen con el contrato"}
            ayuda={`${esPrograma ? "Guardamos lo que llevan en la tarjeta y su" : "Guardamos sus puntos, premios e"} historial de visitas${n.pedirNombre ? ", su nombre" : ""} y las notas que apuntes, con el nombre y las notas cifrados. Una tarjeta sin uso en ${MESES_SIN_USO} meses se borra sola. Cada cliente puede dejar las promos, descargar sus datos o borrar su tarjeta desde ella.`}
            accion={{ texto: "Ver el aviso", icono: "nota", onClick: () => window.open(`/privacidad?b=${slug}`, "_blank", "noopener") }}
          />
        </Grupo>
        </div>

        <Grupo titulo="Accesos">
          <Bloque
            primero accent={accent} icono="puerta" titulo="Tu contraseña"
            resumen={esAdmin ? "Has entrado como administrador de fiddle" : <strong style={{ color: C.texto, fontWeight: 600, wordBreak: "break-all" }}>{usuarios.manager}</strong>}
            ayuda={esAdmin ? null : "Al cambiarla, aquí sigues dentro; en los demás dispositivos habrá que volver a entrar."}
            abierto={cambiandoClave}
            accion={esAdmin ? null : {
              texto: cambiandoClave ? "Cerrar" : "Cambiar",
              icono: cambiandoClave ? "cerrar" : "editar",
              onClick: () => setCambiandoClave((v) => !v),
            }}
          >
            <CambiarClave
              slug={slug} usuario={usuarios.manager} accent={accent}
              onHecho={() => { setCambiandoClave(false); flash("Contraseña cambiada"); }}
            />
          </Bloque>
          <Bloque
            accent={accent} icono="candado" titulo="Contraseña de la caja"
            resumen={<strong style={{ color: C.texto, fontWeight: 600 }}>{usuarios.caja}</strong>}
            ayuda="Si se va alguien o se pierde el móvil, cámbiala: la vieja deja de valer y ese móvil se queda fuera."
            accion={{ texto: "Cambiar", icono: "editar", onClick: cambiarClaveCaja }}
            abierto={Boolean(claveCaja)}
          >
            {claveCaja && <ClaveNueva accesos={[claveCaja]} onCerrar={() => setClaveCaja(null)} />}
          </Bloque>
          <Bloque
            accent={accent} icono="movil" titulo="La caja en otro móvil"
            resumen={<span style={{ wordBreak: "break-all" }}>{urlCaja}</span>}
            ayuda="Abre este enlace en el móvil del mostrador y entra con el usuario de la caja."
            accion={{ texto: "Copiar enlace", icono: "copiar", onClick: copiarCaja }}
          />
          {claude && <ConClaude slug={slug} accent={accent} {...claude} flash={flash} />}
          <Bloque
            accent={accent} icono="cerrar" titulo="Cerrar todas las sesiones"
            ayuda="Para un ordenador ajeno donde se quedó abierta o un móvil perdido: salen todos a la vez, la caja también. Las contraseñas no cambian y aquí sigues dentro."
            accion={{ texto: "Cerrarlas", icono: "cerrar", onClick: cerrarSesiones }}
          />
        </Grupo>
      </div>

      {msg && <div role="status" style={toast}>{msg}</div>}
    </>
  );
}

/** Un grupo de Ajustes: su nombre encima, pequeño, y sus filas en un panel. */
function Grupo({ titulo, children }) {
  return (
    <section style={{ minWidth: 0 }}>
      <h2 style={{ ...etiqueta, margin: "0 0 8px 4px" }}>{titulo}</h2>
      <div style={{ ...panel, paddingTop: 6, paddingBottom: 6 }}>{children}</div>
    </section>
  );
}

// A qué plan puede pasar y el WhatsApp ya escrito, con los precios de la web
// (app/home/datos.js, el único sitio donde viven). Desde Gratis se elige entre los
// dos de pago; desde Básico, Pro; desde Pro, nada (aunque el admin le apague algo).
function mejoraDe(plan, tienda) {
  const precio = (id) => {
    const p = PLANES.find((x) => x.id === id);
    return `${p.nombre}, ${p.precio} €/mes o ${p.anual} €/año`;
  };
  const abrir = (texto) => () => window.open(enlaceWhatsApp(`Hola, soy de ${tienda} y ${texto}.`), "_blank", "noopener");
  if (plan.id === "gratis") {
    return { texto: "Pasar a un plan de pago", icono: "correo", onClick: abrir(`quiero pasar a un plan de pago (${precio("basico")}; ${precio("pro")})`) };
  }
  if (plan.id === "basico") return { texto: "Pasar a Pro", icono: "correo", onClick: abrir(`quiero pasar a Pro (${precio("pro")})`) };
  return null;
}

// Su plan y cómo va de tarjetas (lib/planes.js). Gratis: hasta el límite EN USO (las
// que nadie guardó ni usó no cuentan) y, al llegar, quien escanea se apunta en la
// lista de espera. Básico y Pro: sin límite; Básico dice lo que no lleva. Si falta el
// proveedor de correo lo sabemos nosotros, no el dueño: a él le basta saber que se
// les escribirá.
function textoDelPlan({ id, base, nombre, cupo, esperan, faltan, aMedida }, slug) {
  const noLleva = faltan.length ? `No lleva: ${listaDe(faltan)}${id === "basico" ? (faltan.length > 1 ? " (van en Pro)" : " (va en Pro)") : ""}.` : null;
  // Va con el plan que se PAGA: unas semanas de Pro de regalo no llevan un dibujo.
  const dibujo = !aMedida ? null : base === "pro"
    ? "Incluye una tarjeta dibujada a medida: pídela en Editar tarjeta → Estilo."
    : "En Pro, además, te dibujamos una tarjeta a medida.";
  if (!cupo) return { resumen: faltan.length ? "Tarjetas sin límite" : "Tarjetas sin límite y todo incluido", ayuda: [noLleva, dibujo].filter(Boolean).join(" ") || null };
  // Las que lleva ruedan desde las que vio aquí la última vez (app/useVisto.js).
  const cuenta = <><NumeroVisto id={`${slug}:emitidas`} valor={cupo.emitidas} /> de {cupo.max.toLocaleString("es")} tarjetas en uso</>;
  const lista = esperan > 0 ? `${esperan} en lista de espera` : null;
  const lleno = cupo.estado === "cerrado" || cupo.estado === "lleno";
  const ayuda = [
    lleno ? "Has llegado al límite: quien escanea ahora deja su correo y le mandamos la tarjeta cuando pases a un plan de pago." : null,
    esperan > 0 && !lleno ? "A los de la lista de espera les llega su tarjeta por correo en cuanto pases a un plan de pago." : null,
    "Las tarjetas que nadie guardó ni usó no cuentan; las que ya tienen siguen funcionando siempre.",
    noLleva,
    dibujo,
  ].filter(Boolean).join(" ");
  const rojo = lleno || cupo.estado === "cerca";
  return {
    resumen: <><span style={rojo ? { color: C.mal, fontWeight: 600 } : null}>{cuenta}{lleno ? " · límite alcanzado" : cupo.estado === "cerca" ? " · casi en el límite" : ""}</span>{lista ? ` · ${lista}` : ""}</>,
    ayuda,
  };
}

/** «a, b y c», en minúscula salvo lo que va entre comillas. */
const listaDe = (nombres) => {
  const n = nombres.map((x) => (x.startsWith("«") ? x : x.charAt(0).toLowerCase() + x.slice(1)));
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : n[0];
};

const rejilla = {
  display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))", gap: "22px 20px", marginTop: 20, alignItems: "start",
};
const toast = {
  position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)",
  background: C.toastFondo, color: C.toastTexto, padding: "10px 18px", borderRadius: 10,
  fontWeight: 500, maxWidth: "90vw", textAlign: "center", boxShadow: "0 6px 20px rgba(16,20,28,.25)",
};

/** Los primeros pasos de una tienda nueva (lib/primerosPasos.js): cuánto lleva y volver a ellos. */
function FilaPrimerosPasos({ slug, negocio, accent }) {
  const a = avanceDe(negocio);
  const resumen = a.terminado ? "Hechos" : `${a.hechos.length} de ${a.total} hechos`;
  return (
    <Bloque
      primero accent={accent} icono="brote" titulo="Primeros pasos" resumen={resumen}
      accion={{ texto: a.terminado ? "Repasarlos" : "Seguir", icono: "adelante", onClick: () => { window.location.href = `/${slug}/primeros-pasos${a.siguiente ? `#${a.siguiente}` : "#tarjeta"}`; } }}
    />
  );
}
