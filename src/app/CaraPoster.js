"use client";

import { useState } from "react";
import QrImagen from "@/app/QrImagen";
import { ANCHO, ALTO, VISIBLE, QR, PANEL } from "@/lib/poster/medidas";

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
// `campos`   los del pase: { cabecera, principales:[1 o 2], pie } (camposDePrograma, lo que
//            devuelve /api/poster/previa) o, tal cual, lo que da camposDelPoster()
// `paleta`   { fondo, tinta, suave }: los colores con los que se dibujó el arte
// `qr`       el texto del QR, o una imagen ya hecha (data:). Sin él, no sale la caja.
// `codigo`   el de 3 letras, debajo del QR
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

export default function CaraPoster({ src, campos, paleta, qr = null, codigo = null, nombre = "", ancho = 340, estilo = null }) {
  const c = { fondo: "#15171c", tinta: "#ffffff", suave: "#b9bec8", ...(paleta || {}) };
  const { cabecera, principales = [], pie } = campos?.headerFields
    ? { cabecera: campos.headerFields[0], principales: campos.primaryFields, pie: campos.footerFields[0] }
    : campos || {};
  const [uno, dos] = principales;

  return (
    <article className="cara-pase" aria-label={nombre ? `Tarjeta de ${nombre}` : "Tarjeta"}
      style={{ ...tarjeta, width: `min(${ancho}px, 100%)`, "--pt": `calc(100cqw / ${W})`, background: c.fondo, color: c.tinta, ...estilo }}>
      <Arte src={src} />
      <div style={panel} />

      <Campo f={cabecera} derecha={322} linea={19} tam={15} cabe={108} colores={c} />
      {qr && (
        <div style={cajaQr}>
          {String(qr).startsWith("data:")
            ? <img src={qr} alt="Código QR" style={lleno} />
            : <QrImagen texto={qr} lado={220} style={lleno} />}
        </div>
      )}
      {codigo && <div style={{ ...letra, left: 0, right: 0, top: pt(354), textAlign: "center", fontSize: pt(8.5) }} aria-label={`Código ${String(codigo).split("").join(" ")}`}>{codigo}</div>}
      <Campo f={uno} izquierda={36} linea={377} tam={16} cabe={dos ? 150 : 286} colores={c} />
      <Campo f={dos} derecha={322} linea={377} tam={16} cabe={126} colores={c} />
      {/* El pie no encoge tanto: un mensaje largo se corta, como en Wallet (entero, debajo o en la ⓘ). */}
      {pie && <div style={{ ...letra, left: x(36), width: pt(286), top: pt(421.5), fontSize: tamQueCabe(pie.value, 11.5, 286, PIE_MIN) }}>{pie.value}</div>}
    </article>
  );
}

/** El tamaño con el que un texto de una línea cabe en `cabe` puntos. */
const PIE_MIN = 10;
/** Cuántas letras del pie se leen enteras: lo que pase de aquí hay que enseñarlo en otro sitio. */
export const LETRAS_DEL_PIE = Math.floor(286 / (PIE_MIN * LETRA));

const tamQueCabe = (texto, max, cabe, min = 7) => pt(Math.max(min, Math.min(max, cabe / (Math.max(1, String(texto ?? "").length) * LETRA))));

/** Un campo de Wallet: la etiqueta y, debajo, el valor. `linea`: dónde se apoya la etiqueta. */
function Campo({ f, izquierda = null, derecha = null, linea, tam, cabe, colores }) {
  if (!f || f.value == null || f.value === "") return null;
  const lado = derecha == null ? { left: x(izquierda), textAlign: "left" } : { right: pt(VISIBLE.x1 - derecha), textAlign: "right" };
  return (
    <div style={{ position: "absolute", width: pt(cabe), top: pt(linea - 8.5), ...lado }}>
      <div style={{ ...renglon, fontSize: tamQueCabe(f.label, 9.5, cabe), color: colores.suave }}>{f.label}</div>
      <div style={{ ...renglon, fontSize: tamQueCabe(f.value, tam, cabe), height: pt(tam * 1.15), lineHeight: pt(tam * 1.15), marginTop: pt(1.5) }}>{f.value}</div>
    </div>
  );
}

/**
 * El dibujo. Cuando cambia (le acaban de sumar), el de antes se queda debajo hasta que
 * llega el nuevo: si no, la tarjeta parpadeaba en blanco delante del cliente.
 */
function Arte({ src }) {
  const [visto, setVisto] = useState(null);
  const [falla, setFalla] = useState(null);
  return (
    <>
      {visto && visto !== src && <img src={visto} alt="" aria-hidden style={arte} />}
      {src && falla !== src && (
        // ref: la primera suele estar cargada antes de que React llegue, y su onLoad ya pasó.
        <img key={src} src={src} alt="" decoding="async" ref={(el) => { if (el?.complete && el.naturalWidth) setVisto(src); }}
          onLoad={() => setVisto(src)} onError={() => setFalla(src)}
          className={visto && visto !== src ? "poster-llega" : undefined} style={arte} />
      )}
      <style>{css}</style>
    </>
  );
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

const panel = {
  position: "absolute", left: 0, right: 0, bottom: 0, top: `${(PANEL.y0 / ALTO) * 100}%`,
  backdropFilter: "blur(10px) brightness(.94)", WebkitBackdropFilter: "blur(10px) brightness(.94)",
  borderTop: "0.7px solid rgba(255,255,255,.22)",
};

const cajaQr = {
  position: "absolute", left: x(QR.x0), top: pt(QR.y0), width: pt(QR.x1 - QR.x0), height: pt(QR.y1 - QR.y0),
  padding: pt(4), borderRadius: pt(9), background: "#fff", boxSizing: "border-box",
};
const lleno = { display: "block", width: "100%", height: "100%" };

const renglon = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.15 };
const letra = { ...renglon, position: "absolute" };
