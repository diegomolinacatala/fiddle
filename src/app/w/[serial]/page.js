import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCliente, getNegocio, listEventos, ultimoEvento, clientePublico } from "@/lib/store";
import { clienteVigente } from "@/lib/unaTarjeta";
import { puedeAcceder, COOKIE } from "@/lib/auth";
import { apuntarEntradaAdmin } from "@/lib/auditoria";
import { sesionDeCookie } from "@/lib/sesionVigente";
import { ultimoSelloTexto, fechaHoraTexto, fechaHoraCorta, zonaDe, TIPOS_SELLO } from "@/lib/actividad";
import { hayQueElegir, plantillaDeCaja, COOKIE_QUIEN } from "@/lib/plantilla";
import { leerQuien } from "@/lib/quien";
import { firmarInstantanea } from "@/lib/deshacer";
import { cajaSinTarjeta, manifestDeFicha } from "@/lib/fichaCaja";
import { conPrograma, VISITAS_DE_TIPOS } from "@/lib/tipos/motor";
import TarjetaCaja from "./TarjetaCaja";
import { negocioDeTarjeta } from "@/lib/tarjeta";
import SetNombre from "./SetNombre";
import Icono from "@/app/Icono";
import { C, pagina, chipCodigo } from "@/app/ui";
import EstiloModerno from "@/app/EstiloModerno";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// La misma lectura para la página y sus metadatos.
const leerCliente = cache(getCliente);

// Con el manifest de la caja: quien guarde esta ficha en la pantalla de inicio tiene
// el escáner, no a este cliente (lib/fichaCaja.js).
export async function generateMetadata({ params }) {
  const { serial } = await params;
  const cliente = await leerCliente(serial).catch(() => null);
  return { title: "Cliente · caja", robots: { index: false, follow: false }, manifest: manifestDeFicha(cliente) };
}

