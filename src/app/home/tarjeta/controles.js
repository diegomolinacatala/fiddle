"use client";


// `clic`: cómo se apunta el toque en la cuenta de la web (app/Analitica.js) si la etiqueta sola no lo dice.
export function Opcion({ activa, alElegir, etiqueta, clic, children }) {
  return (
    <button type="button" role="radio" aria-checked={activa} className="prob-opcion" onClick={alElegir} data-clic={clic}>
      {children}
      <span className="prob-opcion-texto">{etiqueta}</span>
    </button>
  );
}

export function Segmentos({ opciones, valor, alCambiar }) {
  const i = Math.max(0, opciones.findIndex((o) => o.id === valor));
  return (
    <div className="prob-segmentos" role="radiogroup" style={{ "--n": opciones.length, "--i": i }}>
      <span className="prob-segmentos-pildora" aria-hidden="true" />
      {opciones.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === valor} onClick={() => alCambiar(o.id)}>
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

export function Grupo({ titulo, children }) {
  return (
    <div className="prob-grupo">
      <h2>{titulo}</h2>
      {children}
    </div>
  );
}

export const Flecha = ({ atras = false }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={atras ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const Hecho = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
