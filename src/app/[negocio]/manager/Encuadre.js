"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { C, RADIO, botonPrimario, botonSecundario } from "@/app/ui";
import { svgStripSellos, svgLogo, temaDelPase, comoDataUri, esColorClaro, TAM } from "@/lib/apple/dibujo";
import { mascaraDeSilueta, cajaDeMascara, problemaDeIcono } from "@/lib/silueta";
import { fondoGoogle } from "@/lib/google/pase";
import { LOGO_MIN } from "@/lib/logo";
import {
  marcoPara, conAncho, limitar, limitesDeZoom, encuadreInicial, zoomEn, recorte,
  dibujoEnSalida, tamDeSalida, cajaDeTinta, proporcionDe, proporcionValida,
} from "@/lib/encuadre";

// ============================================================================
// ENCUADRAR ANTES DE SUBIR (logo, icono de los puntos, foto de la banda)
// ----------------------------------------------------------------------------
// Como al poner una foto de perfil: la imagen se arrastra y se acerca (rueda,
// dos dedos o la barra) debajo de un marco de puntos, y abajo se ve cómo quedará
// en la tarjeta. Lo que hay dentro del marco es lo que se sube.
//   logo   el marco se estira a lo ancho por sus lados: de cuadrado al 160×50
//          de Apple. Ancho = logo de la cabecera (lib/logo.js).
//   icono  cuadrado; la vista previa es la silueta DE VERDAD (lib/silueta.js,
//          la misma que guarda el servidor) dentro de la banda de puntos.
//   foto   la proporción de la banda, siempre llena (va a sangre).
// Las cuentas, en lib/encuadre.js. Aquí solo se pinta y se escucha el dedo.
// ============================================================================

const TIPOS = {
  logo: { titulo: "Encuadra tu logo", estirable: true, cubrir: false, lado: 1024, formato: "image/png", min: LOGO_MIN },
  icono: { titulo: "Encuadra tu icono", proporcion: 1, cubrir: false, lado: 512, formato: "image/png", min: 64 },
  foto: { titulo: "Encuadra la foto", proporcion: TAM.strip.storeCard[0] / TAM.strip.storeCard[1], cubrir: true, lado: TAM.strip.storeCard[0] * 3, formato: "image/jpeg", min: 600 },
};

const ICONO_FALSO = "0000000000000000"; // id de mentira para pintar la vista previa con las funciones de verdad
const ALTO_ESCENA = 220;

