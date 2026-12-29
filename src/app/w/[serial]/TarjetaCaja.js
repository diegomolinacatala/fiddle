"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useConFotoBanda } from "@/app/fotoBanda";
import { ACCIONES, premiosDe, tieneDeshacer, SEGUNDOS_DESHACER } from "@/lib/acciones";
import { filasDeCaja, normalizarCaja } from "@/lib/caja";
import { stripDelPase, comoDataUri, svgBandaOpaca } from "@/lib/apple/dibujo";
import { estadoDe } from "@/lib/resumen";
import { cartillasDe, cuentaCorta, describirPuntos, CONTADORES, GUARDADOS } from "@/lib/cartillas";
import { crearFila } from "@/lib/filaCaja";
import WorkerActions from "./WorkerActions";
import VueltaSinTocar from "./VueltaSinTocar";
import { EnSuTarjeta, VieneInvitado, resumenAviso } from "./EnSuTarjeta";
import { leerVolverSolo } from "@/lib/volverSolo";
import { C, panel, legible } from "@/app/ui";

// Los tipos de tarjeta nuevos (lib/tipos) tienen su ficha. Aparte: la caja de una tienda de
// puntos no se la baja.
const CajaPrograma = dynamic(() => import("./CajaPrograma"));

// ============================================================================
// LA TARJETA EN LA CAJA, AL INSTANTE
// ----------------------------------------------------------------------------
// Al pulsar un botón, el sello sale YA: se aplica aquí la misma función pura
// que aplica el servidor (`ACCIONES[x].aplicar`) y la petición va detrás. Si
// el servidor dice otra cosa (otra caja tocó a este cliente, sin conexión), se
// vuelve a lo que diga el servidor y se avisa.
//
// Las peticiones van EN FILA: dos sellos seguidos no compiten entre sí en el
// guardado optimista del servidor. Cuando la fila se vacía, se refresca la
// página por detrás (historial, visitas) sin tocar lo que ya se ve.
//
// DESHACER UN PREMIO (dar, guardar, usar uno guardado): se pinta al instante,
// como todo, pero la petición ESPERA `SEGUNDOS_DESHACER` antes de salir, como
// el «Deshacer envío» del correo. Deshacer la cancela y vuelve a lo de antes:
// el servidor no se entera, no queda evento ni visita, y al cliente no le llega
// el aviso. Un premio dado sin querer y vuelto a poner a mano dejaría dos
// movimientos falsos en las cuentas. Cualquier otro toque confirma lo que
// esperaba (deshacer es para el «uy» inmediato, no para después de otra cosa),
// y al salir de la página se manda con `keepalive`, para que no se pierda.
// La fila y el premio en espera llevan su cuenta en lib/filaCaja.js.
//
// SIN TOCARLA, AL ESCÁNER (lib/sinTocar.js, encendido en cada móvil: lib/volverSolo.js): antes de irse
// sola, la ficha vacía la fila por el camino normal y espera la respuesta.
//
// DESHACER CAMBIOS (lib/deshacer.js): con algo hecho en la ficha, un botón la
// deja como al escanearla. Va por la misma fila (nunca adelanta a un sello) con
// la `instantanea` que firmó el servidor al abrirla, y el servidor quita lo hecho
// del historial: para las cuentas, esa visita no pasó.
// ============================================================================

// Lo que se compara para saber si la tarjeta ya no está como al abrir la ficha.
const SALDO = [...CONTADORES, ...GUARDADOS, "premios"];

// `demo`: la vista previa del manager (Editar vista de caja). Se pulsa y se ve
// pasar, pero no se guarda nada ni se navega.
// `volver`: a dónde ir al pasar el rato sin tocarla.
// `instantanea`: la tarjeta al abrir la ficha, firmada por el servidor, para «Deshacer cambios».
// `invitado`: los puntos que ganan él y el amigo que le invitó con su primer punto (lib/amigos.js). Los
// da el servidor: aquí el punto sale al momento y los de regalo llegan con la respuesta.
// `negocio.programa` es la config de su tipo de tarjeta: null en las de puntos y los cupones.
export default function TarjetaCaja(props) {
  return props.negocio.programa ? <CajaPrograma {...props} /> : <TarjetaDePuntos {...props} />;
}

