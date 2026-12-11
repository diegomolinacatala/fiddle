"use client";

import { useEffect, useState } from "react";
import Icono from "@/app/Icono";
import { FilaInterruptor, Interruptor } from "@/app/Interruptor";
import { C, legible, tinte } from "@/app/ui";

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
  { codigo: "K7P", nombre: "Marta", puntos: 6, cuando: "hoy, 9:12" },
  { codigo: "2QA", nombre: "Pablo", puntos: 3, cuando: "hoy, 8:47" },
  { codigo: "M4X", nombre: "Lucía", puntos: 8, cuando: "ayer", premio: true },
  { codigo: "T9D", nombre: "Sin nombre", puntos: 1, cuando: "ayer" },
  { codigo: "B2R", nombre: "Andrés", puntos: 5, cuando: "hace 3 días" },
  { codigo: "Z8L", nombre: "Elena", puntos: 2, cuando: "hace 9 días", riesgo: true },
  { codigo: "H3N", nombre: "Jorge", puntos: 7, cuando: "hace 12 días", riesgo: true },
];

const HOY_CAJA = [
  { hora: "11:40", nombre: "Marta", codigo: "K7P", que: "Punto 6/8", icono: "check" },
  { hora: "11:02", nombre: "Lucía", codigo: "M4X", que: "Premio dado: café", icono: "regalo" },
  { hora: "10:15", nombre: "Pablo", codigo: "2QA", que: "Punto 3/8", icono: "check" },
  { hora: "9:48", nombre: "Sin nombre", codigo: "T9D", que: "Tarjeta nueva", icono: "brote" },
  { hora: "9:12", nombre: "Andrés", codigo: "B2R", que: "Punto 5/8", icono: "check" },
];

const GRUPOS = [
  { nombre: "A un punto del premio", n: 4, icono: "diana" },
  { nombre: "Premio sin recoger", n: 2, icono: "regalo" },
  { nombre: "En riesgo", n: 6, icono: "alerta" },
  { nombre: "Habituales", n: 11, icono: "estrella" },
  { nombre: "Nuevos esta semana", n: 5, icono: "brote" },
];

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
}

