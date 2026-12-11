"use client";

import { useEffect, useRef, useState } from "react";
import Icono from "@/app/Icono";
import { FilaInterruptor, Interruptor } from "@/app/Interruptor";
import { C, legible, tinte } from "@/app/ui";
import CaraDelPase from "@/app/CaraDelPase";
import { LogoApple } from "@/app/LogoTienda";
import { ejemplo } from "@/app/home/demo";
import { camposDelPase } from "@/lib/apple/pase";

// ============================================================================
// El panel del dueño como app de móvil, con datos inventados (ver page.js).
// - Abre en HOY (lo que pasa ahora y «Escanear»), no en la configuración: las
//   pestañas van por lo que se usa más. Tienda, que se toca una vez, al final.
// - Sin menú de hamburguesa: el logo de arriba a la izquierda abre la hoja de
//   la cuenta (plan, ajustes, recorrido, salir), como la foto de perfil.
// - Cada pestaña con su título grande que, al bajar, se queda pequeño arriba; las
//   pestañas de dentro se pegan debajo.
// Nada se guarda: cada acción enseña un aviso que lo dice.
// ============================================================================

const ACCENT = "#7a2e1f";
const TIENDA = { nombre: "Tu cafetería", plan: "Gratis", usadas: 38, cupo: 50 };

const PESTANAS = [
  { id: "hoy", nombre: "Hoy", icono: "reloj" },
  { id: "clientes", nombre: "Clientes", icono: "clientes" },
  { id: "avisos", nombre: "Avisos", icono: "megafono" },
  { id: "plantilla", nombre: "Plantilla", icono: "credencial" },
  { id: "tienda", nombre: "Tienda", icono: "tienda" },
];

const SUBS = {
  clientes: ["Resumen", "Grupos", "Lista", "Actividad"],
  avisos: ["Enviar", "Automáticos", "Programados"],
  plantilla: ["Equipo", "Rendimiento", "Registro"],
};

const FILAS_TIENDA = [
  { id: "tarjeta", icono: "cartera", titulo: "Tu tarjeta", texto: "8 puntos · Café gratis" },
  { id: "caja", icono: "movil", titulo: "La caja", texto: "Suma puntos, da o guarda premios" },
  { id: "horario", icono: "reloj", titulo: "Horario", texto: "L–V 7:30–20:00 · S 9:00–14:00" },
  { id: "ubicacion", icono: "ubicacion", titulo: "Ubicación", texto: "Puesta: avisa al pasar cerca" },
  { id: "qr", icono: "qr", titulo: "QR del mostrador", texto: "Descargar o imprimir" },
  { id: "dueno", icono: "credencial", titulo: "Tarjeta del dueño", texto: "El resumen de cada lunes" },
];

const CLIENTES = [
  { codigo: "K7P", nombre: "Marta", puntos: 6, cuando: "hoy, 11:40" },
  { codigo: "2QA", nombre: "Pablo", puntos: 3, cuando: "hoy, 10:15", nuevo: true },
  { codigo: "M4X", nombre: "Lucía", puntos: 8, cuando: "hoy, 11:02", premio: true },
  { codigo: "T9D", nombre: "Sin nombre", puntos: 1, cuando: "hoy, 9:48", nuevo: true },
  { codigo: "B2R", nombre: "Andrés", puntos: 7, cuando: "ayer", punto: true },
  { codigo: "R5C", nombre: "Carmen", puntos: 7, cuando: "ayer", punto: true },
  { codigo: "W1S", nombre: "Sergio", puntos: 4, cuando: "hace 2 días", nuevo: true },
  { codigo: "P6V", nombre: "Nuria", puntos: 8, cuando: "hace 4 días", premio: true },
  { codigo: "Z8L", nombre: "Elena", puntos: 2, cuando: "hace 9 días", riesgo: true },
  { codigo: "H3N", nombre: "Jorge", puntos: 7, cuando: "hace 12 días", riesgo: true, punto: true },
  { codigo: "F4G", nombre: "Raquel", puntos: 5, cuando: "hace 15 días", riesgo: true },
];

const HOY_CAJA = [
  { hora: "11:40", nombre: "Marta", codigo: "K7P", que: "Punto 6/8", icono: "check" },
  { hora: "11:02", nombre: "Lucía", codigo: "M4X", que: "Premio dado: café", icono: "regalo" },
  { hora: "10:15", nombre: "Pablo", codigo: "2QA", que: "Punto 3/8", icono: "check" },
  { hora: "9:48", nombre: "Sin nombre", codigo: "T9D", que: "Tarjeta nueva", icono: "brote" },
  { hora: "9:12", nombre: "Andrés", codigo: "B2R", que: "Punto 5/8", icono: "check" },
];

const GRUPOS = [
  { nombre: "A un punto del premio", icono: "diana", destino: "punto", filtro: (c) => c.punto, explica: "Con la próxima visita se llevan el premio. Un aviso ahora suele traerlos esta semana." },
  { nombre: "Premio sin recoger", icono: "regalo", destino: "premio", filtro: (c) => c.premio, explica: "Tienen un premio esperando y aún no han vuelto a por él." },
  { nombre: "En riesgo", icono: "alerta", destino: "riesgo", filtro: (c) => c.riesgo, explica: "Llevan el doble de lo que suelen tardar sin venir." },
  { nombre: "Habituales", icono: "estrella", destino: "todos", filtro: (c) => !c.riesgo && !c.nuevo, explica: "Vienen a su ritmo, como siempre." },
  { nombre: "Nuevos esta semana", icono: "brote", destino: "todos", filtro: (c) => c.nuevo, explica: "Sacaron la tarjeta en los últimos 7 días." },
];

// Cuántos hay en cada grupo sale de la lista de ejemplo: así las cifras cuadran en todas partes.
for (const g of GRUPOS) g.n = CLIENTES.filter(g.filtro).length;
const cuantos = (destino) => GRUPOS.find((g) => g.destino === destino)?.n ?? 0;

const AVISOS = [
  { cuando: "Hoy", grupo: "A todos", hora: "10:30", texto: "Hoy hay bizcocho de limón recién hecho.", llegan: 29 },
  { cuando: "Hoy", grupo: "En riesgo", hora: "Programado 17:00", texto: "Hace tiempo que no te vemos: el café de hoy, con doble punto." },
  { cuando: "Esta semana", grupo: "A un punto del premio", hora: "lun", texto: "Te falta un punto para tu café gratis.", llegan: 4 },
];

const EQUIPO = [
  { nombre: "Sara", hoy: 14, pin: true },
  { nombre: "Dani", hoy: 9, pin: true },
  { nombre: "Irene", hoy: 0, pin: false },
];

// Cuánto hay que bajar para que el título grande pase a la barra.
const PLEGAR = 44;

// Su propia clave: «Automático» no existe aún en el resto de la app y no debe tocarla.
const CLAVE_TEMA = "fiddle-maqueta-tema";

