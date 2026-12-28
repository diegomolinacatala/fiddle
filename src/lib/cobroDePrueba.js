// Solo la tienda ficticia de dev. En Vercel el webhook y Ajustes no comparten /tmp.
// El identificador se fija en Preview, nunca se toma del navegador ni de un evento.
export function clienteDePrueba(slug) {
  if (slug !== "pruebas-cobro" || process.env.VERCEL_ENV !== "preview" ||
      process.env.DATOS_DE_PRUEBA !== "1" || !process.env.CLAVE_PRUEBAS_COBRO_MANAGER ||
      process.env.SUPABASE_URL || !/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY?.trim() || "")) return null;
  return process.env.STRIPE_CLIENTE_PRUEBAS?.trim() || null;
}

export async function leerPrueba(slug) {
  const cliente = clienteDePrueba(slug);
  // Aquí y no arriba: store.js importa este fichero, así que todas las rutas (también el tap de
  // un cliente) cargaban Stripe entero al arrancar.
  const { default: Stripe } = await import("stripe");
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());
  const c = await stripe.customers.retrieve(cliente);
  if (c.deleted || c.livemode || c.metadata.tienda !== slug) throw new Error("Cliente de pruebas incorrecto");
  const { plan, suscripcion } = c.metadata;
  return { cliente, suscripcion, plan: ["basico", "pro"].includes(plan) ? plan : "gratis" };
}
