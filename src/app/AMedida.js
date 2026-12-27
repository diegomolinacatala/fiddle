import { enlaceAMedida } from "@/app/home/datos";

// ============================================================================
// «¿TE IMAGINAS OTRA? TE LA DIBUJAMOS»
// ----------------------------------------------------------------------------
// La última opción allí donde se elige el aspecto de la tarjeta (la demo, los primeros pasos y el
// editor): cualquier diseño se puede hacer o cambiar, y eso vende (26-12-2026, lo pidió Víctor). Va
// por WhatsApp y no por un formulario: ahí mandan fotos del local, de la carta o de lo que han visto.
// `de`: quién escribe, si ya tiene tienda.
// ============================================================================
export default function AMedida({ de = null, className, style, clic = "A medida", children = <><b>¿Te imaginas otra?</b><span>Te la dibujamos</span></> }) {
  return <a className={className} style={style} data-clic={clic} href={enlaceAMedida(de)} target="_blank" rel="noopener noreferrer">{children}</a>;
}
