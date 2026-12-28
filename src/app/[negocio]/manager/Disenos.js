"use client";

import { useEffect, useState } from "react";
import CaraPoster from "@/app/CaraPoster";
import Info from "@/app/Info";
import { C, botonSecundario, etiqueta } from "@/app/ui";
import { plural } from "@/lib/tipos/contrato";
import { camposDelPoster } from "@/lib/apple/pase";
import { rutaDeVista } from "@/lib/poster/clasicas";
import { especialDe } from "@/lib/poster/especiales";
import { apuntarUso } from "../UsoPanel";
import { Apartado, ColorSolo, Paletas, Segmentos, ayuda, opcion, ponerPaleta } from "./EditorTarjeta";
import { cuerpoDeArte, usePrevia } from "./VistaPrograma";
import { pedirPrevia, pedirPrevias } from "./previas";
import { cuerpoDePrevia, limpio } from "./programa";

// ============================================================================
// ELEGIR EL DISEÑO A PANTALLA COMPLETA Y SUS COLORES
// ----------------------------------------------------------------------------
// Lo usan los dos editores: el de los tipos nuevos (EditorPrograma.js), que ya tiene la previa
// en la mano, y el de la cartilla de puntos (EditorTarjeta.js), que la pide aquí y solo con la
// pestaña abierta. No sabe de ningún diseño: la lista y las miniaturas las da el servidor.
// ============================================================================

/** El diseño y la paleta que se ven: los elegidos o, sin elegir, los de partida. */
export function elegidoDe(d, previa) {
  const disenos = previa?.disenos || [];
  const ficha = disenos.find((x) => x.id === d.poster?.diseno) || disenos.find((x) => x.id === previa?.diseno) || null;
  return { disenos, ficha, paleta: (ficha && d.poster?.diseno === ficha.id && d.poster.paleta) || ficha?.paleta || null };
}

// ------------------------------------------------------------- en la cartilla de puntos
function ConPrevia({ children, ...props }) {
  const { previa, error } = usePrevia(props.slug, props.d, { catalogo: true, dibujo: false });
  if (!previa && error) return <p role="status" style={{ ...ayuda, color: C.mal }}>{error}</p>;
  return children({ ...props, ...elegidoDe(props.d, previa) });
}
// Solo las especiales (lib/poster/especiales.js): los diseños de otros tipos también le valdrían a una
// cartilla, pero con todos delante no se elegía, se sufría. Uno de esos ya puesto sigue saliendo.
const lasDeCartilla = ({ disenos, ficha }) => disenos.filter((x) => x.propio || x.id === ficha?.id);
export const DisenosDeCartilla = (props) => <ConPrevia {...props}>{(p) => <PanelDiseno {...p} disenos={lasDeCartilla(p)} titulo="Ya dibujadas, con tu icono y tu premio" />}</ConPrevia>;
export const ColoresDeCartilla = (props) => <ConPrevia {...props}>{(p) => <ColoresDeEspecial {...p} />}</ConPrevia>;

/** Dos preguntas y no cinco: tu color, o los que trae el diseño. */
function ColoresDeEspecial({ d, set, setTema, ficha, paleta }) {
  if (!ficha) return <p style={ayuda}><span className="giro" /> Preparando los colores</p>;
  const deMarca = paleta === "marca";
  return (
    <>
      <Apartado titulo="Tu color" sinRaya>
        <Paletas t={d.tema} apagadas={!deMarca} alElegir={(p) => { ponerPaleta(setTema, p); set("poster", { diseno: ficha.id, paleta: "marca" }); }} />
        <div style={{ marginTop: 12 }}>
          <ColorSolo titulo="Otro color" valor={d.tema.cardBg} onChange={(v) => { setTema("cardBg", v); set("poster", { diseno: ficha.id, paleta: "marca" }); }} />
        </div>
      </Apartado>
      <Apartado titulo={`Los de ${ficha.nombre}`}>
        <MuestrasDePaleta paletas={ficha.paletas.filter((x) => x.id !== "marca")} paleta={paleta} alElegir={(id) => set("poster", { diseno: ficha.id, paleta: id })} />
      </Apartado>
    </>
  );
}

// ------------------------------------------------------------- diseño
// Lo que se guarda al tocarlo es justo lo que enseña su miniatura. Con los colores de la
// tienda puestos, se siguen llevando; si no, los de partida de cada diseño.
const posterAl = (x, ficha, paleta) => ({ diseno: x.id, paleta: x.id === ficha?.id ? paleta : paleta === "marca" ? "marca" : x.paleta });

/**
 * Las miniaturas que hay que pedir. Con el cliente de la vista previa, cada una es LA MISMA petición que hará la
 * tarjeta al elegirla: cambia en el acto. Y mientras no se ha tocado nada (`guardada`: la tienda como está en la
 * base), salen de la CDN en vez de dibujarse cada vez que se abre el editor.
 */
function pedidosDe({ d, slug, cliente = null, guardada = null, ficha, paleta }, lista) {
  const sinPoster = (n) => JSON.stringify(cuerpoDePrevia(slug, limpio({ ...n, poster: null })));
  const igual = Boolean(cliente && guardada) && sinPoster(d) === sinPoster(guardada);
  return lista.map((x) => {
    const poster = posterAl(x, ficha, paleta), t = limpio({ ...d, poster });
    return {
      id: x.id, cuerpo: cliente ? cuerpoDeArte(t, cliente) : cuerpoDePrevia(slug, t),
      ...(igual && especialDe(x.id) ? { ruta: rutaDeVista(cliente, guardada, poster), campos: camposDelPoster(cliente, { ...guardada, poster }) } : {}),
    };
  });
}

