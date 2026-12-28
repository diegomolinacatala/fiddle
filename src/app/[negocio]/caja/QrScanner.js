"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icono from "@/app/Icono";
import { C, botonSecundario } from "@/app/ui";
import { serialDeQr } from "@/lib/url";
import { crearCamaraCaja } from "@/lib/camaraCaja";

// ============================================================================
// ESCÁNER DE LA CAJA
// ----------------------------------------------------------------------------
// Lee el QR de la tarjeta (que lleva /w/<serial>) y abre el perfil del cliente.
//
// En Android usa el lector de códigos del propio Chrome (BarcodeDetector): es
// nativo, lee a más distancia y con peor luz que jsQR, y no calienta el móvil.
// Donde no existe (iPhone, Firefox) se cae a jsQR sobre una imagen reducida.
//
// Extras del mostrador: linterna si la cámara la tiene, vibración al leer y
// arranque directo (`autoabrir`) cuando la caja vuelve de atender a alguien.
// Necesita HTTPS o localhost para la cámara.
// ============================================================================

const ANCHO_JSQR = 640; // jsQR sobre la imagen entera de una cámara 1080p va a tirones
// Como mucho un fotograma leído cada tanto: seguidos, el lector no paraba nunca, y en el móvil del
// mostrador la cámara se queda abierta esperando al siguiente cliente (se calentaba y gastaba
// batería). Doce por segundo se notan igual de inmediatos.
const CADA_LECTURA_MS = 80;

// jsQR solo se descarga donde hace falta (iPhone, Firefox): en Android no pesa nada. Se pide
// antes de que haya imagen, para que el primer fotograma no espere a la descarga.
const hayDetector = () => "BarcodeDetector" in window;
const pedirJsQR = () => import("jsqr").then((m) => m.default);
const adelantarJsQR = () => { if (!hayDetector()) pedirJsQR().catch(() => {}); };

async function crearDetector() {
  if (!hayDetector()) return null;
  try {
    const formatos = await window.BarcodeDetector.getSupportedFormats();
    return formatos.includes("qr_code") ? new window.BarcodeDetector({ formats: ["qr_code"] }) : null;
  } catch {
    return null;
  }
}

