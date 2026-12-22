"use client";

import Icono from "@/app/Icono";
import { conPrograma } from "@/lib/tipos/motor";
import { Escenario, Panel, usePasos } from "./Marco";

// ============================================================================
// PASO 3: PRUÉBALA EN TU MÓVIL (opcional)
// ----------------------------------------------------------------------------
// Con la tarjeta DE VERDAD, no con una maqueta: el QR de la tienda funciona desde
// el primer minuto (lib/primerosPasos.js). El dueño se la saca, suma un punto desde
// la caja con el código de 3 caracteres y ve cambiar su tarjeta y sonar el aviso.
// Es también la demo que hacemos en el mostrador cuando vendemos fiddle en persona.
// En el ordenador, el QR grande para escanearlo; en el móvil, el botón.
// ============================================================================

export default function PasoPrueba() {
  const { n, slug, qr, tapUrl, seguir } = usePasos();
  return (
    <>
      <Escenario etiqueta="El QR de tu tarjeta, para escanearlo con el móvil" className="pp-prueba-escena">
        <figure className="pp-prueba-qr">
          <img src={qr.src} alt={`QR para sacar la tarjeta de ${n.nombre}`} />
          <figcaption>Escanéalo con la cámara del móvil</figcaption>
        </figure>
      </Escenario>
      <Panel
        titulo="Pruébala en tu móvil"
        pista="Es la de verdad: lo que verán tus clientes."
        principal={{ texto: "Ya la he probado", onClick: seguir }}
        className="pp-prueba-cuerpo"
      >
        <ol className="pp-prueba-lista">
          <li>Sácate la tarjeta con el QR, o con este botón si ya estás en el móvil.</li>
          <li>Abre la caja y escribe el código de 3 caracteres que sale bajo el QR de tu tarjeta.</li>
          <li>{conPrograma(n) ? "Toca uno de sus botones" : "Suma un punto"}: tu tarjeta cambia y te llega el aviso.</li>
        </ol>
        <div className="pp-qr-acciones">
          <a className="pp-qr-accion pp-solo-movil" href={tapUrl} target="_blank" rel="noopener noreferrer">
            <Icono nombre="cartera" tam={18} /> Sacar mi tarjeta
          </a>
          <a className="pp-qr-accion" href={`/${slug}/caja`} target="_blank" rel="noopener noreferrer">
            <Icono nombre="qr" tam={18} /> Abrir la caja
          </a>
        </div>
      </Panel>
    </>
  );
}

export const cssPrueba = `
.pp-prueba-escena{display:grid;place-items:center}
.pp-prueba-qr{margin:0;display:grid;justify-items:center;gap:14px}
.pp-prueba-qr img{width:min(240px,52vw);aspect-ratio:1;padding:16px;background:#fff;border-radius:20px;box-shadow:0 10px 30px rgba(16,20,28,.14)}
.pp-prueba-qr figcaption{font-size:14px;font-weight:600;color:var(--tinta)}
.pp-prueba-lista{margin:0;padding-left:20px;display:grid;gap:8px;font-size:15px;line-height:1.4;color:var(--tinta)}
/* En el móvil el QR no se puede escanear con el mismo móvil: va el botón; con ratón, el QR basta. */
@media (hover:hover) and (pointer:fine){.pp-solo-movil{display:none!important}}
`;
