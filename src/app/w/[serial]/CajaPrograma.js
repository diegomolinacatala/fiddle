"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { accionesDePrograma, aplicarPrograma, contexto, detalleDePrograma, pidePin, previaDePrograma, vistaDePrograma } from "@/lib/tipos/motor";
import { euros } from "@/lib/tipos/contrato";
import { normalizarCaja } from "@/lib/caja";
import { leerVolverSolo } from "@/lib/volverSolo";
import Deslizar from "@/app/Deslizar";
import Icono from "@/app/Icono";
import { C, botonPrimario, botonSecundario, legible, panel } from "@/app/ui";
import { CSS_CAJA, Muelle } from "./WorkerActions";
import VueltaSinTocar from "./VueltaSinTocar";
import PedirPin from "./PedirPin";
import { EnSuTarjeta, resumenAviso } from "./EnSuTarjeta";
import { BotonAccion, BotonPequeno, Cantidad, CSS_PROGRAMA, Detalle, Estado, Importe, Opciones } from "./PiezasPrograma";
import { bloqueDePartida, bloquesDeCaja, cantidadInicial, junto, mandarToque, nuevoIdem, partirMensaje, pedir, teclaFisica, teclear, valorPara } from "./programa";

// ============================================================================
// LA FICHA DE LA CAJA PARA LOS TIPOS DE TARJETA NUEVOS (lib/tipos)
// ----------------------------------------------------------------------------
// Escanear, teclear el importe, UN botón que dice lo que va a pasar («Usa 1 € y cobra 11 €»)
// y lo que hay que hacer, en grande. No sabe qué tipos existen: pregunta al motor cómo está la
// tarjeta (`vista`) y qué se le puede hacer (`acciones`), y lo pinta.
//
// AQUÍ NO SE PINTA ANTES DE TIEMPO, al revés que en la ficha de puntos (TarjetaCaja). Con
// puntos, un toque que luego falla se corrige y ya está; con dinero, quien atiende habría
// cobrado de menos con una pantalla que decía que sí. El toque sale en el acto, el botón gira
// y se pinta LO QUE DIGA EL SERVIDOR.
//
// SI SE CORTA LA CONEXIÓN no se sabe si se guardó, y se dice así. «Reintentar» manda el MISMO
// toque (mismo `idem`): si ya estaba apuntado, el servidor no lo repite. Mientras no se sepa,
// no se puede tocar otra cosa. Nada de router.refresh() ahí: sin red, Next cambia de página y
// se pierde el toque. (programa.js, con sus tests.)
//
// DESHACER es solo «Deshacer cambios», deslizando (lib/deshacer.js): los ocho segundos del
// premio de la otra ficha son retrasar la petición, y con dinero no se retrasa nada.
//
// La vuelta sola al escáner se para con un importe a medias o algo en marcha.
// ============================================================================

const VACIA = { texto: "", cantidad: null, opcion: null };

