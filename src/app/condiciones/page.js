import { urlWeb } from "@/lib/url";
import { VERSION_CONDICIONES_TEXTO, VERSION_CONDICIONES_A_MEDIDA, DIAS_AVISO_CAMBIOS, DIAS_BAJA_TIENDA, CONTACTO_FIDDLE, vendedor } from "@/lib/legal";
import { PLANES, TARJETAS_GRATIS } from "@/app/home/datos";
import { C, pagina, panel, titulo, h2 } from "@/app/ui";
import { especialesActivos } from "@/lib/tipos/disponibles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Condiciones", alternates: { canonical: `${urlWeb()}/condiciones` }, robots: { index: true, follow: false } };

// ============================================================================
// CONDICIONES DE CONTRATACIÓN (lo que acepta la tienda)
// ----------------------------------------------------------------------------
// Las lee el dueño de una tienda antes de pagar (Ajustes → Tu plan y el Checkout
// de Stripe las enlazan) y al darse de alta. Valen también para el plan Gratis.
//
// Quién vende sale de vendedor() (variables de Vercel): es un autónomo y su NIF y
// domicilio no van en este repo, que es público. Lo que se promete aquí tiene que
// ser lo que hace el código: el cobro en lib/facturacion.js, el límite y lo que se
// esconde en lib/planes.js, el regalo en cortesiaVigente y la baja en lib/limpieza.js.
// Si cambia lo que dicen, subir VERSION_CONDICIONES_TEXTO.
// ============================================================================

