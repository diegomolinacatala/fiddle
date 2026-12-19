import { EsqueletoGestion, PanelHueso } from "@/app/Esqueleto";

// Mientras el servidor lee el negocio: el panel de ajustes en gris.
export default function Cargando() {
  return (
    <EsqueletoGestion>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(340px, 100%), 1fr))", gap: 20, alignItems: "start" }}>
        <PanelHueso lineas={3} />
        <PanelHueso lineas={2} />
        <PanelHueso lineas={4} />
      </div>
    </EsqueletoGestion>
  );
}
