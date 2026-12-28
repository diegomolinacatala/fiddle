import { enlaceAMedida } from "@/app/home/datos";

// ============================================================================
// «¿TE IMAGINAS OTRA? TE LA DIBUJAMOS»
// ----------------------------------------------------------------------------
// La última opción allí donde se elige el aspecto de la tarjeta (la demo, los primeros pasos y el
// editor): cualquier diseño se puede hacer o cambiar, y eso vende (26-12-2026, lo pidió Víctor). Va
// por WhatsApp y no por un formulario: ahí mandan fotos del local, de la carta o de lo que han visto.
//
// En Pro va incluida (28-12-2026). `plan`: el que PAGA la tienda (`planBase`), no el que usa: unas
// semanas de Pro de regalo no llevan un dibujo. Sin él (la demo), se dice en qué plan va.
// `de`: quién escribe, si ya tiene tienda.
// ============================================================================
export default function AMedida({ de = null, plan = null, className, style, clic = "A medida" }) {
  return (
    <a className={className} style={style} data-clic={clic} href={enlaceAMedida(de, plan)} target="_blank" rel="noopener noreferrer">
      <b>¿Te imaginas otra?</b>
      <span>{plan === "pro" ? "Te la dibujamos: va en tu plan" : "Te la dibujamos. Va en el plan Pro"}</span>
    </a>
  );
}
