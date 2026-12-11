import Maqueta from "./Maqueta";

// ============================================================================
// MAQUETA DEL PANEL DEL DUEÑO EN EL MÓVIL (11-12-2026, lo pidió Víctor)
// ----------------------------------------------------------------------------
// Para probar en un teléfono cómo quedaría el manager como app: barra de abajo,
// menú lateral, pestañas de dentro que se deslizan. NO lee la base ni la sesión:
// todo es inventado y vive en Maqueta.js. Pública a propósito (PUBLICAS en
// lib/acceso.js) para abrirla desde un QR sin entrar; no lleva nada de nadie.
// Cuando se decida el diseño, esto se borra y se lleva a [negocio].
// ============================================================================

export const metadata = {
  title: "Maqueta del panel",
  robots: { index: false, follow: false },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Pagina() {
  return <Maqueta />;
}
