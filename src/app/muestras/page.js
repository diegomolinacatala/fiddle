import LogoFiddle from "@/app/LogoFiddle";
import { fuenteWeb } from "@/app/fuenteWeb";
import { CLAVES_TIPOS, TIPOS } from "@/lib/tipos/motor";
import CaraAlLlegar from "./CaraAlLlegar";
import { css } from "./estilo";
import { caraDe, soloEnPruebas, tiendaDeMuestra } from "./datos";

// ============================================================================
// LAS MUESTRAS (/muestras, solo la web de dev y local)
// ----------------------------------------------------------------------------
// Para abrir en el iPhone desde un QR y probar cada tipo de tarjeta y cada diseño a pantalla
// completa. Pública a propósito, como /maqueta: todo es inventado (lib/tiposDePrueba.js).
// ============================================================================

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = { title: "Muestras de tarjetas", robots: { index: false, follow: false } };
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Muestras() {
  soloEnPruebas();
  const tipos = [];
  for (const tipo of CLAVES_TIPOS) {
    const negocio = await tiendaDeMuestra(tipo);
    tipos.push({ tipo, tienda: negocio.nombre, cara: await caraDe(negocio, tipo, 1) });
  }

  return (
    <main className={`mu claro ${fuenteWeb.className}`}>
      <style>{css}</style>
      <div className="mu-dentro">
        <LogoFiddle tam={26} />
        <h1 style={{ marginTop: 34 }}>Todas las tarjetas</h1>
        <ul className="mu-tipos">
          {tipos.map(({ tipo, tienda, cara }) => (
            <li key={tipo}>
              <a className="mu-tipo" href={`/muestras/${tipo}`}>
                {cara && <CaraAlLlegar src={`/api/poster/${cara.serial}?v=${cara.version}`} campos={cara.campos} paleta={cara.colores} qr={cara.qr} nombre={tienda} ancho={240} />}
                <b>{TIPOS[tipo].nombre}</b>
                <span>{tienda}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
