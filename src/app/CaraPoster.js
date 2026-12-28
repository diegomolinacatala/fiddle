"use client";

import { useEffect, useRef, useState } from "react";
import QrImagen from "@/app/QrImagen";
import { ANCHO, ALTO, ALTO_CABECERA, CAMPOS, CENTRO, VISIBLE, QR, PANEL } from "@/lib/poster/medidas";

// ============================================================================
// LA CARA DE UNA TARJETA A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// El arte lo dibuja el servidor (/api/poster/…: lleva las letras dibujadas, 600 KB que
// no tienen que bajar al móvil) y encima va lo que pone Wallet: el campo de la cabecera,
// el QR y el panel esmerilado con los campos. Las mismas medidas que `simular.js`, que
// son las de un iPhone de verdad (medidas.js). La usan la tarjeta web, la página de la
// tienda y la vista previa del dueño.
//
// `src`      la imagen del arte (una dirección o un data URI)
// `encima`   si el arte viene sin el icono ni el nombre de la tienda, la imagen con ellos (la galería del admin)
// `campos`   los del pase: { cabecera, principales:[1 o 2], pie } (camposDePrograma, lo que
//            devuelve /api/poster/previa) o, tal cual, lo que da camposDelPoster()
// `paleta`   { fondo, tinta, suave }: los colores con los que se dibujó el arte
// `qr`       el texto del QR, o una imagen ya hecha (data:). Sin él, no sale la caja.
// `codigo`   el de 3 letras, dentro de la caja del QR (sin QR, no sale)
// `nombre`   la tienda, para quien no ve la imagen (dibujada ya va en el arte)
// `ancho`    lo más ancha que puede ser, en px. Todo lo de dentro encoge con ella.
// ============================================================================

const W = VISIBLE.x1 - VISIBLE.x0;
/** Ancho de una letra de la monoespaciada del sistema, en partes de su tamaño. */
const LETRA = 0.605;
const FUENTE = 'ui-monospace, SFMono-Regular, Menlo, "Roboto Mono", "Droid Sans Mono", Consolas, monospace';

// `--pt`: un punto del pase, sacado del ancho de la tarjeta (como en CaraDelPase).
const pt = (n) => `calc(${Math.round(n * 100) / 100} * var(--pt, 1px))`;
const x = (v) => pt(v - VISIBLE.x0);

export default function CaraPoster({ src, encima = null, campos, paleta, qr = null, codigo = null, nombre = "", ancho = 340, estilo = null }) {
  const c = { fondo: "#15171c", tinta: "#ffffff", suave: "#b9bec8", ...(paleta || {}) };
  const { cabecera, principales = [], pie } = campos?.headerFields
    ? { cabecera: campos.headerFields[0], principales: campos.primaryFields, pie: campos.footerFields[0] }
    : campos || {};
  const [uno, dos] = principales;
  const [pintada, setPintada] = useState(null); // el <img> del arte que se está viendo

  return (
    <article className="cara-pase" aria-label={nombre ? `Tarjeta de ${nombre}` : "Tarjeta"}
      style={{ ...tarjeta, width: `min(${ancho}px, 100%)`, "--pt": `calc(100cqw / ${W})`, background: c.fondo, color: c.tinta, ...estilo }}>
      <Arte src={src} alPintar={setPintada} />
      {encima && <Arte src={encima} sitio={arteCabecera} />}
      <Panel arte={pintada} />
      <style href="cara-poster" precedence="medium">{css}</style>

      <Campo f={cabecera} donde={CAMPOS.cabecera} aLaDerecha cabe={108} colores={c} />
      {qr && (
        <div style={cajaQr}>
          {String(qr).startsWith("data:")
            ? <img src={qr} alt="Código QR" style={sitioQr(0)} />
            : <QrImagen texto={qr} lado={220} style={sitioQr(BORDE_QR)} />}
          {codigo && <div style={{ ...renglon, ...codigoQr }} aria-label={`Código ${String(codigo).split("").join(" ")}`}>{codigo}</div>}
        </div>
      )}
      <Campo f={uno} donde={CAMPOS.principal} cabe={dos ? 150 : LARGO} colores={c} />
      <Campo f={dos} donde={CAMPOS.principal} aLaDerecha cabe={126} colores={c} />
      {/* El pie no encoge tanto: un mensaje largo se corta, como en Wallet (entero, debajo o en la ⓘ). */}
      {pie && <div style={{ ...letra, left: x(CAMPOS.izquierda), width: pt(LARGO), top: pt(CAMPOS.pie.valor - BASE * CAMPOS.pie.tam), fontSize: tamQueCabe(pie.value, CAMPOS.pie.tam, LARGO, PIE_MIN) }}>{pie.value}</div>}
    </article>
  );
}

