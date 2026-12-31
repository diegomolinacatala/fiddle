import QRCode from "qrcode";
import Icono from "@/app/Icono";
import LogoFiddle from "@/app/LogoFiddle";
import { comoDataUri } from "@/lib/apple/dibujo";
import { urlWeb } from "@/lib/url";
import Telefono from "./Telefono";
import ComoFunciona from "./ComoFunciona";
import Cifras from "./Cifras";
import Correo from "./Correo";
import Cinta from "./Cinta";
import Menu from "./Menu";
import BarraMovil from "./BarraMovil";
import Planes from "./Planes";
import Preguntas, { cssPreguntas } from "./Preguntas";
import DelBlog, { cssDelBlog } from "./DelBlog";
import { PAGINAS, nombreCorto } from "./paginas";
import { Punto, Encabezado, Flecha, IconoMensaje } from "./Trozos";
import { CINTAS } from "./demo";
import { PALETA } from "./paleta";
import { TELEFONO_VISIBLE, CORREO, enlaceWhatsApp } from "./datos";
import { css } from "./estilo";
import { datosEstructurados } from "./seo";
import { cssMovil } from "./estiloMovil";
import { cssComo } from "./estiloComo";
import { cssVenta } from "./estiloVenta";
import { cssScroll } from "./estiloScroll";
import Escaparate, { cssEscaparate } from "./Escaparate";
import { especialesActivos } from "@/lib/tipos/disponibles";

// ============================================================================
// LA WEB DE FIDDLE (/home)
// ----------------------------------------------------------------------------
// Lo que se le enseña a una cafetería que aún no nos conoce, de menos a más: qué
// es (portada), cómo funciona (de que la guardan a que sabes quién vuelve), que
// ya funciona en una cafetería de verdad, cuánto cuesta y quiénes somos.
//
// La acción principal NO es escribirnos: es «Prueba la demo» (/home/tarjeta),
// donde diseña su tarjeta, la prueba y nos deja su contacto. Se dice «demo» y no
// «Diseña tu tarjeta» a propósito (17-11-2026): diseñar suena a trabajo; una
// demo se mira y se toca. Es lo único que destaca en
// la portada y en la cabecera; según se baja vuelve a ofrecerse, pero callado
// (un enlace, la barra del móvil), para que la página cuente y no empuje.
// WhatsApp queda de segunda opción para quien prefiere hablar.
//
// «Entrar» va a /login, que a quien ya está dentro lo manda a su sitio
// (a su panel o a su caja) sin pedirle la contraseña otra vez.
// Página estática: nada de lo de aquí depende de quién la mira.
// ============================================================================

const ENTRAR = "/login";
const DISENA = "/home/tarjeta";

// Las secciones, en la cabecera (pantalla ancha), en el menú del móvil y al pie.
const SECCIONES = [
  ["#como-funciona", "Cómo funciona"],
  ["#precios", "Precios"],
  ["#contacto", "Contacto"],
];

