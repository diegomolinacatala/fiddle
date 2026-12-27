"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { confirmar } from "@/app/Dialogo";
import Info from "@/app/Info";
import { C, botonPrimario, botonSecundario, campo, etiqueta } from "@/app/ui";
import { kitDe } from "@/lib/kits";
import { contactoEditable, normalizarContacto } from "@/lib/contacto";
import { recuadros } from "@/lib/botones";
import BotonesBajoTarjeta from "@/app/BotonesBajoTarjeta";
import PanelBoton from "./PanelBoton";
import { tipoDe } from "@/lib/tipos/motor";
import { apuntarUso } from "../UsoPanel";
import { confirmarTarjetas } from "./confirmarTarjetas";
import {
  Apartado, ElegirDibujo, LoDeLaTienda, Nombre, PanelLogo, Seccion,
  CSS, ayuda, barra, cajaSuave, capa, chip, conIconos,
} from "./EditorTarjeta";
import FormularioAjustes from "./FormularioAjustes";
import { CaraPrevia, ElegirEjemplo, nombresDeEjemplos, usePrevia } from "./VistaPrograma";
import { PanelColores, PanelDiseno, elegidoDe } from "./Disenos";
import { atrasPropio, cuerpoDeGuardar, huella, limpio } from "./programa";

// ============================================================================
// EDITAR LA TARJETA DE LOS TIPOS NUEVOS (lib/tipos)
// ----------------------------------------------------------------------------
// El mismo editor que el de la cartilla de puntos (EditorTarjeta.js): la tarjeta a un lado y
// cinco pestañas al otro, con sus mismas piezas. Cambia lo que se edita: aquí no hay casillas,
// ni segunda cartilla, ni puntos de regalo, sino
//
//   Cómo funciona  los ajustes del tipo, con la frase que leerá el cliente siempre delante
//   Diseño         la galería, dibujada con SU tarjeta y no con una de muestra
//   Color          las paletas del diseño y «Los de tu tienda»
//   Marca          el nombre, el dibujo de la tarjeta y el logo
//   (recuadros)    los botones de debajo de la tarjeta (PanelBoton.js)
//   Más            el «Cómo funciona» si lo quiere con sus palabras, y el contacto
//
// Tampoco sabe qué tipos existen: todo sale del tipo de la tienda (lib/tipos/motor.js). El
// tipo no se cambia aquí, solo en /admin: lo que llevan los clientes dejaría de verse.
// ============================================================================

const PESTANAS = [["como", "Cómo funciona"], ["diseno", "Diseño"], ["color", "Color"], ["marca", "Marca"], ["mas", "Más"]];

/** Mismos props que EditorTarjeta (menos `estado`: en esta tarjeta «Abierto hasta…» no se dibuja). */
export default function EditorPrograma(props) {
  return <LoDeLaTienda slug={props.slug}>{(lista) => <Editor {...props} lista={lista} />}</LoDeLaTienda>;
}

