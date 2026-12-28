"use client";

import { useState } from "react";
import Icono from "@/app/Icono";
import { C, RADIO, aviso, botonPrimario, botonSecundario, campo, etiqueta, legible, titulo } from "@/app/ui";

// La pantalla de /conectar: entrar con la cuenta del dueño (si no lo ha hecho ya en este
// navegador) y decir que sí o que no. Pocas palabras y todas a la vista: aquí se decide.

const PUEDE = [
  ["lupa", "Ver tu tarjeta, tu horario, tus avisos y las cifras"],
  ["editar", "Cambiar textos, colores, premio, promo y horario"],
  ["megafono", "Mandar avisos a tus clientes: antes te enseña a cuántos les llega"],
];

export default function Conectar({ peticion, tienda, marca, dias, vuelveA, esLocal, otraCuenta, fueraDelPlan = null }) {
  const [entrando, setEntrando] = useState(false); // «Entrar con otra cuenta»
  if (!tienda || entrando) return <Entrar motivo={otraCuenta} onVolver={tienda ? () => setEntrando(false) : null} />;
  if (fueraDelPlan) return <FueraDelPlan {...fueraDelPlan} {...{ tienda, marca }} onOtra={() => setEntrando(true)} />;
  return <Permiso {...{ peticion, tienda, marca, dias, vuelveA, esLocal }} onOtra={() => setEntrando(true)} />;
}

/** Su plan no lo lleva: cuál sí y dónde se cambia. Lo de «Permitir» ni sale. */
function FueraDelPlan({ suyo, loLleva, ajustes, tienda, marca, onOtra }) {
  return (
    <>
      <h1 style={{ ...titulo, textAlign: "center", textWrap: "balance" }}>{loLleva ? `Conectar Claude va en el plan ${loLleva}` : "Tu plan no lleva el conector de Claude"}</h1>
      <Tienda marca={marca} nombre={tienda.nombre} debajo={`Plan ${suyo}`} />
      <a href={ajustes} style={{ ...botonPrimario(tienda.accent), ...ancho, display: "grid", placeItems: "center", textDecoration: "none" }}>Ver mi plan</a>
      <button type="button" onClick={onOtra} style={enlace}>No es mi tienda: entrar con otra cuenta</button>
    </>
  );
}

function Permiso({ peticion, tienda, marca, dias, vuelveA, esLocal, onOtra }) {
  const [ocupado, setOcupado] = useState(null); // "si" | "no"
  const [error, setError] = useState(null);

  async function contestar(permitir) {
    setOcupado(permitir ? "si" : "no");
    setError(null);
    try {
      const r = await fetch("/api/oauth/permiso", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ peticion, permitir }),
      });
      const d = await r.json();
      // El botón sigue girando hasta que llega la página de Claude.
      if (r.ok) return window.location.assign(d.ir);
      setError(d.error || "No se ha podido conectar.");
    } catch {
      setError("Sin conexión: no se ha hecho nada. Prueba otra vez.");
    }
    setOcupado(null);
  }

  return (
    <>
      <h1 style={{ ...titulo, textAlign: "center", textWrap: "balance" }}>¿Dejas que Claude entre en tu tienda?</h1>
      <Tienda marca={marca} nombre={tienda.nombre} debajo={tienda.cuenta} />

      <div style={{ ...etiqueta, margin: "0 0 10px" }}>Podrá</div>
      <ul style={lista}>
        {PUEDE.map(([icono, texto]) => <Linea key={icono} icono={icono} color={legible(tienda.accent)}>{texto}</Linea>)}
        <Linea icono="candado" color={C.tenue} suave>No verá quiénes son tus clientes, ni dará puntos, ni tocará tus contraseñas</Linea>
      </ul>

      {esLocal && (
        <p style={{ ...aviso(false), margin: "0 0 14px", lineHeight: 1.45 }}>
          Lo pide un programa de este ordenador, no la web de Claude. Sigue solo si lo acabas de abrir tú.
        </p>
      )}
      {error && <div role="alert" style={{ ...aviso(false), marginBottom: 14 }}>{error}</div>}

      <div style={{ display: "grid", gap: 8 }}>
        <button type="button" onClick={() => contestar(true)} disabled={Boolean(ocupado)} aria-busy={ocupado === "si" || undefined} style={{ ...botonPrimario(tienda.accent), ...ancho }}>
          {ocupado === "si" ? "Conectando…" : "Permitir"}
        </button>
        <button type="button" onClick={() => contestar(false)} disabled={Boolean(ocupado)} aria-busy={ocupado === "no" || undefined} style={{ ...botonSecundario, ...ancho }}>
          No permitir
        </button>
      </div>
      <p style={pie}>
        Vuelves a <strong style={{ color: C.suave }}>{vuelveA}</strong>. Dura {dias} días y se corta cuando quieras en Ajustes.
      </p>
      <button type="button" onClick={onOtra} style={enlace}>No es mi tienda: entrar con otra cuenta</button>
    </>
  );
}

