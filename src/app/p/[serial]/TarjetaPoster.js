"use client";

import CaraPoster, { LETRAS_DEL_PIE } from "@/app/CaraPoster";
import Icono from "@/app/Icono";
import AbiertoAhora from "@/app/AbiertoAhora";
import { tinte } from "@/app/ui";
import { esColorClaro } from "@/lib/apple/dibujo";
import { conAbierto, promoDe } from "@/lib/planes";
import { versionDe } from "@/lib/rutasImagen";
import { camposDelPoster, comoFunciona, llevaPin } from "@/lib/apple/pase";
import { detalleDeTarjeta, versionDeTarjeta } from "@/lib/poster/clasicas";
import Acciones from "./Acciones";
import Novedad from "./Novedad";

// ============================================================================
// LA TARJETA WEB A PANTALLA COMPLETA
// ----------------------------------------------------------------------------
// La misma regla que la de puntos: nada inventado. El dibujo es el del pase (/api/poster),
// los campos los de camposDelPoster() y las listas las de detalleDeTarjeta(): no sabe si es
// cashback, un bono o una cartilla de puntos. La página se pinta del color de la tarjeta.
// ============================================================================

export default function TarjetaPoster({ serial, vivo, pedido = "", qr, plataforma, appleUrl, googleUrl, clavePush, amigos, demo }) {
  const { datos: { cliente, negocio, paleta: p }, novedad, cerrarNovedad } = vivo;
  const detalle = detalleDeTarjeta(cliente, negocio), como = comoFunciona(negocio);
  // El mensaje (el suyo o, si no, la promo de todos) va en el pie de la tarjeta. Aquí, entero, si allí se corta.
  const mensaje = cliente.promos_no ? null : cliente.mensaje || promoDe(negocio);
  // `v` cambia con cada movimiento y `h` con el diseño de la tienda: el navegador pide otra.
  const src = `/api/poster/${serial}?v=${versionDeTarjeta(cliente, negocio)}&h=${versionDe(negocio)}${pedido ? `&${pedido}` : ""}`;
  const colores = { "--t": p.tinta, "--s": p.suave, "--a": p.acento, "--velo": tinte(p.tinta, 8), "--raya": tinte(p.tinta, 14) };

  return (
    <main style={{ ...pagina, ...colores, background: `radial-gradient(130% 70% at 50% 0%, ${p.fondo2}, ${p.fondo} 72%) ${p.fondo}`, color: p.tinta }}>
      <style>{css}</style>
      {novedad && (
        <Novedad key={novedad.id} titulo={negocio.nombre} texto={novedad.cuerpo} onCerrar={cerrarNovedad}
          fondo={p.acento} tinta={p.fondo} />
      )}

      <div style={{ width: "100%", maxWidth: 400 }}>
        <CaraPoster src={src} campos={camposDelPoster(cliente, negocio)} paleta={p} qr={qr} codigo={cliente.codigo} nombre={negocio.nombre} ancho={400}
          estilo={{ boxShadow: "0 0 0 1px var(--raya), 0 24px 48px -20px rgba(0,0,0,.5)" }} />

        {conAbierto(negocio) && negocio.horario && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 14 }}><AbiertoAhora horario={negocio.horario} /></div>
        )}
        <p style={{ fontSize: 13, textAlign: "center", margin: "10px 8px 0", color: p.suave, lineHeight: 1.45 }}>
          Enseña el QR en caja. Si no se deja leer, di tu código: <strong style={{ letterSpacing: 1, color: p.tinta }}>{cliente.codigo}</strong>
        </p>

        {mensaje?.length > LETRAS_DEL_PIE && (
          <section className="tp-bloque" style={{ display: "flex", gap: 12 }}>
            <span style={{ color: p.acento, flexShrink: 0 }}><Icono nombre="megafono" tam={20} /></span>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.4, overflowWrap: "anywhere" }}>{mensaje}</p>
          </section>
        )}

        <Acciones serial={serial} negocio={negocio} plataforma={plataforma} appleUrl={appleUrl} googleUrl={googleUrl} clavePush={clavePush} amigos={amigos}
          accent={esColorClaro(p.fondo) ? p.tinta : p.fondo2} />

        {detalle.map((grupo) => (
          <section key={grupo.titulo} className="tp-bloque">
            <h2>{grupo.titulo}</h2>
            <ul>{grupo.filas.map((f, i) => <Fila key={`${i}-${f.titulo}`} f={f} />)}</ul>
          </section>
        ))}

        {como && (
          <section className="tp-bloque">
            <h2>Cómo funciona</h2>
            <p style={{ margin: "8px 0 0", fontSize: 14.5, lineHeight: 1.5, overflowWrap: "anywhere" }}>{como}</p>
          </section>
        )}

        {demo && (
          <p style={{ textAlign: "center", fontSize: 13, marginTop: 18 }}>
            <a href={`/w/${serial}`} style={{ color: "inherit", fontWeight: 600 }}>Abrir la vista de caja (modo demo)</a>
          </p>
        )}
        <p style={{ textAlign: "center", fontSize: 12, marginTop: 18, color: p.suave, display: "flex", gap: 18, justifyContent: "center", flexWrap: "wrap" }}>
          {/* El PIN de una tarjeta con dinero no sale aquí: esta página se abre con el serial,
              que va en el QR. Allí se comprueba que el móvil es el suyo (lib/gestion.js). */}
          <a href={`/p/${serial}/datos`} style={{ color: "inherit" }}>{llevaPin(negocio) ? "Tu PIN y tus datos" : "Tu tarjeta y tus datos"}</a>
          <a href={`/privacidad?b=${negocio.slug}`} style={{ color: "inherit" }}>Privacidad</a>
        </p>
      </div>
    </main>
  );
}