function Editor({ inicial, slug, origin, onCerrar, onGuardado, onConfirmarDiseno, lista }) {
  const tipo = tipoDe(inicial);
  const [pestana, setPestana] = useState("como");
  const [ejemplo, setEjemplo] = useState(0);
  const [entera, setEntera] = useState(false); // en el móvil, la tarjeta entera o solo lo de arriba
  // `atras`: lo que ha escrito la tienda, o null si lleva la frase del tipo.
  const deInicio = useMemo(() => ({ ...inicial, contacto: contactoEditable(inicial.contacto), atras: atrasPropio(inicial) }), [inicial]);
  const [d, setD] = useState(deInicio);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  const miniaturas = useRef({}); // las de la galería, para no volver a dibujarlas al cambiar de pestaña

  const programa = useMemo(() => limpio(d).programa, [d]);
  const cambiado = huella(d) !== huella(deInicio);
  const { contacto: contactoLimpio = null, error: contactoMal = null } = normalizarContacto(d.contacto);
  // Los dos recuadros de debajo de la tarjeta. En el móvil la tarjeta va recortada: salen bajo ella.
  const casillas = recuadros(d.contacto.botones ? d.contacto : contactoLimpio, true);
  const casilla = /^boton/.test(pestana) ? Number(pestana.slice(-1)) - 1 : null;
  const losBotones = { recuadros: casillas, activo: casilla, onElegir: (i) => { setPestana(`boton${i + 1}`); apuntarUso(`Editor: boton${i + 1}`); } };
  const listo = cambiado && !contactoMal;
  // En los primeros pasos, sin nada que guardar, el botón confirma el diseño tal cual.
  const confirma = Boolean(onConfirmarDiseno) && !cambiado;

  const nombres = nombresDeEjemplos({ ...d, programa });
  const cual = Math.min(ejemplo, nombres.length - 1);
  const { previa, error: errorPrevia, cargando } = usePrevia(slug, d, { ejemplo: cual, catalogo: true });

  // Pantalla completa: la página de detrás no se mueve mientras se edita.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, []);

  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  const setTema = (k, v) => setD((p) => ({ ...p, tema: { ...p.tema, [k]: v } }));
  const setAjuste = (k, v) => setD((p) => ({ ...p, programa: { ...p.programa, [k]: v } }));

  async function salir() {
    if (cambiado && !(await confirmar({ titulo: "¿Salir sin guardar?", texto: "Los cambios de la tarjeta se pierden.", si: "Salir sin guardar", no: "Seguir editando", peligro: true }))) return;
    onCerrar();
  }

  async function guardar() {
    if (!(await confirmarTarjetas(d.tema.accent))) return;
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch(`/api/negocio?b=${slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpoDeGuardar(d)) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "No se pudo guardar");
      onGuardado(data);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setGuardando(false);
    }
  }

  const { disenos, ficha, paleta } = elegidoDe(d, previa);
  const ctx = { d, set, setTema, ficha, paleta, disenos, slug, kit: kitDe(slug), lista };

  return (
    <div style={capa} role="dialog" aria-modal="true" aria-label="Editar tarjeta">
      <style>{CSS + CSS_PROPIO}</style>
      <header style={barra}>
        <strong className="ed-titulo" style={{ flex: 1, minWidth: 0, fontSize: 16 }}>Editar tarjeta</strong>
        {cambiado && <button type="button" onClick={() => setD(deInicio)} style={chip}>Deshacer todo</button>}
        <button type="button" onClick={salir} style={botonSecundario}>Cancelar</button>
        <button type="button" onClick={confirma ? onConfirmarDiseno : guardar} disabled={(!listo && !confirma) || guardando} data-uso="Editor: Guardar" aria-busy={guardando || undefined} title={contactoMal || undefined}
          style={{ ...botonPrimario(d.tema.accent), opacity: listo || confirma ? 1 : 0.5, cursor: listo || confirma ? "pointer" : "default" }}>
          {guardando ? "Guardando…" : confirma ? "Confirmar diseño" : "Guardar"}
        </button>
      </header>
      {error && <div role="alert" style={{ background: C.malFondo, color: C.mal, padding: "8px 16px", fontSize: 14 }}>{error}</div>}

      <div className="ed2-cuerpo">
        <section className={`ed2-vista${entera ? " ed2-entera" : ""}`} aria-label="Así queda">
          <div style={{ width: "min(360px, 100%)", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
            <ElegirEjemplo nombres={nombres} valor={cual} onChange={(i) => { setEjemplo(i); apuntarUso("Editor: ejemplo"); }} />
            <CaraPrevia previa={previa} cargando={cargando} error={errorPrevia} nombre={d.nombre} qr={origin ? `${origin}/w/ejemplo-0000-0000-0000-000000000000` : null} codigo="ABC" ancho={360} />
            <BotonesBajoTarjeta {...losBotones} className="ed2-solo-ancho" />
          </div>
          <button type="button" className="ed2-ver" onClick={() => setEntera((v) => !v)} style={chip}>{entera ? "Encoger" : "Ver entera"}</button>
        </section>

        <section className="ed2-controles">
          <div className="ed2-solo-movil" style={{ margin: "-8px 0 14px" }}><BotonesBajoTarjeta {...losBotones} /></div>
          <div role="tablist" aria-label="Qué cambiar" className="ed2-pestanas" style={{ "--n": PESTANAS.length, "--i": PESTANAS.findIndex(([id]) => id === pestana) }}>
            {casilla === null && <span className="ed2-pildora" aria-hidden />}
            {PESTANAS.map(([id, nombre]) => (
              <button key={id} type="button" role="tab" aria-selected={pestana === id} style={{ lineHeight: 1.15 }} onClick={() => { setPestana(id); apuntarUso(`Editor: ${id}`); }}>{nombre}</button>
            ))}
          </div>
          <div key={pestana} className="ed2-panel" role="tabpanel">
            {pestana === "como" && (
              <>
                <div className="edp-frase" role="status" style={cajaSuave}>
                  <div style={{ fontSize: 12, fontWeight: 650, color: C.suave, marginBottom: 3 }}>Así lo lee tu cliente</div>
                  <div style={{ fontSize: 14, lineHeight: 1.45 }}>{tipo.frase(programa)}</div>
                </div>
                <FormularioAjustes ajustes={tipo.ajustes} config={d.programa} limpia={programa} onChange={setAjuste} accent={d.tema.accent} tema={conIconos(d.tema, lista)} />
              </>
            )}
            {pestana === "diseno" && <PanelDiseno {...ctx} guardadas={miniaturas} />}
            {pestana === "color" && <PanelColores {...ctx} />}
            {pestana === "marca" && <PanelMarca {...ctx} />}
            {casilla !== null && (
              <PanelBoton boton={casillas[casilla]} numero={casilla + 1} telefono={d.contacto.telefono}
                onChange={(b) => set("contacto", { ...d.contacto, botones: casillas.map((c, i) => (i === casilla ? b : c)) })} />
            )}
            {pestana === "mas" && (
              <Apartado titulo="La información de la tarjeta" texto="Lo que lee el cliente al tocar la (i) en el iPhone o al abrir los detalles en Android." sinRaya>
                <ComoFunciona propio={d.atras} frase={tipo.frase(programa)} onChange={(v) => set("atras", v)} />
                <Seccion cual="contacto" {...ctx} />
              </Apartado>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- marca y más
// El dibujo y el logo van por separado: la tarjeta lleva siempre el dibujo (lib/poster), y el
// logo subido va donde hace falta una imagen. En la cartilla de puntos eran uno u otro.
function PanelMarca(props) {
  const { d, set, setTema, kit, lista } = props, t = d.tema;
  return (
    <>
      <Nombre d={d} set={set} />
      <Apartado titulo="El dibujo de la tarjeta">
        <ElegirDibujo kit={kit} tema={{ ...conIconos(t, lista), texto: t.texto || "AB" }} valor={t.marca} onChange={(m) => setTema("marca", m)} ancho={44} />
        {t.marca === "texto" && (
          <>
            <label htmlFor="edp-letras" style={etiqueta}>Letras o números</label>
            <input id="edp-letras" value={t.texto || ""} onChange={(e) => setTema("texto", e.target.value.toUpperCase().slice(0, 4))} placeholder="68" title="Hasta cuatro, sin tildes" style={{ ...campo, letterSpacing: 2 }} maxLength={4} />
          </>
        )}
      </Apartado>
      <Apartado titulo="Logo"><PanelLogo {...props} soloImagen /></Apartado>
    </>
  );
}

/** «Cómo funciona»: la frase del tipo, que cambia sola con sus ajustes, o la que escriba la tienda. */
function ComoFunciona({ propio, frase, onChange }) {
  const texto = propio ?? frase;
  return (
    <>
      <label htmlFor="edp-atras" style={{ ...etiqueta, marginTop: 4 }}>Cómo funciona</label>
      <textarea id="edp-atras" value={texto} maxLength={200} rows={4} onChange={(e) => onChange(e.target.value)} style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 36 }}>
        {propio !== null
          ? <button type="button" onClick={() => onChange(null)} style={{ ...chip, minHeight: 32, padding: "4px 12px" }}>Volver a la nuestra</button>
          : <Info etiqueta="Cómo cambia">La escribimos nosotros y se pone al día sola cuando cambias cómo funciona. Si la escribes tú, se queda como la dejes.</Info>}
        <span style={{ ...ayuda, margin: 0 }}>{texto.length}/200</span>
      </div>
      {propio !== null && <p style={{ ...ayuda, color: C.ojoTexto }}>{propio.trim() ? "Con tu texto, revísalo si cambias cómo funciona: no se pone al día solo." : "Vacío, pondremos la nuestra."}</p>}
    </>
  );
}

// Los colores llevan su nombre en el rótulo de encima (con su ?): el que pone ColorSolo sobraría.
// El `!important` es porque `etiqueta` trae su `display` en el propio elemento.
//
// La frase, siempre a la vista mientras se cambian los ajustes: en el ordenador se queda pegada
// bajo las pestañas. En el móvil ya está arriba la tarjeta y no cabe otra cosa fija.
const CSS_PROPIO = `
.edp-frase { position: sticky; top: 40px; z-index: 2; margin-bottom: 16px; }
@media (max-width: 859px) { .edp-frase { position: static; } }
.ed2-sin-etiqueta > div > label { display: none !important; }
`;