export default function QrScanner({ accent = C.texto, autoabrir = false }) {
  const router = useRouter();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const bucleRef = useRef(null);
  const ultimaRef = useRef(0); // cuándo se empezó a leer el último fotograma
  const detectorRef = useRef(null);
  const jsQRRef = useRef(null);
  const aperturaManual = useRef(false);
  const [activo, setActivo] = useState(false);
  const [linterna, setLinterna] = useState(null); // null = la cámara no tiene
  const [error, setError] = useState(null);
  const [ajeno, setAjeno] = useState(false);

  const [camara] = useState(() => crearCamaraCaja({
    pedir: () => {
      adelantarJsQR(); // mientras se abre la cámara
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    },
    preparar, limpiar, fallo,
  }));
  const { abrir: empezar, parar } = camara;

  function limpiar() {
    cancelAnimationFrame(bucleRef.current);
    bucleRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    streamRef.current = null;
    setActivo(false);
    setLinterna(null);
  }

  function leido(texto) {
    const serial = serialDeQr(texto);
    if (!serial) {
      // Un QR que no es una tarjeta (el de la carta, el del wifi): se avisa y se sigue.
      setAjeno(true);
      return false;
    }
    navigator.vibrate?.(60);
    parar();
    router.push(`/w/${serial}`);
    return true;
  }

  async function leerFotograma() {
    const v = videoRef.current;
    if (!v || v.readyState < v.HAVE_ENOUGH_DATA) return null;
    if (detectorRef.current) {
      const codigos = await detectorRef.current.detect(v);
      return codigos[0]?.rawValue || null;
    }
    jsQRRef.current ||= await pedirJsQR();
    const c = canvasRef.current;
    const escala = Math.min(1, ANCHO_JSQR / v.videoWidth);
    c.width = Math.round(v.videoWidth * escala);
    c.height = Math.round(v.videoHeight * escala);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(v, 0, 0, c.width, c.height);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    return jsQRRef.current(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data || null;
  }

  function bucle(vigente) {
    bucleRef.current = requestAnimationFrame(async (ahora) => {
      if (!vigente()) return;
      if (ahora - ultimaRef.current < CADA_LECTURA_MS) return bucle(vigente);
      ultimaRef.current = ahora;
      try {
        const texto = await leerFotograma();
        if (vigente() && texto && leido(texto)) return;
      } catch {
        // Un fotograma que no se pudo leer no es un error: se prueba con el siguiente.
      }
      if (vigente()) bucle(vigente);
    });
  }

  async function preparar(stream, vigente) {
    setError(null);
    setAjeno(false);
    const detector = await crearDetector();
    if (!vigente()) return;
    streamRef.current = stream;
    detectorRef.current = detector;
    const v = videoRef.current;
    v.srcObject = stream;
    v.setAttribute("playsinline", "true");
    await v.play();
    if (!vigente()) return;
    setActivo(true);
    const pista = stream.getVideoTracks()[0];
    if (pista?.getCapabilities?.().torch) setLinterna(false);
    bucle(vigente);
  }

  function fallo(e) {
    setError(e?.name === "NotAllowedError"
        ? "Sin permiso para la cámara. Dáselo en los ajustes del navegador para esta web."
        : "No se pudo abrir la cámara. Comprueba que ninguna otra app la está usando.");
  }

  async function alternarLinterna() {
    const pista = streamRef.current?.getVideoTracks()[0];
    if (!pista) return;
    try {
      await pista.applyConstraints({ advanced: [{ torch: !linterna }] });
      setLinterna(!linterna);
    } catch {
      setLinterna(null);
    }
  }

  // Volviendo de atender a un cliente (?escanear=1): si ya hay permiso, la
  // cámara se abre sola y el siguiente de la cola no espera.
  useEffect(() => {
    let autoPendiente = true;
    function ocultar() {
      camara.suspender();
    }
    function mostrar() {
      if (document.hidden) return ocultar();
      camara.volver();
    }
    document.addEventListener("visibilitychange", mostrar);
    window.addEventListener("pagehide", ocultar);
    window.addEventListener("pageshow", mostrar);
    const auto = autoabrir || new URLSearchParams(window.location.search).get("escanear") === "1";
    if (auto && navigator.permissions?.query) {
      navigator.permissions.query({ name: "camera" })
        .then((p) => {
          if (autoPendiente && !aperturaManual.current && !document.hidden && p.state === "granted") empezar();
        })
        .catch(() => {});
    }
    return () => {
      autoPendiente = false;
      document.removeEventListener("visibilitychange", mostrar);
      window.removeEventListener("pagehide", ocultar);
      window.removeEventListener("pageshow", mostrar);
      parar();
    };
  }, [camara, empezar, parar]);

  // Con la pantalla ya lista y sin que nadie espere, para cuando se toque «Escanear».
  useEffect(() => {
    const t = setTimeout(adelantarJsQR, 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ajeno) return;
    const t = setTimeout(() => setAjeno(false), 2500);
    return () => clearTimeout(t);
  }, [ajeno]);

  return (
    <div>
      {!activo && (
        <button onClick={() => { aperturaManual.current = true; empezar(); }} style={{ ...botonEscanear, background: accent }}>
          <span style={circulo}><Icono nombre="camara" tam={44} grosor={1.8} /></span>
          Escanear tarjeta
        </button>
      )}

      <div style={{ display: activo ? "block" : "none", position: "relative" }}>
        <video ref={videoRef} style={video} muted playsInline />
        <div style={marco} aria-hidden>
          {["tl", "tr", "bl", "br"].map((e) => <span key={e} style={esquina(e)} />)}
        </div>
        <div style={pista}>{ajeno ? "Ese QR no es una tarjeta de la tienda" : "Apunta al QR de la tarjeta"}</div>
      </div>

      {activo && (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          {linterna !== null && (
            <button onClick={alternarLinterna} style={{ ...botonSecundario, flex: 1, ...fila, ...(linterna ? { background: C.ojoFondo, borderColor: C.ojoBorde } : {}) }} aria-pressed={linterna}>
              <Icono nombre="linterna" tam={18} /> {linterna ? "Apagar luz" : "Linterna"}
            </button>
          )}
          <button onClick={parar} style={{ ...botonSecundario, flex: 1, ...fila }}>
            <Icono nombre="cerrar" tam={18} /> Cerrar cámara
          </button>
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: "none" }} />
      {error && <p role="alert" style={{ color: C.mal, fontSize: 14, margin: "10px 0 0" }}>{error}</p>}
    </div>
  );
}

// Lo único que se hace en esta pantalla casi siempre: que se acierte sin mirar.
const botonEscanear = {
  width: "100%", minHeight: "clamp(240px, calc(100dvh - 380px), 520px)", padding: "1.5rem 1rem", borderRadius: 28, border: 0, color: "#fff",
  fontWeight: 700, fontSize: "1.35rem", letterSpacing: "-0.01em", cursor: "pointer",
  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16,
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.25), 0 14px 30px rgba(0,0,0,.18)",
};
const circulo = {
  width: 92, height: 92, borderRadius: "50%", background: "rgba(255,255,255,.18)",
  display: "flex", alignItems: "center", justifyContent: "center",
};
const fila = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8 };
const video = { width: "100%", aspectRatio: "4 / 5", objectFit: "cover", borderRadius: 16, background: "#000", display: "block" };
const marco = { position: "absolute", inset: "14% 12% 22%", pointerEvents: "none" };
const esquina = (donde) => ({
  position: "absolute", width: 34, height: 34, borderColor: "#fff", borderStyle: "solid", borderWidth: 0,
  ...(donde[0] === "t" ? { top: 0, borderTopWidth: 4 } : { bottom: 0, borderBottomWidth: 4 }),
  ...(donde[1] === "l" ? { left: 0, borderLeftWidth: 4 } : { right: 0, borderRightWidth: 4 }),
  // 16 y no 14: el vidrio (EstiloModerno) vuelve panel todo lo que lleve «border-radius: 14px»,
  // y la esquina de arriba a la izquierda (la única que EMPIEZA por 14px) salía distinta.
  borderRadius: { tl: "16px 0 0 0", tr: "0 16px 0 0", bl: "0 0 0 16px", br: "0 0 16px 0" }[donde],
});
const pista = {
  position: "absolute", left: 12, right: 12, bottom: 14, textAlign: "center", color: "#fff", fontSize: 14,
  fontWeight: 600, textShadow: "0 1px 3px rgba(0,0,0,.6)",
};