/** Aplica el tema elegido: «auto» sigue al teléfono. */
function aplicarTema(modo) {
  const oscuro = modo === "oscuro" || (modo === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  if (oscuro) document.documentElement.dataset.tema = "oscuro";
  else delete document.documentElement.dataset.tema;
  // La barra de estado del teléfono, del color de la app: instalada no se nota dónde acaba una y empieza la otra.
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
  meta.content = getComputedStyle(document.documentElement).getPropertyValue("--c-fondo").trim() || "#f5f6f8";
}

/** Un toque que se nota en la mano (solo Android: Safari no deja vibrar). */
const vibrar = (ms = 10) => { try { navigator.vibrate?.(ms); } catch { /* sin vibración */ } };

// Lo mismo que la caja: lo que se puede deshacer se queda unos segundos con su botón.
const SEGUNDOS_DESHACER = 5;

// «Pon en marcha tu tarjeta»: los seis pasos del dueño nuevo (primeros-pasos).
const PASOS = ["Diseña tu tarjeta", "Imprime el QR del mostrador", "Pon el horario", "Tu primer cliente", "Manda tu primer aviso", "Añade la tarjeta del dueño"];

export default function Maqueta() {
  const [pestana, setPestana] = useState("hoy");
  const [sub, setSub] = useState({ clientes: 0, avisos: 0, plantilla: 0 });
  const [perfil, setPerfil] = useState(false);
  const [pantalla, setPantalla] = useState(null); // {tipo: "ajustes" | "fila", titulo, fila}
  const [compositor, setCompositor] = useState(null); // «Nuevo aviso»: el destino de partida
  const [aviso, setAvisoCrudo] = useState(null); // {texto, deshacer?}
  const [dir, setDir] = useState("tab"); // cómo entra la pantalla: push, pop, tab o nada (tras deslizar)
  const [atras, setAtras] = useState(null); // deslizar desde el borde para volver: cuánto
  const [pasos, setPasos] = useState(2); // «Pon en marcha»: cuántos de 6 hechos
  const [puestaFuera, setPuestaFuera] = useState(false);
  const [tema, setTema] = useState("claro");
  const [plegado, setPlegado] = useState(false);
  const [refresco, setRefresco] = useState(0); // tirar hacia abajo: 0 nada, >0 cuánto, -1 actualizando
  const [ajustes, setAjustes] = useState({ abierto: true, nombre: false });

  useEffect(() => {
    let guardado = "claro";
    try { guardado = localStorage.getItem(CLAVE_TEMA) || "claro"; } catch { /* sin almacén */ }
    setTema(guardado);
    aplicarTema(guardado);
  }, []);
  useEffect(() => {
    if (tema !== "auto") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const cambio = () => aplicarTema("auto");
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, [tema]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAvisoCrudo(null), aviso.deshacer ? SEGUNDOS_DESHACER * 1000 : 2200);
    return () => clearTimeout(t);
  }, [aviso]);
  // Hechos los seis pasos, la tarjeta de «Pon en marcha» lo celebra un momento y se va.
  useEffect(() => {
    if (pasos < PASOS.length) return;
    const t = setTimeout(() => setPuestaFuera(true), 2600);
    return () => clearTimeout(t);
  }, [pasos]);

  /** Un aviso abajo; con `deshacer`, lleva su botón y dura más (como la caja). */
  const setAviso = (texto, deshacer = null) => setAvisoCrudo({ texto, deshacer });

  const maqueta = () => setAviso("Es una maqueta: no se guarda nada");
  const escanear = () => { vibrar(); setAviso("Aquí se abriría la caja con la cámara"); };

  function elegirTema(modo) {
    setTema(modo);
    aplicarTema(modo);
    try { localStorage.setItem(CLAVE_TEMA, modo); } catch { /* sin almacén */ }
  }

  function arriba() {
    document.getElementById("maqueta-cuerpo")?.scrollTo({ top: 0 });
    setPlegado(false);
  }
  function ir(id) {
    if (id === pestana && !pantalla) {
      document.getElementById("maqueta-cuerpo")?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setDir("tab");
    setPestana(id);
    setPantalla(null);
    arriba();
  }
  function abrir(p) { setDir("push"); setPantalla(p); arriba(); }
  function volver(animar = true) { setDir(animar ? "pop" : "nada"); setPantalla(null); setAtras(null); arriba(); }

  // Deslizar desde el borde izquierdo para volver, como en iOS.
  const borde = useRef(null);
  function bordeAbajo(e) { borde.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId); setAtras(0); }
  function bordeMueve(e) { if (borde.current != null) setAtras(Math.max(0, e.clientX - borde.current)); }
  function bordeArriba() {
    if (borde.current == null) return;
    borde.current = null;
    if ((atras || 0) > 90) { vibrar(); volver(false); } else setAtras(null);
  }

  const componer = (destino) => setCompositor(destino || "todos");

  // Tirar hacia abajo desde arriba del todo para ponerse al día, como en cualquier app.
  const tiron = useRef({ y: null }).current;
  function empiezaTiron(e) {
    tiron.y = e.currentTarget.scrollTop <= 0 && refresco >= 0 ? e.touches[0].clientY : null;
  }
  function sigueTiron(e) {
    if (tiron.y == null || refresco < 0) return;
    const d = e.touches[0].clientY - tiron.y;
    setRefresco(d > 0 ? Math.min(90, d * 0.5) : 0);
  }
  function sueltaTiron() {
    tiron.y = null;
    if (refresco > 60) {
      setRefresco(-1);
      setTimeout(() => { setRefresco(0); setAviso("Al día · hace un momento"); }, 900);
    } else if (refresco > 0) setRefresco(0);
  }

  function cambiarAjuste(clave, nombre) {
    const antes = ajustes[clave];
    setAjustes((a) => ({ ...a, [clave]: !antes }));
    setAviso(`${nombre}, ${antes ? "apagado" : "encendido"}`, () => setAjustes((a) => ({ ...a, [clave]: antes })));
  }

  // Un paso de «Pon en marcha» hecho: vuelve a Hoy y se puede deshacer.
  function hacerPaso() {
    const antes = pasos;
    vibrar();
    setPasos(antes + 1);
    volver();
    setAviso(antes + 1 === PASOS.length ? "¡Todo listo!" : `Hecho: ${PASOS[antes].toLowerCase()}`, () => { setPasos(antes); setPuestaFuera(false); });
  }

  const abrirAjustes = () => { setPerfil(false); abrir({ tipo: "ajustes", titulo: "Ajustes" }); };

  const pantallaAjustes = (
    <>
      <div style={rotulo}>Pantalla</div>
      <div style={{ ...tarjeta, padding: 4, display: "flex", gap: 4, marginBottom: 6 }}>
        {[["claro", "Claro", "sol"], ["oscuro", "Oscuro", "luna"], ["auto", "Automático", "movil"]].map(([id, nombre, ic]) => {
          const on = tema === id;
          return (
            <button key={id} type="button" onClick={() => elegirTema(id)} aria-pressed={on} style={{
              flex: 1, border: 0, borderRadius: 12, padding: "10px 4px", cursor: "pointer", fontSize: 13,
              fontWeight: on ? 650 : 500, background: on ? tinte(ACCENT, 14) : "transparent",
              color: on ? legible(ACCENT) : C.suave, display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
            }}>
              <Icono nombre={ic} tam={20} /> {nombre}
            </button>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: C.tenue, margin: "0 4px 16px" }}>Automático sigue lo que tenga puesto el teléfono.</div>
      <div style={rotulo}>La tienda</div>
      <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
        <FilaInterruptor on={ajustes.abierto} accent={ACCENT} icono="reloj" titulo="Abierto hasta…"
          texto="En la tarjeta: «● Abierto hasta las 20:00»"
          onClick={() => cambiarAjuste("abierto", "«Abierto hasta…»")} />
        <FilaInterruptor on={ajustes.nombre} accent={ACCENT} icono="editar" titulo="Pedir el nombre al escanear"
          texto="Apagado: la tarjeta sale directa"
          onClick={() => cambiarAjuste("nombre", "Pedir el nombre")} />
      </div>
      <Seccion titulo="Tu cuenta">
        <Fila icono="candado" titulo="Cambiar mi contraseña" onClick={maqueta} />
        <Fila icono="movil" titulo="Contraseña de la caja" onClick={maqueta} />
        <Fila icono="puerta" titulo="Cerrar todas las sesiones" onClick={maqueta} />
      </Seccion>
    </>
  );

  const actual = PESTANAS.find((p) => p.id === pestana);
  const subs = pantalla ? null : SUBS[pestana];
  const tituloGrande = pantalla ? pantalla.titulo : actual.nombre;

  return (
    <div style={{
      height: "100dvh", display: "flex", flexDirection: "column", background: C.fondo, color: C.texto,
      overflow: "hidden", position: "relative", fontSize: 15, WebkitTapHighlightColor: "transparent",
    }}>
      {/* La barra de arriba: la cuenta (o volver), el título cuando ya no se ve el grande, y una acción. */}
      <header style={{
        paddingTop: "env(safe-area-inset-top)", flexShrink: 0, position: "relative", zIndex: 5,
        background: plegado ? tinte(C.panel, 82) : C.fondo,
        backdropFilter: plegado ? "saturate(180%) blur(16px)" : "none", WebkitBackdropFilter: plegado ? "saturate(180%) blur(16px)" : "none",
        borderBottom: `1px solid ${plegado && !subs ? C.borde : "transparent"}`, transition: "background .2s, border-color .2s",
      }}>
        <div style={{ display: "grid", gridTemplateColumns: "44px 1fr 44px", alignItems: "center", padding: "6px 12px", minHeight: 44 }}>
          {pantalla ? (
            <button type="button" onClick={() => volver()} aria-label="Volver" style={botonRedondo}>
              <Icono nombre="volver" tam={22} />
            </button>
          ) : (
            <button type="button" onClick={() => setPerfil(true)} aria-label="Tu cuenta" style={{ border: 0, padding: 0, background: "none", cursor: "pointer", width: 44, height: 44, display: "grid", placeItems: "center" }}>
              <Marca />
            </button>
          )}
          <div style={{
            textAlign: "center", fontWeight: 650, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            opacity: plegado ? 1 : 0, transform: plegado ? "none" : "translateY(4px)", transition: "opacity .18s, transform .18s",
          }}>{tituloGrande}</div>
          <div style={{ justifySelf: "end" }}>
            {pestana === "clientes" && !pantalla && (
              <button type="button" onClick={() => setSub((x) => ({ ...x, clientes: 2 }))} aria-label="Buscar" style={botonRedondo}>
                <Icono nombre="lupa" tam={20} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Lo de cada pestaña; se desplaza solo esto, las dos barras se quedan. */}
      <main id="maqueta-cuerpo" onScroll={(e) => setPlegado(e.currentTarget.scrollTop > PLEGAR)}
        onTouchStart={empiezaTiron} onTouchMove={sigueTiron} onTouchEnd={sueltaTiron}
        style={{
          flex: 1, overflowY: "auto", overflowX: "hidden", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain",
          transform: atras ? `translateX(${atras}px)` : "none", transition: atras != null && borde.current != null ? "none" : "transform .25s cubic-bezier(.2,.8,.2,1)",
          boxShadow: atras ? "-8px 0 24px rgba(0,0,0,.12)" : "none",
        }}>
        <div style={{
          height: refresco < 0 ? 44 : refresco, overflow: "hidden", display: "grid", placeItems: "center", color: C.suave,
          transition: refresco > 0 ? "none" : "height .2s",
        }}>
          <span style={{ display: "flex", animation: refresco < 0 ? "mq-gira .8s linear infinite" : "none", transform: `rotate(${refresco * 4}deg)`, opacity: refresco < 0 ? 1 : refresco / 60 }}>
            <Icono nombre="deshacer" tam={20} />
          </span>
        </div>
        <div key={pantalla ? `p-${pantalla.titulo}` : `t-${pestana}`} style={{
          maxWidth: 560, margin: "0 auto",
          animation: { push: "mq-entra .32s cubic-bezier(.2,.8,.2,1)", pop: "mq-vuelve .28s cubic-bezier(.2,.8,.2,1)", tab: "mq-fundido .16s ease-out", nada: "none" }[dir],
        }}>
          <div style={{ padding: "0 16px" }}>
            {pestana === "hoy" && !pantalla && <div style={{ fontSize: 13, color: C.suave, fontWeight: 600 }}>Jueves, 11 de diciembre</div>}
            <h1 style={{ fontSize: 32, fontWeight: 750, margin: "0 0 12px", letterSpacing: "-0.025em", lineHeight: 1.1 }}>{tituloGrande}</h1>
          </div>
          {subs && (
            <div style={{
              position: "sticky", top: 0, zIndex: 4, display: "flex", gap: 6, padding: "6px 16px 10px", overflowX: "auto", scrollbarWidth: "none",
              background: plegado ? tinte(C.panel, 82) : C.fondo,
              backdropFilter: plegado ? "saturate(180%) blur(16px)" : "none", WebkitBackdropFilter: plegado ? "saturate(180%) blur(16px)" : "none",
              borderBottom: `1px solid ${plegado ? C.borde : "transparent"}`,
            }}>
              {subs.map((s, i) => {
                const on = sub[pestana] === i;
                return (
                  <button key={s} type="button" onClick={() => setSub((x) => ({ ...x, [pestana]: i }))} style={{
                    border: 0, borderRadius: 99, padding: "10px 16px", fontSize: 14, whiteSpace: "nowrap", cursor: "pointer", minHeight: 40,
                    fontWeight: on ? 650 : 500, background: on ? ACCENT : C.panel, color: on ? "#fff" : C.suave,
                    boxShadow: on ? "none" : `inset 0 0 0 1px ${C.borde}`,
                  }}>{s}</button>
                );
              })}
            </div>
          )}
          <div style={{ padding: "8px 16px 110px" }}>
            {pantalla ? (
              pantalla.tipo === "ajustes" ? pantallaAjustes
                : pantalla.tipo === "cifra" ? <PantallaCifra id={pantalla.id} componer={componer} />
                : pantalla.tipo === "grupo" ? <PantallaGrupo grupo={pantalla.grupo} componer={componer} />
                : pantalla.tipo === "pasos" ? <PantallaPasos hechos={pasos} hacer={hacerPaso} />
                : <Detalle fila={pantalla.fila} maqueta={maqueta} />
            ) : (
              <>
                {pestana === "hoy" && <Hoy escanear={escanear} maqueta={maqueta} irA={(id) => ir(id)} componer={componer}
                  pasos={pasos} puestaFuera={puestaFuera} abrirPasos={() => abrir({ tipo: "pasos", titulo: "Pon en marcha" })} abrirCifra={(id) => abrir({ tipo: "cifra", id, titulo: CIFRAS[id].titulo })} />}
                {pestana === "tienda" && <Tienda abrir={(f) => abrir({ tipo: "fila", titulo: f.titulo, fila: f })} />}
                {pestana === "clientes" && <Clientes sub={sub.clientes} maqueta={maqueta} componer={componer} abrir={abrir} />}
                {pestana === "avisos" && <Avisos sub={sub.avisos} />}
                {pestana === "plantilla" && <Plantilla sub={sub.plantilla} maqueta={maqueta} />}
              </>
            )}
          </div>
        </div>
      </main>

      {/* El borde que se arrastra para volver: solo con una pantalla abierta. */}
      {pantalla && (
        <div aria-hidden="true" onPointerDown={bordeAbajo} onPointerMove={bordeMueve} onPointerUp={bordeArriba} onPointerCancel={bordeArriba}
          style={{ position: "absolute", left: 0, top: 60, bottom: 70, width: 22, zIndex: 7, touchAction: "none" }} />
      )}

      {pestana === "avisos" && !pantalla && (
        <button type="button" onClick={() => componer("todos")} style={{
          position: "absolute", right: 16, bottom: "calc(76px + env(safe-area-inset-bottom))", border: 0, borderRadius: 99,
          background: ACCENT, color: "#fff", padding: "14px 20px", fontSize: 15, fontWeight: 650, zIndex: 6,
          display: "flex", alignItems: "center", gap: 6, boxShadow: "0 6px 20px rgba(0,0,0,.18)", cursor: "pointer",
        }}>
          <Icono nombre="mas" tam={18} grosor={2.4} /> Nuevo aviso
        </button>
      )}

      {/* Las pestañas, abajo, por lo que se usa más. */}
      <nav style={{
        display: "flex", background: tinte(C.panel, 88), borderTop: `1px solid ${C.borde}`, flexShrink: 0, zIndex: 5,
        backdropFilter: "saturate(180%) blur(16px)", WebkitBackdropFilter: "saturate(180%) blur(16px)",
        paddingBottom: "max(6px, env(safe-area-inset-bottom))",
      }}>
        {PESTANAS.map((p) => {
          const on = p.id === pestana && !pantalla;
          return (
            <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={on ? "page" : undefined} style={{
              flex: 1, minWidth: 0, border: 0, background: "none", padding: "8px 0 4px", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              color: on ? legible(ACCENT) : C.tenue, fontSize: 11, fontWeight: on ? 650 : 500,
            }}>
              <span style={{ padding: "3px 14px", borderRadius: 99, background: on ? tinte(ACCENT, 14) : "transparent", display: "flex", transition: "background .15s" }}>
                <Icono nombre={p.icono} tam={22} grosor={on ? 2.2 : 1.8} />
              </span>
              {p.nombre}
            </button>
          );
        })}
      </nav>

      {perfil && <Perfil cerrar={() => setPerfil(false)} abrirAjustes={abrirAjustes} maqueta={maqueta} />}
      {compositor && <Compositor inicial={compositor} cerrar={() => setCompositor(null)} enviar={(n) => { setCompositor(null); vibrar(15); setAviso(`Enviado a ${n}`, () => setAviso("No se ha enviado")); }} />}

      <style>{`
        .mq-filas > :last-child { border-bottom: 0 !important; }
        @keyframes mq-sube { from { transform: translateY(100%) } to { transform: none } }
        @keyframes mq-fundido { from { opacity: 0 } to { opacity: 1 } }
        @keyframes mq-gira { to { transform: rotate(360deg) } }
        @keyframes mq-entra { from { transform: translateX(100%) } to { transform: none } }
        @keyframes mq-vuelve { from { transform: translateX(-30%); opacity: .6 } to { transform: none; opacity: 1 } }
        @keyframes mq-asoma { from { transform: translateY(12px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes mq-baja { from { transform: none } to { transform: translateY(110%) } }
        html, body { overscroll-behavior: none; background: var(--c-fondo); }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
      `}</style>

      {aviso && (
        <div role="status" key={aviso.texto} style={{
          position: "absolute", left: 16, right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", zIndex: 30,
          background: C.toastFondo, color: C.toastTexto, borderRadius: 14, padding: aviso.deshacer ? "6px 6px 6px 16px" : "12px 14px",
          fontSize: 14, display: "flex", alignItems: "center", justifyContent: aviso.deshacer ? "space-between" : "center", gap: 8,
          animation: "mq-asoma .22s cubic-bezier(.2,.8,.2,1)", boxShadow: "0 8px 24px rgba(0,0,0,.2)",
        }}>
          <span>{aviso.texto}</span>
          {aviso.deshacer && (
            <button type="button" onClick={() => { aviso.deshacer(); setAvisoCrudo(null); vibrar(); }} style={{
              border: 0, borderRadius: 10, padding: "9px 12px", background: "transparent", color: "inherit", fontWeight: 700, fontSize: 14, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3,
            }}>Deshacer</button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------------

function Hoy({ escanear, maqueta, irA, componer, abrirCifra, pasos, puestaFuera, abrirPasos }) {
  const listo = pasos >= PASOS.length;
  return (
    <>
      <button type="button" onClick={escanear} style={{
        width: "100%", border: 0, borderRadius: 20, padding: "18px 18px", background: ACCENT, color: "#fff", cursor: "pointer",
        display: "flex", alignItems: "center", gap: 14, textAlign: "left", marginBottom: 14,
      }}>
        <span style={{ width: 52, height: 52, borderRadius: 16, background: "rgba(255,255,255,.16)", display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Icono nombre="camara" tam={28} />
        </span>
        <span style={{ flex: 1 }}>
          <span style={{ display: "block", fontSize: 19, fontWeight: 700 }}>Escanear tarjeta</span>
          <span style={{ display: "block", fontSize: 14, opacity: 0.85, marginTop: 2 }}>Suma un punto o da un premio</span>
        </span>
        <Icono nombre="adelante" tam={20} />
      </button>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 14 }}>
        <MiniCifra etiqueta="Visitas" valor="23" cambio="+4" texto="que un jueves normal" onClick={() => abrirCifra("visitas")} />
        <MiniCifra etiqueta="Puntos" valor="31" cambio="+6" onClick={() => abrirCifra("visitas")} />
        <MiniCifra etiqueta="Premios" valor="2" texto="por dar" onClick={() => abrirCifra("premios")} />
      </div>

      {/* Hasta acabar, lo primero tras las cifras; hechos los seis, lo celebra y se va para siempre. */}
      <div style={{
        display: "grid", gridTemplateRows: puestaFuera ? "0fr" : "1fr", opacity: puestaFuera ? 0 : 1,
        marginBottom: puestaFuera ? 0 : 14, transition: "grid-template-rows .4s ease, opacity .3s ease, margin .4s ease",
      }}>
        <div style={{ overflow: "hidden" }} aria-hidden={puestaFuera || undefined} inert={puestaFuera || undefined}>
          <button type="button" onClick={listo ? undefined : abrirPasos} style={{
            ...tarjeta, width: "100%", display: "flex", alignItems: "center", gap: 12, cursor: listo ? "default" : "pointer", color: C.texto, textAlign: "left",
            ...(listo ? { background: C.okFondo, borderColor: C.okBorde } : null),
          }}>
            {listo ? (
              <span style={{ width: 40, height: 40, borderRadius: 99, background: C.ok, color: "#fff", display: "grid", placeItems: "center", flexShrink: 0, animation: "mq-asoma .3s ease-out" }}>
                <Icono nombre="check" tam={22} grosor={2.6} />
              </span>
            ) : <Anillo parte={pasos / PASOS.length} />}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 650 }}>{listo ? "Tu tarjeta está lista" : `Pon en marcha tu tarjeta · ${pasos} de ${PASOS.length}`}</span>
              <span style={{ display: "block", fontSize: 13, color: listo ? C.ok : C.suave }}>{listo ? "Ya no te molestamos más con esto" : `Siguiente: ${PASOS[pasos].toLowerCase()}`}</span>
            </span>
            {!listo && <span style={{ color: C.tenue }}><Icono nombre="adelante" tam={16} /></span>}
          </button>
        </div>
      </div>

      <div style={{ ...tarjeta, marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span style={{ width: 36, height: 36, borderRadius: 10, background: tinte(ACCENT, 14), color: legible(ACCENT), display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Icono nombre="diana" tam={18} />
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>Para hoy</div>
            <div style={{ fontWeight: 600, lineHeight: 1.35, marginTop: 2 }}>{cuantos("punto")} clientes están a un punto del premio.</div>
          </div>
        </div>
        <button type="button" onClick={() => componer("punto")} style={{ ...botonPildora, width: "100%", marginTop: 12, padding: "11px 14px" }}>Avisarles</button>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "0 4px 8px" }}>
        <span style={{ fontSize: 17, fontWeight: 700 }}>Hoy en la caja</span>
        <button type="button" onClick={() => irA("clientes")} style={{ border: 0, background: "none", color: legible(ACCENT), fontSize: 14, fontWeight: 600, cursor: "pointer", padding: 6 }}>Ver todo</button>
      </div>
      <Seccion>
        {HOY_CAJA.map((m) => (
          <Fila key={m.hora} icono={m.icono} titulo={`${m.nombre} · ${m.codigo}`} texto={m.que} derecha={m.hora} onClick={maqueta} />
        ))}
      </Seccion>
    </>
  );
}

function PantallaPasos({ hechos, hacer }) {
  return (
    <>
      <div style={{ ...tarjeta, display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
        <Anillo parte={hechos / PASOS.length} />
        <div>
          <div style={{ fontWeight: 650 }}>{hechos} de {PASOS.length} hechos</div>
          <div style={{ fontSize: 13, color: C.suave }}>Cuando acabes, esto desaparece de Hoy.</div>
        </div>
      </div>
      <div className="mq-filas" style={{ ...tarjeta, padding: "0 14px" }}>
        {PASOS.map((p, i) => {
          const hecho = i < hechos, ahora = i === hechos;
          return (
            <div key={p} style={{ ...filaBoton, cursor: "default", opacity: !hecho && !ahora ? 0.55 : 1 }}>
              <span style={{
                width: 28, height: 28, borderRadius: 99, flexShrink: 0, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700,
                background: hecho ? C.ok : ahora ? ACCENT : "transparent", color: hecho || ahora ? "#fff" : C.suave,
                boxShadow: hecho || ahora ? "none" : `inset 0 0 0 1.5px ${C.bordeFuerte}`,
              }}>{hecho ? <Icono nombre="check" tam={16} grosor={2.6} /> : i + 1}</span>
              <span style={{ flex: 1, fontWeight: ahora ? 650 : 500, textDecoration: hecho ? "line-through" : "none", color: hecho ? C.suave : C.texto }}>{p}</span>
              {ahora && <button type="button" onClick={hacer} style={{ ...botonPildora, padding: "9px 14px" }}>Hecho</button>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Tienda({ abrir }) {
  return (
    <Seccion>
      {FILAS_TIENDA.map((f) => <Fila key={f.id} icono={f.icono} titulo={f.titulo} texto={f.texto} onClick={() => abrir(f)} />)}
    </Seccion>
  );
}

function Detalle({ fila, maqueta }) {
  return (
    <>
      <div style={{ ...tarjeta, display: "grid", placeItems: "center", padding: 28, marginBottom: 16 }}>
        <div style={{ width: 64, height: 64, borderRadius: 18, background: tinte(ACCENT, 14), color: legible(ACCENT), display: "grid", placeItems: "center" }}>
          <Icono nombre={fila.icono} tam={32} />
        </div>
        <div style={{ fontWeight: 650, fontSize: 18, marginTop: 12 }}>{fila.titulo}</div>
        <div style={{ color: C.suave, fontSize: 14, marginTop: 4, textAlign: "center" }}>{fila.texto}</div>
      </div>
      <p style={{ color: C.suave, fontSize: 14, lineHeight: 1.5, margin: "0 4px 16px" }}>
        Aquí iría la pantalla de «{fila.titulo}» a pantalla completa, con «‹» arriba para volver. La barra de abajo
        sigue a mano para saltar a otra pestaña.
      </p>
      <button type="button" onClick={maqueta} style={botonGrande}>Guardar</button>
    </>
  );
}

function Clientes({ sub, maqueta, componer, abrir }) {
  if (sub === 1) {
    return (
      <Seccion>
        {GRUPOS.map((g) => (
          <Fila key={g.nombre} icono={g.icono} titulo={g.nombre} texto={`${g.n} clientes`}
            onClick={() => abrir({ tipo: "grupo", grupo: g, titulo: g.nombre })} />
        ))}
      </Seccion>
    );
  }
  if (sub === 2) return <ListaClientes clientes={CLIENTES} titulo buscar maqueta={maqueta} componer={componer} />;
  if (sub === 3) {
    return (
      <Seccion titulo="Hoy">
        {HOY_CAJA.map((m) => <Fila key={m.hora} icono={m.icono} titulo={`${m.nombre} · ${m.codigo}`} texto={m.que} derecha={m.hora} />)}
      </Seccion>
    );
  }
  const ver = (id) => abrir({ tipo: "cifra", id, titulo: CIFRAS[id].titulo });
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        <Cifra id="clientes" onClick={() => ver("clientes")} />
        <Cifra id="siguen" color={C.ok} onClick={() => ver("siguen")} />
        <Cifra id="visitas" onClick={() => ver("visitas")} />
        <Cifra id="premios" onClick={() => ver("premios")} />
      </div>
      <div style={{ ...tarjeta, display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
        <span style={{ width: 36, height: 36, borderRadius: 10, background: tinte(ACCENT, 14), color: legible(ACCENT), display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Icono nombre="diana" tam={18} />
        </span>
        <span style={{ flex: 1, fontSize: 14, lineHeight: 1.4 }}>{cuantos("punto")} están a un punto del premio.</span>
        <button type="button" onClick={() => componer("punto")} style={{ ...botonPildora }}>Avisarles</button>
      </div>
      <div style={tarjeta}>
        <div style={{ fontSize: 13, color: C.suave }}>¿Vuelven?</div>
        <div style={{ fontWeight: 650, margin: "2px 0 12px" }}>La mitad vuelve en dos semanas.</div>
        {[["Sacaron la tarjeta", 42, 100], ["Se la quedaron", 38, 90], ["La estrenaron en caja", 31, 74], ["Volvieron otra vez", 19, 45]].map(([t, n, w]) => (
          <div key={t} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}><span>{t}</span><b>{n}</b></div>
            <div style={{ height: 7, background: C.borde, borderRadius: 9, marginTop: 4 }}>
              <div style={{ width: `${w}%`, height: 7, background: ACCENT, borderRadius: 9 }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function Avisos({ sub }) {
  if (sub > 0) {
    const reglas = sub === 1
      ? [["Te echamos de menos", "A los que llevan el doble de su ritmo sin venir", true], ["Un punto para el premio", "Al quedarse a un punto", false]]
      : [["Viernes de bizcocho", "Cada viernes a las 9:00, a todos", true], ["Navidad", "24 dic a las 10:00, a todos", false]];
    return (
      <Seccion>
        {reglas.map(([t, x, on]) => (
          <div key={t} style={{ ...filaBoton, cursor: "default" }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 600 }}>{t}</span>
              <span style={{ fontSize: 13, color: C.suave }}>{x}</span>
            </span>
            <Interruptor on={on} accent={ACCENT} etiqueta={t} onClick={() => {}} />
          </div>
        ))}
      </Seccion>
    );
  }
  const porDia = [...new Set(AVISOS.map((a) => a.cuando))];
  return porDia.map((d) => (
    <div key={d} style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 13, color: C.suave, fontWeight: 600, margin: "0 4px 8px" }}>{d}</div>
      {AVISOS.filter((a) => a.cuando === d).map((a) => (
        <div key={a.texto} style={{ ...tarjeta, marginBottom: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontWeight: 650 }}>{a.grupo}</span>
            <span style={{ fontSize: 13, color: C.suave, whiteSpace: "nowrap" }}>{a.hora}</span>
          </div>
          <div style={{ fontSize: 14, color: C.suave, marginTop: 4, lineHeight: 1.4 }}>«{a.texto}»</div>
          {a.llegan && (
            <div style={{ fontSize: 13, color: C.ok, marginTop: 8, display: "flex", alignItems: "center", gap: 4 }}>
              <Icono nombre="check" tam={14} grosor={2.4} /> Llegó a {a.llegan} tarjetas
            </div>
          )}
        </div>
      ))}
    </div>
  ));
}

function Plantilla({ sub, maqueta }) {
  if (sub === 1) {
    return (
      <Seccion>
        {EQUIPO.map((e) => (
          <Fila key={e.nombre} icono="credencial" titulo={e.nombre} texto={e.hoy ? `${e.hoy} puntos/hora · lo normal en sus franjas` : "Sin movimientos esta semana"} />
        ))}
      </Seccion>
    );
  }
  if (sub === 2) {
    return (
      <Seccion titulo="Hoy">
        <Fila icono="check" titulo="Sara dio un punto a K7P" derecha="9:12" />
        <Fila icono="regalo" titulo="Dani dio un premio a M4X" derecha="8:30" />
        <Fila icono="check" titulo="Sara dio un punto a 2QA" derecha="8:47" />
      </Seccion>
    );
  }
  return (
    <>
      <Seccion>
        {EQUIPO.map((e) => (
          <Fila key={e.nombre} icono="credencial" titulo={e.nombre}
            texto={e.pin ? `PIN puesto · ${e.hoy} movimientos hoy` : "Aún sin PIN"} onClick={maqueta} />
        ))}
      </Seccion>
      <button type="button" onClick={maqueta} style={{ ...botonGrande, background: C.panel, color: C.texto, border: `1px solid ${C.borde}` }}>
        <Icono nombre="mas" tam={18} /> Añadir a alguien
      </button>
    </>
  );
}

// ---------------------------------------------------------------------------
// La hoja de la cuenta (el logo de arriba)
// ---------------------------------------------------------------------------

/**
 * Una hoja que se cierra arrastrándola hacia abajo (o tocando fuera), y baja
 * animada en vez de desaparecer de golpe. `asa` va en la parte que se agarra.
 */
function useArrastreAbajo(cerrar) {
  const [y, setY] = useState(0);
  const [saliendo, setSaliendo] = useState(false);
  const inicio = useRef(null);
  const salir = () => { setSaliendo(true); setTimeout(cerrar, 220); };
  const asa = {
    onPointerDown: (e) => { inicio.current = e.clientY; e.currentTarget.setPointerCapture?.(e.pointerId); },
    onPointerMove: (e) => { if (inicio.current != null) setY(Math.max(0, e.clientY - inicio.current)); },
    onPointerUp: () => { inicio.current = null; if (y > 100) salir(); else setY(0); },
    onPointerCancel: () => { inicio.current = null; setY(0); },
    style: { touchAction: "none", cursor: "grab" },
  };
  const hoja = {
    transform: saliendo ? "translateY(110%)" : `translateY(${y}px)`,
    transition: inicio.current != null ? "none" : "transform .22s cubic-bezier(.2,.8,.2,1)",
  };
  return { asa, hoja, salir, fondo: { opacity: saliendo ? 0 : 1 - Math.min(y / 400, 0.6), transition: "opacity .22s" } };
}

function Perfil({ cerrar, abrirAjustes, maqueta }) {
  const { asa, hoja, salir, fondo } = useArrastreAbajo(cerrar);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20 }}>
      <div onClick={salir} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.42)", animation: "mq-fundido .18s ease-out", ...fondo }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, ...hoja }}>
      <div role="dialog" aria-label="Tu cuenta" style={{
        background: C.panel, borderRadius: "22px 22px 0 0",
        padding: "10px 16px calc(16px + env(safe-area-inset-bottom))", animation: "mq-sube .24s cubic-bezier(.2,.8,.2,1)",
      }}>
        <div {...asa} style={{ ...asa.style, padding: "4px 0 14px", margin: "-10px -16px 0" }}>
          <div style={{ width: 40, height: 5, borderRadius: 9, background: C.bordeFuerte, margin: "10px auto 0" }} />
        </div>
        <div {...asa} style={{ ...asa.style, display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <span style={{ transform: "scale(1.35)", margin: "0 6px" }}><Marca /></span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{TIENDA.nombre}</div>
            <div style={{ fontSize: 13, color: C.suave }}>Dueño</div>
          </div>
          <button type="button" onClick={salir} onPointerDown={(e) => e.stopPropagation()} aria-label="Cerrar" style={botonRedondo}><Icono nombre="cerrar" tam={18} /></button>
        </div>
        <button type="button" onClick={maqueta} style={{ ...tarjeta, width: "100%", textAlign: "left", cursor: "pointer", marginBottom: 12, color: C.texto, background: C.panelSuave }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, color: C.suave }}>Tu plan</span>
            <span style={{ fontSize: 13, color: legible(ACCENT), fontWeight: 600 }}>Ver planes</span>
          </div>
          <div style={{ fontWeight: 650, margin: "2px 0 8px" }}>{TIENDA.plan} · {TIENDA.usadas} de {TIENDA.cupo} tarjetas</div>
          <div style={{ height: 6, background: C.borde, borderRadius: 9 }}>
            <div style={{ width: `${(TIENDA.usadas / TIENDA.cupo) * 100}%`, height: 6, background: ACCENT, borderRadius: 9 }} />
          </div>
        </button>
        <div className="mq-filas">
          <Fila icono="ajustes" titulo="Ajustes" onClick={abrirAjustes} plana />
          <Fila icono="ayuda" titulo="Ver el recorrido" onClick={maqueta} plana />
          <button type="button" onClick={maqueta} style={{ ...filaBoton, color: C.mal, padding: "8px 0", fontWeight: 500 }}>
            <span style={hueco}><Icono nombre="puerta" tam={20} /></span> Salir
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Escribir un aviso, a pantalla completa y viendo cómo llega
// ---------------------------------------------------------------------------

// A quién se puede mandar, con cuántos lo recibirían (los que tienen la tarjeta
// en el móvil: solo a esos les llega).
const DESTINOS = [
  { id: "todos", nombre: "A todos", n: 34, promo: true, nota: "Se queda en la tarjeta hasta que la quites" },
  { id: "hoy", nombre: "Todos, solo hoy", n: 34, promo: true, nota: "Se quita sola al cerrar hoy" },
  { id: "riesgo", nombre: "En riesgo", n: cuantos("riesgo"), nota: "Se quita cuando vuelvan" },
  { id: "punto", nombre: "A un punto del premio", n: cuantos("punto"), nota: "Se quita cuando vuelvan" },
  { id: "premio", nombre: "Premio sin recoger", n: cuantos("premio"), nota: "Se quita cuando vuelvan" },
];

const TEXTO_DE_PARTIDA = {
  todos: "Hoy hay bizcocho de limón recién hecho.",
  hoy: "Solo hoy: el segundo café, con doble punto.",
  riesgo: "Hace tiempo que no te vemos: el café de hoy, con doble punto.",
  punto: "Te falta un punto para tu café gratis.",
  premio: "Tienes un café gratis esperándote.",
};

// La tienda de la maqueta, compuesta como una de verdad (home/demo.js): así la
// vista previa es la tarjeta que vería el cliente, no un dibujo aparte.
const TIENDA_PASE = {
  slug: "tu-cafeteria-maqueta", nombre: TIENDA.nombre, premio: "café gratis",
  tema: { estilo: "coffee", marca: "taza", modo: "relleno", banda: "clara", cardBg: "#f6ece0", ink: "#3a2318", accent: ACCENT },
};

function Compositor({ inicial, cerrar, enviar }) {
  const { asa, hoja, salir } = useArrastreAbajo(cerrar);
  const [destino, setDestino] = useState(inicial || "todos");
  const [texto, setTexto] = useState(TEXTO_DE_PARTIDA[inicial || "todos"]);
  const [tocado, setTocado] = useState(false);
  const d = DESTINOS.find((x) => x.id === destino);
  const fila = useRef(null);
  // El destino elegido, siempre a la vista en la fila que se desliza.
  useEffect(() => {
    fila.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [destino]);

  function elegir(id) {
    setDestino(id);
    if (!tocado) setTexto(TEXTO_DE_PARTIDA[id]);
  }

  // La promo es la misma para todos; a un grupo le llega como PARA TI. Las dos,
  // en la clave «premio» del pase: el changeMessage de ese campo es lo que sale
  // en la pantalla de bloqueo (lib/apple/pase.js).
  const limpio = texto.trim() || "…";
  const ej = d.promo
    ? ejemplo({ ...TIENDA_PASE, promo: limpio }, 6)
    : ejemplo(TIENDA_PASE, 6);
  const cliente = d.promo ? ej.cliente : { ...ej.cliente, mensaje: limpio };
  const campo = camposDelPase(cliente, ej.negocio).secondaryFields.find((f) => f.key === "premio" && f.changeMessage);
  const aviso = campo ? campo.changeMessage.replace("%@", campo.value) : limpio;
  const largo = texto.length;

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 25, ...hoja }}>
    <div role="dialog" aria-label="Nuevo aviso" style={{
      position: "absolute", inset: 0, background: C.fondo, display: "flex", flexDirection: "column",
      animation: "mq-sube .28s cubic-bezier(.2,.8,.2,1)",
    }}>
      <div {...asa} style={{ ...asa.style, paddingTop: "env(safe-area-inset-top)", background: C.panel, borderBottom: `1px solid ${C.borde}` }}>
        <div style={{ width: 36, height: 5, borderRadius: 9, background: C.bordeFuerte, margin: "6px auto 0" }} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", padding: "8px 12px", minHeight: 44 }}>
          <button type="button" onClick={salir} onPointerDown={(e) => e.stopPropagation()} style={{ justifySelf: "start", border: 0, background: "none", color: legible(ACCENT), fontSize: 16, cursor: "pointer", padding: 8 }}>Cancelar</button>
          <div style={{ fontWeight: 650, fontSize: 16 }}>Nuevo aviso</div>
          <span />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 24px" }}>
        <div style={rotulo}>A quién</div>
        <div ref={fila} style={{ display: "flex", gap: 6, overflowX: "auto", scrollbarWidth: "none", margin: "0 -16px 8px", padding: "0 16px" }}>
          {DESTINOS.map((x) => {
            const on = x.id === destino;
            return (
              <button key={x.id} type="button" onClick={() => elegir(x.id)} aria-pressed={on} style={{
                ...botonPildora, padding: "10px 14px", minHeight: 40, background: on ? ACCENT : C.panel, color: on ? "#fff" : C.texto,
                boxShadow: on ? "none" : `inset 0 0 0 1px ${C.borde}`, fontWeight: on ? 650 : 500,
              }}>{x.nombre}</button>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, margin: "0 4px 18px" }}>
          <span style={{ color: C.ok, display: "flex" }}><Icono nombre="check" tam={16} grosor={2.4} /></span>
          <span><b>Llegará a {d.n} tarjetas.</b> <span style={{ color: C.suave }}>{d.nota}.</span></span>
        </div>

        <div style={rotulo}>Qué les dices</div>
        <div style={{ ...tarjeta, padding: 0, marginBottom: 6 }}>
          <textarea value={texto} onChange={(e) => { setTexto(e.target.value.slice(0, 120)); setTocado(true); }} rows={3} style={{
            width: "100%", boxSizing: "border-box", border: 0, borderRadius: 16, background: "transparent",
            color: C.texto, padding: 14, fontSize: 16, fontFamily: "inherit", resize: "none", outline: "none", lineHeight: 1.4,
          }} />
        </div>
        <div style={{ fontSize: 12, color: largo > 100 ? C.ojoTexto : C.tenue, textAlign: "right", margin: "0 4px 18px" }}>
          {largo > 100 ? "Muy largo: en la tarjeta saldrá cortado · " : ""}{largo}/120
        </div>

        <div style={rotulo}>Así le llega</div>
        <div style={{
          borderRadius: 24, padding: "18px 14px 20px", background: "#1d2430", color: "#fff",
          display: "grid", gap: 14, justifyItems: "center",
        }}>
          <div style={{ textAlign: "center", lineHeight: 1 }}>
            <div style={{ fontSize: 13, opacity: 0.75, fontWeight: 600 }}>jueves, 11 de diciembre</div>
            <div style={{ fontSize: 56, fontWeight: 300, letterSpacing: "-0.03em", marginTop: 4, fontVariantNumeric: "tabular-nums" }}>11:42</div>
          </div>
          <div style={{
            width: "100%", boxSizing: "border-box", display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px",
            borderRadius: 18, background: "rgba(255,255,255,.18)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
          }}>
            <LogoApple tema={ej.negocio.tema} tam={36} style={{ borderRadius: 8, background: ej.negocio.tema.cardBg, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.3 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <b>{TIENDA.nombre}</b><span style={{ opacity: 0.7, fontSize: 12 }}>ahora</span>
              </div>
              <div style={{ overflowWrap: "anywhere" }}>{aviso}</div>
            </div>
          </div>
          <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>Y al abrir la tarjeta:</div>
          <div style={{ width: "min(280px, 100%)" }}>
            <CaraDelPase cliente={cliente} negocio={ej.negocio} />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, padding: "10px 16px calc(10px + env(safe-area-inset-bottom))", background: C.panel, borderTop: `1px solid ${C.borde}` }}>
        <button type="button" onClick={() => enviar(d.n)} style={{ ...botonGrande, flex: 1, background: C.panelSuave, color: C.texto, boxShadow: `inset 0 0 0 1px ${C.borde}` }}>
          <Icono nombre="reloj" tam={18} /> Programar
        </button>
        <button type="button" onClick={() => enviar(d.n)} disabled={!texto.trim()} style={{ ...botonGrande, flex: 1.4, opacity: texto.trim() ? 1 : 0.5 }}>
          Enviar a {d.n}
        </button>
      </div>
    </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Detrás de cada cifra y de cada grupo
// ---------------------------------------------------------------------------

/** Una línea pequeña con la tendencia (sin ejes: solo hacia dónde va). */
function Tendencia({ serie, alto = 28, color = ACCENT, relleno = true }) {
  const max = Math.max(...serie), min = Math.min(...serie);
  const x = (i) => (i / (serie.length - 1)) * 100;
  const y = (v) => alto - 2 - ((v - min) / (max - min || 1)) * (alto - 4);
  const linea = serie.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 100 ${alto}`} preserveAspectRatio="none" width="100%" height={alto} aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
      {relleno && <path d={`${linea} L100,${alto} L0,${alto} Z`} fill={tinte(color, 12)} />}
      <path d={linea} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// Lo que se abre al tocar una cifra del Resumen: la serie en grande y la lista de detrás.
const CIFRAS = {
  clientes: { titulo: "Clientes", valor: "38", cambio: "+5", texto: "con la tarjeta en el móvil: 34", serie: [18, 20, 21, 23, 24, 26, 27, 29, 30, 31, 33, 34, 36, 38], lista: "Los últimos que han venido", filtro: () => true },
  siguen: { titulo: "Siguen viniendo", valor: "27", cambio: "+3", texto: "el 71 % de tus clientes", serie: [19, 20, 20, 21, 22, 22, 23, 24, 24, 25, 25, 26, 26, 27], lista: "Los que han venido esta semana", filtro: (c) => !c.riesgo },
  visitas: { titulo: "Visitas", valor: "112", cambio: "+12 %", texto: "últimos 30 días", serie: [3, 4, 2, 5, 4, 6, 0, 4, 5, 3, 6, 5, 7, 0, 5, 4, 6, 5, 7, 8, 0, 6, 5, 7, 6, 8, 9, 0, 7, 8], lista: "Hoy y ayer", filtro: (c) => /hoy|ayer/.test(c.cuando) },
  premios: { titulo: "Premios por dar", valor: "2", texto: "de 2 clientes", serie: [1, 0, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 2, 2], filtro: (c) => c.premio },
};

function PantallaCifra({ id, componer }) {
  const k = CIFRAS[id];
  const lista = CLIENTES.filter(k.filtro);
  return (
    <>
      <div style={{ ...tarjeta, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 40, fontWeight: 750, letterSpacing: "-0.03em" }}>{k.valor}</span>
          {k.cambio && <span style={{ fontSize: 14, fontWeight: 650, color: C.ok }}>{k.cambio} que el mes pasado</span>}
        </div>
        <div style={{ fontSize: 14, color: C.suave, marginBottom: 12 }}>{k.texto}</div>
        <Tendencia serie={k.serie} alto={90} />
      </div>
      <ListaClientes clientes={lista} titulo={k.lista || `${lista.length} clientes`} />
      {id === "premios" && <BotonFijo onClick={() => componer("premio")}>Recordarles su premio</BotonFijo>}
    </>
  );
}

function PantallaGrupo({ grupo, componer }) {
  const lista = CLIENTES.filter(grupo.filtro);
  return (
    <>
      <div style={{ fontSize: 15, color: C.suave, margin: "0 4px 14px", lineHeight: 1.45 }}>{grupo.explica}</div>
      <ListaClientes clientes={lista} titulo={`${grupo.n} clientes`} />
      <BotonFijo onClick={() => componer(grupo.destino)}><Icono nombre="megafono" tam={18} /> Enviar aviso a {grupo.n}</BotonFijo>
    </>
  );
}

function BotonFijo({ onClick, children }) {
  return (
    <div style={{ position: "sticky", bottom: 12, marginTop: 16 }}>
      <button type="button" onClick={onClick} style={{ ...botonGrande, boxShadow: "0 8px 24px rgba(0,0,0,.18)" }}>{children}</button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// La lista de clientes: buscar, filtrar y deslizar
// ---------------------------------------------------------------------------

const FILTROS = [
  { id: "todos", nombre: "Todos", f: () => true },
  { id: "riesgo", nombre: "En riesgo", f: (c) => c.riesgo },
  { id: "premio", nombre: "Con premio", f: (c) => c.premio },
  { id: "nuevos", nombre: "Nuevos", f: (c) => c.nuevo },
];

// El color del círculo sale del código: el mismo cliente, siempre el mismo.
const TONOS = ["#a0482a", "#357049", "#2f5f8a", "#6a4fc0", "#b8325a", "#a86400", "#1f7a7a"];
const tonoDe = (codigo) => TONOS[[...codigo].reduce((s, ch) => s + ch.charCodeAt(0), 0) % TONOS.length];

function ListaClientes({ clientes, titulo, buscar = false, maqueta, componer }) {
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [abierta, setAbierta] = useState(null); // la fila deslizada
  const f = FILTROS.find((x) => x.id === filtro).f;
  const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const lista = clientes.filter((c) => f(c) && (!q || norm(`${c.nombre} ${c.codigo}`).includes(norm(q))));

  return (
    <>
      {buscar && (
        <div style={{ position: "sticky", top: 60, zIndex: 3, background: C.fondo, padding: "4px 0 10px", margin: "-8px 0 0" }}>
          <label style={{ ...tarjeta, display: "flex", alignItems: "center", gap: 8, padding: "0 12px", minHeight: 44, color: C.tenue }}>
            <Icono nombre="lupa" tam={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o código" aria-label="Buscar cliente" style={{
              flex: 1, border: 0, outline: "none", background: "transparent", color: C.texto, fontSize: 16, fontFamily: "inherit", minWidth: 0,
            }} />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Borrar" style={{ border: 0, background: "none", color: C.tenue, cursor: "pointer", display: "flex" }}><Icono nombre="cerrar" tam={16} /></button>}
          </label>
          <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto", scrollbarWidth: "none" }}>
            {FILTROS.map((x) => {
              const on = x.id === filtro;
              const n = clientes.filter(x.f).length;
              return (
                <button key={x.id} type="button" onClick={() => setFiltro(x.id)} aria-pressed={on} style={{
                  border: 0, borderRadius: 99, padding: "7px 12px", fontSize: 13, cursor: "pointer", whiteSpace: "nowrap", minHeight: 34,
                  fontWeight: on ? 650 : 500, background: on ? tinte(ACCENT, 14) : C.panel, color: on ? legible(ACCENT) : C.suave,
                  boxShadow: on ? `inset 0 0 0 1px ${tinte(ACCENT, 40)}` : `inset 0 0 0 1px ${C.borde}`,
                }}>{x.nombre} · {n}</button>
              );
            })}
          </div>
        </div>
      )}
      {titulo && <div style={rotulo}>{buscar ? `${lista.length} clientes` : titulo}</div>}
      {lista.length ? (
        <div className="mq-filas" style={{ ...tarjeta, padding: 0, overflow: "hidden" }}>
          {lista.map((c) => (
            <FilaDeslizable key={c.codigo} abierta={abierta === c.codigo} onAbrir={(si) => setAbierta(si ? c.codigo : null)}
              acciones={[
                { nombre: "Aviso", icono: "megafono", color: ACCENT, hacer: () => (componer ? componer(c.riesgo ? "riesgo" : "todos") : maqueta?.()) },
                { nombre: "Ficha", icono: "credencial", color: "#5c6371", hacer: () => maqueta?.() },
              ]}
              onTocar={() => maqueta?.()}>
              <span style={{ width: 40, height: 40, borderRadius: 99, background: tonoDe(c.codigo), color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, flexShrink: 0 }}>
                {c.nombre === "Sin nombre" ? <Icono nombre="clientes" tam={18} /> : c.nombre[0]}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.nombre}</span>
                  <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, fontWeight: 700, color: C.suave, padding: "1px 5px", borderRadius: 5, boxShadow: `inset 0 0 0 1px ${C.borde}` }}>{c.codigo}</span>
                </span>
                <span style={{ display: "block", fontSize: 13, color: C.suave }}>{c.puntos}/8 puntos · {c.cuando}</span>
              </span>
              {c.premio && <Etiqueta color={C.ok} fondo={C.okFondo}>Premio</Etiqueta>}
              {c.riesgo && <Etiqueta color={C.ojoTexto} fondo={C.ojoFondo}>En riesgo</Etiqueta>}
              {c.nuevo && !c.premio && !c.riesgo && <Etiqueta color={legible(ACCENT)} fondo={tinte(ACCENT, 12)}>Nuevo</Etiqueta>}
            </FilaDeslizable>
          ))}
        </div>
      ) : (
        <div style={{ ...tarjeta, textAlign: "center", color: C.suave, padding: 28 }}>Nadie con «{q}»</div>
      )}
      {buscar && <div style={{ fontSize: 12, color: C.tenue, textAlign: "center", marginTop: 10 }}>Desliza un cliente a la izquierda para avisarle</div>}
    </>
  );
}

const ANCHO_ACCION = 76;

/** Una fila que se desliza a la izquierda y enseña sus acciones, como en Mail o WhatsApp. */
function FilaDeslizable({ children, acciones, abierta, onAbrir, onTocar }) {
  const total = ANCHO_ACCION * acciones.length;
  const [dx, setDx] = useState(0);
  const [arrastre, setArrastre] = useState(null); // {x, y, base, eje}
  const pos = arrastre ? dx : abierta ? -total : 0;

  function abajo(e) {
    setArrastre({ x: e.clientX, y: e.clientY, base: abierta ? -total : 0, eje: null, id: e.pointerId });
    setDx(abierta ? -total : 0);
  }
  function mueve(e) {
    if (!arrastre) return;
    const ddx = e.clientX - arrastre.x, ddy = e.clientY - arrastre.y;
    let eje = arrastre.eje;
    if (!eje && Math.hypot(ddx, ddy) > 8) {
      eje = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
      setArrastre((a) => ({ ...a, eje }));
      if (eje === "x") e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (eje === "x") setDx(Math.max(-total - 30, Math.min(0, arrastre.base + ddx)));
  }
  function arriba() {
    if (!arrastre) return;
    const eje = arrastre.eje;
    setArrastre(null);
    if (eje === "x") onAbrir(dx < -total / 2);
    else if (!eje) (abierta ? onAbrir(false) : onTocar());
  }

  return (
    <div style={{ position: "relative", overflow: "hidden", borderBottom: `1px solid ${C.borde}` }}>
      <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "flex-end" }}>
        {acciones.map((a) => (
          <button key={a.nombre} type="button" onClick={() => { onAbrir(false); a.hacer(); }} tabIndex={abierta ? 0 : -1} style={{
            width: ANCHO_ACCION, border: 0, background: a.color, color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
          }}>
            <Icono nombre={a.icono} tam={20} /> {a.nombre}
          </button>
        ))}
      </div>
      <div onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={() => setArrastre(null)} style={{
        position: "relative", background: C.panel, display: "flex", alignItems: "center", gap: 12, padding: "12px 14px",
        transform: `translateX(${pos}px)`, transition: arrastre ? "none" : "transform .25s cubic-bezier(.2,.8,.2,1)",
        touchAction: "pan-y", cursor: "pointer", userSelect: "none",
      }}>
        {children}
      </div>
    </div>
  );
}

function Marca() {
  return (
    <span style={{ width: 36, height: 36, borderRadius: 10, background: ACCENT, color: "#fff", display: "grid", placeItems: "center", flexShrink: 0 }}>
      <Icono nombre="tienda" tam={20} />
    </span>
  );
}

function Seccion({ titulo, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      {titulo && <div style={{ fontSize: 13, color: C.suave, fontWeight: 600, margin: "0 4px 8px" }}>{titulo}</div>}
      <div className="mq-filas" style={{ ...tarjeta, padding: "0 14px" }}>{children}</div>
    </div>
  );
}

function Fila({ icono, titulo, texto, onClick, derecha, plana }) {
  const dentro = (
    <>
      <span style={{
        width: 36, height: 36, borderRadius: 10, display: "grid", placeItems: "center", flexShrink: 0,
        background: plana ? "transparent" : tinte(ACCENT, 10), color: plana ? C.texto : legible(ACCENT),
      }}>
        <Icono nombre={icono} tam={plana ? 20 : 18} />
      </span>
      <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <span style={{ display: "block", fontWeight: plana ? 500 : 600 }}>{titulo}</span>
        {texto && <span style={{ display: "block", fontSize: 13, color: C.suave, marginTop: 1 }}>{texto}</span>}
      </span>
      {derecha && <span style={{ fontSize: 13, color: C.suave }}>{derecha}</span>}
      {onClick && !plana && <span style={{ color: C.tenue }}><Icono nombre="adelante" tam={16} /></span>}
    </>
  );
  const estilo = { ...filaBoton, ...(plana ? { padding: "8px 0" } : null) };
  return onClick
    ? <button type="button" onClick={onClick} style={estilo}>{dentro}</button>
    : <div style={{ ...estilo, cursor: "default" }}>{dentro}</div>;
}

function MiniCifra({ etiqueta, valor, cambio, texto, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{ ...tarjeta, padding: "12px 12px", textAlign: "left", color: C.texto, cursor: "pointer", font: "inherit" }}>
      <div style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>{etiqueta}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "2px 0 0" }}>
        <span style={{ fontSize: 26, fontWeight: 750, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>{valor}</span>
        {cambio && <span style={{ fontSize: 12, fontWeight: 650, color: C.ok }}>{cambio}</span>}
      </div>
      {texto && <div style={{ fontSize: 11, color: C.tenue, lineHeight: 1.25 }}>{texto}</div>}
    </button>
  );
}

function Anillo({ parte }) {
  const r = 16, l = 2 * Math.PI * r;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--c-borde)" strokeWidth="4" />
      <circle cx="20" cy="20" r={r} fill="none" stroke={ACCENT} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={`${l * parte} ${l}`} transform="rotate(-90 20 20)" />
    </svg>
  );
}

const rotulo = { fontSize: 13, color: C.suave, fontWeight: 600, margin: "0 4px 8px" };

function Cifra({ id, color, onClick }) {
  const k = CIFRAS[id];
  return (
    <button type="button" onClick={onClick} style={{ ...tarjeta, padding: "12px 14px 10px", textAlign: "left", color: C.texto, cursor: "pointer", font: "inherit" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>{k.titulo}</span>
        <span style={{ color: C.tenue }}><Icono nombre="adelante" tam={14} /></span>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "2px 0 6px" }}>
        <span style={{ fontSize: 28, fontWeight: 750, color: color || C.texto, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>{k.valor}</span>
        {k.cambio && <span style={{ fontSize: 12, fontWeight: 650, color: C.ok }}>↑ {k.cambio}</span>}
      </div>
      <Tendencia serie={k.serie.slice(-14)} color={color || ACCENT} />
      <div style={{ fontSize: 12, color: C.suave, lineHeight: 1.3, marginTop: 6 }}>{k.texto}</div>
    </button>
  );
}

function Etiqueta({ color, fondo, children }) {
  return <span style={{ fontSize: 12, fontWeight: 600, color, background: fondo, padding: "3px 8px", borderRadius: 99, whiteSpace: "nowrap" }}>{children}</span>;
}

const hueco = { width: 36, height: 36, display: "grid", placeItems: "center", flexShrink: 0 };
const tarjeta = { background: C.panel, border: `1px solid ${C.borde}`, borderRadius: 16, padding: 14, boxSizing: "border-box" };
const filaBoton = {
  width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 0", border: 0, borderBottom: `1px solid ${C.borde}`,
  background: "none", color: C.texto, fontSize: 15, cursor: "pointer", fontFamily: "inherit",
};
const botonRedondo = {
  width: 38, height: 38, borderRadius: 99, border: 0, background: C.panelSuave, color: C.texto,
  display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0,
};
const botonPildora = { border: 0, borderRadius: 99, padding: "8px 14px", fontSize: 14, fontWeight: 600, background: ACCENT, color: "#fff", cursor: "pointer", whiteSpace: "nowrap" };
const botonGrande = {
  width: "100%", border: 0, borderRadius: 14, padding: "15px", fontSize: 16, fontWeight: 650, background: ACCENT, color: "#fff",
  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
};
