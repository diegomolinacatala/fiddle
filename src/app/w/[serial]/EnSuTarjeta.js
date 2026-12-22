import Icono from "@/app/Icono";
import { RADIO, legible } from "@/app/ui";

// Lo que comparten la ficha de puntos (TarjetaCaja) y la de los tipos nuevos (CajaPrograma).

/** El mensaje que traía en su tarjeta al llegar: la caja tiene que verlo para aplicarlo. */
export function EnSuTarjeta({ mensaje, accent }) {
  return (
    <div role="note" style={{ ...caja, borderColor: `${accent}66`, background: `${accent}0d` }}>
      <span style={{ color: accent, display: "inline-flex", marginTop: 2 }}><Icono nombre="megafono" tam={18} /></span>
      <div>
        <div style={{ fontSize: 11, fontWeight: 650, letterSpacing: 0.6, textTransform: "uppercase", color: legible(accent) }}>En su tarjeta pone</div>
        <div style={{ fontSize: 15, fontWeight: 500, marginTop: 2 }}>{mensaje}</div>
      </div>
    </div>
  );
}

/** "Le ha llegado al iPhone" / "…al Android": que la caja sepa que el cliente se ha enterado. */
export function resumenAviso(a) {
  if (!a) return null;
  const donde = [
    a.avisados > 0 && "iPhone",
    (a.web > 0 || a.google > 0) && "Android",
  ].filter(Boolean);
  return donde.length ? `Aviso enviado a su ${donde.join(" y su ")}.` : null;
}

const caja = { display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 14px", marginBottom: 12, border: "1px solid", borderRadius: RADIO.fila };
