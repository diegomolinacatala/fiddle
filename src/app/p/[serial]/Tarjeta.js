"use client";

import dynamic from "next/dynamic";
import { useTarjetaEnVivo } from "./telefono";
import Acciones from "./Acciones";
import Novedad from "./Novedad";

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
//
// Llega PINTADA del servidor (`pintada`: CaraConQr.js), con el QR ya hecho: se ve con la
// página, sin esperar a nada, y el móvil no se baja el código que dibuja los pases. Ese llega
// cuando la caja la toca con ella abierta (cambio.js), y desde ahí la dibuja el navegador.
// ============================================================================

const TarjetaPoster = dynamic(() => import("./TarjetaPoster"));
// Sin pintar: la que lleva una foto en la banda, que pone el navegador (fotoBanda.js).
const CaraViva = dynamic(() => import("./CaraViva"));

const TITULOS = { sello: "Punto añadido", completa: "Cartilla completa", canje: "Premio canjeado", guardado: "Premio guardado" };

/** La de la banda de siempre y la de pantalla completa: cada tienda, la suya. */
export default function Tarjeta({ serial, inicial, pedido = "", ...resto }) {
  const vivo = useTarjetaEnVivo(serial, inicial, pedido);
  const Cara = vivo.datos.completa ? TarjetaPoster : TarjetaDePuntos;
  return <Cara serial={serial} vivo={vivo} pedido={pedido} {...resto} />;
}

function TarjetaDePuntos({ serial, vivo, pintada, qr, plataforma, appleUrl, googleUrl, clavePush, amigos, demo }) {
  const { datos, novedad, cerrarNovedad, Cara } = vivo;
  const { cliente, negocio } = datos;
  const t = negocio.tema;
  const Viva = Cara || CaraViva;

  return (
    <main style={{ ...pagina, background: t.pageBg, color: t.pageInk }}>
      <style>{css}</style>

      {novedad && (
        <Novedad key={novedad.id} {...novedad.colores} onCerrar={cerrarNovedad}
          titulo={negocio.tipo === "descuento" && novedad.tipo === "canje" ? "Cupón usado" : TITULOS[novedad.tipo] || negocio.nombre} texto={novedad.cuerpo} />
      )}

      <div style={{ width: "100%", maxWidth: 400 }}>
        {/* `Cara` llega con el primer cambio: hasta entonces vale la que pintó el servidor. */}
        {pintada && !Cara ? pintada : <Viva cliente={cliente} negocio={negocio} qr={qr} nueva={Boolean(novedad)} />}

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
          amigos={amigos}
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

const css = `
.banda.nueva{animation:banda .7s cubic-bezier(.2,.9,.3,1.3)}
@keyframes banda{0%{transform:scale(.96);filter:brightness(1.25)}100%{transform:none;filter:none}}
.sello-usado{position:absolute;top:44%;left:50%;transform:translate(-50%,-50%) rotate(-12deg);
  padding:6px 22px;border:3px solid currentColor;border-radius:10px;font-size:28px;font-weight:800;
  letter-spacing:4px;text-transform:uppercase;opacity:.55;pointer-events:none}
@media (prefers-reduced-motion: reduce){.banda.nueva{animation:none}}
`;
