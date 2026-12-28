import {
  getCliente, getNegocio, registrarPase, borrarRegistro, pasesDeDispositivo,
  marcarInstalacion, addEvento, tarjetaDeDispositivo, apuntarTarjetaDeDispositivo, fusionarClientes,
  dispositivosDeTarjeta, ultimoEvento,
} from "../store";
import { notificarCliente } from "../wallet";
import { unificarTarjeta } from "../unaTarjeta";
import { mismoTelefono, pasarInvitaciones } from "../amigosServidor";
import { configApple, configsDeTienda } from "./config";
import { conDisenoInstalado } from "../poster/pedido";

/**
 * Dependencias reales del web service (store + firma). null si Apple no está
 * configurado: las rutas responden 404 y el iPhone deja de insistir.
 */
export function depsServicio() {
  if (!configApple()) return null;
  return {
    // La config de un Pass Type ID si es uno con que se firman los pases de esa
    // tienda (el suyo o el general); null si no.
    configDe: (passType, slug) => configsDeTienda(slug).find((c) => c.passTypeId === passType) || null,
    getCliente,
    getNegocio,
    registrarPase,
    borrarRegistro,
    pasesDeDispositivo,
    marcarInstalacion,
    addEvento,
    unificarTarjeta: (datos) => unificarTarjeta({
      getCliente, getNegocio, tarjetaDeDispositivo, apuntarTarjetaDeDispositivo,
      dispositivosDeTarjeta, fusionarClientes, addEvento, notificarCliente, ultimoEvento,
      mismoTelefono, pasarInvitaciones,
    }, datos),
    // Aquí dentro: passkit y sharp son dos tercios de lo que tarda en arrancar una función, y de las
    // cinco rutas del iPhone solo firma una. Registrarse o preguntar qué ha cambiado no los necesita.
    generarPkpass: async (cliente, negocio, ...resto) => {
      const { generarPkpass } = await import("./firmar");
      return generarPkpass(cliente, await conDisenoInstalado(negocio, cliente.serial), ...resto);
    },
    log: (mensaje) => console.warn(mensaje),
  };
}
