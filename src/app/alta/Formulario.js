"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BuscarLocal from "./BuscarLocal";
import Telefono from "./Telefono";
import CaraDelPase from "@/app/CaraDelPase";
import { tarjetaDe } from "@/app/home/tarjeta/opciones";
import { leerAlta, MAX_DIRECCION, MAX_NOMBRE_TIENDA, MAX_NOMBRE_PERSONA } from "@/lib/alta";
import { refGuardado, marcarMeta, apuntar } from "@/lib/analiticaCliente";
import { PAIS_DE_PARTIDA, paisDe, telefonoCompleto } from "@/lib/prefijos";

// La clave que deja «Diseña tu tarjeta» (/home/tarjeta) con lo elegido.
const CLAVE_ELECCION = "fiddle:eleccion";
const ORDEN_CAMPOS = ["tienda", "nombre", "email", "telefono", "lugar", "acepto"];

// Qué campo paró un alta (10-12-2026: un «AbbA Café» tocó «Crear» y se fue sin que
// supiéramos por qué). Solo el NOMBRE del campo, nunca lo escrito; el teléfono, con su
// prefijo, que dice de qué país era. Va como clic: sale en /admin → Web con los demás.
function apuntarParada(como, errs, pais) {
  for (const k of ORDEN_CAMPOS.filter((c) => errs[c])) {
    apuntar("clic", { que: `${como}: ${k}${k === "telefono" ? ` (+${paisDe(pais).prefijo})` : ""}` });
  }
}

// Qué campo empieza a rellenar (11-12-2026, lo pidió Víctor: uno llegó a /alta desde
// la demo a las 2:40 y se fue sin tocar «Crear», y no sabíamos si llegó a escribir).
// Un evento la PRIMERA vez que cambia cada campo, y al irse sin crearla, el último que
// tocó. Solo el nombre del campo, nunca lo escrito. El campo trampa no cuenta.
const CAMPOS_ESCRITOS = new Set(["tienda", "nombre", "email", "telefono", "acepto"]);
function campoDe(el) {
  if (!el?.closest) return null;
  if (el.closest(".alta-mapa")) return "lugar";
  if (el.closest(".alta-tel")) return "telefono";
  return CAMPOS_ESCRITOS.has(el.id) ? el.id : null;
}

// sessionStorage puede no estar (datos bloqueados): sin él, sin tarjeta, y ya.
function leerEleccion() {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE_ELECCION);
    const e = crudo ? JSON.parse(crudo) : null;
    return e && typeof e === "object" ? e : null;
  } catch {
    return null;
  }
}

// Lo que lee el admin: «Nombre, Calle 1, Ciudad». El nombre del local va dentro de la
// dirección porque el servidor solo guarda coordenadas y esa línea.
function direccionParaEnviar({ nombre, direccion }) {
  const partes = [nombre, direccion].filter(Boolean);
  return partes.length ? partes.join(", ").slice(0, MAX_DIRECCION) : null;
}

