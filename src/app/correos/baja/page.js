import { slugDeBaja } from "@/lib/correosDueno";
import { getNegocio } from "@/lib/store";
import { C, paginaCentrada, panel, titulo, botonPrimario } from "@/app/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Correos de fiddle", robots: { index: false, follow: false } };

// El enlace del pie de los correos al dueño (lib/correosDueno.js). Abrirlo no cambia
// nada (los antivirus abren los enlaces): pregunta, y el botón hace el POST.
export default async function Baja({ searchParams }) {
  const { t, hecho, mal } = await searchParams;
  const slug = !hecho && !mal ? await slugDeBaja(t) : null;
  const n = slug ? await getNegocio(slug).catch(() => null) : null;

  let cuerpo;
  if (hecho) {
    cuerpo = (
      <>
        <h1 style={titulo}>Hecho</h1>
        <p style={texto}>No te mandaremos más recordatorios ni el resumen del mes. Se vuelven a encender en tu panel, en Ajustes.</p>
      </>
    );
  } else if (!n) {
    cuerpo = (
      <>
        <h1 style={titulo}>Este enlace no vale</h1>
        <p style={texto}>Puede que haya caducado. Los correos se apagan también en tu panel, en Ajustes.</p>
      </>
    );
  } else {
    cuerpo = (
      <>
        <h1 style={titulo}>¿Dejar los correos de fiddle?</h1>
        <p style={texto}>Para {n.nombre}: los recordatorios y el resumen de cada mes.</p>
        <form method="post" action={`/api/correos/baja?t=${encodeURIComponent(t)}&desde=pagina`}>
          <button type="submit" style={{ ...botonPrimario("#1a422f"), marginTop: 8 }}>Dejar de recibirlos</button>
        </form>
      </>
    );
  }

  return (
    <main className="claro" style={paginaCentrada}>
      <section style={{ ...panel, width: "min(460px, 100%)" }}>{cuerpo}</section>
    </main>
  );
}

const texto = { color: C.suave, fontSize: 15, lineHeight: 1.5, margin: "8px 0 16px" };
