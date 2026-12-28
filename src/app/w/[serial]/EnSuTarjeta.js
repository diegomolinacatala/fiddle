import Icono from "@/app/Icono";
import { RADIO, legible } from "@/app/ui";
import { textoPuntos } from "@/lib/amigos";

// Lo que comparten la ficha de puntos (TarjetaCaja) y la de los tipos nuevos (CajaPrograma).

/** El mensaje que traía en su tarjeta al llegar: la caja tiene que verlo para aplicarlo. */
export const EnSuTarjeta = ({ mensaje, accent }) => <Recuadro icono="megafono" titulo="En su tarjeta pone" accent={accent}>{mensaje}</Recuadro>;

/** Le invitó un amigo y es su primera vez (lib/amigos.js): por qué al sumarle uno salen más. */
export const VieneInvitado = ({ puntos, negocio, accent }) => (
  <Recuadro icono="invitar" titulo="Viene invitado por un amigo" accent={accent}>Al darle su primer punto, {textoPuntos(puntos, negocio, "más")} para cada uno. Se suman solos.</Recuadro>
);

function Recuadro({ icono, titulo, accent, children }) {
  return (
    <div role="note" style={{ ...caja, borderColor: `${accent}66`, background: `${accent}0d` }}>
      <span style={{ color: legible(accent), display: "inline-flex", marginTop: 2 }}><Icono nombre={icono} tam={18} /></span>
      <div>
        <div style={{ fontSize: 11, fontWeight: 650, letterSpacing: 0.6, textTransform: "uppercase", color: legible(accent) }}>{titulo}</div>
        <div style={{ fontSize: 15, fontWeight: 500, marginTop: 2 }}>{children}</div>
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
