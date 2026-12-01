import { Encabezado } from "./Trozos";
import { PREGUNTAS } from "./seo";

// ============================================================================
// PREGUNTAS (/home#preguntas)
// ----------------------------------------------------------------------------
// Lo que pregunta una cafetería antes de decidirse. Las mismas preguntas van en los
// datos estructurados (FAQPage) y en /llms.txt: salen de PREGUNTAS (seo.js), una sola
// lista. Plegadas con <details>: se leen sin JavaScript y Google las ve enteras.
// ============================================================================

export const cssPreguntas = `
.preguntas-lista{max-width:820px;margin:0 auto;display:grid;gap:10px}
.pregunta{border:1px solid var(--linea);border-radius:16px;background:var(--superficie)}
.pregunta summary{cursor:pointer;list-style:none;padding:18px 22px;font-weight:620;font-size:clamp(16px,.9rem + .3vw,19px);letter-spacing:-.01em;display:flex;justify-content:space-between;gap:16px;align-items:center}
.pregunta summary::-webkit-details-marker{display:none}
.pregunta summary::after{content:"+";font-weight:400;font-size:1.4em;line-height:1;transition:transform .2s ease;flex-shrink:0}
.pregunta[open] summary::after{transform:rotate(45deg)}
.pregunta p{margin:0;padding:0 22px 20px;line-height:1.55;color:var(--tinta-2);text-wrap:pretty}
@media (prefers-reduced-motion: reduce){.pregunta summary::after{transition:none}}
`;

export default function Preguntas() {
  return (
    <section id="preguntas" className="bloque" aria-labelledby="titulo-preguntas">
      <Encabezado id="titulo-preguntas" titulo="Preguntas" centrado>
        Lo que nos preguntan las cafeterías antes de empezar.
      </Encabezado>
      <div className="preguntas-lista">
        {PREGUNTAS.map(({ pregunta, respuesta }) => (
          <details key={pregunta} className="pregunta">
            <summary data-clic={`Pregunta: ${pregunta}`}>{pregunta}</summary>
            <p>{respuesta}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
