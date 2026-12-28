import Icono from "@/app/Icono";
import Aparece from "./Aparece";
import Indicador from "./Indicador";
import { PLANES, enlaceWhatsApp, incluyeDe, mensajeDePlan } from "./datos";

// Las tarjetas de los planes, una sola vez para la web y para el final del recorrido:
// si se separan, un precio se cambia en un sitio y se queda viejo en el otro.
// Gratis va a /alta (se da de alta sola); Básico y Pro, a WhatsApp con el plan ya escrito.
// `aMedida`: ¿se ofrecen ya las tarjetas a medida? (van en Pro)
export default function Planes({ aMedida = false }) {
  return (
    <>
      <Indicador objetivo="planes" nombre="Planes" tipo="pestanas" etiquetas={PLANES.map((p) => `${p.nombre} ${p.precio} €`)} />
      <Aparece id="planes" className="planes">
        {PLANES.map((plan, i) => (
          <article key={plan.id} className={`plan${plan.destacado ? " plan-destacado oscuro" : ""}`} style={{ "--i": i }} aria-labelledby={`plan-${plan.id}`}>
            <header className="plan-cabeza">
              <h3 id={`plan-${plan.id}`}>{plan.nombre}</h3>
              {plan.etiqueta && <span className="plan-etiqueta">{plan.etiqueta}</span>}
            </header>
            <p className="plan-lema">{plan.lema}</p>
            <p className="plan-precio">
              <span className="plan-cifra">{plan.precio} €</span>
              <span className="plan-periodo">{plan.periodo}</span>
            </p>
            {plan.anual && (
              <p className="plan-anual">
                o <b>{plan.anual} € al año</b> · 2 meses gratis<br />Precios sin IVA
              </p>
            )}
            {plan.nota && <p className="plan-nota">{plan.nota}</p>}
            <ul className="plan-lista">
              {incluyeDe(plan, { aMedida }).map((linea, j) => (
                <li key={linea} style={{ "--j": j }}>
                  <Icono nombre="check" tam={18} grosor={2.2} />
                  <span>{linea}</span>
                </li>
              ))}
            </ul>
            {plan.enlace ? (
              <a data-clic={`Plan ${plan.nombre}: ${plan.boton}`} href={plan.enlace} className="boton">{plan.boton}</a>
            ) : (
              <a data-clic={`Plan ${plan.nombre}: WhatsApp`} href={enlaceWhatsApp(mensajeDePlan(plan))} className="boton boton-claro" target="_blank" rel="noopener noreferrer">
                Empezar con {plan.nombre}
              </a>
            )}
          </article>
        ))}
      </Aparece>
    </>
  );
}