export default async function Home() {
  // El QR de las tarjetas de ejemplo lleva a esta misma web: quien lo escanee
  // desde el ordenador la abre en su móvil, y no apunta a ninguna tarjeta de verdad.
  const qr = await qrDeTexto(`${urlWeb()}/home`);

  return (
    <div className="home">
      <style>{css + cssMovil + cssComo + cssVenta + cssScroll + cssPreguntas + cssDelBlog + cssEscaparate}</style>
      {/* Para Google y los asistentes: quiénes somos y cuánto cuesta (seo.js). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados()).replace(/</g, "\\u003c") }} />
      <a href="#contenido" className="saltar">Saltar al contenido</a>

      <header className="cabecera">
        <div className="cabecera-dentro">
          <a href="#inicio" className="cabecera-marca" aria-label="fiddle, inicio">
            <LogoFiddle tam={30} color={PALETA.verde} id="efe-cabecera" />
          </a>
          <nav className="cabecera-nav" aria-label="Secciones">
            {SECCIONES.map(([href, texto]) => (
              <a key={href} href={href}>{texto}</a>
            ))}
          </nav>
          <a data-clic="Cabecera: entrar" href={ENTRAR} className="cabecera-entrar">Entrar</a>
          {/* En pantalla ancha, la acción de la portada se queda a mano al bajar. */}
          <a data-clic="Cabecera: demo" href={DISENA} className="entrar">Prueba la demo</a>
          <Menu
            enlaces={[...SECCIONES, [ENTRAR, "Entrar"]]}
            contacto={
              <a data-clic="Menú móvil: demo" href={DISENA} className="boton">
                Prueba la demo <Flecha />
              </a>
            }
          />
        </div>
        {/* Cuánto llevas leído: se llena con el scroll (estiloScroll.js). */}
        <span className="sc-progreso" aria-hidden="true" />
      </header>

      <main id="contenido">
        <section id="inicio" className="portada">
          <div className="portada-texto">
            <p className="antetitulo">Tarjetas de fidelización para cafeterías</p>
            <h1 className="titular">
              Clientes que no se pierden<Punto />
            </h1>
            <p className="entradilla">
              Tu tarjeta, en el Apple Wallet o el Android de tus clientes. La guardan con un
              escaneo y tú sumas puntos desde el móvil de la tienda.
            </p>
            <div className="acciones">
              <a data-clic="Portada: demo" href={DISENA} className="boton venta-principal">
                Prueba la demo <Flecha />
              </a>
              <a data-clic="Portada: WhatsApp" href={enlaceWhatsApp()} className="boton-suave venta-hablar" target="_blank" rel="noopener noreferrer">
                <IconoMensaje /> Hablemos por WhatsApp
              </a>
            </div>
            <p className="venta-nota">Con el nombre de tu cafetería. Un minuto, sin registrarte.</p>
          </div>
          <div className="portada-visual">
            <Telefono qr={qr} />
          </div>
        </section>

        <Cinta disenos={CINTAS[0]} />

        <ComoFunciona qr={qr} />

        {/* La página es estática: se decide al desplegar (ESPECIALES, lib/tipos/disponibles.js). */}
        {especialesActivos() && <Escaparate />}

        {/* Justo antes del precio: lo que ya ha pasado en una cafetería, con su nombre. */}
        <section id="cifras" className="bloque" aria-labelledby="titulo-cifras">
          <Encabezado id="titulo-cifras" titulo="Ya funciona en cafeterías">
            La Delicantería, en Valencia, fue la primera en usar fiddle. Así le fue en sus primeras semanas.
          </Encabezado>
          <Cifras />
        </section>

        <section id="precios" className="bloque">
          <Encabezado titulo="Un precio claro" centrado>
            Empiezas gratis y con todo. Pagas cuando tengas muchos clientes.
          </Encabezado>

          <Planes aMedida={especialesActivos()} />
          <p className="planes-nota">
            ¿Tienes más de un local? <a data-clic="Precios: varios locales" href={enlaceWhatsApp("Hola, tengo más de un local y me interesa fiddle.")} target="_blank" rel="noopener noreferrer">Escríbenos</a> y lo vemos.<br />
            Más detalles, en <a data-clic="Precios: página de precios" href="/home/precios">los precios de Fiddle</a>.
          </p>
        </section>

        <Preguntas />

        {/* El último empujón, antes de quiénes somos: las tarjetas pasan y la suya falta. */}
        <Cinta disenos={CINTAS[1]} />
        <section className="invita" aria-labelledby="titulo-invita">
          <h2 id="titulo-invita" className="invita-titulo">
            ¿Cómo sería la tuya<Punto />
          </h2>
          <a data-clic="Final: demo" href={DISENA} className="boton-suave probar">
            Pruébalo con tu cafetería <Flecha />
          </a>
        </section>

        <section id="contacto" className="bloque oscuro fondo-espresso">
          <div className="contacto-dentro">
            <div className="contacto-texto revela">
              <div className="iniciales" aria-hidden="true">
                <span>V</span>
                <span>D</span>
              </div>
              <h2 className="titulo-bloque">
                Somos Victor y Diego<Punto />
              </h2>
              <p className="entradilla">
                De Valencia. Vamos a tu cafetería, dejamos la tarjeta montada y nos tienes a un mensaje
                para lo que necesites.
              </p>
            </div>
            <div className="contacto-acciones revela">
              <a data-clic="Contacto: WhatsApp" href={enlaceWhatsApp()} className="contacto-via" target="_blank" rel="noopener noreferrer">
                <span className="contacto-icono"><Icono nombre="movil" tam={22} /></span>
                <span>
                  <strong>WhatsApp</strong>
                  <span>{TELEFONO_VISIBLE}</span>
                </span>
                <Flecha />
              </a>
              <Correo>
                <span className="contacto-icono"><Icono nombre="correo" tam={22} /></span>
                <span>
                  <strong>Correo</strong>
                  {/* Si no cabe, que parta tras la @ y no deje una letra suelta. */}
                  <span>{CORREO.split("@")[0]}@<wbr />{CORREO.split("@")[1]}</span>
                </span>
              </Correo>
            </div>
          </div>
        </section>

        <DelBlog />
      </main>

      <footer className="pie oscuro">
        <div className="pie-dentro">
          <LogoFiddle tam={28} color={PALETA.avena} id="efe-pie" />
          <nav className="pie-nav" aria-label="Pie">
            {SECCIONES.map(([href, texto]) => (
              <a key={href} href={href}>{texto}</a>
            ))}
            <a href="#preguntas">Preguntas</a>
            <a href="/home/blog">Blog</a>
            <a href="/home/guia">Guía</a>
            <a href="/home/precios">Precios</a>
            <a href="/home/ayuda">Ayuda</a>
            <a href="/home/alternativas">Alternativas</a>
            <a data-clic="Pie: demo" href={DISENA}>La demo</a>
            <a data-clic="Pie: entrar" href={ENTRAR}>Entrar</a>
          </nav>
          {/* Las páginas por ciudad y negocio (paginas.js): enlazadas desde aquí para que
              Google las encuentre y las tenga por parte de la web. */}
          <nav className="pie-nav" aria-label="Fiddle para">
            {PAGINAS.map((p) => (
              <a key={p.slug} href={`/home/${p.slug}`}>{nombreCorto(p)}</a>
            ))}
          </nav>
          <p className="pie-firma">© {new Date().getFullYear()} fiddle, Valencia</p>
        </div>
      </footer>

      {/* En el móvil, en cuanto la portada se queda atrás, la acción vuelve al pulgar. */}
      <BarraMovil>
        <a data-clic="Barra móvil: demo" href={DISENA} className="boton">
          Prueba la demo <Flecha />
        </a>
      </BarraMovil>
    </div>
  );
}

async function qrDeTexto(texto) {
  const svg = await QRCode.toString(texto, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
  return comoDataUri(svg);
}
