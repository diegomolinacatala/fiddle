"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useConFotoBanda } from "@/app/fotoBanda";
import { FilaInterruptor } from "@/app/Interruptor";
import Icono from "@/app/Icono";
import { rutaLogoImagen, rutaLogoAncho, logoAnchoDe } from "@/lib/logo";
import { versionDe } from "@/lib/rutasImagen";
import { aPantallaCompleta } from "@/lib/poster/clasicas";
import {
  FORMATOS, DISENOS, TAMANOS, HOJAS, textosDe, MAX_TITULO, MAX_TEXTO,
  normalizarOpciones, piezaSola, hojas, documento, nombreDeFichero,
} from "@/lib/imprimibles/hojas";
import { C, panel, campo, botonPrimario, botonPequeno, RADIO, tinte, legible } from "@/app/ui";

// ============================================================================
// IMPRIMIR PARA EL MOSTRADOR
// ----------------------------------------------------------------------------
// Como «Diseña tu tarjeta»: a la izquierda la pieza de pie en un mostrador (se
// inclina con el ratón o el dedo; el triángulo gira), a la derecha cuatro pasos
// que se contestan de un toque (elegir pasa solo al siguiente). Lo que se ve sale
// de lib/imprimibles/hojas.js, lo MISMO que dibuja el PDF de /api/imprimir: aquí
// en SVG en el navegador, allí rasterizado con sharp. Nada de maquetas aparte.
// ============================================================================

const PASOS = [
  { id: "formato", nombre: "Forma" },
  { id: "diseno", nombre: "Diseño" },
  { id: "tamano", nombre: "Tamaño" },
  { id: "texto", nombre: "Texto" },
];

const DE_PARTIDA = { formato: "horizontal", diseno: "color", tamano: "a6", hoja: "a4", nfc: false, titulo: "", texto: "" };
const CLAVE_RECORDAR = "fiddle:imprimir";

/** Un SVG de las hojas pintado tal cual (las letras ya son trazos: no hace falta fuente). */
function Dibujo({ pieza, className, style }) {
  return (
    <svg className={className} style={style} viewBox={`0 0 ${pieza.w} ${pieza.h}`} xmlns="http://www.w3.org/2000/svg"
      dangerouslySetInnerHTML={{ __html: pieza.svg }} aria-hidden="true" />
  );
}