function TarjetaDePuntos({ serial, inicial, negocio, demo = false, volver = null, instantanea = null, invitado = null }) {
  const router = useRouter();
  const opciones = normalizarCaja(negocio.caja);
  const [cliente, setCliente] = useState(inicial);
  const [toast, setToast] = useState(null);
  // Cómo estaba al abrir la ficha, y lo hecho desde entonces: un refresco de la página
  // trae otra `inicial` y otra instantanea, pero «deshacer» es volver a la de la apertura.
  const [alAbrir] = useState(inicial);
  const [firmada] = useState(instantanea);
  const [movidas, setMovidas] = useState(0);
  const [caducada, setCaducada] = useState(false);
  // El mensaje que traía en su tarjeta al llegar (la promo de la racha, "hace
  // tiempo que no te vemos"…): la caja tiene que verlo para aplicarlo. Sumar la
  // visita lo quita del pase, pero aquí se queda a la vista mientras se le atiende.
  const [alLlegar] = useState(inicial.mensaje || null);
  // Igual: tras su primer punto ya no está pendiente, pero es lo que explica los de más.
  const [vieneInvitado] = useState(invitado);
  // Lo que va al servidor, de uno en uno, y el premio que espera al deshacer. Las
  // funciones que recibe solo usan lo que no cambia en la vida de la ficha.
  const [fila] = useState(() => crearFila({
    mandar,
    mandarAlSalir,
    alSoltar: () => setToast((t) => (t ? { ...t, deshacer: null } : t)),
    alAcabar: refrescarSiLibre,
  }));
  // Lo último que ha dicho el servidor de esta tarjeta: a eso se vuelve cuando algo no se guarda.
  const guardada = useRef(inicial);
  const sinRed = useRef(false); // lo último falló por la red
  // Un refresco que se dejó pasar porque algo seguía en vuelo: se hace al quedar libre.
  const refrescoPendiente = useRef(false);
  // La ficha ya se va a otra pantalla (a elegir quién atiende, al escáner tras sumar).
  const seVa = useRef(false);
  // Las peticiones que no se guardaron. Si una falla mientras la ficha se iba sola, se queda.
  const fallos = useRef(0);

  // Lo que llegue del servidor al refrescar manda, salvo con algo aún en vuelo.
  useEffect(() => {
    if (fila.pendientes) return;
    guardada.current = inicial;
    setCliente(inicial);
  }, [inicial, fila]);

  // Vuelta sola al escáner si nadie toca la ficha: es de cada móvil (lib/volverSolo.js,
  // ajustes rápidos de la caja). Se lee al montar: en el servidor no hay localStorage.
  const [volverSolo, setVolverSolo] = useState(false);
  useEffect(() => { setVolverSolo(leerVolverSolo()); }, []);

  // La página se va (o pasa a segundo plano, que en un móvil puede ser lo mismo): el
  // premio que esperaba sale YA, en el mismo manejador y sin pasar por la fila: lo que
  // se encola en una promesa al descargar la página ya no llega a salir (comprobado), y
  // la respuesta no la va a leer nadie. `sendBeacon` es lo hecho para esto (sobrevive a
  // la descarga también en iOS); si el navegador no lo coge, `fetch` con keepalive.
  function mandarAlSalir(key) {
    if (demo) return;
    const cuerpo = JSON.stringify({ serial, accion: key });
    if (navigator.sendBeacon?.("/api/accion", new Blob([cuerpo], { type: "application/json" }))) return;
    fetch("/api/accion", { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo, keepalive: true }).catch(() => {});
  }
  function deshacer() {
    const p = fila.soltar();
    if (!p) return;
    setCliente(p.antes);
    setMovidas((m) => Math.max(0, m - 1));
    setToast({ ok: true, msg: ACCIONES[p.key].deshecho(negocio) });
    navigator.vibrate?.(30);
    refrescarSiLibre();
  }

  /**
   * «Deshacer cambios»: la tarjeta, como al abrir la ficha. Aquí al momento, como
   * todo; el premio que esperaba ya no sale, y la petición va a la fila detrás de
   * lo que quede por mandar. Lo que se pulse después, se suma a esto.
   */
  function deshacerCambios() {
    fila.soltar();
    setCliente(alAbrir);
    setMovidas(0);
    setToast({ ok: true, msg: "Deshecho. La tarjeta está como al escanearla." });
    navigator.vibrate?.(30);
    if (!demo) fila.encolar(mandarDeshacer);
  }
  async function mandarDeshacer() {
    try {
      const res = await fetch("/api/accion/deshacer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial, instantanea: firmada }),
      });
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        // No se deshizo: la caja ve lo que hay de verdad y el botón vuelve (salvo si ya no vale).
        fallos.current += 1;
        fila.soltar();
        if (data.caducada) setCaducada(true);
        ponerGuardada(data.cliente || guardada.current);
        setMovidas((m) => Math.max(m, 1));
        setToast({ ok: false, msg: data.mensaje || data.error || "No se ha podido deshacer. Vuelve a intentarlo." });
        navigator.vibrate?.([80, 60, 80]);
      } else {
        ponerGuardada(data.cliente, fila.pendientes === 1);
      }
    } catch {
      fallos.current += 1;
      setMovidas((m) => Math.max(m, 1));
      setToast({ ok: false, msg: "Sin conexión. No se ha deshecho: vuelve a intentarlo." });
      falloLaRed();
    }
  }
  /** Lo que acaba de decir el servidor. A la vista, salvo que quede algo por mandar encima. */
  function ponerGuardada(c, aLaVista = true) {
    guardada.current = c;
    sinRed.current = false;
    if (aLaVista) setCliente(c);
  }
  /** No se guardó: la ficha vuelve a lo último que sí, no se queda con puntos que no existen. */
  function falloLaRed() {
    sinRed.current = true;
    setCliente(guardada.current);
  }
  /** El refresco de la página (historial, visitas) solo cuando nada sigue en vuelo. */
  function refrescarSiLibre() {
    if (demo || fila.pendientes) { refrescoPendiente.current = !demo; return; }
    refrescoPendiente.current = false;
    if (sinRed.current) comprobar();
    else router.refresh();
  }
  /**
   * Tras un fallo de red, primero se pregunta cómo está la tarjeta (pudo guardarse y perderse solo
   * la respuesta). Nada de router.refresh() a ciegas: sin conexión, Next acaba cargando la página
   * entera y la ficha, con su «No se ha guardado», se cambiaba por la de error del navegador.
   */
  async function comprobar() {
    const d = await fetch(`/api/cliente/${serial}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!d?.cliente || fila.pendientes) return;
    ponerGuardada(d.cliente);
    router.refresh();
  }
  useEffect(() => {
    const salir = () => fila.alSalir();
    const visibilidad = () => { if (document.visibilityState === "hidden") salir(); };
    window.addEventListener("pagehide", salir);
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      window.removeEventListener("pagehide", salir);
      document.removeEventListener("visibilitychange", visibilidad);
      salir(); // la pantalla se va (a elegir quién atiende, por ejemplo): que no se pierda
    };
  }, [fila]);

  /**
   * Nadie ha tocado la ficha en un rato y se va sola al escáner (VueltaSinTocar). Lo
   * pendiente sale ANTES por la fila de siempre y se espera su respuesta: dejarlo a
   * `sendBeacon` al desmontar no vale (desde el panel del ordenador no llega). Dice si
   * puede irse: no si ya se va a otra pantalla, ni si algo no se guardó mientras tanto
   * (ese aviso tiene que verse; la cuenta vuelve a empezar).
   */
  async function prepararSalida() {
    const antes = fallos.current;
    await fila.vaciar();
    return !seVa.current && fallos.current === antes;
  }

  // «Escanear al siguiente», la flecha de volver o cambiar quién atiende cargan otra página, que
  // corta lo que esta tenga a medias: tres puntos seguidos y al siguiente cliente guardaba solo el
  // primero. Con algo en la fila se espera a que conteste, como en la vuelta sola; si algo no se
  // guardó, la ficha se queda con su aviso.
  useEffect(() => {
    if (demo) return undefined;
    const alTocar = async (ev) => {
      const enlace = ev.target.closest?.("a[href]");
      if (!enlace || !fila.ocupada || enlace.target === "_blank" || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      ev.preventDefault();
      if (enlace.getAttribute("aria-busy")) return;
      enlace.setAttribute("aria-busy", "true");
      const puedeIrse = await prepararSalida();
      enlace.removeAttribute("aria-busy");
      if (puedeIrse) window.location.assign(enlace.href);
    };
    document.addEventListener("click", alTocar);
    return () => document.removeEventListener("click", alTocar);
    // `prepararSalida` solo usa refs y la fila, que no cambian en la vida de la ficha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, fila]);

  /** Aplica `key` `veces` veces: aquí al momento, y cada una a la fila del servidor. */
  function ejecutar(key, veces = 1) {
    fila.confirmar();
    let actual = cliente;
    let r = null;
    let hechas = 0;
    for (let i = 0; i < veces; i += 1) {
      const paso = ACCIONES[key].aplicar(actual, negocio);
      if (paso.ok === false) { if (!hechas) r = paso; break; }
      actual = paso.cliente;
      r = paso;
      hechas += 1;
    }
    if (!hechas) {
      setToast({ ok: false, msg: r.mensaje });
      navigator.vibrate?.([80, 60, 80]);
      return;
    }
    setCliente(actual);
    setMovidas((m) => m + hechas);
    const msg = hechas > 1 ? `${hechas} puntos añadidos · ${r.mensaje.split("· ").pop()}` : r.mensaje;
    navigator.vibrate?.(50);
    if (hechas === 1 && tieneDeshacer(key)) {
      // `id` distingue un premio en espera del siguiente: la barra del aviso vuelve a empezar.
      // A la fila antes que el aviso: si algo esperaba, al soltarse no le quita el «Deshacer» a este.
      const id = Date.now();
      fila.esperar(key, SEGUNDOS_DESHACER * 1000, { id, antes: cliente });
      // Con el DIBUJO del premio (la cookie, la taza): el texto no se lee con cola, el
      // dibujo sí. Así se ve a tiempo de deshacer que se dio la cookie y no el café
      // (10-11-2026, La Delicantería: un café gratis se cobró de una cookie guardada).
      const c = cartillasDe(actual, negocio)[ACCIONES[key].cartilla ?? 0];
      const premio = c ? { marca: c.marca, nombre: c.premio, guardado: key.startsWith("guardar") } : null;
      setToast({ ok: true, msg, deshacer: SEGUNDOS_DESHACER, id, premio });
      return;
    }
    setToast({ ok: true, msg });
    if (demo) return;
    for (let i = 0; i < hechas; i += 1) fila.enviar(key);
  }

  /** Una acción al servidor (la fila llama de una en una) y lo que se hace con su respuesta. */
  async function mandar(key) {
    if (demo) return;
    try {
      const res = await fetch("/api/accion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial, accion: key }),
      });
      const data = await res.json();
      // Nadie ha dicho quién atiende hoy en este móvil (lib/plantilla.js): a
      // elegir. El sello que se acaba de pintar NO se guardó: la caja lo avisa
      // (`perdido=1`) y la ficha vuelve a cargarse con lo que haya en el servidor.
      if (data.elegir) {
        seVa.current = true;
        router.push(`/${negocio.slug}/caja?quien=1&perdido=1&volver=${encodeURIComponent(`/w/${serial}`)}`);
        return;
      }
      if (!res.ok || data.ok === false) {
        // Un premio que esperaba se calculó sobre lo que acaba de fallar: no se manda. Con el
        // estado del servidor delante, la caja lo vuelve a dar si toca.
        fallos.current += 1;
        fila.soltar();
        ponerGuardada(data.cliente || guardada.current);
        setToast({ ok: false, msg: data.mensaje || data.error || "No se ha guardado. Vuelve a intentarlo." });
        navigator.vibrate?.([80, 60, 80]);
      } else {
        const ultima = fila.pendientes === 1;
        ponerGuardada(data.cliente, ultima);
        if (ultima) setToast((t) => (t?.ok ? { ...t, detalle: resumenAviso(data.aviso) } : t));
      }
    } catch {
      fallos.current += 1;
      fila.soltar();
      setToast({ ok: false, msg: "Sin conexión. No se ha guardado: vuelve a intentarlo." });
      falloLaRed();
    }
  }

  const accent = negocio.tema.accent;
  const e = estadoDe(cliente, negocio);
  const conFoto = useConFotoBanda(negocio);
  const banda = stripDelPase(conFoto, cliente);
  // Con algo hecho en la ficha (también un punto y su «−», que dejan la cuenta igual pero
  // apuntan una visita), y si hay con qué deshacerlo.
  const hayCambios = movidas > 0 || SALDO.some((k) => (cliente[k] || 0) !== (alAbrir[k] || 0));
  const puedeDeshacer = hayCambios && !caducada && (demo || Boolean(firmada));

  return (
    <>
      {vieneInvitado && <VieneInvitado puntos={vieneInvitado} negocio={negocio} accent={accent} />}
      {alLlegar && <EnSuTarjeta mensaje={alLlegar} accent={accent} />}
      <div style={{ ...panel, padding: 0, overflow: "hidden", borderColor: `${accent}66` }}>
        <img
          src={comoDataUri(svgBandaOpaca(banda.svg, negocio.tema.cardBg))}
          alt={e.esCupon ? (e.usado ? "Cupón usado" : "Cupón válido") : describirPuntos(cliente, negocio)}
          style={{ display: "block", width: "100%", height: "auto", aspectRatio: `${banda.ancho} / ${banda.alto}` }}
        />
        {/* La cuenta de cada cartilla va en su fila de abajo (WorkerActions): aquí, solo el cupón. */}
        {e.esCupon && (
          <div style={cuentaFila}>
            <span style={{ fontSize: 16, fontWeight: 600, color: e.usado ? C.tenue : legible(accent) }}>{e.usado ? "Ya usado" : "Válido, un solo uso"}</span>
            <span style={{ fontSize: 14, color: C.suave, textAlign: "right" }}>{negocio.premio}</span>
          </div>
        )}
      </div>

      <WorkerActions
        filas={filasDeCaja(negocio)}
        cartillas={e.esCupon ? [] : cartillasDe(cliente, negocio)}
        demo={demo}
        siguiente={volver}
        premios={premiosDe(cliente, negocio)}
        tema={negocio.tema}
        accent={accent}
        ejecutar={ejecutar}
        toast={toast}
        grande={opciones.grande}
        onDeshacer={deshacer}
        deshacerCambios={puedeDeshacer ? { onClick: deshacerCambios, como: e.esCupon ? null : cuentaCorta(alAbrir, negocio) } : null}
      />

      {/* Solo en la ficha de verdad: la vista previa del manager no se va a ningún sitio. */}
      {!demo && volver && volverSolo && (
        <VueltaSinTocar destino={volver} accent={accent} prepararSalida={prepararSalida} />
      )}
    </>
  );
}

const cuentaFila = { padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 };
