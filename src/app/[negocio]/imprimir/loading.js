import { EsqueletoGestion, PanelHueso } from "@/app/Esqueleto";

// Mientras el servidor lee la tienda: la escena y los pasos en gris.
export default function Cargando() {
  return (
    <EsqueletoGestion>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 20, alignItems: "start" }}>
        <PanelHueso alto={460} />
        <PanelHueso lineas={7} />
      </div>
    </EsqueletoGestion>
  );
}