function Campo({ id, etiqueta, error, ayuda, children }) {
  return (
    <div className="alta-campo">
      <label htmlFor={id}>{etiqueta}</label>
      {children}
      {ayuda && !error && <span className="alta-ayuda" id={`${id}-ayuda`}>{ayuda}</span>}
      {error && <span className="alta-error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
}

export default function Formulario({ cerca = null }) {
  const [datos, setDatos] = useState({ tienda: "", nombre: "", email: "", telefono: "", web: "" });
  const [pais, setPais] = useState(PAIS_DE_PARTIDA);
  const [lugar, setLugar] = useState(null);
  const [acepto, setAcepto] = useState(false);
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [eleccion, setEleccion] = useState(null);
  const raiz = useRef(null);
  const escritos = useRef([]);
  const creada = useRef(false);

  useEffect(() => { setEleccion(leerEleccion()); }, []);

  function empieza(campo) {
    if (!campo || escritos.current.includes(campo)) return;
    escritos.current.push(campo);
    apuntar("clic", { que: `Alta escribe: ${campo}` });
  }

  // Se va (cierra, cambia de app, sale de la página) con algo empezado y sin crearla.
  // Una vez por visita: volver a la pestaña y volver a salir no suma otra.
  useEffect(() => {
    let dicho = false;
    const alIrse = (e) => {
      if ((e.type !== "pagehide" && document.visibilityState !== "hidden") || dicho || creada.current || !escritos.current.length) return;
      dicho = true;
      apuntar("clic", { que: `Alta dejada tras: ${escritos.current.at(-1)} (${escritos.current.length} campos)` });
    };
    document.addEventListener("visibilitychange", alIrse);
    window.addEventListener("pagehide", alIrse);
    return () => {
      document.removeEventListener("visibilitychange", alIrse);
      window.removeEventListener("pagehide", alIrse);
    };
  }, []);

  const poner = (k) => (e) => {
    setDatos((d) => ({ ...d, [k]: e.target.value }));
    setErrores((x) => ({ ...x, [k]: undefined }));
  };

  // La tarjeta con el nombre que va escribiendo: así se ve suya antes de crearla.
  const tarjeta = useMemo(
    () => (eleccion ? tarjetaDe({ ...eleccion, nombre: datos.tienda }) : null),
    [eleccion, datos.tienda],
  );

  function enfocar(errs) {
    const primero = ORDEN_CAMPOS.find((k) => errs[k]);
    if (!primero) return;
    const el = primero === "lugar" ? raiz.current?.querySelector(".alta-mapa input[role=combobox]") : raiz.current?.querySelector(`#${primero}`);
    el?.focus();
  }

  async function enviar(ev) {
    ev.preventDefault();
    setFallo(null);
    const telefono = telefonoCompleto(pais, datos.telefono);
    const { errores: errs } = leerAlta({ ...datos, telefono, lugar, acepto });
    if (errs) {
      apuntarParada("Alta parada", errs, pais);
      setErrores(errs);
      return enfocar(errs);
    }
    setEnviando(true);
    try {
      const r = await fetch("/api/alta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datos, telefono, lugar: { lat: lugar.lat, lng: lugar.lng, direccion: direccionParaEnviar(lugar) }, acepto, ref: refGuardado(), ...(eleccion ? { eleccion } : {}) }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ir) {
        // Ya está creada: se va a elegir contraseñas. El diseño ya no hace falta guardarlo.
        try { window.sessionStorage.removeItem(CLAVE_ELECCION); } catch { /* da igual */ }
        creada.current = true;
        marcarMeta("alta");
        window.location.href = d.ir;
        return;
      }
      if (d.errores) {
        apuntarParada("Alta rechazada", d.errores, pais);
        setErrores(d.errores);
        enfocar(d.errores);
      } else {
        apuntar("clic", { que: `Alta fallida: ${r.status}` });
        setFallo(r.status === 429 ? "Demasiados intentos desde esta conexión. Prueba en un rato." : d.error || "No se pudo crear la tarjeta. Prueba otra vez.");
      }
    } catch {
      apuntar("clic", { que: "Alta fallida: sin conexión" });
      setFallo("Sin conexión: no se ha creado nada. Prueba otra vez.");
    }
    setEnviando(false);
  }

  return (
    <div className="alta-cols" ref={raiz}>
      {tarjeta && (
        <div className="alta-tarjeta" aria-hidden="true">
          <div><CaraDelPase cliente={tarjeta.cliente} negocio={tarjeta.negocio} /></div>
        </div>
      )}

      {/* No es un <form>: así Enter en el buscador de sitios solo elige un resultado y no
          envía el alta. Se envía con el botón. */}
      <div className="alta-form" onInputCapture={(e) => empieza(campoDe(e.target))}>
        <Campo id="tienda" etiqueta="Nombre de la cafetería" error={errores.tienda}>
          <input id="tienda" type="text" value={datos.tienda} onChange={poner("tienda")} maxLength={MAX_NOMBRE_TIENDA}
            autoComplete="organization" aria-invalid={Boolean(errores.tienda)} aria-describedby={errores.tienda ? "tienda-error" : undefined} />
        </Campo>
        <Campo id="nombre" etiqueta="Tu nombre" error={errores.nombre}>
          <input id="nombre" type="text" value={datos.nombre} onChange={poner("nombre")} maxLength={MAX_NOMBRE_PERSONA}
            autoComplete="name" aria-invalid={Boolean(errores.nombre)} aria-describedby={errores.nombre ? "nombre-error" : undefined} />
        </Campo>
        <Campo id="email" etiqueta="Email" error={errores.email}>
          <input id="email" type="email" inputMode="email" value={datos.email} onChange={poner("email")} autoComplete="email"
            autoCapitalize="none" aria-invalid={Boolean(errores.email)} aria-describedby={errores.email ? "email-error" : undefined} />
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono" error={errores.telefono} ayuda="Solo para llamarte si algo no cuadra.">
          <Telefono
            pais={pais}
            numero={datos.telefono}
            onPais={(iso) => { setPais(iso); setErrores((x) => ({ ...x, telefono: undefined })); }}
            onNumero={(v) => { setDatos((d) => ({ ...d, telefono: v })); setErrores((x) => ({ ...x, telefono: undefined })); }}
            error={errores.telefono}
            ayudaId="telefono-ayuda"
          />
        </Campo>

        <div className="alta-campo">
          <span className="alta-etiqueta">Dónde está tu local</span>
          <div className="alta-mapa">
            <BuscarLocal
              cerca={cerca}
              valor={lugar}
              sugerencia={datos.tienda}
              onChange={(v) => { if (v) empieza("lugar"); setLugar(v); setErrores((x) => ({ ...x, lugar: undefined })); }}
            />
          </div>
          {errores.lugar && <span className="alta-error" role="alert">{errores.lugar}</span>}
        </div>

        {/* Campo trampa: una persona no lo ve ni lo alcanza con el tabulador. */}
        <div className="alta-trampa" aria-hidden="true">
          <label>Web<input type="text" tabIndex={-1} autoComplete="off" value={datos.web} onChange={poner("web")} /></label>
        </div>

        <div className="alta-campo">
          <label className="alta-acepto" htmlFor="acepto">
            <input id="acepto" type="checkbox" checked={acepto} aria-invalid={Boolean(errores.acepto)}
              onChange={(e) => { setAcepto(e.target.checked); setErrores((x) => ({ ...x, acepto: undefined })); }} />
            <span>
              Acepto las <a href="/condiciones" target="_blank" rel="noopener">condiciones</a> y el <a href="/privacidad" target="_blank" rel="noopener">aviso de privacidad</a>. fiddle trata los datos
              de tus clientes por cuenta de tu tienda, como encargado del tratamiento.
            </span>
          </label>
          {errores.acepto && <span className="alta-error" role="alert">{errores.acepto}</span>}
        </div>

        {fallo && <div className="alta-fallo" role="alert">{fallo}</div>}

        <button type="button" onClick={enviar} className="alta-boton" disabled={enviando} aria-busy={enviando || undefined}>
          {enviando ? "Creando tu tarjeta…" : "Crear mi tarjeta gratis"}
        </button>
        <p className="alta-pie">Después compruebas tu correo y eliges tus accesos y los de la caja.</p>
      </div>
    </div>
  );
}
