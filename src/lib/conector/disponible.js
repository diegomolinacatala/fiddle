// El conector de Claude (docs/CONECTOR.md): en la web de dev y en local, siempre; en producción, solo
// con CONECTOR_CLAUDE=1 en Vercel (y tras crear sus dos tablas, supabase/schema.sql). Apagado no existe:
// sus rutas dan 404 y en Ajustes no sale nada.
//
// SOLO servidor, como lib/tipos/disponibles.js: a la pantalla se le dice con una prop.
export const conectorActivo = () => process.env.VERCEL_ENV !== "production" || process.env.CONECTOR_CLAUDE === "1";
