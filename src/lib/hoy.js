import { soloVisitas } from "./crm";
import { clasificar } from "./actividad";
import { relojLocal, sumarDias } from "./horario";

// Las fechas son de la tienda: quitar 24 horas cambia de día al cambiar la hora.
export function resumenHoy(clientes, eventos, zona, ahora = Date.now()) {
  const { fecha, minutos } = relojLocal(ahora, zona);
  const vigentes = new Set(clientes.map((c) => c.serial));
  const historial = eventos.filter((e) => vigentes.has(e.serial) && Date.parse(e.ts) <= ahora);
  const semanas = [1, 2, 3, 4].map((i) => sumarDias(fecha, -7 * i));
  const cuenta = new Map();
  for (const e of soloVisitas(historial)) {
    const local = relojLocal(Date.parse(e.ts), zona);
    if (local.minutos <= minutos) cuenta.set(local.fecha, (cuenta.get(local.fecha) || 0) + 1);
  }
  const deHoy = (iso) => Date.parse(iso) <= ahora && relojLocal(Date.parse(iso), zona).fecha === fecha;
  // Sin cuatro días comparables no sabemos si la tienda estaba abierta o si faltan datos.
  const media = semanas.every((dia) => cuenta.has(dia))
    ? Math.round(semanas.reduce((suma, dia) => suma + cuenta.get(dia), 0) / semanas.length) : null;
  return {
    visitas: cuenta.get(fecha) || 0,
    altas: clientes.filter((c) => deHoy(c.creado)).length,
    premios: historial.filter((e) => clasificar(e.tipo)?.clase === "premio" && deHoy(e.ts)).length,
    media,
  };
}
