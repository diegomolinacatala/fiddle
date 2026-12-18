import { tutorialesVistos, tutorialesConFecha } from "./store";
import { usuarioDe } from "./auth";
import { NOVEDADES, CLAVES_DE_NOVEDAD, destelloVigente } from "./novedades";

// El recorrido de bienvenida (app/Recorrido.js): ¿ya lo vio este usuario?
// Va por usuario (`nube`, `nube-caja`), no por navegador. Los admins comparten
// uno: la sesión no dice si es victor o diego.
//
// Lo leen /api/tutorial y las páginas que lo llevan (caja y manager), que lo
// pasan ya sabido: preguntarlo desde el navegador era una función más de Vercel
// cada vez que se abría la caja, y la caja se abre tras cada cliente.
export const RECORRIDOS = ["manager", "caja"];
/** Lo que /api/tutorial deja apuntar: los recorridos y las novedades (lib/novedades.js). */
export const APUNTABLES = [...RECORRIDOS, ...CLAVES_DE_NOVEDAD];
/** Al cerrar un recorrido queda vista también la novedad de su pantalla: quien llega nuevo no conoció lo de antes. */
export const conSuNovedad = (recorrido) => (NOVEDADES[recorrido] ? [recorrido, NOVEDADES[recorrido].clave] : [recorrido]);

export const usuarioDelRecorrido = (sesion) => ({
  usuario: sesion.rol === "admin" ? "admin" : usuarioDe(sesion.negocio, sesion.rol),
  negocio: sesion.negocio,
});

/** @returns {Promise<boolean>} Sin base no se sabe: mejor no enseñarlo que enseñarlo en cada visita. */
export async function recorridoVisto(sesion, recorrido) {
  try {
    return (await tutorialesVistos(usuarioDelRecorrido(sesion).usuario)).includes(recorrido);
  } catch (e) {
    console.error("[tutorial] no se pudo leer:", e);
    return true;
  }
}

/**
 * El recorrido y la novedad de una pantalla, de UNA lectura (la caja se abre tras cada cliente).
 * `destello`: si el botón de la cabecera sigue a la vista (sin ver, o vista hace menos de DIAS_DESTELLO).
 * @returns {Promise<{recorrido: boolean, novedad: boolean, destello: boolean}>} Sin base, todo visto: ante la duda, no molestar.
 */
export async function vistoDe(sesion, pantalla, ahora = Date.now()) {
  try {
    const filas = await tutorialesConFecha(usuarioDelRecorrido(sesion).usuario);
    const suRecorrido = filas.find((f) => f.recorrido === pantalla);
    const recorrido = Boolean(suRecorrido);
    const clave = NOVEDADES[pantalla]?.clave;
    const vista = clave ? filas.find((f) => f.recorrido === clave) : null;
    // Quien llegó nuevo la tiene vista desde que cerró el recorrido (las dos a la vez): no conoció
    // lo de antes, así que tampoco le sale el destello.
    const deNuevo = vista && Math.abs(Date.parse(vista.visto) - Date.parse(suRecorrido?.visto)) < 60_000;
    // Sin el recorrido visto, la novedad no sale sola: primero se le enseña la pantalla.
    return { recorrido, novedad: !clave || !recorrido || Boolean(vista), destello: Boolean(clave) && recorrido && !deNuevo && destelloVigente(vista?.visto, ahora) };
  } catch (e) {
    console.error("[tutorial] no se pudo leer:", e);
    return { recorrido: true, novedad: true, destello: false };
  }
}
