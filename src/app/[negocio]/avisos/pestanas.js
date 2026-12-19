// Las pestañas de Avisos. Automáticos (las metas) solo si su plan lleva los avisos
// automáticos. Aquí y no en PanelAvisos para que loading.js las enseñe sin cargar
// el panel entero. Las reglas a medida NO son pestaña: se llega por su enlace
// discreto al pie de Automáticos.
export const PESTANAS = [["automaticos", "Automáticos", true], ["enviar", "Enviar", false], ["enviados", "Enviados", false]];

export const pestanasDe = (automaticos) => PESTANAS.filter(([, , conPlan]) => automaticos || !conPlan);
export const primeraDe = (automaticos) => (automaticos ? "automaticos" : "enviar");