/** De margen a margen. */
const LARGO = CAMPOS.derecha - CAMPOS.izquierda;
/** De lo alto de un renglón a su línea base, en partes del tamaño de la letra (con `renglon`). */
const BASE = 0.94;

/** El tamaño con el que un texto de una línea cabe en `cabe` puntos. */
const PIE_MIN = 10;
/** Cuántas letras del pie se leen enteras: lo que pase de aquí hay que enseñarlo en otro sitio. */
export const LETRAS_DEL_PIE = Math.floor(LARGO / (PIE_MIN * LETRA));

const tamQueCabe = (texto, max, cabe, min = 7) => pt(Math.max(min, Math.min(max, cabe / (Math.max(1, String(texto ?? "").length) * LETRA))));

/** Un campo de Wallet: la etiqueta y, debajo, el valor. `donde`: sus líneas base (CAMPOS). */
function Campo({ f, donde, aLaDerecha = false, cabe, colores }) {
  if (!f || f.value == null || f.value === "") return null;
  const { etiqueta, valor, tam } = donde, alto = pt(tam * 1.15);
  const lado = { width: pt(cabe), ...(aLaDerecha ? { right: pt(VISIBLE.x1 - CAMPOS.derecha), textAlign: "right" } : { left: x(CAMPOS.izquierda), textAlign: "left" }) };
  return (
    <>
      <div style={{ ...letra, ...lado, top: pt(etiqueta - BASE * 9.5), fontSize: tamQueCabe(f.label, 9.5, cabe), color: colores.suave }}>{f.label}</div>
      <div style={{ ...letra, ...lado, top: pt(valor - BASE * tam), fontSize: tamQueCabe(f.value, tam, cabe), height: alto, lineHeight: alto }}>{f.value}</div>
    </>
  );
}

/**
 * El dibujo. Cuando cambia (le acaban de sumar), el de antes se queda debajo hasta que
 * llega el nuevo: si no, la tarjeta parpadeaba en blanco delante del cliente.
 */
function Arte({ src, sitio = arte, alPintar = null }) {
  const [visto, setVisto] = useState(null);
  const [falla, setFalla] = useState(null);
  const ver = (img) => { setVisto(src); alPintar?.(img); };
  return (
    <>
      {visto && visto !== src && <img src={visto} alt="" aria-hidden style={sitio} />}
      {src && falla !== src && (
        // ref: la primera suele estar cargada antes de que React llegue, y su onLoad ya pasó.
        <img key={src} src={src} alt="" decoding="async" ref={(el) => { if (el?.complete && el.naturalWidth && visto !== src) ver(el); }}
          onLoad={(e) => ver(e.currentTarget)} onError={() => setFalla(src)}
          className={visto && visto !== src ? "poster-llega" : undefined} style={sitio} />
      )}
    </>
  );
}

/**
 * El panel esmerilado de abajo. Con `backdrop-filter`, el navegador desenfoca lo de detrás OTRA VEZ en cada
 * fotograma: con una tarjeta no se nota, con las cuarenta de /admin → Tarjetas el portátil de Diego iba a
 * tirones (28-12-2026). Como lo de detrás no se mueve, se pinta UNA vez en un lienzo con el mismo
 * desenfoque y se quita el filtro. Donde el lienzo no sabe desenfocar (Safari), se queda el de siempre.
 */
function Panel({ arte: img }) {
  const lienzo = useRef(null);
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    const caja = lienzo.current?.parentElement;
    if (!img || !caja || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setQuieto(esmerilar(lienzo.current, img, caja.clientWidth, caja.clientHeight)));
    ro.observe(caja);
    return () => ro.disconnect();
  }, [img]);
  return <div style={quieto ? { ...panel, ...sinFiltro } : panel}><canvas ref={lienzo} aria-hidden style={{ ...lienzoPanel, opacity: quieto ? 1 : 0 }} /></div>;
}

