"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Icono from "@/app/Icono";
import { fraseDePrograma } from "@/lib/tipos/motor";
import EditorPrograma from "../manager/EditorPrograma";
import EscenaPoster from "./EscenaPoster";
import { Escenario, Panel, usePasos } from "./Marco";

// ============================================================================
// PASO 1 CON UN TIPO DE TARJETA NUEVO (lib/tipos)
// ----------------------------------------------------------------------------
// Las pantallas de siempre preguntan por puntos, metas y casillas. Aquí la tarjeta ya viene
// hecha con lo de su tipo y su sector: se enseña, se lee cómo funciona y, si quiere cambiar
// algo, se abre el editor de verdad (el de Tienda), no una versión recortada que mantener.
// ============================================================================

export default function PasoTarjetaPrograma() {
  const { n, setN, slug, qr, tapUrl, seguir } = usePasos();
  const [editando, setEditando] = useState(false);
  const cerrarYSeguir = () => { setEditando(false); seguir(); };
  return (
    <>
      <Escenario etiqueta="Vista previa de tu tarjeta"><EscenaPoster n={n} qr={qr} /></Escenario>
      <Panel titulo="Tu tarjeta" pista={fraseDePrograma(n)} principal={{ texto: "Me gusta así", onClick: seguir }}>
        <div className="pp-qr-acciones">
          <button type="button" className="pp-qr-accion" onClick={() => setEditando(true)}><Icono nombre="editar" tam={18} /> Cambiar algo</button>
        </div>
      </Panel>
      {/* Fuera de la página: un padre con vidrio atraparía a un `position: fixed`. */}
      {editando && createPortal(
        <EditorPrograma
          inicial={n} slug={slug} origin={new URL(tapUrl).origin}
          onCerrar={() => setEditando(false)}
          onGuardado={(data) => { setN((a) => ({ ...data, primerosPasos: a.primerosPasos })); cerrarYSeguir(); }}
          onConfirmarDiseno={cerrarYSeguir}
        />,
        document.body,
      )}
    </>
  );
}
