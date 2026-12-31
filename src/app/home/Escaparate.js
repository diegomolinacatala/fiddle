import { enlaceAMedida } from "./datos";
import Desfile from "./Desfile";
import { Encabezado, Flecha, IconoMensaje } from "./Trozos";
import { PALETA as P } from "./paleta";

// ============================================================================
// «SI TE LA IMAGINAS, LA DIBUJAMOS» (26-12-2026, lo pidió Víctor)
// ----------------------------------------------------------------------------
// Muchas de estas son raras a propósito: no están para que alguien las elija, sino para que vea hasta
// dónde puede llegar la suya. Son tarjetas de verdad, dibujadas por lo mismo que arma el pase
// (/api/poster/escaparate). Todas de «Tu tienda»: ninguna parece un cliente que no tenemos. Cambiar
// las que salen = cambiar la lista; valen todos los ids de lib/poster/disenos.
// ============================================================================

const VITRINA = ["neon", "bandeja", "lacre", "gema", "horno", "fuego", "billete", "vaquero", "esfera", "pasaporte", "vidrio", "fiesta", "metal", "pop"];

const PASOS = [
  ["Nos la cuentas", "Por WhatsApp, con fotos si quieres."],
  ["La dibujamos", "Una tarjeta solo para tu tienda."],
  ["Vamos a tu tienda", "En Valencia. La dejamos montada y se la explicamos a tu equipo."],
];

export default function Escaparate() {
  return (
    <section id="a-medida" className="esc" aria-labelledby="titulo-a-medida">
      <div className="bloque esc-texto">
        <Encabezado id="titulo-a-medida" titulo="Si te la imaginas, la dibujamos" centrado>
          Estas tarjetas las hemos dibujado nosotros. La tuya puede ser otra cosa: el neón de tu barra, tu carta o la fachada de tu local. Va incluida en el <a data-clic="A medida: precios" href="#precios" className="esc-pro">plan Pro</a>.
        </Encabezado>
      </div>
      <Desfile cuantas={VITRINA.length}>
        {VITRINA.map((id) => (
          <div key={id} className="cinta-tarjeta">
            <img src={`/api/poster/escaparate?d=${id}&v=1`} alt="" width={318} height={448} loading="lazy" decoding="async" />
          </div>
        ))}
      </Desfile>
      {/* Lo que no hace nadie más (31-12-2026, lo pidió Víctor): la dibujamos y vamos a ponerla. */}
      <ol className="esc-pasos">
        {PASOS.map(([titulo, texto], i) => (
          <li key={titulo}>
            <b aria-hidden="true">{i + 1}</b>
            <h3>{titulo}</h3>
            <p>{texto}</p>
          </li>
        ))}
      </ol>
      <div className="esc-acciones">
        <a data-clic="A medida: WhatsApp" className="boton" href={enlaceAMedida()} target="_blank" rel="noopener noreferrer"><IconoMensaje /> Cuéntanos tu idea</a>
        <a data-clic="A medida: cómo lo hacemos" className="boton-suave" href="/home/tarjeta-fidelizacion-a-medida">Cómo lo hacemos <Flecha /></a>
      </div>
      <p className="esc-nota">Vamos a tu tienda en los planes de pago. Las tarjetas se ven enteras en los iPhone con iOS 27. En los demás móviles, el dibujo va dentro de la tarjeta.</p>
    </section>
  );
}

export const cssEscaparate = `
.esc{overflow:hidden;padding-bottom:clamp(44px,6vw,84px)}
.esc-texto{padding-bottom:clamp(18px,3vw,34px)!important}
.esc .cinta{padding-bottom:44px}
.esc .cinta-tarjeta{zoom:.72}
.esc .cinta-tarjeta img{display:block;width:100%;height:auto;border-radius:18px;background:${P.avena};box-shadow:0 22px 38px -18px rgba(0,0,0,.45),0 3px 10px rgba(0,0,0,.1)}
.esc-pro{color:inherit;font-weight:600;text-underline-offset:3px}
.esc-pasos{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;max-width:940px;margin:0 auto 34px;padding:0 24px;text-align:center}
.esc-pasos b{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:50%;background:${P.verde};color:${P.avena};font-size:15px;font-weight:650}
.esc-pasos h3{margin:12px 0 4px;font-size:20px;line-height:1.2;letter-spacing:-.02em;font-weight:650}
.esc-pasos p{margin:0;color:var(--tinta-2);font-size:16px;line-height:1.45;text-wrap:balance}
.esc-acciones{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px 26px;padding:0 20px}
.esc-acciones .boton{display:inline-flex;align-items:center;gap:9px}
.esc-nota{margin:20px auto 0;padding:0 24px;max-width:46ch;text-align:center;font-size:14px;line-height:1.45;color:var(--tinta-2);text-wrap:balance}
@media (max-width:759px){
  .esc .cinta-tarjeta{zoom:.6}
  .esc-pasos{grid-template-columns:minmax(0,1fr);gap:18px;max-width:420px;text-align:left}
  .esc-pasos li{display:grid;grid-template-columns:34px minmax(0,1fr);column-gap:14px}
  .esc-pasos b{grid-row:1 / 3}
  .esc-pasos h3{margin:5px 0 2px}
}
`;