const DESENFOQUE = 10, BRILLO = 0.94;
/** El trozo del arte que cae bajo el panel, desenfocado, a un píxel por punto: más no se ve. */
function esmerilar(c, img, w, h) {
  const ctx = w && h ? c.getContext("2d", { willReadFrequently: true }) : null; // en memoria, sin gastar gráfica
  if (!ctx || !("filter" in ctx) || !img.naturalWidth) return false;
  c.width = w; c.height = h;
  const e = img.naturalWidth / ANCHO, trozo = [VISIBLE.x0 * e, PANEL.y0 * (img.naturalHeight / ALTO), W * e, (PANEL.y1 - PANEL.y0) * (img.naturalHeight / ALTO)];
  // Por los bordes el navegador sigue con la imagen en espejo: igual aquí, o saldrían oscuros.
  const hoja = document.createElement("canvas"), m = DESENFOQUE * 3;
  hoja.width = w + 2 * m; hoja.height = h + 2 * m;
  const p = hoja.getContext("2d", { willReadFrequently: true });
  try {
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      p.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, m + (i > 0 ? 2 * w : 0), m + (j > 0 ? 2 * h : 0));
      p.drawImage(img, ...trozo, 0, 0, w, h);
    }
    ctx.filter = `blur(${DESENFOQUE}px) brightness(${BRILLO})`;
    ctx.drawImage(hoja, -m, -m);
    return true;
  } catch { return false; }
}

const css = `
.poster-llega{opacity:0}
.cara-pase img{-webkit-user-drag:none}
`;

const tarjeta = {
  containerType: "inline-size",
  position: "relative",
  aspectRatio: `${W} / ${ALTO}`,
  margin: "0 auto",
  borderRadius: 16,
  overflow: "hidden",
  isolation: "isolate",
  textAlign: "left",
  fontFamily: FUENTE,
  boxShadow: "0 22px 44px -18px rgba(0,0,0,.5), 0 4px 14px rgba(0,0,0,.12), inset 0 0 0 1px rgba(255,255,255,.06)",
};

// Wallet le recorta los lados al arte (medidas.js): se pinta más ancho que la tarjeta.
const arte = { position: "absolute", top: 0, left: `${(-VISIBLE.x0 / W) * 100}%`, width: `${(ANCHO / W) * 100}%`, height: "100%", maxWidth: "none", display: "block" };

const arteCabecera = { ...arte, height: `${(ALTO_CABECERA / ALTO) * 100}%` };

const panel = {
  position: "absolute", left: 0, right: 0, bottom: 0, top: `${(PANEL.y0 / ALTO) * 100}%`,
  backdropFilter: `blur(${DESENFOQUE}px) brightness(${BRILLO})`, WebkitBackdropFilter: `blur(${DESENFOQUE}px) brightness(${BRILLO})`,
  borderTop: "0.7px solid rgba(255,255,255,.22)",
};
const sinFiltro = { backdropFilter: "none", WebkitBackdropFilter: "none" };
const lienzoPanel = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" };

const cajaQr = {
  position: "absolute", left: x(QR.x0), top: pt(QR.y0), width: pt(QR.x1 - QR.x0), height: pt(QR.y1 - QR.y0),
  borderRadius: pt(4), background: "#fff", color: "#000",
};
// El QR que hace QrImagen trae un borde blanco de un cuadradito: se pinta algo más grande para que el
// dibujo mida lo que en el iPhone. La imagen ya hecha (primeros pasos) no lo trae.
const BORDE_QR = 3.6;
const sitioQr = (borde) => ({ position: "absolute", left: pt(CENTRO - QR.lado / 2 - QR.x0 - borde), top: pt(QR.arriba - QR.y0 - borde), width: pt(QR.lado + borde * 2), height: pt(QR.lado + borde * 2) });
const codigoQr = { position: "absolute", left: 0, right: 0, top: pt(QR.codigo - QR.y0 - BASE * 12), textAlign: "center", fontSize: pt(12), fontFamily: "-apple-system, system-ui, sans-serif" };

const renglon = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.15 };
const letra = { ...renglon, position: "absolute" };