export default function Maqueta() {
  const [pestana, setPestana] = useState("hoy");
  const [sub, setSub] = useState({ clientes: 0, avisos: 0, plantilla: 0 });
  const [perfil, setPerfil] = useState(false);
  const [pantalla, setPantalla] = useState(null); // {tipo: "ajustes" | "fila", titulo, fila}
  const [hoja, setHoja] = useState(false); // «Nuevo aviso»
  const [aviso, setAviso] = useState("");
  const [tema, setTema] = useState("claro");
  const [plegado, setPlegado] = useState(false);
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
    const t = setTimeout(() => setAviso(""), 2200);
    return () => clearTimeout(t);
  }, [aviso]);

  const maqueta = () => setAviso("Es una maqueta: no se guarda nada");
  const escanear = () => setAviso("Aquí se abriría la caja con la cámara");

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
    setPestana(id);
    setPantalla(null);
    arriba();
  }
  function abrir(p) { setPantalla(p); arriba(); }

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
          onClick={() => setAjustes((a) => ({ ...a, abierto: !a.abierto }))} />
        <FilaInterruptor on={ajustes.nombre} accent={ACCENT} icono="editar" titulo="Pedir el nombre al escanear"
          texto="Apagado: la tarjeta sale directa"
          onClick={() => setAjustes((a) => ({ ...a, nombre: !a.nombre }))} />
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
            <button type="button" onClick={() => { setPantalla(null); arriba(); }} aria-label="Volver" style={botonRedondo}>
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
        style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" }}>
        <div style={{ maxWidth: 560, margin: "0 auto" }}>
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
            {pantalla ? (pantalla.tipo === "ajustes" ? pantallaAjustes : <Detalle fila={pantalla.fila} maqueta={maqueta} />) : (
              <>
                {pestana === "hoy" && <Hoy escanear={escanear} maqueta={maqueta} irA={(id) => ir(id)} />}
                {pestana === "tienda" && <Tienda abrir={(f) => abrir({ tipo: "fila", titulo: f.titulo, fila: f })} />}
                {pestana === "clientes" && <Clientes sub={sub.clientes} maqueta={maqueta} />}
                {pestana === "avisos" && <Avisos sub={sub.avisos} />}
                {pestana === "plantilla" && <Plantilla sub={sub.plantilla} maqueta={maqueta} />}
              </>
            )}
          </div>
        </div>
      </main>

      {pestana === "avisos" && !pantalla && (
        <button type="button" onClick={() => setHoja(true)} style={{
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
      {hoja && <HojaAviso cerrar={() => setHoja(false)} enviar={() => { setHoja(false); maqueta(); }} />}

      <style>{`
        .mq-filas > :last-child { border-bottom: 0 !important; }
        @keyframes mq-sube { from { transform: translateY(100%) } to { transform: none } }
        @keyframes mq-fundido { from { opacity: 0 } to { opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
      `}</style>

      {aviso && (
        <div role="status" style={{
          position: "absolute", left: 16, right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", zIndex: 30,
          background: C.toastFondo, color: C.toastTexto, borderRadius: 12, padding: "12px 14px", fontSize: 14, textAlign: "center",
        }}>{aviso}</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------------

function Hoy({ escanear, maqueta, irA }) {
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
        <MiniCifra etiqueta="Visitas" valor="23" cambio="+4" texto="que un jueves normal" />
        <MiniCifra etiqueta="Puntos" valor="31" cambio="+6" />
        <MiniCifra etiqueta="Premios" valor="2" />
      </div>

      <button type="button" onClick={() => irA("tienda")} style={{ ...tarjeta, width: "100%", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", color: C.texto, marginBottom: 14, textAlign: "left" }}>
        <Anillo parte={2 / 6} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 650 }}>Pon en marcha tu tarjeta · 2 de 6</span>
          <span style={{ display: "block", fontSize: 13, color: C.suave }}>Siguiente: el horario</span>
        </span>
        <span style={{ color: C.tenue }}><Icono nombre="adelante" tam={16} /></span>
      </button>

      <div style={{ ...tarjeta, marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span style={{ width: 36, height: 36, borderRadius: 10, background: tinte(ACCENT, 14), color: legible(ACCENT), display: "grid", placeItems: "center", flexShrink: 0 }}>
            <Icono nombre="diana" tam={18} />
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>Para hoy</div>
            <div style={{ fontWeight: 600, lineHeight: 1.35, marginTop: 2 }}>4 clientes están a un punto del premio.</div>
          </div>
        </div>
        <button type="button" onClick={maqueta} style={{ ...botonPildora, width: "100%", marginTop: 12, padding: "11px 14px" }}>Avisarles</button>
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

function Clientes({ sub, maqueta }) {
  if (sub === 1) {
    return (
      <Seccion>
        {GRUPOS.map((g) => <Fila key={g.nombre} icono={g.icono} titulo={g.nombre} texto={`${g.n} clientes`} onClick={maqueta} />)}
      </Seccion>
    );
  }
  if (sub === 2) {
    return (
      <>
        <div style={{ ...tarjeta, display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", marginBottom: 12, color: C.tenue }}>
          <Icono nombre="lupa" tam={18} /> <span style={{ fontSize: 15 }}>Busca por nombre o código</span>
        </div>
        <Seccion>
          {CLIENTES.map((c) => (
            <button key={c.codigo} type="button" onClick={maqueta} style={filaBoton}>
              <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, fontSize: 13, padding: "6px 8px", borderRadius: 8, background: C.panelSuave, border: `1px solid ${C.borde}` }}>{c.codigo}</span>
              <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                <span style={{ display: "block", fontWeight: 600 }}>{c.nombre}</span>
                <span style={{ fontSize: 13, color: C.suave }}>{c.puntos}/8 puntos · {c.cuando}</span>
              </span>
              {c.premio && <Etiqueta color={C.ok} fondo={C.okFondo}>Premio</Etiqueta>}
              {c.riesgo && <Etiqueta color={C.ojoTexto} fondo={C.ojoFondo}>En riesgo</Etiqueta>}
            </button>
          ))}
        </Seccion>
      </>
    );
  }
  if (sub === 3) {
    return (
      <Seccion titulo="Hoy">
        {CLIENTES.slice(0, 4).map((c, i) => (
          <Fila key={c.codigo} icono={i === 2 ? "regalo" : "check"} titulo={`${c.nombre} · ${c.codigo}`}
            texto={i === 2 ? "Premio dado" : `Punto ${c.puntos}/8`} derecha={["9:12", "8:47", "8:30", "8:05"][i]} />
        ))}
      </Seccion>
    );
  }
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        <Cifra etiqueta="Clientes" valor="38" texto="34 con la tarjeta en el móvil" />
        <Cifra etiqueta="Siguen viniendo" valor="27" texto="el 71 % de tus clientes" color={C.ok} />
        <Cifra etiqueta="Visitas" valor="112" texto="últimos 30 días" />
        <Cifra etiqueta="Premios por dar" valor="2" texto="de 2 clientes" />
      </div>
      <div style={{ ...tarjeta, display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
        <span style={{ width: 36, height: 36, borderRadius: 10, background: tinte(ACCENT, 14), color: legible(ACCENT), display: "grid", placeItems: "center", flexShrink: 0 }}>
          <Icono nombre="diana" tam={18} />
        </span>
        <span style={{ flex: 1, fontSize: 14, lineHeight: 1.4 }}>4 están a un punto del premio.</span>
        <button type="button" onClick={maqueta} style={{ ...botonPildora }}>Avisarles</button>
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
// Menú lateral y hoja de «Nuevo aviso»
// ---------------------------------------------------------------------------

function Perfil({ cerrar, abrirAjustes, maqueta }) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20 }}>
      <div onClick={cerrar} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.42)", animation: "mq-fundido .18s ease-out" }} />
      <div role="dialog" aria-label="Tu cuenta" style={{
        position: "absolute", left: 0, right: 0, bottom: 0, background: C.panel, borderRadius: "22px 22px 0 0",
        padding: "10px 16px calc(16px + env(safe-area-inset-bottom))", animation: "mq-sube .24s cubic-bezier(.2,.8,.2,1)",
      }}>
        <div style={{ width: 40, height: 5, borderRadius: 9, background: C.bordeFuerte, margin: "0 auto 16px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <span style={{ transform: "scale(1.35)", margin: "0 6px" }}><Marca /></span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{TIENDA.nombre}</div>
            <div style={{ fontSize: 13, color: C.suave }}>Dueño</div>
          </div>
          <button type="button" onClick={cerrar} aria-label="Cerrar" style={botonRedondo}><Icono nombre="cerrar" tam={18} /></button>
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
  );
}

function HojaAviso({ cerrar, enviar }) {
  const [a, setA] = useState(0);
  const destinos = ["A todos", "Solo hoy", "En riesgo", "A un punto"];
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20 }}>
      <div onClick={cerrar} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.42)", animation: "mq-fundido .18s ease-out" }} />
      <div style={{
        position: "absolute", left: 0, right: 0, bottom: 0, background: C.panel, borderRadius: "20px 20px 0 0",
        padding: "10px 16px calc(16px + env(safe-area-inset-bottom))", animation: "mq-sube .24s cubic-bezier(.2,.8,.2,1)",
      }}>
        <div style={{ width: 40, height: 5, borderRadius: 9, background: C.bordeFuerte, margin: "0 auto 14px" }} />
        <div style={{ fontWeight: 650, fontSize: 18, marginBottom: 12 }}>Nuevo aviso</div>
        <div style={{ fontSize: 13, color: C.suave, marginBottom: 6 }}>¿A quién?</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {destinos.map((d, i) => (
            <button key={d} type="button" onClick={() => setA(i)} style={{
              ...botonPildora, background: a === i ? ACCENT : C.panelSuave, color: a === i ? "#fff" : C.texto,
              boxShadow: a === i ? "none" : `inset 0 0 0 1px ${C.borde}`,
            }}>{d}</button>
          ))}
        </div>
        <textarea placeholder="Hoy hay bizcocho de limón recién hecho." rows={3} style={{
          width: "100%", boxSizing: "border-box", borderRadius: 12, border: `1px solid ${C.borde}`, background: C.panelSuave,
          color: C.texto, padding: 12, fontSize: 16, fontFamily: "inherit", resize: "none", marginBottom: 12,
        }} />
        <button type="button" onClick={enviar} style={botonGrande}>Enviar ahora</button>
      </div>
      <style>{`
        @keyframes mq-sube { from { transform: translateY(100%) } to { transform: none } }
        @keyframes mq-fundido { from { opacity: 0 } to { opacity: 1 } }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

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

function MiniCifra({ etiqueta, valor, cambio, texto }) {
  return (
    <div style={{ ...tarjeta, padding: "12px 12px" }}>
      <div style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>{etiqueta}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, margin: "2px 0 0" }}>
        <span style={{ fontSize: 26, fontWeight: 750, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>{valor}</span>
        {cambio && <span style={{ fontSize: 12, fontWeight: 650, color: C.ok }}>{cambio}</span>}
      </div>
      {texto && <div style={{ fontSize: 11, color: C.tenue, lineHeight: 1.25 }}>{texto}</div>}
    </div>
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

function Cifra({ etiqueta, valor, texto, color }) {
  return (
    <div style={{ ...tarjeta, padding: "12px 14px" }}>
      <div style={{ fontSize: 12, color: C.suave, fontWeight: 600 }}>{etiqueta}</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: color || C.texto, margin: "2px 0", letterSpacing: "-0.02em" }}>{valor}</div>
      <div style={{ fontSize: 12, color: C.suave, lineHeight: 1.3 }}>{texto}</div>
    </div>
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