export default function Condiciones() {
  const v = vendedor();
  const pago = PLANES.filter((p) => p.anual);
  const enlace = { color: C.texto };
  const aMedida = especialesActivos(); // hasta que se ofrezcan, ni se prometen ni cambia la fecha

  return (
    <main className="claro" style={pagina}>
      <article style={{ width: "min(720px, 100%)", lineHeight: 1.6, fontSize: 15 }}>
        <h1 style={titulo}>Condiciones de fiddle</h1>
        <p style={{ color: C.tenue, fontSize: 13, margin: "6px 0 20px" }}>Última actualización: {aMedida ? VERSION_CONDICIONES_A_MEDIDA : VERSION_CONDICIONES_TEXTO}</p>

        <section style={seccion}>
          <p style={{ marginTop: 0 }}>
            Estas condiciones son el acuerdo entre <strong>fiddle</strong> y la tienda que lo usa. En
            resumen: puedes usar el plan Gratis siempre; los de pago se pagan por adelantado cada mes o
            cada año, se renuevan solos y los cancelas cuando quieras desde tu panel. Si dejas de pagar,
            vuelves a Gratis <strong>sin perder nada</strong>: tus clientes conservan sus tarjetas y sus puntos.
          </p>
          <p style={{ marginBottom: 0 }}>
            Al darte de alta o al contratar un plan aceptas estas condiciones.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Quién presta el servicio</h2>
          {v.completo ? (
            <p style={{ margin: 0 }}>
              fiddle lo presta <strong>{v.nombre}</strong>, NIF {v.nif}, con domicilio en {v.direccion}.
            </p>
          ) : (
            <p style={{ margin: 0 }}>Los datos de quién presta el servicio se están actualizando. Escríbenos y te los damos.</p>
          )}
          <p style={{ marginBottom: 0 }}>
            Contacto: <a href={`mailto:${CONTACTO_FIDDLE.email}`} style={enlace}>{CONTACTO_FIDDLE.email}</a> ·{" "}
            <a href={`tel:${CONTACTO_FIDDLE.telefono.replace(/\s/g, "")}`} style={enlace}>{CONTACTO_FIDDLE.telefono}</a>
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Para quién es</h2>
          <p style={{ margin: 0 }}>
            fiddle es un servicio para <strong>negocios</strong>: tiendas, cafeterías y otros comercios que
            dan tarjetas de fidelización a sus clientes. Al contratarlo actúas como profesional, no como
            consumidor, así que no se aplica el derecho de desistimiento de 14 días de las compras de
            consumo. Si te equivocas al contratar, escríbenos ese mismo día y lo arreglamos.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Qué incluye</h2>
          <p>
            Tarjetas de fidelización de tu tienda en Apple Wallet, Google Wallet y como tarjeta web, la
            caja para sumar puntos y dar premios, y el panel para ver a tus clientes y mandarles avisos.
          </p>
          <ul style={{ ...lista, marginBottom: 0 }}>
            <li><strong>Gratis</strong>: para siempre, con {aMedida ? "todas las funciones" : "todo"}, hasta {TARJETAS_GRATIS} tarjetas en uso.</li>
            {pago.map((p) => (
              <li key={p.id}>
                <strong>{p.nombre}</strong>: {p.precio} € al mes o {p.anual} € al año (dos meses gratis), sin
                límite de tarjetas.
              </li>
            ))}
          </ul>
          {aMedida && (
            <p style={{ marginBottom: 0 }}>
              <strong>Pro</strong> incluye además una tarjeta dibujada a medida para tu tienda: nos cuentas cómo la
              quieres y te la dibujamos. Con otro plan, o si quieres más de una, te damos un precio antes de empezar.
            </p>
          )}
          <p style={{ marginBottom: 0 }}>
            Los precios son <strong>sin IVA</strong>; el IVA se suma al pagar según tu país y tus datos
            fiscales. Lo que incluye cada plan es lo que se publica en{" "}
            <a href="/" style={enlace}>fiddle.es</a> cuando lo contratas.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Pago y renovación</h2>
          <ul style={{ ...lista, marginBottom: 0 }}>
            <li>Se paga por adelantado a través de <strong>Stripe</strong>, con tarjeta u otro de los métodos que ofrezca al pagar. fiddle no ve ni guarda tus datos de pago.</li>
            <li>La suscripción <strong>se renueva sola</strong> por el mismo periodo (mes o año) hasta que la canceles.</li>
            <li>Tus facturas están siempre en Ajustes → Tu plan → «Gestionar suscripción y facturas».</li>
          </ul>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Cancelar o cambiar de plan</h2>
          <ul style={{ ...lista, marginBottom: 0 }}>
            <li>
              Cancelas cuando quieras desde Ajustes → Tu plan → «Gestionar suscripción y facturas». Sigues con
              tu plan <strong>hasta el final del periodo pagado</strong> y entonces pasas a Gratis. No se cobra nada más.
            </li>
            <li>No devolvemos la parte que quede de un mes o un año ya pagado.</li>
            <li>Para pasar de un plan de pago a otro, o de mensual a anual, escríbenos.</li>
          </ul>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Si un pago falla</h2>
          <p style={{ margin: 0 }}>
            Stripe vuelve a intentarlo varias veces. Si al final no se puede cobrar, la suscripción deja de
            estar activa y la tienda pasa a <strong>Gratis</strong>. No se borra nada: las tarjetas de tus clientes
            siguen funcionando con sus puntos. Lo que Gratis no incluye deja de verse y vuelve tal cual si
            contratas otra vez; mientras tanto, pasadas las {TARJETAS_GRATIS} tarjetas en uso, los clientes
            nuevos no pueden sacar la suya.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Semanas o meses de regalo</h2>
          <p style={{ margin: 0 }}>
            A veces regalamos un tiempo de un plan. Dura hasta la fecha que te indicamos (la ves en Ajustes →
            Tu plan) y luego vuelves a tu plan de siempre, sin hacer nada. Si ya pagabas una suscripción, el
            regalo no la para: se sigue cobrando como siempre.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Cambios de precio o de condiciones</h2>
          <p style={{ margin: 0 }}>
            Si subimos un precio o cambiamos estas condiciones en algo que te afecte, te avisamos con al menos{" "}
            <strong>{DIAS_AVISO_CAMBIOS} días</strong>. Si no estás de acuerdo, cancelas antes y no se te aplica.
            Un cambio en un precio vale desde tu siguiente renovación.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Los datos de tus clientes</h2>
          <p style={{ margin: 0 }}>
            Tu tienda es la <strong>responsable</strong> de los datos de sus clientes y fiddle los trata solo
            por tu encargo y para prestar el servicio (art. 28 del RGPD): no los usa para nada propio, no los
            vende y solo los comparte con los proveedores técnicos que hacen falta. Qué se guarda, quién lo
            trata y cuánto tiempo está en la <a href="/privacidad" style={enlace}>página de privacidad</a>, que
            es la que ven tus clientes. Si un cliente te pide algo sobre sus datos, te ayudamos.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Lo que te pedimos</h2>
          <ul style={{ ...lista, marginBottom: 0 }}>
            <li>Que lo que escribas en tus tarjetas y avisos sea tuyo, verdadero y legal. Eres responsable de tus promociones.</li>
            <li>Que no uses fiddle para molestar a nadie ni para mandar mensajes a quien no es cliente tuyo.</li>
            <li>Que guardes tus contraseñas y nos avises si crees que alguien ha entrado en tu cuenta.</li>
          </ul>
          <p style={{ marginBottom: 0 }}>
            Si alguien incumple esto de forma grave, podemos suspender su cuenta, avisándole antes salvo que
            haya un daño que parar.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Disponibilidad y responsabilidad</h2>
          <p>
            Trabajamos para que fiddle funcione siempre, pero depende también de Apple, Google, Stripe y
            nuestros proveedores de servidores, y puede haber cortes. Si fiddle falla por nuestra culpa,
            respondemos como mucho por lo que hayas pagado en los últimos 12 meses. Este límite no se
            aplica si actuamos con dolo o culpa grave.
          </p>
          <p style={{ marginBottom: 0 }}>
            No respondemos de lo que pierda una tienda porque un cliente no vuelva ni de cómo usen Apple o
            Google sus apps.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Darse de baja</h2>
          <p style={{ margin: 0 }}>
            Puedes dejar fiddle cuando quieras: cancela la suscripción si la tienes y pídenos que demos de
            baja la tienda. Antes, si quieres, descarga tus clientes desde Clientes. Los datos de la tienda y
            de sus clientes se borran a los <strong>{DIAS_BAJA_TIENDA} días</strong> de la baja.
          </p>
        </section>

        <section style={seccion}>
          <h2 style={h2}>Ley aplicable</h2>
          <p style={{ margin: 0 }}>
            Estas condiciones se rigen por la ley española. Si hubiera un desacuerdo, primero intentamos
            resolverlo hablando; si no, lo resolverán los juzgados y tribunales del domicilio de quien presta
            el servicio.
          </p>
        </section>
      </article>
    </main>
  );
}

const seccion = { ...panel, marginBottom: 14 };
const lista = { margin: "0 0 10px", paddingLeft: 20 };
