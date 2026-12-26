import { datosCrm } from "@/lib/crmDatos";
import { getNegocio, movimientosDeNegocio } from "@/lib/store";
import { conteoGrupos } from "@/lib/crm";
import { gruposQueSalen } from "@/lib/automatizaciones";
import { marcarDeshechos } from "@/lib/actividad";
import { conPrograma, contexto, tipoDe } from "@/lib/tipos/motor";

// ============================================================================
// EL CRM DE UNA TIENDA DE UN TIPO NUEVO (lib/tipos: cashback, saldo, bonos…)
// ----------------------------------------------------------------------------
// Lo mismo que cualquier otra (datosCrm) y, además, lo que solo tiene sentido con dinero
// o usos de por medio: su libro (`movimientos`, para cuadrar la caja en Actividad) y las
// cifras que dice el tipo («Por gastar», «Usado»), que van en el Resumen donde las demás
// tienen «¿Cuántos puntos llevan?». Una tienda de puntos o de cupón sale tal cual, sin
// una consulta de más.
//
// SOLO SERVIDOR: la página y /api/crm.
// ============================================================================

export async function datosDelPanel(slug) {
  const d = await datosCrm(slug);
  if (!d || !conPrograma(d.negocio)) return d;
  const [negocio, movimientos] = await Promise.all([getNegocio(slug), movimientosDeNegocio(slug)]);
  if (!conPrograma(negocio)) return d;

  // Una tarjeta que nadie guardó ni usó no es un cliente: su saldo de bienvenida tampoco
  // es algo que la tienda deba (ver `descartada` en lib/crm.js).
  const estados = d.clientes.filter((c) => !c.perfil.descartada).map((c) => c.perfil.programa);
  // Lo que se deshizo en la caja no pasó: ni dado ni usado.
  const valen = marcarDeshechos(movimientos).filter((m) => !m.deshecho);
  return {
    ...d,
    negocio: { ...d.negocio, programa: negocio.programa },
    grupos: gruposQueSalen(conteoGrupos(d.clientes.map((c) => c.perfil), negocio), negocio),
    cifras: tipoDe(negocio).cifras(estados, negocio.programa, contexto(negocio), valen),
    movimientos,
    // El estado en crudo no hace falta en el navegador: la lista enseña la frase.
    clientes: d.clientes.map(({ perfil: { programa: _estado, ...perfil }, ...c }) => ({ ...c, perfil })),
  };
}