/** Abre el fichero como imagen (girada según su EXIF), o null si el navegador no sabe (HEIC en algunos). */
export async function abrirImagen(fichero) {
  try {
    return fichero.type === "image/svg+xml" ? await abrirSvg(fichero) : await createImageBitmap(fichero, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
}

/** Un SVG, a píxeles: createImageBitmap no los abre y el servidor no los admite (lib/formatoImagen.js). */
async function abrirSvg(fichero) {
  const img = new Image();
  img.src = comoDataUri(await fichero.text());
  await img.decode();
  // Sin medidas en el fichero, cada navegador dice una cosa: entonces, cuadrado.
  const [w, h] = img.naturalWidth && img.naturalHeight ? [img.naturalWidth, img.naturalHeight] : [1, 1];
  const c = document.createElement("canvas");
  c.width = Math.round((1024 * w) / Math.max(w, h)) || 1;
  c.height = Math.round((1024 * h) / Math.max(w, h)) || 1;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return createImageBitmap(c);
}

/** Lo que el dibujo ocupa de verdad, mirado en pequeño (rápido) y pasado a la imagen entera. */
function cajaDeImagen(bmp) {
  const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, h);
  const caja = cajaDeTinta(ctx.getImageData(0, 0, w, h).data, w, h);
  return caja && { x: caja.x / k, y: caja.y / k, w: caja.w / k, h: caja.h / k };
}

/** Lo del marco, pintado en un lienzo de `salida`. */
function pintar(bmp, estado, marco, salida, fondo = null) {
  const c = document.createElement("canvas");
  c.width = salida.ancho;
  c.height = salida.alto;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (fondo) {
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.imageSmoothingQuality = "high";
  const d = dibujoEnSalida(estado, { ancho: bmp.width, alto: bmp.height }, marco, salida);
  ctx.drawImage(bmp, d.x, d.y, d.w, d.h);
  return c;
}

/**
 * La silueta como la guarda el servidor (lib/propiosImagen.js): blanca sobre
 * transparente, sin márgenes y encajada en el 448/512 de un cuadrado. Para
 * enseñarla con los dibujos de verdad. {uri} o {error}.
 */
function silueta(lienzo) {
  const { width: w, height: h } = lienzo;
  const datos = lienzo.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h);
  const { mascara } = mascaraDeSilueta(datos.data, w, h);
  const problema = problemaDeIcono(mascara);
  if (problema) return { error: problema };
  const caja = cajaDeMascara(mascara, w, h, 10);
  const blanco = new ImageData(w, h);
  for (let p = 0; p < mascara.length; p += 1) blanco.data.set([255, 255, 255, mascara[p]], p * 4);
  const suelta = document.createElement("canvas");
  suelta.width = w;
  suelta.height = h;
  suelta.getContext("2d").putImageData(blanco, 0, 0);
  const lado = 160;
  const tinta = lado * (448 / 512);
  const k = Math.min(tinta / caja.w, tinta / caja.h);
  const final = document.createElement("canvas");
  final.width = lado;
  final.height = lado;
  final.getContext("2d").drawImage(suelta, caja.x, caja.y, caja.w, caja.h, (lado - caja.w * k) / 2, (lado - caja.h * k) / 2, caja.w * k, caja.h * k);
  return { uri: final.toDataURL("image/png") };
}

/**
 * @param {object} p
 * @param {ImageBitmap} p.imagen     ya abierta (abrirImagen)
 * @param {"logo"|"icono"|"foto"} p.tipo
 * @param {object} p.tema            el de la tarjeta que se edita: colores y modo de la vista previa
 * @param {string} p.nombre          el de la tienda (va junto al logo cuadrado)
 * @param {(blob: Blob, info: {proporcion:number}) => Promise<void>} p.onListo  sube; si lanza, se enseña el error
 * @param {() => void} p.onCancelar
 */
export default function Encuadre({ imagen, tipo, tema, nombre, onListo, onCancelar }) {
  const cfg = TIPOS[tipo];
  const dialogo = useRef(null);
  const escenaRef = useRef(null);
  const img = useMemo(() => ({ ancho: imagen.width, alto: imagen.height }), [imagen]);
  const caja = useMemo(() => (cfg.cubrir ? null : cajaDeImagen(imagen)), [imagen, cfg.cubrir]);

  const url = useUrl(imagen);
  const [escena, setEscena] = useState(null);
  const [marco, setMarcoEstado] = useState(null);
  const marcoRef = useRef(null);
  const setMarco = (m) => { marcoRef.current = m; setMarcoEstado(m); };
  const [estado, setEstado] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(null);

  // Abierto antes de medir: cerrado, la escena mide 0.
  // El tamaño de la escena manda el del marco; al empezar, el dibujo centrado.
  useLayoutEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    const el = escenaRef.current;
    if (!el) return undefined;
    const medir = () => { if (el.clientWidth > 0) setEscena((e) => (e?.ancho === el.clientWidth ? e : { ancho: el.clientWidth, alto: ALTO_ESCENA })); };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!escena) return;
    const antes = marcoRef.current;
    const proporcion = antes ? proporcionDe(antes) : cfg.estirable ? proporcionValida(caja ? caja.w / caja.h : img.ancho / img.alto) : cfg.proporcion;
    const nuevo = marcoPara(escena, { proporcion, estirable: cfg.estirable });
    setMarco(nuevo);
    setEstado((e) => (antes && e ? limitar(e, img, nuevo, cfg.cubrir) : encuadreInicial(img, nuevo, { caja, cubrir: cfg.cubrir })));
  }, [escena, cfg, caja, img]);

  const mover = useCallback((f) => setEstado((e) => (e && marco ? limitar(f(e), img, marco, cfg.cubrir) : e)), [marco, img, cfg.cubrir]);

  // ---- el dedo: uno arrastra, dos acercan; la rueda acerca donde está el ratón
  const punteros = useRef(new Map());
  const gesto = useRef(null);
  const relativo = (ev) => {
    const r = escenaRef.current.getBoundingClientRect();
    return { x: ev.clientX - r.left - r.width / 2, y: ev.clientY - r.top - r.height / 2 };
  };
  function abajo(ev) {
    if (subiendo) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    punteros.current.set(ev.pointerId, relativo(ev));
    gesto.current = null;
  }
  function moverPuntero(ev) {
    const p = punteros.current;
    if (!p.has(ev.pointerId)) return;
    const antes = [...p.values()];
    p.set(ev.pointerId, relativo(ev));
    const ahora = [...p.values()];
    if (ahora.length === 1) {
      const dx = ahora[0].x - antes[0].x;
      const dy = ahora[0].y - antes[0].y;
      mover((e) => ({ ...e, cx: e.cx + dx, cy: e.cy + dy }));
    } else if (ahora.length >= 2) {
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const medio = { x: (ahora[0].x + ahora[1].x) / 2, y: (ahora[0].y + ahora[1].y) / 2 };
      const medioAntes = { x: (antes[0].x + antes[1].x) / 2, y: (antes[0].y + antes[1].y) / 2 };
      const k = dist(ahora[0], ahora[1]) / dist(antes[0], antes[1]);
      mover((e) => {
        const z = zoomEn(e, k, medio);
        return { ...z, cx: z.cx + medio.x - medioAntes.x, cy: z.cy + medio.y - medioAntes.y };
      });
    }
  }
  function arriba(ev) {
    punteros.current.delete(ev.pointerId);
  }
  useEffect(() => {
    const el = escenaRef.current;
    if (!el) return undefined;
    const rueda = (ev) => {
      ev.preventDefault();
      const r = el.getBoundingClientRect();
      const punto = { x: ev.clientX - r.left - r.width / 2, y: ev.clientY - r.top - r.height / 2 };
      mover((e) => zoomEn(e, Math.exp(-ev.deltaY * 0.0015), punto));
    };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [mover]);

  // ---- los lados del marco del logo: estirar a lo ancho (los dos a la vez, centrado)
  function estirar(ev, lado) {
    ev.stopPropagation();
    ev.preventDefault();
    const el = ev.currentTarget;
    el.setPointerCapture(ev.pointerId);
    const x0 = ev.clientX;
    const ancho0 = marco.ancho;
    const alMover = (m) => {
      const nuevo = conAncho(marco, Math.min(escena.ancho - 36, ancho0 + (m.clientX - x0) * 2 * lado));
      setMarco(nuevo);
      setEstado((e) => e && limitar(e, img, nuevo, cfg.cubrir));
    };
    const alSoltar = () => {
      el.removeEventListener("pointermove", alMover);
      el.removeEventListener("pointerup", alSoltar);
      el.removeEventListener("pointercancel", alSoltar);
    };
    el.addEventListener("pointermove", alMover);
    el.addEventListener("pointerup", alSoltar);
    el.addEventListener("pointercancel", alSoltar);
  }
  function anchoConTeclas(ev) {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault();
    const nuevo = conAncho(marco, marco.ancho + (ev.key === "ArrowRight" ? 8 : -8));
    setMarco(nuevo);
    setEstado((e) => e && limitar(e, img, nuevo, cfg.cubrir));
  }

  // ---- la vista previa: lo del marco, en pequeño, con las funciones de la tarjeta
  const [previa, setPrevia] = useState(null);
  useEffect(() => {
    if (!estado || !marco) return undefined;
    const id = requestAnimationFrame(() => {
      if (tipo === "icono") {
        setPrevia(silueta(pintar(imagen, estado, marco, { ancho: 256, alto: 256 })));
      } else if (tipo === "foto") {
        setPrevia({ uri: pintar(imagen, estado, marco, tamDeSalida(marco, 750), "#ffffff").toDataURL("image/jpeg", 0.8) });
      } else {
        setPrevia({ uri: pintar(imagen, estado, marco, tamDeSalida(marco, 360)).toDataURL("image/png") });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [estado, marco, imagen, tipo]);

  const recorteAhora = estado && marco ? recorte(estado, img, marco) : null;
  const pocaResolucion = recorteAhora && Math.max(recorteAhora.w, recorteAhora.h) < cfg.min;
  const zooms = estado && marco ? limitesDeZoom(img, marco, cfg.cubrir) : null;
  const ancho = marco && cfg.estirable && proporcionDe(marco) > 1;

  async function usar() {
    if (!estado || !marco || subiendo || previa?.error) return;
    setError(null);
    setSubiendo(true);
    try {
      const salida = tamDeSalida(marco, cfg.lado);
      const lienzo = pintar(imagen, estado, marco, salida, cfg.formato === "image/jpeg" ? "#ffffff" : null);
      const blob = await new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo preparar la imagen"))), cfg.formato, 0.9));
      await onListo(blob, { proporcion: proporcionDe(marco) });
    } catch (e) {
      setError(String(e?.message || e));
      setSubiendo(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      className="ventana"
      aria-labelledby="encuadre-titulo"
      onCancel={(e) => { e.preventDefault(); if (!subiendo) onCancelar(); }}
      style={{ border: 0, padding: 0, background: "transparent", color: C.texto, width: "min(460px, calc(100% - 24px))", maxWidth: "none", maxHeight: "calc(100dvh - 24px)" }}
    >
      {/* En un móvil bajo no cabe todo: se desplaza por dentro, con los botones al final. */}
      <div style={{ background: C.panel, borderRadius: RADIO.panel + 2, padding: "18px 16px 14px", boxShadow: "0 18px 50px rgb(0 0 0 / 0.28)", maxHeight: "calc(100dvh - 24px)", overflowY: "auto", boxSizing: "border-box" }}>
        <h2 id="encuadre-titulo" style={{ fontSize: 17, fontWeight: 650, margin: 0 }}>{cfg.titulo}</h2>
        <p style={{ margin: "4px 0 10px", color: C.suave, fontSize: 13, lineHeight: 1.45 }}>
          Arrastra para moverla y acércala con dos dedos o la rueda.
          {cfg.estirable && " Tira de los lados del marco para hacerlo más ancho: un logo con letras luce mejor a lo ancho."}
        </p>

        <div
          ref={escenaRef}
          onPointerDown={abajo}
          onPointerMove={moverPuntero}
          onPointerUp={arriba}
          onPointerCancel={arriba}
          style={{
            position: "relative", height: ALTO_ESCENA, overflow: "hidden", borderRadius: RADIO.fila,
            touchAction: "none", cursor: "grab", userSelect: "none",
            // Cuadros, como en los editores: así se ve qué parte es transparente.
            background: "repeating-conic-gradient(#d9dce1 0% 25%, #f4f5f7 0% 50%) 50% / 18px 18px",
          }}
        >
          {estado && marco && (
            <>
              <img
                src={url}
                alt=""
                draggable={false}
                style={{
                  position: "absolute", left: "50%", top: "50%", width: img.ancho, height: img.alto, maxWidth: "none",
                  transform: `translate(-50%, -50%) translate(${estado.cx}px, ${estado.cy}px) scale(${estado.zoom})`,
                  pointerEvents: "none",
                }}
              />
              {/* El marco: lo de fuera, a oscuras; el borde, de puntos. */}
              <div
                aria-hidden
                style={{
                  position: "absolute", left: "50%", top: "50%", width: marco.ancho, height: marco.alto,
                  transform: "translate(-50%, -50%)", outline: "2px dashed #fff", outlineOffset: 0,
                  boxShadow: "0 0 0 9999px rgb(15 18 22 / 0.55)", pointerEvents: "none",
                }}
              />
              {cfg.estirable && [-1, 1].map((lado) => (
                <button
                  key={lado}
                  type="button"
                  aria-label={lado < 0 ? "Estrechar o ensanchar el marco por la izquierda" : "Estrechar o ensanchar el marco por la derecha"}
                  onPointerDown={(e) => estirar(e, lado)}
                  onKeyDown={anchoConTeclas}
                  style={{
                    position: "absolute", top: "50%", left: `calc(50% + ${(lado * marco.ancho) / 2}px)`,
                    transform: "translate(-50%, -50%)", width: 22, height: Math.min(54, marco.alto), padding: 0,
                    border: "2px solid #fff", borderRadius: 11, background: "rgb(15 18 22 / 0.65)", cursor: "ew-resize", touchAction: "none",
                  }}
                />
              ))}
            </>
          )}
        </div>

        {zooms && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
            <span aria-hidden style={{ color: C.suave, fontSize: 13 }}>−</span>
            <input
              type="range" aria-label="Acercar o alejar"
              min={Math.log(zooms.min)} max={Math.log(zooms.max)} step="any" value={Math.log(estado.zoom)}
              onChange={(e) => { const z = Math.exp(Number(e.target.value)); mover((s) => zoomEn(s, z / s.zoom)); }}
              style={{ flex: 1, accentColor: tema.accent }}
            />
            <span aria-hidden style={{ color: C.suave, fontSize: 15 }}>+</span>
          </div>
        )}

        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.suave, marginBottom: 6 }}>Así quedará</div>
          <Previa tipo={tipo} previa={previa} tema={tema} nombre={nombre} ancho={ancho} proporcion={marco ? proporcionDe(marco) : 1} />
          {cfg.estirable && marco && (
            <p style={{ margin: "6px 0 0", color: C.suave, fontSize: 12, lineHeight: 1.45 }}>
              {ancho
                ? "A lo ancho va arriba a la izquierda sin el nombre al lado (el logo ya lo dice), y en Google en lugar del círculo. Donde hace falta un cuadrado (el icono de los avisos, el círculo de Google en la lista) sigue tu logo cuadrado."
                : "Cuadrado va arriba a la izquierda con el nombre al lado, y en el círculo de Google."}
            </p>
          )}
          {pocaResolucion && <p style={{ margin: "6px 0 0", color: C.ojoTexto, fontSize: 12 }}>Has acercado mucho: con tan pocos píxeles se verá borrosa en el móvil.</p>}
          {previa?.error && <p style={{ margin: "6px 0 0", color: C.mal, fontSize: 12 }}>{previa.error}</p>}
          {error && <p style={{ margin: "6px 0 0", color: C.mal, fontSize: 13 }}>{error}</p>}
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 14 }}>
          <button type="button" onClick={onCancelar} disabled={subiendo} style={botonSecundario}>Cancelar</button>
          <button type="button" onClick={usar} disabled={!estado || Boolean(previa?.error)} aria-busy={subiendo || undefined} style={botonPrimario(tema.accent)}>
            {subiendo ? "Subiendo…" : "Usar"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** Una URL para la imagen abierta (se pinta un bitmap en un lienzo y se queda mientras dure el encuadre). */
function useUrl(bmp) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    c.getContext("2d").drawImage(bmp, 0, 0);
    let viva = true;
    let creada = null;
    c.toBlob((b) => {
      if (!viva || !b) return;
      creada = URL.createObjectURL(b);
      setUrl(creada);
    });
    return () => { viva = false; if (creada) URL.revokeObjectURL(creada); };
  }, [bmp]);
  return url || undefined;
}

/** Cómo queda en la tarjeta, con los dibujos de verdad donde los hay. */
function Previa({ tipo, previa, tema, nombre, ancho, proporcion }) {
  const fondo = tema.cardBg;
  const caja = { background: fondo, color: tema.ink, borderRadius: 12, padding: 10, border: `1px solid ${C.borde}` };
  if (!previa) return <div style={{ ...caja, height: 64 }} />;
  if (previa.error) return <div style={{ ...caja, height: 64, opacity: 0.4 }} />;

  if (tipo === "icono") {
    const t = { ...tema, marca: `propia:${ICONO_FALSO}`, iconos: { ...(tema.iconos || {}), [ICONO_FALSO]: previa.uri } };
    return (
      <div style={{ ...caja, display: "flex", alignItems: "center", gap: 10 }}>
        <img src={comoDataUri(svgLogo(temaDelPase(t)))} alt="El icono como logo" width={40} height={40} style={{ flexShrink: 0 }} />
        <img src={comoDataUri(svgStripSellos(t, 8, 5))} alt="El icono en los puntos" style={{ flex: 1, minWidth: 0, height: "auto", borderRadius: 6 }} />
      </div>
    );
  }
  if (tipo === "foto") {
    const t = { ...tema, banda: "foto", fondoFoto: { id: ICONO_FALSO, b: "vista" }, fotoBanda: previa.uri };
    return (
      <div style={{ ...caja, padding: 0, overflow: "hidden" }}>
        <img src={comoDataUri(svgStripSellos(t, 8, 5))} alt="La banda con la foto" style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
    );
  }
  // Logo: la cabecera de Apple (32 de alto como en la vista previa) y la de Google.
  const alto = 34;
  const google = fondoGoogle(tema);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ ...caja, display: "flex", alignItems: "center", gap: 10, minHeight: 54 }}>
        <img src={previa.uri} alt="Tu logo en Apple" style={{ height: alto, width: alto * proporcion, objectFit: "contain", borderRadius: ancho ? 0 : 6, flexShrink: 0 }} />
        {!ancho && <span style={{ fontSize: 15, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombre}</span>}
        <span style={{ marginLeft: "auto", fontSize: 11, opacity: 0.6 }}>Apple</span>
      </div>
      <div style={{ ...caja, background: google, color: esColorClaro(google) ? "#202124" : "#fff", display: "flex", alignItems: "center", gap: 10, minHeight: 54 }}>
        {ancho ? (
          <img src={previa.uri} alt="Tu logo en Google" style={{ height: 40, width: 40 * proporcion, objectFit: "contain" }} />
        ) : (
          <>
            <span style={{ width: 40, height: 40, borderRadius: "50%", overflow: "hidden", background: fondo, flexShrink: 0 }}>
              <img src={previa.uri} alt="Tu logo en Google" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </span>
            <span style={{ fontSize: 15, fontWeight: 700 }}>{nombre}</span>
          </>
        )}
        <span style={{ marginLeft: "auto", fontSize: 11, opacity: 0.7 }}>Google</span>
      </div>
    </div>
  );
}
