import { diaDeFecha, fechaLocal, inicioDelDia, sumarDias } from "./horario";
import { caducidadMomento } from "./envios";

export const OBJETIVOS = {
  cierre: "Llenar la tienda · hasta el próximo cierre",
  finde: "Animar el fin de semana · hasta el domingo",
  recuperar: "Recuperar clientes · 14 días",
  temporada: "Promocionar la temporada · 30 días",
};

export const objetivoValido = (id) => typeof id === "string" && Object.hasOwn(OBJETIVOS, id) ? id : "recuperar";

// El plazo empieza al salir, aunque se programara ayer. Se guarda el final
// para que un cambio de horario posterior no cambie las cifras históricas.
export function medicionDe(id, horario, ahora = Date.now()) {
  const objetivo = objetivoValido(id);
  const zona = horario?.zona;
  const fecha = fechaLocal(ahora, zona);
  const fin = objetivo === "finde"
    ? inicioDelDia(sumarDias(fecha, 7 - diaDeFecha(fecha)), zona)
    : ahora + (objetivo === "temporada" ? 30 : 14) * 86400000;
  return { objetivo, hasta: objetivo === "cierre" ? caducidadMomento(horario, ahora) : new Date(fin).toISOString() };
}
