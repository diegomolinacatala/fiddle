/**
 * ¿Es la web de dev, con sus datos inventados? NUNCA en producción. Aparte de datosDePrueba.js
 * para poder preguntarlo sin cargar a toda esa gente inventada: lo preguntan el tap y el pase.
 */
export const activos = () =>
  process.env.DATOS_DE_PRUEBA === "1" && process.env.VERCEL_ENV !== "production";
