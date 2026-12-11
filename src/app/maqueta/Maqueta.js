"use client";

import { useEffect, useState } from "react";
import Icono from "@/app/Icono";
import { FilaInterruptor, Interruptor } from "@/app/Interruptor";
import { CLAVE_TEMA } from "@/app/temprano";
import { C, legible, tinte } from "@/app/ui";

// ============================================================================
// El panel del dueño como app de móvil, con datos inventados (ver page.js).
// Arriba una barra fina (tienda y menú), abajo las cuatro pestañas al alcance
// del pulgar, y lo que no es una pestaña en el menú lateral. Nada se guarda:
// cada acción enseña un aviso que lo dice.
// ============================================================================

const ACCENT = "#7a2e1f";
const TIENDA = { nombre: "Tu cafetería", plan: "Gratis", usadas: 38, cupo: 50 };

const PESTANAS = [
  { id: "tienda", nombre: "Tienda", icono: "tienda" },
  { id: "clientes", nombre: "Clientes", icono: "clientes" },
  { id: "avisos", nombre: "Avisos", icono: "megafono" },
  { id: "plantilla", nombre: "Plantilla", icono: "credencial" },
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

export default function Maqueta() {
  const [pestana, setPestana] = useState("tienda");
  const [sub, setSub] = useState({ clientes: 0, avisos: 0, plantilla: 0 });
  const [menu, setMenu] = useState(false);
  const [pantalla, setPantalla] = useState(null); // una fila abierta: {titulo, cuerpo}
  const [hoja, setHoja] = useState(false); // «Nuevo aviso»
  const [aviso, setAviso] = useState("");
  const [oscuro, setOscuro] = useState(false);
  const [ajustes, setAjustes] = useState({ abierto: true, nombre: false });

  useEffect(() => setOscuro(document.documentElement.dataset.tema === "oscuro"), []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 2200);
    return () => clearTimeout(t);
  }, [aviso]);

  const maqueta = () => setAviso("Es una maqueta: no se guarda nada");

  function cambiarTema() {
    const siguiente = !oscuro;
    setOscuro(siguiente);
    if (siguiente) document.documentElement.dataset.tema = "oscuro";
    else delete document.documentElement.dataset.tema;
    try { localStorage.setItem(CLAVE_TEMA, siguiente ? "oscuro" : "claro"); } catch { /* sin almacén */ }
  }

  function ir(id) {
    setPestana(id);
    setPantalla(null);
    document.getElementById("maqueta-cuerpo")?.scrollTo({ top: 0 });
  }

  const abrirAjustes = () => { setMenu(false); setPantalla({ tipo: "ajustes", titulo: "Ajustes" }); };

  const pantallaAjustes = (
    <>
      <div style={{ fontSize: 13, color: C.suave, fontWeight: 600, margin: "0 4px 8px" }}>La tienda</div>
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
  const subs = SUBS[pestana];

  return (
    <div style={{
      height: "100dvh", display: "flex", flexDirection: "column", background: C.fondo, color: C.texto,
      overflow: "hidden", position: "relative", fontSize: 15, WebkitTapHighlightColor: "transparent",
    }}>
      {/* La barra de arriba: la tienda y el menú. */}
      <header style={{
        paddingTop: "env(safe-area-inset-top)", background: C.panel, borderBottom: `1px solid ${C.borde}`, flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}>
          {pantalla ? (
            <button type="button" onClick={() => setPantalla(null)} aria-label="Volver" style={botonRedondo}>
              <Icono nombre="volver" tam={20} />
            </button>
          ) : (
            <Marca />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 650, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {pantalla ? pantalla.titulo : TIENDA.nombre}
            </div>
            {!pantalla && (
              <div style={{ fontSize: 12, color: C.suave }}>{TIENDA.plan} · {TIENDA.usadas}/{TIENDA.cupo} tarjetas</div>
            )}
          </div>
          <button type="button" onClick={() => setMenu(true)} aria-label="Menú" style={botonRedondo}>
            <Hamburguesa />
          </button>
        </div>
        {!pantalla && subs && (
          <div style={{ display: "flex", gap: 6, padding: "0 14px 10px", overflowX: "auto", scrollbarWidth: "none" }}>
            {subs.map((s, i) => {
              const on = sub[pestana] === i;
              return (
                <button key={s} type="button" onClick={() => setSub((x) => ({ ...x, [pestana]: i }))} style={{
                  border: 0, borderRadius: 99, padding: "7px 14px", fontSize: 14, whiteSpace: "nowrap", cursor: "pointer",
                  fontWeight: on ? 600 : 500, background: on ? ACCENT : C.panelSuave, color: on ? "#fff" : C.suave,
                  boxShadow: on ? "none" : `inset 0 0 0 1px ${C.borde}`,
                }}>{s}</button>
              );
            })}
          </div>
        )}
      </header>

      {/* Lo de cada pestaña; se desplaza solo esto, las dos barras se quedan. */}
      <main id="maqueta-cuerpo" style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
        <div style={{ padding: "16px 14px 96px", maxWidth: 560, margin: "0 auto" }}>
          {pantalla ? (pantalla.tipo === "ajustes" ? pantallaAjustes : <Detalle fila={pantalla.fila} maqueta={maqueta} />) : (
            <>
              {!subs && <h1 style={{ fontSize: 28, fontWeight: 700, margin: "4px 0 14px", letterSpacing: "-0.02em" }}>{actual.nombre}</h1>}
              {pestana === "tienda" && <Tienda abrir={(f) => setPantalla({ tipo: "fila", titulo: f.titulo, fila: f })} maqueta={maqueta} />}
              {pestana === "clientes" && <Clientes sub={sub.clientes} maqueta={maqueta} />}
              {pestana === "avisos" && <Avisos sub={sub.avisos} />}
              {pestana === "plantilla" && <Plantilla sub={sub.plantilla} maqueta={maqueta} />}
            </>
          )}
        </div>
      </main>

      {pestana === "avisos" && !pantalla && (
        <button type="button" onClick={() => setHoja(true)} style={{
          position: "absolute", right: 16, bottom: "calc(76px + env(safe-area-inset-bottom))", border: 0, borderRadius: 99,
          background: ACCENT, color: "#fff", padding: "13px 18px", fontSize: 15, fontWeight: 600,
          display: "flex", alignItems: "center", gap: 6, boxShadow: "0 6px 20px rgba(0,0,0,.18)", cursor: "pointer",
        }}>
          <Icono nombre="mas" tam={18} grosor={2.4} /> Nuevo aviso
        </button>
      )}

      {/* Las pestañas, abajo. */}
      <nav style={{
        display: "flex", background: C.panel, borderTop: `1px solid ${C.borde}`, flexShrink: 0,
        paddingBottom: "max(6px, env(safe-area-inset-bottom))",
      }}>
        {PESTANAS.map((p) => {
          const on = p.id === pestana && !pantalla;
          return (
            <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={on ? "page" : undefined} style={{
              flex: 1, border: 0, background: "none", padding: "8px 0 4px", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              color: on ? legible(ACCENT) : C.tenue, fontSize: 11, fontWeight: on ? 650 : 500,
            }}>
              <span style={{
                padding: "3px 16px", borderRadius: 99, background: on ? tinte(ACCENT, 14) : "transparent", display: "flex",
              }}>
                <Icono nombre={p.icono} tam={22} grosor={on ? 2.2 : 1.8} />
              </span>
              {p.nombre}
            </button>
          );
        })}
      </nav>

      {menu && (
        <Menu cerrar={() => setMenu(false)} oscuro={oscuro} cambiarTema={cambiarTema} abrirAjustes={abrirAjustes} maqueta={maqueta} />
      )}
      {hoja && <HojaAviso cerrar={() => setHoja(false)} enviar={() => { setHoja(false); maqueta(); }} />}

      {/* La raya de debajo, solo entre filas. */}
      <style>{`.mq-filas > :last-child { border-bottom: 0 !important; }`}</style>

      {aviso && (
        <div role="status" style={{
          position: "absolute", left: 16, right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))",
          background: C.toastFondo, color: C.toastTexto, borderRadius: 12, padding: "12px 14px", fontSize: 14, textAlign: "center",
        }}>{aviso}</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pestañas
// ---------------------------------------------------------------------------

function Tienda({ abrir, maqueta }) {
  return (
    <>
      <button type="button" onClick={maqueta} style={{ ...tarjeta, width: "100%", textAlign: "left", cursor: "pointer", marginBottom: 16, color: C.texto }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontWeight: 650 }}>Pon en marcha tu tarjeta</span>
          <span style={{ fontSize: 13, color: C.suave }}>2 de 6</span>
        </div>
        <div style={{ height: 6, background: C.borde, borderRadius: 9, margin: "10px 0" }}>
          <div style={{ width: "33%", height: 6, background: ACCENT, borderRadius: 9 }} />
        </div>
        <div style={{ fontSize: 14, color: C.suave, display: "flex", alignItems: "center", gap: 4 }}>
          Siguiente: el horario <Icono nombre="adelante" tam={14} />
        </div>
      </button>
      <Seccion>
        {FILAS_TIENDA.map((f) => <Fila key={f.id} icono={f.icono} titulo={f.titulo} texto={f.texto} onClick={() => abrir(f)} />)}
      </Seccion>
    </>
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

function Menu({ cerrar, oscuro, cambiarTema, abrirAjustes, maqueta }) {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20 }}>
      <div onClick={cerrar} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.42)", animation: "mq-fundido .18s ease-out" }} />
      <aside style={{
        position: "absolute", top: 0, bottom: 0, right: 0, width: "min(82%, 340px)", background: C.panel,
        padding: "calc(16px + env(safe-area-inset-top)) 16px calc(16px + env(safe-area-inset-bottom))",
        display: "flex", flexDirection: "column", animation: "mq-entra .22s cubic-bezier(.2,.8,.2,1)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Marca />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 650 }}>{TIENDA.nombre}</div>
            <div style={{ fontSize: 13, color: C.suave }}>Dueño</div>
          </div>
          <button type="button" onClick={cerrar} aria-label="Cerrar" style={botonRedondo}><Icono nombre="cerrar" tam={18} /></button>
        </div>
        <button type="button" onClick={maqueta} style={{ ...tarjeta, textAlign: "left", cursor: "pointer", marginBottom: 14, color: C.texto, background: C.panelSuave }}>
          <div style={{ fontSize: 13, color: C.suave }}>Tu plan</div>
          <div style={{ fontWeight: 650, margin: "2px 0 8px" }}>{TIENDA.plan} · {TIENDA.usadas} de {TIENDA.cupo} tarjetas</div>
          <div style={{ height: 6, background: C.borde, borderRadius: 9 }}>
            <div style={{ width: `${(TIENDA.usadas / TIENDA.cupo) * 100}%`, height: 6, background: ACCENT, borderRadius: 9 }} />
          </div>
        </button>
        <Fila icono="movil" titulo="Abrir la caja" onClick={maqueta} plana />
        <Fila icono="ajustes" titulo="Ajustes" onClick={abrirAjustes} plana />
        <Fila icono="ayuda" titulo="Ver el recorrido" onClick={maqueta} plana />
        <div style={{ ...filaBoton, cursor: "default", padding: "8px 0" }}>
          <span style={hueco}><Icono nombre={oscuro ? "sol" : "luna"} tam={20} /></span>
          <span style={{ flex: 1, fontWeight: 500 }}>Modo oscuro</span>
          <Interruptor on={oscuro} accent={ACCENT} etiqueta="Modo oscuro" onClick={cambiarTema} />
        </div>
        <div style={{ flex: 1 }} />
        <button type="button" onClick={maqueta} style={{ ...filaBoton, color: C.mal, padding: "8px 0", borderBottom: 0, fontWeight: 500 }}>
          <span style={hueco}><Icono nombre="puerta" tam={20} /></span> Salir
        </button>
      </aside>
      <style>{`
        @keyframes mq-entra { from { transform: translateX(100%) } to { transform: none } }
        @keyframes mq-sube { from { transform: translateY(100%) } to { transform: none } }
        @keyframes mq-fundido { from { opacity: 0 } to { opacity: 1 } }
      `}</style>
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

function Hamburguesa() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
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
