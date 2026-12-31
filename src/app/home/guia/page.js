import LogoFiddle from "@/app/LogoFiddle";
import { urlWeb } from "@/lib/url";
import { IMAGEN_COMPARTIR } from "@/lib/marcaFiddle";
import { css } from "../estilo";
import { PALETA } from "../paleta";
import { PLANES, TARJETAS_GRATIS, RUTA_ALTA, mensualDelAnual } from "../datos";
import { QUE_ES } from "../seo";
import { cssGuia } from "../estiloArticulo";

// ============================================================================
// LA GUÍA (/home/guia): «tarjeta de fidelización digital para cafeterías»
// ----------------------------------------------------------------------------
// Lo que busca en Google una cafetería que piensa en dejar la tarjeta de cartón, y
// lo que lee un asistente cuando alguien le pregunta qué usar. Una página que se lee
// sola: qué es, papel contra móvil, qué premio poner y cuánto cuesta. Útil aunque no
// elija fiddle (así la enlazan otros); fiddle sale donde toca, sin empujar.
// Estática. Los precios salen de datos.js, como en /home. Sin clientes con nombre.
// ============================================================================

const TITULO = "Tarjeta de fidelización digital para cafeterías: guía práctica";
const DESCRIPCION =
  "Cómo pasar de la tarjeta de puntos de cartón a una tarjeta de fidelización en el móvil (Apple Wallet y Google Wallet): qué ganas, qué premio poner, qué mirar antes de elegir y cuánto cuesta.";

export const metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: `${urlWeb()}/home/guia` },
  openGraph: { type: "article", locale: "es_ES", url: `${urlWeb()}/home/guia`, siteName: "fiddle", title: TITULO, description: DESCRIPCION, images: [IMAGEN_COMPARTIR] },
};



const COMPARA = [
  ["", "Tarjeta de cartón", "App propia de la tienda", "Tarjeta en el móvil (Wallet)"],
  ["Qué tiene que hacer el cliente", "Llevarla encima", "Descargar e instalar una app y registrarse", "Escanear un QR y guardarla"],
  ["Se pierde o se olvida", "A menudo", "No, pero muchos no la instalan", "No: va en el móvil, junto a sus otras tarjetas"],
  ["Sabes quién vuelve", "No", "Sí", "Sí"],
  ["Puedes avisar a tus clientes", "No", "Sí, si la tienen instalada", "Sí, con un aviso en la propia tarjeta"],
  ["Trampas (puntos falsos)", "Fáciles", "Difíciles", "Difíciles: el punto lo pone la caja al escanear"],
  ["Coste", "Imprimir tarjetas y un tampón", "Desarrollo y mantenimiento: miles de euros", "Una cuota al mes, o gratis para empezar"],
];

function datosArticulo() {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: TITULO,
    description: DESCRIPCION,
    inLanguage: "es",
    url: `${urlWeb()}/home/guia`,
    author: { "@type": "Organization", name: "fiddle", url: `${urlWeb()}/home` },
    publisher: { "@type": "Organization", name: "fiddle", logo: { "@type": "ImageObject", url: `${urlWeb()}/marcas/fiddle-og.png` } },
    datePublished: "2026-12-01",
    dateModified: "2026-12-01",
  };
}

