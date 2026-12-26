import Icono from "@/app/Icono";
import Info from "@/app/Info";
import { fuenteWeb } from "@/app/fuenteWeb";
import { EJEMPLOS, MAX_DISENOS, PRIMER_DISENO } from "@/lib/tiposDePrueba";
import { TIPOS, contexto, fraseDePrograma } from "@/lib/tipos/motor";
import { catalogoDeDisenos } from "@/lib/poster/catalogo";
import { disenosClasicos, muestraClasica } from "@/lib/clasicasDePrueba";
import { ejemplosClasicos } from "@/lib/poster/clasicas";
import { proveedorWallet } from "@/lib/wallet";
import CaraAlLlegar from "../CaraAlLlegar";
import { css } from "../estilo";
import Diseno from "../Diseno";
import { caraDe, esClasica, soloEnPruebas, tiendaDeMuestra } from "../datos";

// Un tipo de tarjeta entero: cómo funciona, sus diseños para instalar, sus estados y las
// pantallas de su tienda de muestra. No sabe de ningún tipo: todo sale de lib/tipos y lib/poster.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export async function generateMetadata({ params }) {
  const { tipo } = await params;
  const nombre = Object.hasOwn(TIPOS, tipo) ? TIPOS[tipo].nombre : muestraClasica(tipo)?.titulo;
  return { title: nombre ? `${nombre} · muestras` : "Muestras de tarjetas", robots: { index: false, follow: false } };
}

export default async function MuestrasDeTipo({ params }) {
  soloEnPruebas();
  const { tipo } = await params;
  // La cartilla de siempre no es de lib/tipos: lo mismo, sacado de poster/clasicas.js.
  const negocio = await tiendaDeMuestra(tipo), clasica = esClasica(tipo), def = clasica ? null : TIPOS[tipo];
  const apple = proveedorWallet() === "apple";
  const disenos = clasica ? disenosClasicos(tipo, catalogoDeDisenos) : catalogoDeDisenos(tipo, { programa: negocio.programa, tema: negocio.tema, negocio }).slice(0, MAX_DISENOS);
  const caras = await Promise.all(disenos.map((_, i) => caraDe(negocio, tipo, PRIMER_DISENO + i)));
  const pintar = (propio) => disenos.map((d, i) => d.propio === propio && caras[i] && (
    <Diseno key={d.id} diseno={d} serial={caras[i].serial} version={caras[i].version} campos={caras[i].campos} qr={caras[i].qr} codigo={caras[i].codigo} tienda={negocio.nombre} apple={apple} />
  )).filter(Boolean);
  // Los pensados para este tipo, delante; los demás también le valen y van al final.
  const suyos = pintar(true), otros = pintar(false);
  const ejemplos = clasica ? ejemplosClasicos(negocio) : def.ejemplos(negocio.programa, contexto(negocio)).slice(0, EJEMPLOS);
  const estados = await Promise.all(ejemplos.map((_, i) => caraDe(negocio, tipo, i + 1)));
  const serial = estados[0]?.serial;

  return (
    <main className={`mu claro ${fuenteWeb.className}`}>
      <style>{css}</style>
      <div className="mu-dentro">
        <a className="mu-fila" href="/muestras" style={{ minHeight: 44, marginLeft: -4, fontSize: 15, fontWeight: 560, width: "fit-content" }}>
          <Icono nombre="volver" tam={20} /> Todas
        </a>
        <h1 style={{ marginTop: 16 }}>{clasica ? muestraClasica(tipo).titulo : def.nombre}</h1>
        <p className="mu-frase">{clasica ? muestraClasica(tipo).frase : fraseDePrograma(negocio)}</p>

        <nav className="mu-saltos" aria-label="En esta página">
          <a href="#disenos">Diseños</a>
          <a href="#estados">Según lo que lleva</a>
          <a href="#tienda">Como la tienda</a>
          {otros.length > 0 && <a href="#otros">Otros diseños</a>}
        </nav>

        <section className="mu-sec" id="disenos">
          <h2>Diseños</h2>
          <div className="mu-disenos">{suyos}</div>
        </section>

        <section className="mu-sec" id="estados">
          <h2>Según lo que lleva</h2>
          <ul className="mu-estados">
            {estados.map((cara, i) => cara && (
              <li key={cara.serial}>
                <CaraAlLlegar src={`/api/poster/${cara.serial}?v=${cara.version}`} campos={cara.campos} paleta={cara.colores} qr={cara.qr} codigo={cara.codigo} nombre={negocio.nombre} ancho={232} />
                <b>{ejemplos[i].nombre}</b>
                <div className="mu-enlaces">
                  <a className="mu-web" href={`/p/${cara.serial}`}>Tarjeta</a>
                  <a className="mu-web" href={`/w/${cara.serial}`}>Caja</a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mu-sec" id="tienda">
          <div className="mu-fila">
            <h2>Pruébalo como la tienda</h2>
            <Info etiqueta="Con qué cuenta se entra">
              Entra con tu cuenta de admin, que abre todas las tiendas, y vuelve a esta página. Lo que cambies se pierde al rato: la web de pruebas no guarda nada.
            </Info>
          </div>
          <ul className="mu-lista">
            <Fila href={`/w/${serial}`} icono="camara">Atender a un cliente en la caja</Fila>
            <Fila href={`/${negocio.slug}/manager`} icono="editar">Cambiar la tarjeta como dueño</Fila>
            <Fila href={`/${negocio.slug}/crm`} icono="clientes">Ver sus clientes</Fila>
            <Fila href={`/p/${serial}`} icono="movil">La tarjeta en la web</Fila>
            <Fila href={`/${negocio.slug}`} icono="mas">Sacar una tarjeta nueva</Fila>
          </ul>
        </section>

        {otros.length > 0 && (
          <section className="mu-sec" id="otros">
            <h2>Otros diseños</h2>
            <div className="mu-disenos">{otros}</div>
          </section>
        )}
      </div>
    </main>
  );
}

const Fila = ({ href, icono, children }) => (
  <li><a href={href}><Icono nombre={icono} tam={21} /> {children} <Icono nombre="adelante" tam={18} /></a></li>
);
