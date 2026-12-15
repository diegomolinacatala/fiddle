# Facturación de prueba en dev

Solo para tiendas de prueba sin Supabase. Con una clave real o en producción se conserva el contacto habitual. La relación entre tienda y cliente se guarda en plataforma, separada de la tarjeta. En Preview los ficheros son temporales y pueden variar entre instancias. Usa datos ficticios.

1. En el sandbox de Stripe, configura la sede y el registro fiscal de prueba. Comprueba los precios de src/lib/facturacion.js y el portal de clientes.
2. En Preview de dev configura STRIPE_SECRET_KEY de prueba y APP_URL con el origen exacto de dev. STRIPE_RETURN_ORIGIN permite cambiar solo el origen de facturación.
3. Registra el destino HTTPS /api/stripe/webhook en el sandbox con los seis eventos de src/app/api/stripe/webhook/route.js. Guarda su secreto de firma como STRIPE_WEBHOOK_SECRET en Preview y vuelve a desplegar. Comprueba que Vercel deja pasar las entregas firmadas.
4. En Ajustes → Tu plan, entra como dueño de una tienda Gratis. Comprueba precios, IVA, cancelación de Checkout, pago de prueba, factura y portal. Reenvía un evento en Stripe y comprueba que el plan se mantiene. Una baja programada mantiene el acceso hasta que termina la suscripción.

El retorno consulta Stripe desde el servidor. El parámetro de la URL nunca acredita el pago. Si se pierde la ficha temporal de la tienda, el evento no puede vincularse. Antes de habilitar cobros reales hacen falta almacenamiento persistente, operaciones transaccionales y un catálogo de producción.

## Tienda de prueba de Preview

En dev, pruebas-cobro usa CLAVE_PRUEBAS_COBRO_MANAGER y STRIPE_CLIENTE_PRUEBAS, ambas exclusivas de la rama. El cliente del sandbox debe tener tienda=pruebas-cobro en sus metadatos. Solo en esa tienda el plan confirmado y la suscripción se conservan en Stripe para compartirlos entre instancias. El resto de las tiendas de prueba siguen usando ficheros temporales. La URL del webhook de Preview lleva un secreto de automatización revocable de Vercel. No copiarla en incidencias ni en el repositorio.
