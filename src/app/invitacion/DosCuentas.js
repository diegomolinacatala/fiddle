import Icono from "@/app/Icono";
import { C } from "@/app/ui";

// Antes de pedir nada, para qué es cada acceso. Pasaba a menudo: le mandábamos el
// enlace y el dueño no sabía para qué era la contraseña ni por qué había dos. Son
// dos cuentas con poderes muy distintos y eso tiene que leerse en un vistazo: la
// suya lo ve todo; la de la caja solo suma puntos.
//
// `montada`: él entra con un código al correo (sin contraseña) y la caja con un
// código de cifras. Si no, los dos con contraseña (alta normal).
export default function DosCuentas({ montada }) {
  const filas = [
    {
      icono: "correo",
      titulo: "Tu cuenta, con tu correo",
      texto: montada
        ? "Para ti. Cambias la tarjeta, mandas promociones y ves a tus clientes. Sin contraseña: cada vez te llega un código al correo."
        : "Para ti. Cambias la tarjeta, mandas promociones y ves a tus clientes.",
    },
    {
      icono: "movil",
      titulo: "La cuenta de la caja",
      texto: montada
        ? "Para el móvil o la tablet del mostrador, con un código de cifras. Solo escanea la tarjeta del cliente y suma puntos: quien lo sepa no ve tus clientes ni cambia nada."
        : "Para el móvil o la tablet del mostrador. Solo escanea la tarjeta del cliente y suma puntos: quien la sepa no ve tus clientes ni cambia nada.",
    },
  ];
  return (
    <section aria-label="Para qué es cada cuenta" style={caja}>
      <p style={cabecera}>Vas a tener dos accesos</p>
      {filas.map((f) => (
        <div key={f.icono} style={fila}>
          <span style={cuadro} aria-hidden="true"><Icono nombre={f.icono} tam={18} /></span>
          <div>
            <p style={tituloFila}>{f.titulo}</p>
            <p style={textoFila}>{f.texto}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

const caja = { display: "grid", gap: 12, padding: "14px 16px", margin: "0 0 12px", borderRadius: 12, background: C.panelSuave, border: `1px solid ${C.borde}` };
const cabecera = { margin: 0, fontSize: 12, fontWeight: 650, letterSpacing: "0.04em", textTransform: "uppercase", color: C.tenue };
const fila = { display: "grid", gridTemplateColumns: "34px minmax(0, 1fr)", gap: 12, alignItems: "start" };
const cuadro = { width: 34, height: 34, borderRadius: 9, display: "grid", placeItems: "center", background: C.panel, border: `1px solid ${C.borde}`, color: C.texto };
const tituloFila = { margin: "1px 0 2px", fontSize: 14, fontWeight: 650, color: C.texto };
const textoFila = { margin: 0, fontSize: 13, lineHeight: 1.45, color: C.suave };