/** Una fila de detalleDePrograma: { titulo, valor?, detalle?, hecho?, progreso? }. */
function Fila({ f }) {
  return (
    <li>
      {typeof f.hecho === "boolean" && (
        <span className={f.hecho ? "tp-hecho si" : "tp-hecho"} role="img" aria-label={f.hecho ? "Conseguido" : "Por conseguir"}>
          {f.hecho && <Icono nombre="check" tam={13} />}
        </span>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "baseline", justifyContent: "space-between" }}>
          <span style={{ minWidth: 0, overflowWrap: "anywhere", opacity: f.hecho === false ? 0.78 : 1 }}>{f.titulo}</span>
          {f.valor != null && f.valor !== "" && <strong style={{ fontWeight: 650, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{f.valor}</strong>}
        </div>
        {f.detalle && <div style={{ fontSize: 13, color: "var(--s)", marginTop: 2, lineHeight: 1.35 }}>{f.detalle}</div>}
        {Number.isFinite(f.progreso) && (
          <div className="tp-barra" aria-hidden><i style={{ width: `${Math.max(0, Math.min(1, f.progreso)) * 100}%` }} /></div>
        )}
      </div>
    </li>
  );
}

const pagina = {
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "max(20px, env(safe-area-inset-top)) 16px max(32px, env(safe-area-inset-bottom))",
};

const css = `
.tp-bloque{margin-top:14px;padding:16px 18px;border-radius:20px;background:var(--velo)}
.tp-bloque h2{margin:0;font-size:13px;font-weight:600;color:var(--s)}
.tp-bloque ul{list-style:none;margin:4px 0 -8px;padding:0}
.tp-bloque li{display:flex;gap:12px;align-items:flex-start;padding:11px 0;font-size:15px;line-height:1.35}
.tp-bloque li+li{border-top:1px solid var(--raya)}
.tp-hecho{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--raya);display:grid;place-items:center;flex-shrink:0}
.tp-hecho.si{border-color:var(--a);color:var(--a)}
.tp-barra{height:5px;border-radius:3px;background:var(--raya);margin-top:8px;overflow:hidden}
.tp-barra i{display:block;height:100%;border-radius:3px;background:var(--a)}
`;