/** Va pidiendo la galería de una cartilla antes de que se abra su pestaña: al llegar, ya está. */
export async function adelantarDisenos({ slug, guardada, cliente }) {
  try {
    const previa = await pedirPrevia(cuerpoDePrevia(slug, limpio(guardada), { catalogo: true, dibujo: false })), elegido = elegidoDe(guardada, previa);
    await pedirPrevias(pedidosDe({ d: guardada, slug, cliente, guardada, ...elegido }, lasDeCartilla(elegido)), () => {}, new AbortController().signal);
  } catch { /* se pedirán al abrirla */ }
}

/**
 * La galería: cada diseño dibujado con SU tarjeta, en el servidor y de cuatro en cuatro, quedándose
 * con la miniatura de antes mientras llega la nueva.
 *
 * A la vista, los pensados para su tipo. Los demás también le valen, pero son más de quince: van
 * tras su botón, y hasta entonces ni se dibujan.
 */
export function PanelDiseno({ d, set, ficha, paleta, disenos, slug, guardadas, cliente = null, inicial = null, titulo: tituloPropios = "Pensados para esta tarjeta" }) {
  const [, repintar] = useState(0);
  const [todos, setTodos] = useState(false);
  useEffect(() => { if (ficha?.propio === false) setTodos(true); }, [ficha]); // con uno de los demás puesto, abiertos
  const propios = disenos.filter((x) => x.propio), otros = disenos.filter((x) => !x.propio);
  const aLaVista = todos || !propios.length ? disenos : propios;
  const pedidos = pedidosDe({ d, slug, cliente, guardada: inicial, ficha, paleta }, aLaVista).map((p) => ({ ...p, clave: JSON.stringify(p.cuerpo) }));
  const clave = pedidos.map((p) => p.clave).join("\n");

  useEffect(() => {
    const corte = new AbortController();
    const faltan = pedidos.filter((p) => guardadas.current[p.id]?.clave !== p.clave);
    // Una que no se dibuja no para la galería: se queda su nombre, que se puede elegir igual.
    pedirPrevias(faltan, (id, { imagen, campos, paleta: colores }) => {
      const p = faltan.find((x) => x.id === id);
      guardadas.current[id] = { clave: p.clave, imagen, campos: campos || p.campos, colores };
      repintar((n) => n + 1);
    }, corte.signal);
    return () => corte.abort();
    // `clave` lleva todo lo que se dibuja: lo demás no pide miniaturas nuevas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (!disenos.length) return <p style={ayuda}><span className="giro" /> Preparando los diseños</p>;
  const grupos = [[tituloPropios, propios], ["También le quedan bien", aLaVista === disenos ? otros : []]].filter(([, g]) => g.length);
  const galeria = grupos.map(([titulo, grupo], i) => (
    <Apartado key={titulo} titulo={titulo} sinRaya={i === 0}>
      <div role="radiogroup" aria-label={titulo} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(130px, 100%), 1fr))", gap: 10 }}>
        {grupo.map((x) => {
          const m = guardadas.current[x.id], elegido = x.id === ficha?.id;
          return (
            <button key={x.id} type="button" role="radio" aria-checked={elegido} aria-label={`${x.nombre}. ${x.idea}`} title={x.idea}
              onClick={() => { if (!elegido) set("poster", posterAl(x, ficha, paleta)); apuntarUso(`Editor: diseño ${x.id}`); }} style={{ ...opcion(elegido), padding: 8, gap: 8 }}>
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
function MuestrasDePaleta({ paletas, paleta, alElegir }) {
  return (
    <div role="radiogroup" aria-label="Colores del diseño" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(104px, 100%), 1fr))", gap: 8 }}>
      {paletas.map(({ id, nombre, colores: c }) => (
        <button key={id} type="button" role="radio" aria-checked={id === paleta} onClick={() => { if (id !== paleta) alElegir(id); }} style={{ ...opcion(id === paleta), padding: 8 }}>
          <span aria-hidden style={{ width: "100%", height: 44, borderRadius: 8, background: `linear-gradient(135deg, ${c.fondo}, ${c.fondo2})`, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, border: `1px solid ${C.borde}`, boxSizing: "border-box" }}>
            {[c.acento, c.acento2, c.tinta].map((x, i) => <span key={i} style={{ width: 13, height: 13, borderRadius: "50%", background: x }} />)}
          </span>
          <span style={{ fontSize: 12.5, lineHeight: 1.25, fontWeight: id === paleta ? 650 : 500, color: C.texto }}>{nombre}</span>
        </button>
      ))}
    </div>
  );
}

export function PanelColores({ d, set, setTema, ficha, paleta }) {
  const t = d.tema;
  if (!ficha) return <p style={ayuda}><span className="giro" /> Preparando los colores</p>;
  const deMarca = paleta === "marca", aparte = Boolean(t.detalle);
  return (
    <>
      <Apartado titulo="Colores de la tarjeta" sinRaya>
        <MuestrasDePaleta paletas={ficha.paletas} paleta={paleta} alElegir={(id) => set("poster", { diseno: ficha.id, paleta: id })} />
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
