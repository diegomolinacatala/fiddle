"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import CaraPoster from "@/app/CaraPoster";
import { confirmar } from "@/app/Dialogo";
import Info from "@/app/Info";
import { C, botonPrimario, botonSecundario, campo, etiqueta } from "@/app/ui";
import { kitDe } from "@/lib/kits";
import { normalizarContacto } from "@/lib/contacto";
import { plural } from "@/lib/tipos/contrato";
import { tipoDe } from "@/lib/tipos/motor";
import { apuntarUso } from "../UsoPanel";
import { confirmarTarjetas } from "./confirmarTarjetas";
import {
  Apartado, ColorSolo, ElegirDibujo, LoDeLaTienda, Nombre, PanelLogo, Seccion, Segmentos,
  CSS, ayuda, barra, cajaSuave, capa, chip, conIconos, contactoEditable, opcion,
} from "./EditorTarjeta";
import FormularioAjustes from "./FormularioAjustes";
import { CaraPrevia, ElegirEjemplo, nombresDeEjemplos, pedirPrevia, usePrevia } from "./VistaPrograma";
import { atrasPropio, cuerpoDeGuardar, cuerpoDePrevia, huella, limpio } from "./programa";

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
//   Más            el «Cómo funciona» si lo quiere con sus palabras, y el contacto
//
// Tampoco sabe qué tipos existen: todo sale del tipo de la tienda (lib/tipos/motor.js). El
// tipo no se cambia aquí, solo en /admin: lo que llevan los clientes dejaría de verse.
// ============================================================================

const PESTANAS = [["como", "Cómo funciona"], ["diseno", "Diseño"], ["color", "Color"], ["marca", "Marca"], ["mas", "Más"]];
const ESPERA_LIMITE = 6000; // el servidor deja 120 dibujos al minuto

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
  const contactoMal = normalizarContacto(d.contacto).error || null;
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

  // El diseño y la paleta que se ven: los elegidos o, sin elegir, los de partida del tipo.
  const disenos = previa?.disenos || [];
  const ficha = disenos.find((x) => x.id === d.poster?.diseno) || disenos.find((x) => x.id === previa?.diseno) || null;
  const paleta = (ficha && d.poster?.diseno === ficha.id && d.poster.paleta) || ficha?.paleta || null;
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
          </div>
          <button type="button" className="ed2-ver" onClick={() => setEntera((v) => !v)} style={chip}>{entera ? "Encoger" : "Ver entera"}</button>
        </section>

        <section className="ed2-controles">
          <div role="tablist" aria-label="Qué cambiar" className="ed2-pestanas" style={{ "--n": PESTANAS.length, "--i": PESTANAS.findIndex(([id]) => id === pestana) }}>
            <span className="ed2-pildora" aria-hidden />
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

// ------------------------------------------------------------- diseño
/**
 * La galería: cada diseño dibujado con SU tarjeta. De uno en uno (son dibujos de verdad, en el
 * servidor) y quedándose con la miniatura de antes mientras llega la nueva.
 *
 * A la vista, los pensados para su tipo. Los demás también le valen, pero son más de quince: van
 * tras su botón, y hasta entonces ni se dibujan.
 */
