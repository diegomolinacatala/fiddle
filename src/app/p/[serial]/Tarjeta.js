"use client";

import QrImagen from "@/app/QrImagen";
import CaraDelPase from "@/app/CaraDelPase";
import { useConFotoBanda } from "@/app/fotoBanda";
import { colorDelPase, esColorClaro } from "@/lib/apple/dibujo";
import { estadoDe } from "@/lib/resumen";
import { conAbierto } from "@/lib/planes";
import { conPrograma } from "@/lib/tipos/motor";
import { useTarjetaEnVivo } from "./telefono";
import Acciones from "./Acciones";
import Novedad from "./Novedad";
import TarjetaPoster from "./TarjetaPoster";

// ============================================================================
// LA TARJETA WEB
// ----------------------------------------------------------------------------
// Misma regla que la vista previa del manager: nada inventado. Los campos salen
// de camposDelPase() y el dibujo de stripDelPase() y svgLogo(), los mismos que
// arman el .pkpass. Así la tarjeta de un Android y el pase de un iPhone dicen
// lo mismo y se ven de la misma familia, y un tema nuevo sale solo en las dos.
//
// La disposición es la del pase de Apple (cabecera, banda a sangre, campos y
// código), con la tipografía del sistema y un QR grande: esto se enseña en caja.
// ============================================================================

const TITULOS = { sello: "Punto añadido", completa: "Cartilla completa", canje: "Premio canjeado", guardado: "Premio guardado" };

/** La de puntos (o cupón) y la de pantalla completa de los tipos de lib/tipos: cada tienda, la suya. */
export default function Tarjeta({ serial, inicial, pedido = "", ...resto }) {
  const vivo = useTarjetaEnVivo(serial, inicial, pedido);
  const Cara = conPrograma(vivo.datos.negocio) ? TarjetaPoster : TarjetaDePuntos;
  return <Cara serial={serial} vivo={vivo} pedido={pedido} {...resto} />;
}

function TarjetaDePuntos({ serial, vivo, qrTexto, plataforma, appleUrl, googleUrl, clavePush, demo }) {
  const { datos, novedad, cerrarNovedad } = vivo;
  const { cliente, negocio } = datos;
  const t = negocio.tema;
  const e = estadoDe(cliente, negocio);
  // Sobre la página (pageBg) destaca el color del pase, no el de la tienda: en
  // los diseños de kit el fondo ya es el de la tienda.
  const aviso = colorDelPase(t);
  // La foto de la banda, si la lleva, dentro del dibujo (fotoBanda.js).
  const conFoto = useConFotoBanda(negocio);

  return (
    <main style={{ ...pagina, background: t.pageBg, color: t.pageInk }}>
      <style>{css}</style>

      {novedad && (
        <Novedad key={novedad.id} fondo={aviso} tinta={esColorClaro(aviso) ? "#1b1e23" : "#fff"} onCerrar={cerrarNovedad}
          titulo={e.esCupon && novedad.tipo === "canje" ? "Cupón usado" : TITULOS[novedad.tipo] || negocio.nombre} texto={novedad.cuerpo} />
      )}

      <div style={{ width: "100%", maxWidth: 400 }}>
        {/* «Abierto hasta…» como en Wallet: si la tienda lo apaga (Ajustes) o no va en su plan, tampoco aquí. */}
        <CaraDelPase cliente={cliente} negocio={conFoto} horario={conAbierto(negocio) ? negocio.horario : null} claseBanda={novedad ? "banda nueva" : "banda"} ancho={320}>
          <div style={{ display: "grid", placeItems: "center", padding: "20px 18px 22px" }}>
            <div style={cajaQr}>
              <QrImagen texto={qrTexto} lado={196} />
            </div>
            <div style={{ ...codigo, color: t.ink }} aria-label={`Código ${cliente.codigo.split("").join(" ")}`}>{cliente.codigo}</div>
          </div>

          {e.usado && <div className="sello-usado" aria-hidden>Usado</div>}
        </CaraDelPase>

        <p style={{ fontSize: 13, textAlign: "center", margin: "14px 8px 0", opacity: 0.8, lineHeight: 1.45 }}>
          Enseña el QR en caja. Si no se deja leer, di tu código: <strong style={{ letterSpacing: 1 }}>{cliente.codigo}</strong>
        </p>

        <Acciones
          serial={serial}
          negocio={negocio}
          plataforma={plataforma}
          appleUrl={appleUrl}
          googleUrl={googleUrl}
          clavePush={clavePush}
        />

        {demo && (
          <p style={{ textAlign: "center", fontSize: 13, marginTop: 18 }}>
            <a href={`/w/${serial}`} style={{ color: "inherit", fontWeight: 600 }}>Abrir la vista de caja (modo demo)</a>
          </p>
        )}
        <p style={{ textAlign: "center", fontSize: 12, marginTop: 18, opacity: 0.7, display: "flex", gap: 18, justifyContent: "center", flexWrap: "wrap" }}>
          {/* Dejar las promos, descargar sus datos o borrarla. Pide la cookie del
              teléfono que la sacó (o la llave del pase): el enlace solo no basta. */}
          <a href={`/p/${serial}/datos`} style={{ color: "inherit" }}>Tu tarjeta y tus datos</a>
          <a href={`/privacidad?b=${negocio.slug}`} style={{ color: "inherit" }}>Privacidad</a>
        </p>
      </div>
    </main>
  );
}

const pagina = {
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "max(22px, env(safe-area-inset-top)) 16px max(32px, env(safe-area-inset-bottom))",
};

const cajaQr = { background: "#fff", padding: 12, borderRadius: 14, boxShadow: "0 0 0 1px rgba(0,0,0,.06)" };

const codigo = {
  marginTop: 10,
  fontSize: 20,
  fontWeight: 700,
  letterSpacing: 6,
  paddingLeft: 6, // compensa el espaciado de la última letra
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

const css = `
.banda.nueva{animation:banda .7s cubic-bezier(.2,.9,.3,1.3)}
@keyframes banda{0%{transform:scale(.96);filter:brightness(1.25)}100%{transform:none;filter:none}}
.sello-usado{position:absolute;top:44%;left:50%;transform:translate(-50%,-50%) rotate(-12deg);
  padding:6px 22px;border:3px solid currentColor;border-radius:10px;font-size:28px;font-weight:800;
  letter-spacing:4px;text-transform:uppercase;opacity:.55;pointer-events:none}
@media (prefers-reduced-motion: reduce){.banda.nueva{animation:none}}
`;
