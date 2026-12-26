"use client";

import { useEffect, useState } from "react";
import CaraPoster from "@/app/CaraPoster";
import Info from "@/app/Info";
import { C, botonSecundario, etiqueta } from "@/app/ui";
import { plural } from "@/lib/tipos/contrato";
import { apuntarUso } from "../UsoPanel";
import { Apartado, ColorSolo, Segmentos, ayuda, opcion } from "./EditorTarjeta";
import { pedirPrevia, usePrevia } from "./VistaPrograma";
import { cuerpoDePrevia, limpio } from "./programa";

// ============================================================================
// ELEGIR EL DISEÑO A PANTALLA COMPLETA Y SUS COLORES
// ----------------------------------------------------------------------------
// Lo usan los dos editores: el de los tipos nuevos (EditorPrograma.js), que ya tiene la previa
// en la mano, y el de la cartilla de puntos (EditorTarjeta.js), que la pide aquí y solo con la
// pestaña abierta. No sabe de ningún diseño: la lista y las miniaturas las da el servidor.
// ============================================================================

const ESPERA_LIMITE = 6000; // el servidor deja 120 dibujos al minuto

/** El diseño y la paleta que se ven: los elegidos o, sin elegir, los de partida. */
export function elegidoDe(d, previa) {
  const disenos = previa?.disenos || [];
  const ficha = disenos.find((x) => x.id === d.poster?.diseno) || disenos.find((x) => x.id === previa?.diseno) || null;
  return { disenos, ficha, paleta: (ficha && d.poster?.diseno === ficha.id && d.poster.paleta) || ficha?.paleta || null };
}

// ------------------------------------------------------------- en la cartilla de puntos
function ConPrevia({ children, ...props }) {
  const { previa, error } = usePrevia(props.slug, props.d, { catalogo: true });
  if (!previa && error) return <p role="status" style={{ ...ayuda, color: C.mal }}>{error}</p>;
  return children({ ...props, ...elegidoDe(props.d, previa) });
}
export const DisenosDeCartilla = (props) => <ConPrevia {...props}>{(p) => <PanelDiseno {...p} />}</ConPrevia>;
export const ColoresDeCartilla = (props) => <ConPrevia {...props}>{(p) => <PanelColores {...p} />}</ConPrevia>;

// ------------------------------------------------------------- diseño
/**
 * La galería: cada diseño dibujado con SU tarjeta. De uno en uno (son dibujos de verdad, en el
 * servidor) y quedándose con la miniatura de antes mientras llega la nueva.
 *
 * A la vista, los pensados para su tipo. Los demás también le valen, pero son más de quince: van
 * tras su botón, y hasta entonces ni se dibujan.
 */
export function PanelDiseno({ d, set, ficha, paleta, disenos, slug, guardadas }) {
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
export function PanelColores({ d, set, setTema, ficha, paleta }) {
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