/** Mismos props que TarjetaCaja, y `rol`: lo del dueño no le sale a la caja. */
export default function CajaPrograma({ serial, inicial, negocio, demo = false, volver = null, instantanea = null, rol = "caja" }) {
  const router = useRouter();
  const { grande } = normalizarCaja(negocio.caja);
  const accent = negocio.tema.accent;

  const [cliente, setCliente] = useState(inicial);
  const [casilla, setCasilla] = useState(VACIA); // lo tecleado o elegido
  const [abierto, setAbierto] = useState(null); // la casilla abierta a mano (recargar, corregir…)
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [ocupado, setOcupado] = useState(null); // la clave de la acción que está en marcha
  const [resultado, setResultado] = useState(null);
  const [incierto, setIncierto] = useState(null); // el toque del que no se sabe si se guardó
  const [mirando, alMirar] = useTransition();
  const [pin, setPin] = useState(null); // { toque, error, bloqueado }
  const [toast, setToast] = useState(null);
  // Un segundo toque puede llegar antes de que React apague el botón: esto lo para en el acto.
  const enMarcha = useRef(false);
  const seVa = useRef(false);
  // Cuántas veces ha movido la tarjeta ESTA ficha: deshacer solo echa atrás lo suyo (lib/deshacer.js).
  const toques = useRef(0);
  const botonPrincipal = useRef(null);

  // «Deshacer cambios» es volver a como estaba al ABRIR la ficha, aunque la página se refresque.
  const [alAbrir] = useState(inicial);
  const [firmada] = useState(instantanea);
  const [tocada, setTocada] = useState(false); // ¿ha hecho algo esta ficha?
  const [desde, setDesde] = useState(inicial.programa_v || 0); // la revisión sin nada que deshacer
  const [caducada, setCaducada] = useState(false);
  const [alLlegar] = useState(inicial.mensaje || null);

  const [volverSolo, setVolverSolo] = useState(false);
  useEffect(() => { setVolverSolo(leerVolverSolo()); }, []);

  // Lo que traiga un refresco manda, si no es más viejo que lo que ya se ve. Y si había un toque
  // del que no se sabía nada y la tarjeta lo lleva apuntado, ya se sabe.
  useEffect(() => {
    if (enMarcha.current) return;
    setCliente((c) => ((inicial.programa_v || 0) >= (c.programa_v || 0) ? inicial : c));
    if (!incierto || inicial === alAbrir) return;
    if (inicial.programa?._i?.includes(incierto.idem)) acabar(incierto, { ok: true, repetido: true, mensaje: "Sí se había guardado", cliente: inicial });
    else setIncierto({ ...incierto, mirado: true });
    // Solo cuando llega otra `inicial`: `incierto` es el de ese momento.
  }, [inicial]);

  const ctx = contexto(negocio);
  const vista = vistaDePrograma(cliente, negocio, ctx);
  const bloques = bloquesDeCaja(accionesDePrograma(cliente, negocio, ctx), rol);
  const partida = bloqueDePartida(bloques);
  const elegido = abierto ? bloques.find((b) => b.id === abierto) : null;
  const actual = elegido || partida;
  const otros = elegido ? [] : bloques.filter((b) => b !== partida && b.papel !== "correccion");
  const correcciones = bloques.filter((b) => b.papel === "correccion");
  const quieto = Boolean(ocupado);
  const aMedias = Boolean(casilla.texto) || casilla.opcion !== null || casilla.cantidad !== null;
  const conImporte = actual?.entrada?.tipo === "euros";
  const alto = grande ? 72 : 64;

  /** Lo que sabe la caja de una acción con lo tecleado: si puede, con qué y qué va a pasar. */
  function mirar(a) {
    const { valor, motivo } = valorPara(a, casilla);
    return { valor, motivo, linea: motivo === null ? previaDePrograma(cliente, negocio, a.clave, valor, ctx) : "" };
  }

  // ---------------------------------------------------------------- un toque
  function tocar(a) {
    const { valor, motivo, linea } = mirar(a);
    if (enMarcha.current || incierto || motivo !== null) return;
    const toque = { serial, accion: a.clave, valor, idem: nuevoIdem(), que: a.entrada?.tipo === "euros" ? `${a.titulo}, ${euros(valor)}` : a.titulo, previa: linea, revision: cliente.programa_v || 0 };
    if (!demo && pidePin(cliente, negocio, a.clave, valor, ctx)) { setPin({ toque, error: null }); return; }
    mandar(toque);
  }

  async function mandar(toque) {
    if (enMarcha.current) return;
    enMarcha.current = true;
    setOcupado(toque.accion);
    setToast(null);
    const r = demo ? probar(toque) : await mandarToque(toque);
    enMarcha.current = false;
    setOcupado(null);

    if (r.clase === "hecho") return acabar(toque, r.data);
    if (r.clase === "pin") {
      // Lo pide el servidor (o no era ese): el mismo toque, con el PIN que se teclee ahora.
      if (r.data.cliente) setCliente(r.data.cliente);
      setIncierto(null);
      setPin({ toque: { ...toque, pin: null }, error: toque.pin ? { mensaje: r.mensaje } : null, bloqueado: Boolean(r.data.bloqueado) });
      if (toque.pin) navigator.vibrate?.([80, 60, 80]);
      return undefined;
    }
    if (r.clase === "elegir") {
      // Nadie ha dicho quién atiende en este móvil (lib/plantilla.js): a elegir. `perdido` avisa
      // de que no se guardó, y eso solo se dice si es seguro.
      seVa.current = true;
      router.push(`/${negocio.slug}/caja?quien=1${incierto ? "" : "&perdido=1"}&volver=${encodeURIComponent(`/w/${serial}`)}`);
      return undefined;
    }
    setPin(null);
    if (r.clase === "incierto") {
      setTocada(true);
      setIncierto(toque);
      navigator.vibrate?.([80, 60, 80, 60, 80]);
      return undefined;
    }
    // No se ha guardado. Lo tecleado se queda: casi siempre es volver a pulsar.
    if (r.data.cliente) setCliente(r.data.cliente);
    if (r.firme) setIncierto(null);
    setToast({ ok: false, msg: r.mensaje });
    navigator.vibrate?.([80, 60, 80]);
    return undefined;
  }

  /** Está guardado: la tarjeta como la dice el servidor, y en grande lo que hay que hacer. */
  function acabar(toque, data) {
    toques.current += 1;
    setCliente(data.cliente);
    setTocada(true);
    setCasilla(VACIA);
    setAbierto(null);
    setCorrigiendo(false);
    setPin(null);
    setIncierto(null);
    setToast(null);
    const m = partirMensaje(data.mensaje);
    // Ya estaba apuntado y nadie más ha tocado la tarjeta: lo que decía el botón es lo que pasó.
    const segura = data.repetido && toque.previa && (data.cliente.programa_v || 0) === toque.revision + 1;
    setResultado({ ...m, ...(segura ? { resto: `${toque.previa}.` } : null), nota: resumenAviso(data.aviso) });
    navigator.vibrate?.(50);
    if (!demo) router.refresh(); // el historial y las visitas, por detrás
  }

  /** La vista previa del manager: pasa de verdad, pero no se guarda ni sale de aquí. */
  function probar(toque) {
    const r = aplicarPrograma(cliente, negocio, toque.accion, { valor: toque.valor }, contexto(negocio));
    return r.ok ? { clase: "hecho", data: r } : { clase: "no", data: {}, mensaje: r.mensaje };
  }

  // ---------------------------------------------------------------- deshacer
  const hayCambios = tocada && (cliente.programa_v || 0) !== desde;
  const puedeDeshacer = hayCambios && !caducada && !incierto && !quieto && (demo || Boolean(firmada));

  async function deshacer() {
    if (enMarcha.current) return;
    if (demo) { listo({ ...alAbrir, programa_v: cliente.programa_v }); return; }
    enMarcha.current = true;
    setOcupado("deshacer");
    setToast(null);
    const r = await pedir("/api/accion/deshacer", { serial, instantanea: firmada, toques: toques.current });
    enMarcha.current = false;
    setOcupado(null);
    // Deshacer dos veces es lo mismo que una: aquí basta con volver a deslizar.
    if (!r.sabido) return fallo("Se ha cortado la conexión y no sabemos si se ha deshecho. Vuelve a deslizar.");
    if (!r.ok || r.data?.ok === false) {
      if (r.data?.cliente) setCliente(r.data.cliente);
      if (r.data?.caducada) {
        setCaducada(true);
        return fallo(`Ya no se puede deshacer: la ficha lleva demasiado rato abierta.${correcciones.length ? " Usa «Corregir»." : ""}`);
      }
      return fallo(r.data?.mensaje || r.data?.error || "No se ha podido deshacer. Vuelve a intentarlo.");
    }
    listo(r.data.cliente);
    router.refresh();
    return undefined;
  }
  function listo(como) {
    toques.current += 1; // deshacer también es un movimiento
    setCliente(como);
    setDesde(como.programa_v || 0);
    setResultado(null);
    setCasilla(VACIA);
    setToast({ ok: true, msg: "Deshecho. La tarjeta está como al escanearla." });
    navigator.vibrate?.(30);
  }
  function fallo(msg) {
    setToast({ ok: false, msg });
    navigator.vibrate?.([80, 60, 80]);
  }

  // ---------------------------------------------------------------- casillas y teclado
  const abrir = (id) => { setCasilla(VACIA); setAbierto(id); };
  const tecla = (t) => setCasilla((c) => ({ ...c, texto: teclear(c.texto, t) }));
  const cantidad = casilla.cantidad ?? cantidadInicial(actual?.entrada);

  // Con teclado de verdad (la caja en un ordenador) se teclea sin tocar nada. Intro NO cobra:
  // deja el foco en el botón y el segundo Intro lo pulsa. Un lector de códigos de barras escribe
  // cifras y un Intro de golpe, y eso apuntaría una compra que nadie ha hecho.
  const conTeclado = Boolean(actual) && actual.entrada?.tipo !== "opcion" && !quieto && !resultado && !incierto && !pin;
  useEffect(() => {
    if (!conTeclado) return undefined;
    const tipo = actual.entrada?.tipo;
    function alPulsar(e) {
      if (e.target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
      const enBoton = Boolean(e.target.closest?.("button, a, summary"));
      if (e.key === "Enter") {
        if (enBoton) return;
        e.preventDefault();
        botonPrincipal.current?.focus();
        return;
      }
      if (tipo === "cantidad") {
        const paso = { ArrowUp: 1, "+": 1, ArrowDown: -1, "-": -1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        setCasilla((c) => {
          const n = (c.cantidad ?? cantidadInicial(actual.entrada)) + paso;
          return n < (actual.entrada.min ?? 1) || n > (actual.entrada.max ?? 999) ? c : { ...c, cantidad: n };
        });
        return;
      }
      const t = teclaFisica(e);
      if (!t) return;
      e.preventDefault();
      if (enBoton) document.activeElement?.blur?.();
      tecla(t);
    }
    document.addEventListener("keydown", alPulsar);
    return () => document.removeEventListener("keydown", alPulsar);
  }, [conTeclado, actual?.id]);

  // ---------------------------------------------------------------- lo que se pinta
  const boton = (a, extra = {}) => {
    const m = mirar(a);
    return (
      <BotonAccion key={a.clave} titulo={a.titulo} icono={a.icono} linea={m.linea} motivo={m.motivo} lleno={a.papel === "principal"}
        ocupado={ocupado === a.clave} quieto={quieto} alto={alto} onClick={() => tocar(a)} {...extra} />
    );
  };
  // El botón al que va el Intro: el primero que se puede pulsar.
  const deIntro = actual?.acciones.find((a) => valorPara(a, casilla).motivo === null)?.clave;
  const botonesDe = (b) => {
    const grandes = b.acciones.filter((a) => a.papel !== "secundaria" || b.papel === "secundaria"), otras = b.acciones.filter((a) => !grandes.includes(a));
    return (
      <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(140px, 100%), 1fr))", gap: 8 }}>
          {grandes.map((a) => boton(a, { ...(a.clave === deIntro ? { refBoton: botonPrincipal } : null), ...(b.papel === "premio" || b.papel === "secundaria" ? { lleno: true } : null) }))}
        </div>
        {otras.length > 0 && (
          <div style={fila}>
            {otras.map((a) => { const m = mirar(a); return <BotonPequeno key={a.clave} icono={a.icono} titulo={a.titulo} motivo={m.motivo} quieto={quieto} ocupado={ocupado === a.clave} onClick={() => tocar(a)} />; })}
          </div>
        )}
      </>
    );
  };
  const nombreDe = (b) => (b.acciones.length > 1 ? b.entrada.etiqueta : b.acciones[0].titulo);
  // Un bloque cerrado: si no hay nada que teclear, su botón actúa; si lo hay, abre su casilla.
  const cerrado = (b) => {
    const [a] = b.acciones, motivo = b.util ? null : a.motivo, abre = () => abrir(b.id);
    if (b.papel === "secundaria" || b.papel === "correccion") {
      return <BotonPequeno key={b.id} icono={a.icono} titulo={nombreDe(b)} motivo={motivo} quieto={quieto} ocupado={ocupado === a.clave} onClick={b.entrada ? abre : () => tocar(a)} />;
    }
    return b.entrada
      ? <BotonAccion key={b.id} titulo={nombreDe(b)} icono={a.icono} linea="" motivo={motivo} quieto={quieto} alto={alto - 8} flecha={motivo === null} onClick={abre} />
      : boton(a, { alto: alto - 4 });
  };
  const grandes = otros.filter((b) => b.papel !== "secundaria"), secundarias = otros.filter((b) => b.papel === "secundaria");
  // Un premio que ya se puede dar va ARRIBA, a la vista; el que aún no, debajo y diciendo por qué.
  const arriba = grandes.filter((b) => b.util), abajo = grandes.filter((b) => !b.util);

  return (
    <div style={{ "--caja-accent": accent, "--caja-letra": legible(accent) }}>
      {/* En UN texto: con dos, React no encontraba lo que pintó el servidor y rehacía la ficha entera. */}
      <style>{CSS_CAJA + CSS_PROGRAMA}</style>
      {alLlegar && <EnSuTarjeta mensaje={alLlegar} accent={accent} />}
      <Estado vista={vista} tema={negocio.tema} accent={accent} grande={grande} breve={Boolean(elegido) && conImporte} />

      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
        {incierto ? (
          <section role="alert" style={{ ...panel, padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: C.ojo, display: "inline-flex" }}><Icono nombre="alerta" tam={26} grosor={2.1} /></span>
              <h2 style={{ fontSize: 19, fontWeight: 700, margin: 0, lineHeight: 1.25 }}>{incierto.mirado ? "Aún no está apuntado" : "No sabemos si se ha guardado"}</h2>
            </div>
            <p style={{ fontSize: 15, lineHeight: 1.45, margin: "8px 0 14px" }}>
              {incierto.mirado ? `En su tarjeta no está «${junto(incierto.que)}». Puedes reintentar sin miedo: no se apunta dos veces.` : `Se ha cortado la conexión con «${junto(incierto.que)}». Reintenta: si ya estaba apuntado, no se repite.`}
            </p>
            <button type="button" onClick={() => mandar(incierto)} disabled={quieto} aria-busy={quieto || undefined} style={{ ...botonPrimario(accent), width: "100%", minHeight: 58, fontSize: 17, borderRadius: 16 }}>Reintentar</button>
            {incierto.mirado
              ? <button type="button" onClick={() => setIncierto(null)} disabled={quieto} style={{ ...botonSecundario, width: "100%", minHeight: 46, marginTop: 8 }}>Dejarlo</button>
              : <button type="button" onClick={() => alMirar(() => router.refresh())} disabled={quieto || mirando} aria-busy={mirando || undefined} style={{ ...botonSecundario, width: "100%", minHeight: 46, marginTop: 8 }}>Mirar su tarjeta</button>}
          </section>
        ) : resultado ? (
          <section role="status" className="caja-aviso" style={{ ...panel, padding: 18, textAlign: "center" }}>
            <span className="caja-premio" style={{ width: 48, height: 48, borderRadius: "50%", background: accent, color: "#fff", display: "inline-grid", placeItems: "center" }}><Icono nombre="check" tam={28} grosor={2.6} /></span>
            <div style={{ fontSize: grande ? 30 : 27, fontWeight: 750, lineHeight: 1.15, marginTop: 10, letterSpacing: "-0.01em", textWrap: "balance" }}>{junto(resultado.titular)}</div>
            {resultado.resto && <div style={{ fontSize: 16, lineHeight: 1.4, marginTop: 6 }}>{junto(resultado.resto)}</div>}
            {resultado.nota && <div style={{ fontSize: 13, color: C.tenue, marginTop: 6 }}>{resultado.nota}</div>}
            <button type="button" onClick={() => setResultado(null)} disabled={quieto} style={{ ...botonSecundario, minHeight: 46, marginTop: 14 }}>Hacer otra cosa</button>
          </section>
        ) : (
          <>
            {elegido && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h2 style={{ flex: 1, fontSize: 16, fontWeight: 650, margin: "0 4px" }}>{nombreDe(elegido)}</h2>
                <BotonPequeno icono="cerrar" titulo="Cerrar" quieto={quieto} onClick={() => { abrir(null); setCorrigiendo(false); }} />
              </div>
            )}
            {arriba.map((b) => <div key={b.id} className={conImporte ? "caja-tras-importe" : undefined}>{cerrado(b)}</div>)}
            {actual?.entrada?.tipo === "euros" && <Importe entrada={actual.entrada} texto={casilla.texto} onTecla={tecla} onPoner={(texto) => setCasilla((c) => ({ ...c, texto }))} accent={accent} alto={grande ? 60 : 52} quieto={quieto} />}
            {actual?.entrada?.tipo === "cantidad" && <Cantidad entrada={actual.entrada} valor={cantidad} onPoner={(n) => setCasilla((c) => ({ ...c, cantidad: n }))} alto={grande ? 60 : 52} quieto={quieto} />}
            {actual?.entrada?.tipo === "opcion"
              ? <Opciones entrada={actual.entrada} elegida={casilla.opcion} onElegir={(opcion) => setCasilla((c) => ({ ...c, opcion }))} accent={accent} quieto={quieto}>{botonesDe(actual)}</Opciones>
              : actual && botonesDe(actual)}
            {abajo.map(cerrado)}
            {(secundarias.length > 0 || (!elegido && correcciones.length > 0)) && (
              <div className="caja-lo-ultimo" style={fila}>
                {secundarias.map(cerrado)}
                {!elegido && correcciones.length > 0 && !corrigiendo && (
                  // Corregir es la excepción: se busca, no se encuentra con prisa.
                  <button type="button" disabled={quieto} onClick={() => (correcciones.length === 1 && correcciones[0].entrada ? abrir(correcciones[0].id) : setCorrigiendo(true))} style={corregir}>Corregir</button>
                )}
              </div>
            )}
            {corrigiendo && !elegido && <div className="caja-lo-ultimo" style={fila}>{correcciones.map(cerrado)}</div>}
            {!bloques.length && <p style={{ color: C.suave, fontSize: 15, margin: "8px 4px" }}>Con esta tarjeta no hay nada que apuntar.</p>}
          </>
        )}
      </div>

      {puedeDeshacer && (
        <Deslizar
          titulo="Desliza para deshacer cambios"
          texto={junto(`Vuelve a ${comoEstaba(alAbrir, negocio, ctx)}`)}
          etiqueta="Deshacer cambios: deja la tarjeta como al escanearla"
          icono="deshacer"
          onConfirmar={deshacer}
          style={{ marginTop: 12 }}
        />
      )}
      <Detalle grupos={detalleDePrograma(cliente, negocio, ctx)} />
      <Muelle demo={demo} toast={toast} siguiente={volver} parado={quieto} aMedias={aMedias} tema={negocio.tema} accent={accent} />

      {pin && (
        <PedirPin paraQue={pin.toque.que} error={pin.error} ocupado={quieto} bloqueado={pin.bloqueado}
          onPin={(cifras) => mandar({ ...pin.toque, pin: cifras })} onCancelar={() => setPin(null)} />
      )}
      {!demo && volver && volverSolo && !quieto && !pin && !incierto && !aMedias && (
        <VueltaSinTocar destino={volver} accent={accent} prepararSalida={async () => !seVa.current && !enMarcha.current} />
      )}
    </div>
  );
}

function comoEstaba(cliente, negocio, ctx) {
  const v = vistaDePrograma(cliente, negocio, ctx);
  return `${v.titular}${v.unidad ? ` ${v.unidad}` : ""}`;
}

const fila = { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" };
const corregir = { minHeight: 44, padding: "6px 10px", border: 0, background: "transparent", color: C.suave, fontSize: 14, fontWeight: 550, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, marginLeft: "auto" };