export default function Guia() {
  const gratis = PLANES.find((p) => !p.precio);
  const dePago = PLANES.filter((p) => p.precio);
  return (
    <div className="home">
      <style>{css + cssGuia}</style>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosArticulo()).replace(/</g, "\\u003c") }} />
      <article className="guia">
        <header className="guia-cabecera">
          <a href="/home" aria-label="fiddle, inicio"><LogoFiddle tam={30} color={PALETA.verde} id="efe-guia" /></a>
          <a href="/home" className="guia-volver">Volver a la web</a>
        </header>

        <h1>{TITULO}</h1>
        <p className="guia-entradilla">{DESCRIPCION}</p>

        <h2>Qué es una tarjeta de fidelización digital</h2>
        <p>
          Es la tarjeta de puntos de cartón de toda la vida («al décimo café, uno gratis»), pero en el móvil del
          cliente. En vez de un cartón que se pierde en la cartera, el cliente la guarda en Apple Wallet
          (en el iPhone, junto a sus tarjetas de embarque y entradas) o en Google Wallet, si
          tiene Android. Cada vez que viene, la tienda escanea su tarjeta y le suma un punto; cuando la llena,
          tiene su premio.
        </p>
        <p>
          La diferencia no es solo que no se pierda: la tienda pasa a saber quién vuelve, cada cuánto y
          quién ha dejado de venir, y puede avisarle con un mensaje que le llega a la propia tarjeta.
        </p>

        <h2>Cartón, app propia o tarjeta en el móvil</h2>
        <div className="guia-tabla">
          <table>
            <thead>
              <tr>{COMPARA[0].map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {COMPARA.slice(1).map(([fila, ...celdas]) => (
                <tr key={fila}>
                  <th scope="row">{fila}</th>
                  {celdas.map((c, i) => <td key={i}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Para una cafetería, la app propia casi nunca compensa: nadie se instala una app para un café.
          La tarjeta en el móvil tiene lo bueno de la app (saber quién viene, poder avisar) sin pedirle al
          cliente que instale nada.
        </p>

        <h2>Cómo funciona en el mostrador</h2>
        <ol>
          <li><strong>El cliente la saca en segundos.</strong> Escanea el QR del mostrador con la cámara y la guarda. Sin app y sin registrarse.</li>
          <li><strong>La caja suma el punto.</strong> Desde el móvil de la tienda: se escanea su tarjeta y se toca «Añadir punto». No hace falta TPV ni ningún aparato.</li>
          <li><strong>La tarjeta se pone al día sola.</strong> El cliente ve sus puntos al momento y, cuando le falta poco, la tarjeta se lo dice.</li>
          <li><strong>Tú ves quién vuelve.</strong> Los habituales, los que se están alejando, los nuevos y los que tienen un premio sin recoger.</li>
        </ol>

        <h2>Qué premio poner</h2>
        <ul>
          <li><strong>Algo que el cliente ya compra.</strong> Un café, una tostada, una bollería. El premio que más funciona es el que no hay que explicar.</li>
          <li><strong>Alcanzable.</strong> Entre 6 y 10 visitas para un café diario. Si el premio está a veinte visitas, nadie empieza.</li>
          <li><strong>Dos cartillas si vendes dos cosas fuertes.</strong> Por ejemplo, una para el café y otra para la bollería: cada una con su premio.</li>
          <li><strong>Que se pueda guardar.</strong> Quien llena la tarjeta con prisa agradece poder dejar el premio para otro día.</li>
        </ul>

        <h2>Qué mirar antes de elegir una</h2>
        <ul>
          <li><strong>Que funcione en iPhone y en Android.</strong> En España la mayoría de los móviles son Android, y muchos de tus clientes llevan iPhone: hacen falta los dos.</li>
          <li><strong>Que el cliente no tenga que registrarse.</strong> Cada campo que pides en el mostrador es alguien que no la saca.</li>
          <li><strong>Que la caja sea un móvil.</strong> Sin aparatos que comprar ni TPV que cambiar.</li>
          <li><strong>Que lleve tu marca.</strong> Tu logo, tus colores y tu premio, no los de la plataforma.</li>
          <li><strong>Que te diga quién vuelve, no solo cuántos puntos se han dado.</strong> Es lo que te permite actuar a tiempo.</li>
          <li><strong>Protección de datos.</strong> Los datos de tus clientes son tuyos y tienen que estar protegidos; el cliente debe poder borrar su tarjeta.</li>
          <li><strong>Precio claro y sin permanencia.</strong> Mejor si puedes empezar gratis y pagar cuando tengas muchos clientes.</li>
        </ul>

        <h2>Cuánto cuesta</h2>
        <p>
          Imprimir tarjetas de cartón es barato, pero no te dice nada de tus clientes. Una app propia
          cuesta miles de euros. Las plataformas de tarjeta en el móvil van por cuota mensual.
        </p>
        <div className="guia-caja">
          <p style={{ marginTop: 0 }}><strong>Con fiddle:</strong> {QUE_ES}</p>
          <ul>
            <li><strong>{gratis.nombre}:</strong> 0 €, para siempre, hasta {TARJETAS_GRATIS} tarjetas en uso y con todo.</li>
            {dePago.map((p) => (
              <li key={p.id}><strong>{p.nombre}:</strong> {p.precio} € al mes, o {p.anual} € al año ({mensualDelAnual(p)} € al mes). {p.lema}</li>
            ))}
          </ul>
          <p>Qué lleva cada plan, en <a href="/home/precios">los precios de Fiddle</a>.</p>
          <a href={RUTA_ALTA} className="guia-boton" data-clic="Guía: crear gratis">Crear la tarjeta gratis</a>
          <a href="/home/tarjeta" className="guia-boton suave" data-clic="Guía: probar la demo">Probar la demo</a>
        </div>

        <h2>Más preguntas</h2>
        <p>
          ¿Funciona en Android? ¿Qué pasa con la protección de datos? ¿Cuánto se tarda en empezar? Están
          respondidas en <a href="/home#preguntas">las preguntas de la web</a>.
        </p>
      </article>
    </div>
  );
}
