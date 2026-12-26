"use client";

import Icono from "@/app/Icono";
import { Escenario, Panel, usePasos } from "./Marco";
import EscenaQr from "./EscenaQr";
import CartelImpreso from "./CartelImpreso";

// El mostrador: el QR de la tienda. La escena enseña la historia entera (el QR, el
// cartel del mostrador, un cliente que lo escanea y se lleva la tarjeta); el panel
// solo da dos salidas para tenerlo en papel o en fichero. El dueño confirma que ya lo tiene.
export default function PasoQr() {
  const { n, qr, slug, quieto, seguir } = usePasos();
  return (
    <>
      <Escenario etiqueta="Un cliente escanea el QR del mostrador y se lleva tu tarjeta al móvil" className="pp-qr-escena">
        <EscenaQr n={n} qr={qr} quieto={quieto} />
      </Escenario>
      <Panel
        titulo="Tu QR del mostrador"
        pista="Imprime el cartel o guarda el QR y ponlo en el mostrador: tus clientes lo escanean y se llevan la tarjeta."
        principal={{ texto: "Ya tengo el QR preparado", onClick: seguir }}
        className="pp-qr-cuerpo"
      >
        <div className="pp-qr-acciones">
          <button type="button" className="pp-qr-accion" data-uso="Primeros pasos: imprimir cartel" onClick={() => window.print()}>
            <Icono nombre="nota" tam={18} /> Imprimir cartel
          </button>
          <a className="pp-qr-accion" data-uso="Primeros pasos: descargar QR" href={qr.src} download={`qr-${slug}.svg`}>
            <Icono nombre="descargar" tam={18} /> Descargar QR
          </a>
        </div>
      </Panel>
      <CartelImpreso nombre={n.nombre} qrSrc={qr.src} tono={n.tema.cardBg} />
    </>
  );
}
