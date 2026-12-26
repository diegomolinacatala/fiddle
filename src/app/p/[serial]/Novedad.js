"use client";

import Icono from "@/app/Icono";

/** Lo que acaba de pasar en la caja, en lo alto de la tarjeta web, aunque no haya avisos activados. */
export default function Novedad({ titulo, texto, fondo, tinta, onCerrar }) {
  return (
    <div role="status" className="novedad" style={{ background: fondo, color: tinta }}>
      <style>{css}</style>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: "block", fontSize: 15 }}>{titulo}</strong>
        <span style={{ fontSize: 14, opacity: 0.92 }}>{texto}</span>
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar" style={cerrar}>
        <Icono nombre="cerrar" tam={18} />
      </button>
    </div>
  );
}

const cerrar = {
  border: 0,
  background: "rgba(255,255,255,.18)",
  color: "inherit",
  width: 32,
  height: 32,
  borderRadius: 16,
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  flexShrink: 0,
};

const css = `
.novedad{position:fixed;z-index:10;top:max(12px,env(safe-area-inset-top));left:12px;right:12px;margin:0 auto;max-width:420px;
  display:flex;align-items:center;gap:12px;padding:12px 12px 12px 16px;border-radius:16px;color:#fff;
  box-shadow:0 12px 30px -8px rgba(0,0,0,.45);animation:baja .35s ease-out}
@keyframes baja{from{transform:translateY(-120%);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion: reduce){.novedad{animation:none}}
`;