export default function Imprimir({ slug, inicial, tapUrl }) {
  const negocio = useConFotoBanda(inicial);
  const accent = inicial.tema?.accent || "#1f3d2b";
  const [o, setO] = useState(DE_PARTIDA);
  const [paso, setPaso] = useState(0);
  const [vista, setVista] = useState("mostrador"); // "mostrador" | "hoja"
  const [bajando, setBajando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const siguiente = useRef(null);

  // Lo último elegido en este dispositivo (solo opciones, nada de la tienda).
  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(`${CLAVE_RECORDAR}:${slug}`) || "null");
      if (guardado && typeof guardado === "object") setO((a) => ({ ...a, ...guardado }));
    } catch { /* sin localStorage: de partida */ }
  }, [slug]);
  useEffect(() => {
    try { localStorage.setItem(`${CLAVE_RECORDAR}:${slug}`, JSON.stringify(o)); } catch { /* da igual */ }
  }, [o, slug]);

  const textos = textosDe(inicial);
  const opciones = useMemo(() => normalizarOpciones(o, inicial), [o, inicial]);
  const datos = useMemo(() => {
    const t = negocio.tema || {};
    const logo = rutaLogoImagen(t, 512);
    const ancho = rutaLogoAncho(t, 512);
    return {
      negocio, url: tapUrl, guia: true,
      recursos: {
        logoImagen: logo ? { href: logo } : null,
        logoAncho: ancho ? { href: ancho, ancho: logoAnchoDe(t).ancho } : null,
        // Un tipo nuevo de tarjeta la dibuja el servidor, el mismo arte que irá en el PDF.
        ...(aPantallaCompleta(negocio) ? { arte: { href: `/api/poster/muestra?b=${slug}&v=${versionDe(negocio)}` } } : {}),
      },
    };
  }, [negocio, tapUrl, slug]);

  const pieza = useMemo(() => piezaSola(opciones, { ...datos, prefijo: "v" }), [opciones, datos]);
  const hoja = useMemo(() => (vista === "hoja" ? hojas(opciones, { ...datos, guia: false })[0] : null), [vista, opciones, datos]);
  const llave = JSON.stringify(opciones);

  function elegir(cambios, { seguir = false } = {}) {
    setO((a) => ({ ...a, ...cambios }));
    clearTimeout(siguiente.current);
    if (seguir) siguiente.current = setTimeout(() => setPaso((p) => Math.min(p + 1, PASOS.length - 1)), 320);
  }
  useEffect(() => () => clearTimeout(siguiente.current), []);

  async function descargar() {
    setBajando(true);
    setAviso(null);
    try {
      const q = new URLSearchParams({ b: slug, formato: opciones.formato, diseno: opciones.diseno, tamano: opciones.tamano, hoja: opciones.hoja });
      if (opciones.nfc) q.set("nfc", "1");
      if (o.titulo.trim()) q.set("titulo", opciones.titulo);
      if (o.texto.trim()) q.set("texto", opciones.texto);
      const r = await fetch(`/api/imprimir?${q}`);
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        throw new Error(e.error || "No se ha podido preparar el PDF");
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreDeFichero(slug, opciones);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setAviso({ ok: true, texto: opciones.formato === "triangulo" ? "¡Listo! Imprímelo en A4 al 100 % y dóblalo por las líneas." : "¡Listo! Imprímelo al 100 % (tamaño real)." });
    } catch (e) {
      setAviso({ ok: false, texto: e.message || "Sin conexión: inténtalo otra vez" });
    } finally {
      setBajando(false);
    }
  }

  const resumen = [FORMATOS[opciones.formato].nombre, DISENOS[opciones.diseno].nombre, opciones.formato === "triangulo" ? "A4" : TAMANOS[opciones.tamano].nombre, opciones.nfc && "con NFC"].filter(Boolean).join(" · ");

  return (
    <div className="imp" style={{ "--acento": accent, "--acento-legible": legible(accent), "--acento-suave": tinte(accent, 14) }}>
      <style>{ESTILO}</style>
      <div className="imp-cabeza">
        <Link href={`/${slug}/manager`} className="imp-volver"><Icono nombre="volver" tam={16} /> Tienda</Link>
        <h1>Imprime tu mostrador</h1>
        <p>El QR de tu tienda con tus colores y tu tarjeta, listo para imprimir. Quien lo escanee se lleva su tarjeta.</p>
      </div>

      <div className="imp-rejilla">
        {/* ------------------------------------------------ la escena */}
        <section className="imp-panel imp-escena-panel">
          <div className="imp-vistas" role="tablist" aria-label="Qué ver">
            {[["mostrador", "En el mostrador"], ["hoja", "La hoja"]].map(([id, nombre]) => (
              <button key={id} type="button" role="tab" aria-selected={vista === id} onClick={() => setVista(id)} data-uso={`Imprimir: ver ${id}`}>{nombre}</button>
            ))}
          </div>
          {vista === "mostrador"
            ? <Escena key={opciones.formato} formato={opciones.formato} pieza={pieza} llave={llave} />
            : (
              <div className="imp-hoja-fondo">
                <div key={llave} className="imp-entra imp-hoja" style={{ aspectRatio: `${hoja.w} / ${hoja.h}` }}>
                  <Dibujo pieza={hoja} className="imp-llena" />
                </div>
              </div>
            )}
          <p className="imp-pie">
            {vista === "mostrador"
              ? (opciones.formato === "triangulo" ? "Arrástralo para girarlo: se ve igual desde los dos lados." : "Mueve el ratón o el dedo por encima para inclinarla.")
              : opciones.formato === "triangulo" ? "Se recorta por la línea continua y se dobla por las discontinuas." : opciones.hoja === "a4" ? "Dos por hoja, con marcas de corte." : "Una página de su tamaño, para la imprenta."}
          </p>
        </section>

        {/* ------------------------------------------------ los pasos */}
        <section className="imp-panel imp-pasos-panel">
          <ol className="imp-pasos" aria-label="Pasos">
            {PASOS.map((p, i) => (
              <li key={p.id}>
                <button type="button" aria-current={paso === i ? "step" : undefined} onClick={() => setPaso(i)} data-uso={`Imprimir: paso ${p.id}`}>
                  <span className="imp-num">{i + 1}</span>{p.nombre}
                </button>
              </li>
            ))}
          </ol>

          <div key={paso} className="imp-entra imp-paso">
            {PASOS[paso].id === "formato" && (
              <>
                <h2>¿Cómo lo quieres poner?</h2>
                <div className="imp-opciones imp-tres">
                  {Object.entries(FORMATOS).map(([id, f]) => (
                    <button key={id} type="button" role="radio" aria-checked={opciones.formato === id} className="imp-opcion"
                      onClick={() => elegir({ formato: id }, { seguir: true })} data-uso={`Imprimir: forma ${id}`}>
                      <span className="imp-forma"><FormaDibujo id={id} /></span>
                      <strong>{f.nombre}</strong>
                      <span>{f.texto}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {PASOS[paso].id === "diseno" && (
              <>
                <h2>Elige el diseño</h2>
                <div className="imp-opciones imp-tres">
                  {Object.entries(DISENOS).map(([id, d]) => (
                    <Miniatura key={id} id={id} d={d} activa={opciones.diseno === id} opciones={opciones} datos={datos}
                      alElegir={() => elegir({ diseno: id }, { seguir: true })} />
                  ))}
                </div>
              </>
            )}

            {PASOS[paso].id === "tamano" && (
              <>
                <h2>{opciones.formato === "triangulo" ? "Tamaño" : "¿De qué tamaño?"}</h2>
                {opciones.formato === "triangulo" ? (
                  <p className="imp-nota">El triángulo sale de un A4: 19,6 cm de largo y unos 10 cm de alto, de pie. Mejor en cartulina de 200–250 g.</p>
                ) : (
                  <>
                    <div className="imp-opciones imp-tres">
                      {Object.entries(TAMANOS).map(([id, t]) => {
                        const [w, h] = opciones.formato === "vertical" ? [...t.medida].reverse() : t.medida;
                        return (
                          <button key={id} type="button" role="radio" aria-checked={opciones.tamano === id} className="imp-opcion imp-tamano"
                            onClick={() => elegir({ tamano: id }, { seguir: id !== "a6" })} data-uso={`Imprimir: tamaño ${id}`}>
                            {/* A escala entre ellos: el A4 llena la caja y los demás, en proporción. */}
                            <span className="imp-regla"><span style={{ width: (w / 297) * 72, height: (h / 297) * 72 }} /></span>
                            <strong>{t.nombre}</strong>
                            <span>{opciones.formato === "vertical" ? `${t.texto.split(" × ").reverse().join(" × ").replace(" cm", "")} cm` : t.texto}</span>
                          </button>
                        );
                      })}
                    </div>
                    {opciones.tamano === "a6" && (
                      <div className="imp-segmentos" role="radiogroup" aria-label="Cómo imprimir">
                        {Object.entries(HOJAS).map(([id, h]) => (
                          <button key={id} type="button" role="radio" aria-checked={opciones.hoja === id} onClick={() => elegir({ hoja: id })} data-uso={`Imprimir: hoja ${id}`}>
                            <strong>{h.nombre}</strong><span>{h.texto}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    <FilaInterruptor
                      on={opciones.nfc} onClick={() => elegir({ nfc: !opciones.nfc })} accent={accent} icono="nfc"
                      titulo="Hueco para una pegatina NFC"
                      texto="Un círculo de «Acerca el móvil». Detrás va una pegatina NFC redonda (las normales, de 25 mm), grabada desde Tienda → QR y tag del mostrador."
                      style={{ marginTop: 14 }} data-uso="Imprimir: NFC"
                    />
                  </>
                )}
                <button type="button" className="imp-seguir" onClick={() => setPaso(3)}>Seguir <Icono nombre="adelante" tam={15} /></button>
              </>
            )}

            {PASOS[paso].id === "texto" && (
              <>
                <h2>Lo que pone</h2>
                <label className="imp-campo">
                  <span>Título</span>
                  <input value={o.titulo} maxLength={MAX_TITULO} placeholder={textos.titulo} onChange={(e) => elegir({ titulo: e.target.value })} style={campo} />
                </label>
                <label className="imp-campo">
                  <span>Debajo</span>
                  <textarea value={o.texto} maxLength={MAX_TEXTO} rows={3} placeholder={opciones.nfc ? textos.textoNfc : textos.texto}
                    onChange={(e) => elegir({ texto: e.target.value })} style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} />
                </label>
                {(o.titulo || o.texto) && (
                  <button type="button" style={botonPequeno} onClick={() => elegir({ titulo: "", texto: "" })}>Volver al de siempre</button>
                )}
                <p className="imp-nota">Vacío, sale el de siempre. Mejor corto: en el mostrador se lee de pasada.</p>
              </>
            )}
          </div>

          <div className="imp-bajar">
            <div className="imp-resumen">{resumen}</div>
            <button type="button" onClick={descargar} disabled={bajando} aria-busy={bajando || undefined} style={{ ...botonPrimario(accent), width: "100%", justifyContent: "center" }} data-uso="Imprimir: descargar PDF">
              <Icono nombre="descargar" tam={18} /> {bajando ? "Preparando el PDF…" : "Descargar PDF"}
            </button>
            {aviso && <p role="status" className={aviso.ok ? "imp-aviso imp-ok" : "imp-aviso imp-mal"}>{aviso.texto}</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Un diseño en pequeño, dibujado de verdad con lo elegido (forma, NFC, texto). */
function Miniatura({ id, d, activa, opciones, datos, alElegir }) {
  const pieza = useMemo(() => piezaSola({ ...opciones, diseno: id }, { ...datos, guia: false, prefijo: `d${id}` }), [id, opciones, datos]);
  return (
    <button type="button" role="radio" aria-checked={activa} className="imp-opcion" onClick={alElegir} data-uso={`Imprimir: diseño ${id}`}>
      <span className="imp-mini" style={{ aspectRatio: `${pieza.w} / ${pieza.h}` }}><Dibujo pieza={pieza} className="imp-llena" /></span>
      <strong>{d.nombre}</strong>
      <span>{d.texto}</span>
    </button>
  );
}

/** El dibujito de cada forma: una tarjeta tumbada, una de pie y el triángulo. */
function FormaDibujo({ id }) {
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinejoin: "round" };
  if (id === "triangulo") {
    return (
      <svg viewBox="0 0 100 70" aria-hidden="true">
        {/* De tres cuartos: la punta del triángulo delante y el lomo hacia atrás. */}
        <path d="M30 14 L72 8 L90 52 L48 58 Z" fill="var(--acento-suave)" {...trazo} />
        <path d="M12 58 L30 14 L48 58 Z" fill="currentColor" fillOpacity=".25" {...trazo} />
        <path d="M8 62 H92" {...trazo} strokeWidth={2} opacity=".4" />
      </svg>
    );
  }
  const [w, h] = id === "vertical" ? [38, 54] : [64, 44];
  return (
    <svg viewBox="0 0 100 70" aria-hidden="true">
      <rect x={50 - w / 2} y={58 - h} width={w} height={h} rx="4" fill="var(--acento-suave)" {...trazo} />
      <rect x={50 - w / 2 + 6} y={58 - h + 6} width={h * 0.45} height={h * 0.45} rx="2" fill="currentColor" opacity=".55" />
      <path d="M8 62 H92" {...trazo} strokeWidth={2} opacity=".4" />
    </svg>
  );
}

// ---------------------------------------------------------------- la escena

const PRISMA = { w: 196, h: 107, base: 56 };

/**
 * La pieza de pie sobre un mostrador. Plana: se inclina hacia el puntero. El
 * triángulo: un prisma de verdad en 3D (las dos caras con el mismo dibujo) que se
 * arrastra para girarlo y, quieto, se balancea solo.
 */
function Escena({ formato, pieza, llave }) {
  const escena = useRef(null);
  const objeto = useRef(null);
  const giro = useRef({ y: formato === "triangulo" ? -32 : -12, x: 4, arrastre: null, tocado: false });
  const [lado, setLado] = useState(1);

  // La escala del prisma (que está en mm × 3 px) para que quepa en la escena.
  useEffect(() => {
    const el = escena.current;
    if (!el) return undefined;
    const medir = () => setLado(el.clientWidth);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Se balancea solo hasta que alguien lo toca; respeta «reducir movimiento».
  useEffect(() => {
    const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf;
    const inicio = performance.now();
    const pintar = (t) => {
      const g = giro.current;
      if (!g.tocado && !quieto) {
        const base = formato === "triangulo" ? -32 : -10;
        g.y = base + Math.sin((t - inicio) / 1400) * (formato === "triangulo" ? 22 : 9);
        g.x = 4 + Math.sin((t - inicio) / 2100) * 2;
      }
      if (objeto.current) objeto.current.style.transform = `rotateX(${-g.x}deg) rotateY(${g.y}deg)`;
      raf = requestAnimationFrame(pintar);
    };
    raf = requestAnimationFrame(pintar);
    return () => cancelAnimationFrame(raf);
  }, [formato]);

  function mover(e) {
    const g = giro.current;
    const r = escena.current.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width - 0.5;
    const fy = (e.clientY - r.top) / r.height - 0.5;
    if (formato === "triangulo") {
      if (!g.arrastre) return;
      g.y = g.arrastre.y + (e.clientX - g.arrastre.x) * 0.5;
      g.x = Math.max(-10, Math.min(22, g.arrastre.gx - (e.clientY - g.arrastre.cy) * 0.2));
    } else {
      g.y = fx * 36;
      g.x = 4 - fy * 16;
    }
    g.tocado = true;
  }
  const empezar = (e) => {
    const g = giro.current;
    g.tocado = true;
    g.arrastre = { x: e.clientX, cy: e.clientY, y: g.y, gx: g.x };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const soltar = () => { giro.current.arrastre = null; };

  const plano = formato !== "triangulo";
  // Plano: la pieza mide como mucho el 70 % del ancho y el 78 % del alto de la escena.
  const alto = lado * 0.62;
  const escalaPlano = Math.min((lado * 0.7) / pieza.w, (alto * 0.78) / pieza.h);
  const escalaPrisma = (lado * 0.62) / PRISMA.w;
  const { w: W, h: H, base: B } = PRISMA;
  const altura = Math.sqrt(H * H - (B / 2) ** 2);
  const incl = (Math.asin(B / 2 / H) * 180) / Math.PI;

  return (
    <div ref={escena} className={`imp-escena ${plano ? "" : "imp-agarra"}`} style={{ height: alto }}
      onPointerMove={mover} onPointerDown={plano ? undefined : empezar} onPointerUp={soltar} onPointerCancel={soltar}
      onPointerLeave={() => { if (plano) giro.current.tocado = false; soltar(); }}>
      <div className="imp-mostrador" />
      <div className="imp-sombra" style={{ width: plano ? pieza.w * escalaPlano * 0.9 : W * escalaPrisma * 0.95 }} />
      {plano ? (
        <div className="imp-de-pie" style={{ width: pieza.w * escalaPlano, height: pieza.h * escalaPlano }}>
          <div ref={objeto} className="imp-objeto">
            <div key={llave} className="imp-entra imp-cara-plana"><Dibujo pieza={pieza} className="imp-llena" /></div>
          </div>
        </div>
      ) : (
        <div className="imp-de-pie" style={{ width: W * escalaPrisma, height: altura * escalaPrisma }}>
          <div ref={objeto} className="imp-objeto">
            <div className="imp-prisma" style={{ width: W, height: H, transform: `scale(${escalaPrisma})`, marginTop: (altura - H) * escalaPrisma }}>
              {[0, W].map((x) => (
                <div key={x} className="imp-lado" style={{ left: x - B / 2, top: H - altura, width: B, height: altura }} />
              ))}
              <div key={`a${llave}`} className="imp-cara" style={{ transform: `translateZ(${B / 2}px) rotateX(${incl}deg)` }}><Dibujo pieza={pieza} className="imp-llena" /></div>
              <div key={`b${llave}`} className="imp-cara" style={{ transform: `translateZ(${-B / 2}px) rotateY(180deg) rotateX(${incl}deg)` }}><Dibujo pieza={pieza} className="imp-llena" /></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ESTILO = `
.imp{margin-top:20px}
.imp-cabeza{margin:0 0 16px}
.imp-cabeza h1{font-size:clamp(1.4rem,4vw,1.9rem);margin:6px 0 4px;letter-spacing:-.02em;text-wrap:balance}
.imp-cabeza p{margin:0;color:${C.suave};max-width:620px;line-height:1.45;font-size:14.5px}
.imp-volver{display:inline-flex;align-items:center;gap:4px;color:${C.suave};font-size:13.5px;text-decoration:none;font-weight:550}
.imp-volver:hover{color:${C.texto}}
.imp-rejilla{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:20px;align-items:start}
@media (max-width:860px){.imp-rejilla{grid-template-columns:minmax(0,1fr)}}
.imp-panel{background:${panel.background};border:${panel.border};border-radius:${RADIO.panel}px;padding:16px;min-width:0}
.imp-escena-panel{position:sticky;top:12px}
@media (max-width:860px){.imp-escena-panel{position:static}}
.imp-vistas{display:inline-flex;gap:4px;padding:4px;border-radius:999px;background:${C.panelSuave};border:1px solid ${C.borde};margin-bottom:10px}
.imp-vistas button{border:0;background:transparent;color:${C.suave};font:inherit;font-size:13px;font-weight:600;padding:6px 14px;border-radius:999px;cursor:pointer}
.imp-vistas button[aria-selected=true]{background:${C.panel};color:${C.texto};box-shadow:0 1px 4px rgba(0,0,0,.12)}
.imp-escena{position:relative;border-radius:12px;overflow:hidden;perspective:1100px;touch-action:pan-y;user-select:none;
  background:radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, var(--acento) 10%, #f3efe9), color-mix(in srgb, var(--acento) 6%, #e3ddd4))}
.imp-agarra{cursor:grab}.imp-agarra:active{cursor:grabbing}
.imp-mostrador{position:absolute;left:0;right:0;bottom:0;height:24%;background:linear-gradient(180deg,#c9b59c,#a88f73);box-shadow:inset 0 2px 0 rgba(255,255,255,.35)}
.imp-sombra{position:absolute;left:50%;bottom:20%;height:7%;transform:translateX(-50%);background:radial-gradient(closest-side,rgba(0,0,0,.35),transparent);pointer-events:none}
.imp-de-pie{position:absolute;left:50%;bottom:22.5%;transform:translateX(-50%);transform-style:preserve-3d}
.imp-objeto{width:100%;height:100%;transform-style:preserve-3d;transform-origin:50% 100%;will-change:transform}
.imp-cara-plana{width:100%;height:100%;border-radius:2px;overflow:hidden;box-shadow:0 10px 24px rgba(0,0,0,.28),0 1px 0 rgba(255,255,255,.5) inset}
.imp-prisma{position:relative;transform-style:preserve-3d;transform-origin:0 0}
.imp-prisma .imp-cara{position:absolute;left:0;top:0;width:100%;height:100%;transform-origin:50% 100%;backface-visibility:hidden;overflow:hidden}
.imp-prisma .imp-cara::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.12),rgba(0,0,0,.12));pointer-events:none}
.imp-lado{position:absolute;transform:rotateY(90deg);clip-path:polygon(50% 0,100% 100%,0 100%);background:linear-gradient(180deg,#2a2622,#4a433d)}
.imp-llena{display:block;width:100%;height:100%}
.imp-hoja-fondo{border-radius:12px;background:${C.panelSuave};padding:18px;display:grid;place-items:center}
.imp-hoja{width:min(100%, 460px);max-height:70vh;background:#fff;box-shadow:0 6px 22px rgba(0,0,0,.2);border-radius:3px;overflow:hidden}
.imp-pie{margin:10px 2px 0;font-size:12.5px;color:${C.suave}}
.imp-entra{animation:imp-entra .42s cubic-bezier(.2,.9,.25,1.2) both}
@keyframes imp-entra{from{opacity:0;transform:translateY(8px) scale(.965)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.imp-entra{animation:none}}
.imp-pasos{display:flex;gap:6px;list-style:none;margin:0 0 14px;padding:0;flex-wrap:wrap}
.imp-pasos button{display:flex;align-items:center;gap:7px;border:1px solid ${C.borde};background:${C.panelSuave};color:${C.suave};font:inherit;font-size:13.5px;font-weight:600;padding:6px 12px 6px 6px;border-radius:999px;cursor:pointer}
.imp-pasos button[aria-current=step]{border-color:var(--acento);color:${C.texto};background:var(--acento-suave)}
.imp-num{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12px;background:${C.panel};border:1px solid ${C.borde}}
.imp-pasos button[aria-current=step] .imp-num{background:var(--acento);color:#fff;border-color:var(--acento)}
.imp-paso h2{font-size:1.05rem;margin:2px 0 12px}
.imp-opciones{display:grid;gap:10px}
.imp-tres{grid-template-columns:repeat(3,minmax(0,1fr))}
@media (max-width:480px){.imp-tres{grid-template-columns:minmax(0,1fr)}}
.imp-opcion{display:flex;flex-direction:column;gap:4px;text-align:left;border:1.5px solid ${C.borde};background:${C.panel};color:${C.texto};border-radius:12px;padding:10px;font:inherit;cursor:pointer;transition:transform .15s,border-color .15s,box-shadow .15s}
.imp-opcion:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(0,0,0,.08)}
.imp-opcion:active{transform:scale(.97)}
.imp-opcion[aria-checked=true]{border-color:var(--acento);box-shadow:0 0 0 3px var(--acento-suave)}
.imp-opcion strong{font-size:14px}
.imp-opcion>span:last-child{font-size:12px;color:${C.suave};line-height:1.35}
.imp-forma{display:block;color:var(--acento-legible);padding:4px 2px}
.imp-forma svg{display:block;width:100%;height:auto}
.imp-mini{display:block;width:100%;border-radius:4px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.18);margin-bottom:4px}
.imp-regla{display:flex;align-items:flex-end;height:80px;padding:4px 0;box-sizing:border-box}
.imp-regla span{display:block;box-sizing:border-box;flex:none;border:2px solid var(--acento-legible);background:var(--acento-suave);border-radius:3px}
.imp-segmentos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px}
.imp-segmentos button{display:flex;flex-direction:column;gap:2px;text-align:left;border:1.5px solid ${C.borde};background:${C.panel};color:${C.texto};border-radius:10px;padding:8px 10px;font:inherit;cursor:pointer}
.imp-segmentos button[aria-checked=true]{border-color:var(--acento);background:var(--acento-suave)}
.imp-segmentos strong{font-size:13.5px}.imp-segmentos span{font-size:12px;color:${C.suave}}
.imp-seguir{margin-top:14px;display:inline-flex;align-items:center;gap:4px;border:0;background:none;color:var(--acento-legible);font:inherit;font-weight:650;cursor:pointer;padding:4px 0}
.imp-campo{display:grid;gap:5px;margin-bottom:12px;font-size:13px;font-weight:600;color:${C.suave}}
.imp-nota{font-size:12.5px;color:${C.suave};line-height:1.45;margin:10px 0 0}
.imp-bajar{margin-top:18px;padding-top:14px;border-top:1px solid ${C.borde}}
.imp-resumen{font-size:12.5px;color:${C.suave};margin-bottom:8px;font-weight:600}
.imp-aviso{margin:10px 0 0;font-size:13px;padding:8px 10px;border-radius:8px}
.imp-ok{background:${C.okFondo};color:${C.ok};border:1px solid ${C.okBorde}}
.imp-mal{background:${C.malFondo};color:${C.mal};border:1px solid ${C.malBorde}}
`;
