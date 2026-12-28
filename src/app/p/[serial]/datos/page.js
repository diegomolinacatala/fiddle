import { getCliente, getNegocio } from "@/lib/store";
import { C, paginaCentrada } from "@/app/ui";
import { paletaDeTarjeta } from "@/app/api/poster/paleta";
import MarcaTienda from "@/app/MarcaTienda";
import { colorDelPase, esColorClaro } from "@/lib/apple/dibujo";
import TusDatos from "./TusDatos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const metadata = { title: "Tu tarjeta y tus datos", robots: { index: false, follow: false } };

// ============================================================================
// "TU TARJETA Y TUS DATOS" (docs/RGPD.md, 3.5)
// ----------------------------------------------------------------------------
// Lo que el cliente puede hacer solo: dejar las promos, descargar lo que
// guardamos de él y borrar la tarjeta. Se llega desde el reverso del pase
// (Apple), los enlaces de Google Wallet, la tarjeta web y el botón de la página
// de la tienda.
//
// Aquí no se decide quién entra: la llave va tras el # y el servidor no la ve al
// cargar la página. La página solo pinta la tienda (público, como /p/<serial>)
// y lo demás lo pide /api/tarjeta/<serial>/datos con la llave o la cookie.
// ============================================================================

export default async function Page({ params }) {
  const { serial } = await params;
  const cliente = await getCliente(serial).catch(() => null);
  const negocio = cliente ? await getNegocio(cliente.negocio, { incluirArchivados: true }).catch(() => null) : null;
  if (!cliente || !negocio || cliente.borrado_en || cliente.fusionado_en) {
    return (
      <main style={paginaCentrada}>
        <div style={{ textAlign: "center", maxWidth: 320 }}>
          <h1 style={{ fontSize: 20, margin: "0 0 6px" }}>{cliente?.borrado_en ? "Esta tarjeta ya está borrada" : "Esta tarjeta no existe"}</h1>
          <p style={{ color: C.suave, margin: 0 }}>
            {cliente?.borrado_en ? "Sus datos se han borrado. Puedes quitarla del teléfono." : "Puede que el enlace esté incompleto."}
          </p>
        </div>
      </main>
    );
  }
  // Solo lo que hace falta para pintarla con los colores de la tienda (o, en los tipos de
  // lib/tipos, con los de su tarjeta: `paleta`; null en las de puntos y los cupones).
  const { pageBg, pageInk } = negocio.tema;
  const p = await paletaDeTarjeta(cliente, negocio);
  const tienda = { slug: negocio.slug, nombre: negocio.nombre, tema: { pageBg, pageInk }, paleta: p };
  return (
    <TusDatos serial={serial} tienda={tienda} accent={!p ? colorDelPase(negocio.tema) : esColorClaro(p.fondo) ? p.tinta : p.fondo2}
      marca={<MarcaTienda tema={negocio.tema} tam={56} icono style={{ margin: "0 auto", borderRadius: 16 }} />} />
  );
}