function PanelDiseno({ d, set, ficha, paleta, disenos, slug, guardadas }) {
  const [, repintar] = useState(0);
  const [todos, setTodos] = useState(false);
  useEffect(() => { if (ficha?.propio === false) setTodos(true); }, [ficha]); // con uno de los demás puesto, abiertos
  const deMarca = paleta === "marca";
  const propios = disenos.filter((x) => x.propio), otros = disenos.filter((x) => !x.propio);
  const aLaVista = todos || !propios.length ? disenos : propios;
  // Lo que se guarda al tocarlo es justo lo que enseña su miniatura. Con los colores de la
  // tienda puestos, se siguen llevando; si no, los de partida de cada diseño.
  const posterDe = (x) => ({ diseno: x.id, paleta: x.id === ficha?.id ? paleta : deMarca ? "marca" : x.paleta });
  const pedidos = aLaVista.map((x) => ({ id: x.id, cuerpo: JSON.stringify(cuerpoDePrevia(slug, limpio({ ...d, poster: posterDe(x) }))) }));
  const clave = pedidos.map((p) => p.cuerpo).join("\n");

  useEffect(() => {
    const corte = new AbortController();
    (async () => {
      for (const { id, cuerpo } of pedidos) {
        for (let intento = 0; intento < 3 && !corte.signal.aborted && guardadas.current[id]?.cuerpo !== cuerpo; intento++) {
          try {
            const { imagen, campos, paleta: colores } = await pedirPrevia(JSON.parse(cuerpo), corte.signal);
            guardadas.current[id] = { cuerpo, imagen, campos, colores };
            repintar((n) => n + 1);
          } catch (e) {
            if (corte.signal.aborted) return;
            // Una que no se dibuja no para la galería: a la segunda se queda su nombre, que se puede elegir igual.
            if (e.estado === 429) await new Promise((ok) => setTimeout(ok, ESPERA_LIMITE));
            else if (intento) break;
          }
        }
        if (corte.signal.aborted) return;
      }
    })();
    return () => corte.abort();
    // `clave` lleva todo lo que se dibuja: lo demás no pide miniaturas nuevas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (!disenos.length) return <p style={ayuda}><span className="giro" /> Preparando los diseños</p>;
  const grupos = [["Pensados para esta tarjeta", propios], ["También le quedan bien", aLaVista === disenos ? otros : []]].filter(([, g]) => g.length);
  const galeria = grupos.map(([titulo, grupo], i) => (
    <Apartado key={titulo} titulo={titulo} sinRaya={i === 0}>
      <div role="radiogroup" aria-label={titulo} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(130px, 100%), 1fr))", gap: 10 }}>
        {grupo.map((x) => {
          const m = guardadas.current[x.id], elegido = x.id === ficha?.id;
          return (
            <button key={x.id} type="button" role="radio" aria-checked={elegido} aria-label={`${x.nombre}. ${x.idea}`} title={x.idea}
              onClick={() => { if (!elegido) set("poster", posterDe(x)); apuntarUso(`Editor: diseño ${x.id}`); }} style={{ ...opcion(elegido), padding: 8, gap: 8 }}>
              <span aria-hidden style={{ display: "block", width: "100%" }}>
                <CaraPoster src={m?.imagen} campos={m?.campos} paleta={m?.colores || x.paletas[0]?.colores} ancho={170} estilo={{ borderRadius: 9, boxShadow: "0 4px 12px rgba(0,0,0,.18)" }} />
              </span>
              <span style={{ fontSize: 13, fontWeight: elegido ? 650 : 500, color: C.texto }}>{x.nombre}</span>
            </button>
          );
        })}
      </div>
    </Apartado>
  ));
  return (
    <>
      {galeria}
      {aLaVista !== disenos && otros.length > 0 && (
        <button type="button" onClick={() => { setTodos(true); apuntarUso("Editor: más diseños"); }} style={{ ...botonSecundario, width: "100%", marginTop: 16 }}>Ver {plural(otros.length, "diseño", "diseños")} más</button>
      )}
    </>
  );
}

// ------------------------------------------------------------- color
function PanelColores({ d, set, setTema, ficha, paleta }) {
  const t = d.tema;
  if (!ficha) return <p style={ayuda}><span className="giro" /> Preparando los colores</p>;
  const deMarca = paleta === "marca", aparte = Boolean(t.detalle);
  return (
    <>
      <Apartado titulo="Colores de la tarjeta" sinRaya>
        <div role="radiogroup" aria-label="Colores de la tarjeta" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(104px, 100%), 1fr))", gap: 8 }}>
          {ficha.paletas.map(({ id, nombre, colores: c }) => (
            <button key={id} type="button" role="radio" aria-checked={id === paleta} onClick={() => { if (id !== paleta) set("poster", { diseno: ficha.id, paleta: id }); }} style={{ ...opcion(id === paleta), padding: 8 }}>
              <span aria-hidden style={{ width: "100%", height: 44, borderRadius: 8, background: `linear-gradient(135deg, ${c.fondo}, ${c.fondo2})`, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, border: `1px solid ${C.borde}`, boxSizing: "border-box" }}>
                {[c.acento, c.acento2, c.tinta].map((x, i) => <span key={i} style={{ width: 13, height: 13, borderRadius: "50%", background: x }} />)}
              </span>
              <span style={{ fontSize: 12.5, lineHeight: 1.25, fontWeight: id === paleta ? 650 : 500, color: C.texto }}>{nombre}</span>
            </button>
          ))}
        </div>
        {deMarca && (
          <>
            <label style={{ ...etiqueta, display: "flex", alignItems: "center", gap: 8 }}>
              Fondo
              <Info etiqueta="Cuándo se usa">Tiene que ir con el diseño: muy oscuro en los oscuros y claro en los claros. Si no, el fondo sale del color de la tienda, para que se lea.</Info>
            </label>
            <ColorSolo titulo="Fondo de la tarjeta" valor={t.cardBg} onChange={(v) => setTema("cardBg", v)} />
            <label style={etiqueta}>Lo que destaca</label>
            <Segmentos valor={aparte ? "otro" : "tienda"} opciones={[["tienda", "El color de la tienda"], ["otro", "Otro"]]} onChange={(v) => setTema("detalle", v === "otro" ? t.detalle || t.accent : null)} />
            {aparte && <ColorSolo titulo="Color de lo que destaca" valor={t.detalle} onChange={(v) => setTema("detalle", v)} />}
          </>
        )}
      </Apartado>
      <Apartado titulo="Color de la tienda" texto="El de los botones de la caja y de tus pantallas. En la tarjeta, solo si eliges «Los de tu tienda».">
        <ColorSolo titulo="Color de la tienda" valor={t.accent} onChange={(v) => setTema("accent", v)} />
      </Apartado>
    </>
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
