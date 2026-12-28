import CaraDelPase from "@/app/CaraDelPase";
import { estadoDe } from "@/lib/resumen";
import { conAbierto } from "@/lib/planes";

/**
 * La tarjeta de la banda con su QR y su código debajo: lo que se enseña en caja. La pinta la
 * página en el servidor y, si la caja la toca con ella abierta, el navegador (CaraViva.js): una
 * sola pieza para los dos, sin nada que sea solo de uno.
 * `qr`: el código ya hecho imagen (lib/imagenQr.js). `nueva`: la banda acaba de cambiar.
 */
export default function CaraConQr({ cliente, negocio, qr, nueva = false }) {
  const t = negocio.tema;
  return (
    // «Abierto hasta…» como en Wallet: si la tienda lo apaga (Ajustes) o no va en su plan, tampoco aquí.
    <CaraDelPase cliente={cliente} negocio={negocio} horario={conAbierto(negocio) ? negocio.horario : null} claseBanda={nueva ? "banda nueva" : "banda"} ancho={320}>
      <div style={{ display: "grid", placeItems: "center", padding: "20px 18px 22px" }}>
        <div style={cajaQr}>
          <img src={qr} alt="Código QR" width={196} height={196} />
        </div>
        <div style={{ ...codigo, color: t.ink }} aria-label={`Código ${cliente.codigo.split("").join(" ")}`}>{cliente.codigo}</div>
      </div>

      {estadoDe(cliente, negocio).usado && <div className="sello-usado" aria-hidden>Usado</div>}
    </CaraDelPase>
  );
}

const cajaQr = { background: "#fff", padding: 12, borderRadius: 14, boxShadow: "0 0 0 1px rgba(0,0,0,.06)" };

const codigo = {
  marginTop: 10,
  fontSize: 20,
  fontWeight: 700,
  letterSpacing: 6,
  paddingLeft: 6, // compensa el espaciado de la última letra
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
};
