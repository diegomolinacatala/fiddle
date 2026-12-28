import Icono from "@/app/Icono";
import { RELOJ_VIVO_MIN } from "@/lib/automatizaciones";
import { C, aviso, RADIO } from "@/app/ui";

/** `aMano`: si en esa pantalla hay «Enviar ahora» (las reglas a medida sí; las metas no). */
export default function EstadoReloj({ ultimo, aMano = true }) {
  const minutos = ultimo ? Math.round((Date.now() - Date.parse(ultimo)) / 60000) : null;
  if (minutos !== null && minutos <= RELOJ_VIVO_MIN) {
    return (
      <p style={{ ...lineaHorario, color: C.ok, background: C.okFondo, borderColor: C.okBorde }}>
        <Icono nombre="check" tam={16} />
        Funcionando · último repaso {minutos < 1 ? "hace un momento" : `hace ${minutos} min`}.
      </p>
    );
  }
  return (
    <div style={{ ...aviso(false), display: "flex", gap: 10, alignItems: "flex-start" }}>
      <Icono nombre="alerta" tam={18} style={{ marginTop: 1 }} />
      <span>
        {minutos === null
          ? `Todavía no están saliendo: falta conectar el reloj que los revisa cada 15 minutos. Es un paso de una sola vez que hace fiddle.${aMano ? " Mientras, puedes prepararlos y mandar cualquiera con «Enviar ahora»." : ""}`
          : `El reloj no pasa desde hace ${minutos < 120 ? `${minutos} minutos` : `${Math.round(minutos / 60)} horas`}: los avisos automáticos están parados. Avisa a fiddle.`}
      </span>
    </div>
  );
}

export const lineaHorario = {
  display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: 0, fontSize: 13.5, color: C.suave,
  padding: "10px 13px", border: `1px solid ${C.borde}`, borderRadius: RADIO.boton, background: C.panel,
};