// Vista del TRABAJADOR (lo que abre el QR del pase). Perfil + acciones.
// El middleware ya exige sesión; aquí se comprueba que sea del negocio del cliente.
// La banda es la misma que ve el cliente en su tarjeta: caja y cliente miran lo mismo.
export default async function Page({ params }) {
  const { serial } = await params;
  const cliente = await leerCliente(serial);
  // El QR de una tarjeta antigua (fusionada en la nueva): a la buena, sin preguntar.
  if (cliente?.fusionado_en) {
    const vigente = await clienteVigente(getCliente, serial);
    if (vigente) redirect(`/w/${vigente.serial}`);
  }
  const jar = await cookies();
  const sesion = await sesionDeCookie(jar.get(COOKIE)?.value);
  // No existe o se borró: la caja vuelve al escáner, que lo dice. Aquí no había salida.
  const aLaCaja = !cliente || cliente.borrado_en ? cajaSinTarjeta(sesion) : null;
  if (aLaCaja) redirect(aLaCaja);
  if (!cliente) {
    return (
      <main style={pagina}>
        <EstiloModerno />
        <Aviso titulo="No hay ninguna tarjeta con ese código" texto="Puede que el QR esté dañado. Prueba a escribir el código de 3 letras." />
      </main>
    );
  }
  if (cliente.borrado_en) {
    return (
      <main style={pagina}>
        <EstiloModerno />
        <Aviso titulo="Esta tarjeta se borró" texto="El cliente pidió borrar sus datos. Si quiere seguir, que saque una tarjeta nueva." />
      </main>
    );
  }

  // Sin sesión vigente (le cambiaron la contraseña, la tienda se archivó): a entrar,
  // no a "es de otra tienda", que no es verdad.
  if (!sesion) redirect(`/login?b=${cliente.negocio}&next=/w/${serial}`);
  if (!puedeAcceder(sesion, cliente.negocio, "caja")) {
    return (
      <main style={pagina}>
        <EstiloModerno />
        <Aviso titulo="Esta tarjeta es de otra tienda" texto="Solo la caja de su tienda puede sumarle puntos.">
          <a href={`/login?b=${cliente.negocio}&next=/w/${serial}`} style={{ fontSize: 14 }}>Entrar con la caja de esa tienda</a>
        </Aviso>
      </main>
    );
  }
  await apuntarEntradaAdmin(sesion, cliente.negocio, `Ficha ${cliente.codigo}`);

  const n = await getNegocio(cliente.negocio);
  // La tienda archivada (o borrada) no se ve: el cliente sigue, la tienda no. Al admin
  // le llega igual (entra en todo) y, sin esto, la ficha reventaba en vez de decirlo.
  if (!n) {
    return (
      <main style={pagina}>
        <EstiloModerno />
        <Aviso titulo="Esta tienda ya no está activa" texto="La tarjeta es de una tienda archivada: no se le pueden sumar puntos." />
      </main>
    );
  }
  // Quién atiende desde este móvil (lib/quien.js). El QR se escanea muchas veces
  // con la cámara del móvil y entra aquí directo, sin pasar por la caja: si la
  // tienda tiene plantilla y en este móvil nadie se ha identificado (o pasaron
  // las dos horas), a identificarse primero. Con la plantilla apagada, ni eso.
  const plantilla = plantillaDeCaja(n);
  const quien = await leerQuien(jar.get(COOKIE_QUIEN)?.value, n.slug, plantilla);
  if (hayQueElegir(sesion, plantilla) && !quien) {
    redirect(`/${n.slug}/caja?quien=1&volver=${encodeURIComponent(`/w/${serial}`)}`);
  }
  // Cuándo fue el último sello, aparte del historial (que puede estar apagado o no
  // llegar tan atrás): «no me has sellado» se zanja mirando la hora.
  // Y cómo está ahora, firmado: «Deshacer cambios» la deja así (lib/deshacer.js).
  const [eventos, ultimoSello, instantanea] = await Promise.all([listEventos(serial), ultimoSelloDe(serial, n), firmarInstantanea(cliente)]);
  const accent = n.tema.accent;
  const ultimoSelloLinea = ultimoSelloTexto(ultimoSello, zonaDe(n));
  const visitasTexto = cliente.visitas ? `${cliente.visitas} ${cliente.visitas === 1 ? "visita" : "visitas"}` : "Primera visita";

  return (
    <main style={pagina}>
      <EstiloModerno acento={accent} />
      <div style={{ width: "min(430px, 100%)" }}>
        {/* Una sola fila (18-12-2026, lo pidió Víctor): volver, el código y quién es. El nombre de
            la tienda sobraba (quien atiende trabaja en ella) y, sin nombre guardado, no se dice
            «Sin nombre»: las visitas hacen de titular. Lo demás vive en Clientes. */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px" }}>
          <a href={`/${n.slug}/caja`} aria-label="Volver a la caja" title="Volver a la caja" style={volver}>
            <Icono nombre="volver" tam={18} />
          </a>
          <span style={{ ...chipCodigo(accent), fontSize: 16, padding: "4px 9px" }}>{cliente.codigo}</span>
          <div style={{ minWidth: 0, flex: 1, lineHeight: 1.25 }}>
            {/* Si la tienda apunta nombres, el titular ES el campo: vacío invita a escribir. */}
            {n.caja.nombre ? <SetNombre serial={serial} nombre={cliente.nombre} accent={accent} /> : (
              <div style={{ fontSize: 16, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {cliente.nombre || visitasTexto}
              </div>
            )}
            {/* Con su hueco aunque no haya nada: aparece con el primer punto y, sin él, empujaba los botones. */}
            <div style={{ fontSize: 12, color: C.tenue, minHeight: 15, paddingLeft: n.caja.nombre ? 9 : 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              title={ultimoSello ? fechaHoraTexto(ultimoSello.ts, zonaDe(n)) : undefined}>
              {[cliente.nombre || n.caja.nombre ? visitasTexto : null, ultimoSelloLinea].filter(Boolean).join(" · ") || "\u00a0"}
            </div>
          </div>
          {quien && sesion.rol === "caja" && (
            <a href={`/${n.slug}/caja?quien=1&volver=${encodeURIComponent(`/w/${serial}`)}`} title="Cambiar quién atiende" style={atiende}>
              <Icono nombre="credencial" tam={15} /> {quien.nombre}
            </a>
          )}
        </div>

        <TarjetaCaja
          serial={serial}
          inicial={clientePublico(cliente)}
          instantanea={instantanea}
          negocio={{ ...negocioDeTarjeta(n), programa: n.programa, acciones: n.acciones, caja: n.caja }}
          volver={`/${n.slug}/caja?escanear=1`}
          rol={sesion.rol}
        />

        {/* Plegada: en el mostrador casi nunca hace falta, y cuando sí («no me sellaste
            el martes») se abre y cada línea lleva su fecha y hora. */}
        {n.caja.historial && eventos.length > 0 && (
          <details className="ficha-actividad" style={{ marginTop: 22 }}>
            <summary style={plegable}>
              <span style={{ flex: 1 }}>Actividad</span>
              <span className="ficha-flecha" aria-hidden><Icono nombre="adelante" tam={16} /></span>
            </summary>
            <style>{`.ficha-actividad summary::-webkit-details-marker{display:none}.ficha-flecha{display:inline-flex;transform:rotate(90deg);transition:transform .2s}.ficha-actividad[open] .ficha-flecha{transform:rotate(-90deg)}`}</style>
            <div style={{ marginTop: 4 }}>
              {eventos.map((ev, i) => (
                <div key={i} style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "baseline", fontSize: 14, color: C.suave, padding: "8px 2px", borderBottom: `1px solid ${C.borde}` }}>
                  <span style={{ minWidth: 0 }}>{ev.mensaje}</span>
                  <time dateTime={ev.ts} style={{ fontSize: 12.5, color: C.tenue, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{fechaHoraCorta(ev.ts, zonaDe(n))}</time>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </main>
  );
}

// Un cupón no se sella: ni se pregunta. En un tipo nuevo, la última vez que se le atendió: un
// importe apuntado hace dos minutos es quizá el que se va a apuntar otra vez. Y una línea de
// adorno no tumba la ficha si la base falla.
const ultimoSelloDe = (serial, n) =>
  (n.tipo === "descuento" ? Promise.resolve(null) : ultimoEvento(serial, conPrograma(n) ? VISITAS_DE_TIPOS : TIPOS_SELLO).catch(() => null));

function Aviso({ titulo, texto, children }) {
  return (
    <div style={{ textAlign: "center", width: "min(430px, 100%)", marginTop: "18vh" }}>
      <h1 style={{ fontSize: 20, margin: "0 0 6px" }}>{titulo}</h1>
      <p style={{ color: C.suave, fontSize: 15, margin: "0 0 12px" }}>{texto}</p>
      {children}
    </div>
  );
}

const volver = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 14, color: C.suave, textDecoration: "none", fontWeight: 500, minHeight: 40, minWidth: 40, flexShrink: 0, marginLeft: -10 };
// Quién atiende, arriba a la derecha: se toca para cambiar de persona (el relevo).
const atiende = { ...volver, marginLeft: 0, minHeight: 36, gap: 5, fontSize: 13, padding: "0 10px", borderRadius: 8, border: `1px solid ${C.borde}`, background: C.panel, color: C.texto, whiteSpace: "nowrap" };
const plegable = {
  display: "flex", alignItems: "center", gap: 8, cursor: "pointer", listStyle: "none", padding: "10px 2px",
  fontSize: 12, fontWeight: 600, color: C.tenue, textTransform: "uppercase", letterSpacing: 0.8, borderBottom: `1px solid ${C.borde}`,
};
