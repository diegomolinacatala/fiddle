import { NextResponse } from "next/server";
import { listNegocios, listClientes, listEventosDeNegocio, serialesRegistrados, ultimoUso, VENTANA_HISTORIAL } from "@/lib/store";
import { perfilesDe, metricas } from "@/lib/crm";
import { errorInterno, exigirAdmin } from "@/lib/http";

export const runtime = "nodejs";

// Dos meses: lo justo para comparar estos 30 días con los anteriores.
const VENTANA = { dias: 60, limite: VENTANA_HISTORIAL.limite };
export const dynamic = "force-dynamic";

// Las mismas cuentas del CRM, pero de TODAS las tiendas a la vez. Para poder
// comparar: cuál crece, cuál se está apagando, cuál no consigue que instalen
// el pase. El middleware ya deja esta ruta solo para el admin.
//
// La última vez que el dueño y la caja usaron la app: lo más nuevo entre el panel
// (`uso`, desde el 10-12-2026) y lo que hicieron en una tarjeta (`eventos` con su
// `actor`, ordenados del más nuevo; solo los de la VENTANA). null si no hay nada.
function ultimoDelPersonal(uso, eventos) {
  // Por la hora, no por el texto: la base escribe «+00:00» y lo nuestro «Z».
  const mayor = (a, b) => (!a ? b || null : !b ? a : Date.parse(a) > Date.parse(b) ? a : b);
  const deEventos = (actor) => eventos.find((e) => e.actor === actor)?.ts ?? null;
  return {
    manager: mayor(uso.manager, deEventos("manager")),
    caja: mayor(uso.caja, deEventos("caja")),
  };
}

// GET /api/admin/crm
export async function GET(request) {
  const { respuesta } = await exigirAdmin(request);
  if (respuesta) return respuesta;
  try {
    const negocios = await listNegocios();

    const tiendas = await Promise.all(negocios.map(async (n) => {
      const [clientes, eventos, registrados, uso] = await Promise.all([
        listClientes(n.slug),
        listEventosDeNegocio(n.slug, VENTANA),
        serialesRegistrados(n.slug),
        ultimoUso(n.slug),
      ]);
      const { perfiles } = perfilesDe(clientes.map((c) => ({ ...c, instalado: c.instalado || (registrados.has(c.serial) ? c.creado : null) })), n);
      return {
        slug: n.slug,
        nombre: n.nombre,
        tema: n.tema,
        accent: n.tema.accent,
        tipo: n.tipo,
        ultimo: ultimoDelPersonal(uso, eventos),
        // Con el tope lleno, el mes anterior no está entero: sin flecha (ver metricas).
        metricas: metricas(perfiles, eventos, clientes, Date.now(), {
          historialDesde: eventos.length >= VENTANA.limite ? Date.parse(eventos.at(-1).ts) : Date.now() - VENTANA.dias * 864e5,
        }),
      };
    }));

    // Totales de la plataforma: la suma de lo sumable. Las tasas se recalculan
    // sobre el total, no se promedian medias (una tienda de 3 clientes no pesa
    // lo mismo que una de 300).
    const suma = (k) => tiendas.reduce((a, t) => a + t.metricas[k], 0);
    const total = suma("total");
    const pct = (parte) => (total ? Math.round((parte / total) * 100) : 0);

    return NextResponse.json({
      tiendas: tiendas.sort((a, b) => b.metricas.total - a.metricas.total),
      totales: {
        tiendas: tiendas.length,
        total,
        activos: suma("activos"),
        enRiesgo: suma("enRiesgo"),
        nuevos30: suma("nuevos30"),
        visitas30: suma("visitas30"),
        premios: suma("premios"),
        instalados: suma("instalados"),
        tasaInstalacion: pct(suma("instalados")),
        tasaVuelta: pct(suma("repiten")),
      },
    });
  } catch (e) {
    return errorInterno("admin crm", e);
  }
}
