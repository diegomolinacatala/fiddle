import { piezas, disenoDe } from "./dibujar";
import { tipoDe, vistaDePrograma, contexto } from "../tipos/motor";
import { versionDe } from "../rutasImagen";
import { clasicaDe, conPosterClasico, vistaClasica } from "./clasicas";

// ============================================================================
// QUÉ HAY QUE DIBUJAR (sin dibujarlo todavía)
// ----------------------------------------------------------------------------
// De una tienda y un cliente, su diseño, sus colores y lo que enseña. Aparte de render.js, que
// carga sharp: quien solo quiere los colores, o el dibujo que ya está guardado, no lo necesita, y
// es lo que más tarda en arrancar.
// ============================================================================

/** Lo que hace falta para dibujar la tarjeta de un cliente en su tienda. null en una de siempre que no va a pantalla completa. */
export function posterDe(cliente, negocio, { ctx = contexto(negocio), diseno = null, paleta = null } = {}) {
  const tipo = tipoDe(negocio) || (diseno || conPosterClasico(negocio) ? clasicaDe(negocio) : null);
  if (!tipo) return null;
  const vista = tipoDe(negocio) ? vistaDePrograma(cliente, negocio, ctx) : vistaClasica(cliente, negocio);
  return posterConVista(negocio, vista, disenoDe(diseno ?? negocio.poster?.diseno, vista, tipo.diseno), paleta);
}

/** Lo mismo con la vista ya hecha y el diseño elegido. */
export function posterConVista(negocio, vista, d, paleta = null) {
  const elegida = paleta ?? negocio.poster?.paleta ?? d.paleta;
  const p = piezas({ diseno: d, paleta: elegida, tema: negocio.tema, nombre: negocio.nombre, vista });
  return { ...p, diseno: d, vista, clave: `${negocio.slug}:${versionDe(negocio)}:${d.id}:${elegida}` };
}
