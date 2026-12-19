# Facturación de prueba en dev

Solo para tiendas de prueba sin Supabase. Con una clave real o en producción se conserva el contacto habitual. La relación entre tienda y cliente se guarda en plataforma, separada de la tarjeta. En Preview los ficheros son temporales y pueden variar entre instancias. Usa datos ficticios.

1. En el sandbox de Stripe, configura la sede y el registro fiscal de prueba. Comprueba los precios de src/lib/facturacion.js y el portal de clientes.
2. En Preview de dev configura STRIPE_SECRET_KEY de prueba y APP_URL con el origen exacto de dev. STRIPE_RETURN_ORIGIN permite cambiar solo el origen de facturación.
3. Registra el destino HTTPS /api/stripe/webhook en el sandbox con los seis eventos de src/app/api/stripe/webhook/route.js. Guarda su secreto de firma como STRIPE_WEBHOOK_SECRET en Preview y vuelve a desplegar. Comprueba que Vercel deja pasar las entregas firmadas.
4. En Ajustes → Tu plan, entra como dueño de una tienda Gratis. Comprueba precios, IVA, cancelación de Checkout, pago de prueba, factura y portal. Reenvía un evento en Stripe y comprueba que el plan se mantiene. Una baja programada mantiene el acceso hasta que termina la suscripción.

El retorno consulta Stripe desde el servidor. El parámetro de la URL nunca acredita el pago. Si se pierde la ficha temporal de la tienda, el evento no puede vincularse. Antes de habilitar cobros reales hacen falta almacenamiento persistente, operaciones transaccionales y un catálogo de producción.

## Prueba completa en local (18-12-2026)

La que vale antes de tocar producción: Checkout, IVA, portal, eventos y baja, contra el sandbox y sin base.

1. Clave secreta del sandbox (`sk_test_`) y el secreto que da `stripe listen --api-key <clave> --print-secret`, en `.env.development.local` (ignorado por git; borrarlo al acabar).
2. `stripe listen --api-key <clave> --forward-to localhost:3400/api/stripe/webhook` y el servidor `cobros` de `.claude/launch.json` (sin Supabase, ficheros en `.data/cobros`).
3. Entrar como admin local, poner la tienda en Gratis y entrar como su dueño. Pagar con las tarjetas de prueba de Stripe: `4242 4242 4242 4242` paga, `4000 0000 0000 0002` se rechaza.
4. Comprobar: la factura con el IVA del 21 %; el plan sube solo con el evento; cancelar en el portal deja el plan hasta fin de periodo; al acabar vuelve a Gratis; eventos viejos o repetidos no lo cambian; archivar la tienda cancela su suscripción antes.

## Tienda de prueba de Preview

En dev, pruebas-cobro usa CLAVE_PRUEBAS_COBRO_MANAGER y STRIPE_CLIENTE_PRUEBAS, ambas exclusivas de la rama. El cliente del sandbox debe tener tienda=pruebas-cobro en sus metadatos. Solo en esa tienda el plan confirmado y la suscripción se conservan en Stripe para compartirlos entre instancias. El resto de las tiendas de prueba siguen usando ficheros temporales. La URL del webhook de Preview lleva un secreto de automatización revocable de Vercel. No copiarla en incidencias ni en el repositorio.

## Producción

La migración se ejecuta una vez sobre la base de Fiddle, después de schema.sql. Revisar supabase/stripe.sql antes de aplicarla. Es aditiva e idempotente. Las tablas de negocio se mantienen y solo service_role accede a los vínculos. La transacción actualiza el plan, registra el cambio y apunta los pases para el reloj. El reloj también atiende la lista de espera. Un turno de 90 segundos por tienda serializa Checkout y los eventos. Una entrega sin turno devuelve 503 para que Stripe la reintente.

1. Completar la verificación del vendedor en Stripe, cuenta bancaria y seguridad. Confirmar que cobros y transferencias están habilitados, que los datos de factura son correctos y que existe un registro fiscal español activo en Stripe Tax. Validar la categoría fiscal con el vendedor.
2. En la cuenta real, crear las cuatro tarifas recurrentes de src/app/home/datos.js en EUR, por unidad, con impuestos excluidos y el código de SaaS empresarial txcd_10103001. Verificar el total con una dirección de facturación española. Activar el portal con facturas, actualización de pago y cancelación al final del periodo. Desactivar los cambios de tarifa desde el portal.
3. En Vercel Production configurar STRIPE_CUENTA, STRIPE_SECRET_KEY, STRIPE_RETURN_ORIGIN (origen HTTPS del panel sin barra final), STRIPE_PRECIO_BASICO_MES, STRIPE_PRECIO_BASICO_ANUAL, STRIPE_PRECIO_PRO_MES y STRIPE_PRECIO_PRO_ANUAL. Usar permisos mínimos para cuenta, tarifas y productos, impuestos, clientes, suscripciones, facturas, sesiones de Checkout y portal. Ninguna clave privada lleva NEXT_PUBLIC.
4. Crear el destino de producción /api/stripe/webhook sin el secreto de acceso de Preview. Suscribir los seis eventos del manejador con el esquema del SDK y guardar la firma propia en STRIPE_WEBHOOK_SECRET. Mantener STRIPE_COBROS=0. Las condiciones de contratación están en /condiciones (las enlaza el Checkout); antes del lanzamiento, poner en Vercel VENDEDOR_NOMBRE, VENDEDOR_NIF y VENDEDOR_DIRECCION, que la página enseña como quien presta el servicio. Revisar también el aviso de privacidad para los titulares de tiendas antes del lanzamiento.
5. Publicar mediante PR de dev a main. Verificar el dominio, las entregas firmadas y el catálogo. Solo entonces activar STRIPE_COBROS=1 y volver a desplegar. La venta exige que la cuenta permita cobrar y recibir transferencias, que la tarifa coincida y que Stripe Tax esté configurado. No se migran las tiendas de pago manuales.
6. Para pausar nuevas altas, volver a 0 y desplegar. Las sesiones ya emitidas pueden seguir abiertas hasta su caducidad. Mantener el webhook y el portal activos para los abonados. No reutilizar un identificador de tarifa para otro plan. Antes de rotar tarifas, conservar la correspondencia de las suscripciones antiguas.

Una factura pendiente no concede una mejora. Un impago transitorio conserva el acceso de quien ya pagó. Al quedar la suscripción vinculada en canceled o unpaid se vuelve a Gratis. Si Stripe devuelve varias suscripciones vigentes, revisar la cuenta y reintentar la entrega antes de volver a cobrar.