const Tienda = ({ marca, nombre, debajo }) => (
  <div style={ficha}>
    {marca}
    <div style={{ minWidth: 0, flex: 1 }}>
      <strong style={{ display: "block", fontSize: 15.5, fontWeight: 650 }}>{nombre}</strong>
      <span style={{ fontSize: 13, color: C.suave, overflowWrap: "anywhere" }}>{debajo}</span>
    </div>
  </div>
);

const Linea = ({ icono, color, suave = false, children }) => (
  <li style={{ display: "flex", gap: 11, alignItems: "flex-start", color: suave ? C.suave : C.texto }}>
    <span aria-hidden style={{ color, display: "inline-flex", marginTop: 1, flexShrink: 0 }}><Icono nombre={icono} tam={18} /></span>
    <span>{children}</span>
  </li>
);

/** La misma entrada que /login (y el mismo tope de intentos), sin salir de aquí: el enlace de Claude no se pierde. */
function Entrar({ motivo, onVolver }) {
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    const falta = !usuario ? "usuario" : !clave ? "clave" : null;
    if (falta) return document.getElementById(falta)?.focus();
    setOcupado(true);
    setError(null);
    try {
      const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario, clave }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo entrar");
      if (d.rol !== "manager") throw new Error("Esa no es la cuenta del dueño.");
      // Entera y no con el router: que no se vea ni un momento la tienda de antes con su botón.
      return window.location.reload();
    } catch (err) {
      setError(err instanceof TypeError ? "Sin conexión: no se ha podido entrar." : err.message);
      setClave("");
    }
    setOcupado(false);
  }

  return (
    // method="post": si se envía antes de que cargue el código, la página vuelve con el enlace de Claude
    // entero. Con el de partida (GET) se perdía, y había que empezar desde Claude.
    <form method="post" onSubmit={entrar}>
      <h1 style={{ ...titulo, textAlign: "center" }}>Conectar Claude</h1>
      <p style={{ color: C.suave, fontSize: 14, textAlign: "center", margin: "6px 0 0" }}>{motivo ? `${motivo} ` : ""}Entra con la cuenta del dueño.</p>
      <label style={etiqueta} htmlFor="usuario">Correo o usuario</label>
      <input id="usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" style={campo} />
      <label style={etiqueta} htmlFor="clave">Contraseña</label>
      <input id="clave" value={clave} onChange={(e) => setClave(e.target.value)} type="password" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" style={campo} />
      {error && <div role="alert" style={{ ...aviso(false), marginTop: 14 }}>{error}</div>}
      <button type="submit" disabled={ocupado} aria-busy={ocupado || undefined} style={{ ...botonPrimario(C.toastFondo), color: C.toastTexto, ...ancho, marginTop: 18 }}>
        {ocupado ? "Entrando…" : "Entrar"}
      </button>
      {onVolver
        ? <button type="button" onClick={onVolver} style={enlace}>Volver</button>
        : <a href="/recuperar" target="_blank" rel="noopener" style={{ ...enlace, display: "block" }}>He olvidado mi contraseña</a>}
    </form>
  );
}

const ancho = { width: "100%", minHeight: 46, fontSize: 15 };
const ficha = { display: "flex", alignItems: "center", gap: 12, margin: "18px 0", padding: 12, border: `1px solid ${C.borde}`, borderRadius: RADIO.fila, background: C.panelSuave };
const lista = { listStyle: "none", margin: "0 0 20px", padding: 0, display: "grid", gap: 11, fontSize: 14.5, lineHeight: 1.4 };
const pie = { fontSize: 12.5, color: C.tenue, textAlign: "center", lineHeight: 1.5, margin: "14px 0 0", textWrap: "balance" };
const enlace = {
  width: "100%", marginTop: 8, padding: "8px 0", minHeight: 40, border: 0, background: "none", color: C.suave,
  fontSize: 13, fontWeight: 600, cursor: "pointer", textAlign: "center", textDecoration: "underline", textUnderlineOffset: 3,
};
