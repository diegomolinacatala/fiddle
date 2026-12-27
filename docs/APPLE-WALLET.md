# Apple Wallet con cuenta de Apple Developer

Con la cuenta de Apple Developer **firmamos los pases nosotros** y **los actualizamos
nosotros** (web service + avisos APNs). Sin intermediarios, sin límites de plan y con
diseño completo: colores exactos, icono, logo y una **banda con la cartilla de sellos
dibujada** que cambia con cada sello.

> Todo se hace **desde Windows**: no hace falta Mac ni "Acceso a Llaveros". El script
> `scripts/apple-setup.mjs` genera la clave y el CSR y convierte el certificado.

---

## 1. Qué necesitas de Apple (una vez, ~10 min)

### 1.1 Clave privada + CSR (en tu ordenador)

```bash
npm run apple:csr -- --email tu@correo.com
```

Crea en `certs/` (carpeta ignorada por git):

| Fichero | Qué es | Dónde va |
|---------|--------|----------|
| `pass.key.pem` | **clave privada** | en ningún sitio público. Haz copia en tu gestor de contraseñas: si la pierdes, hay que sacar otro certificado |
| `pass.certSigningRequest` | la petición de certificado | se sube a Apple (paso 1.3) |

### 1.2 Crear el Pass Type ID

1. <https://developer.apple.com/account/resources/identifiers/list/passTypeId>
2. **+** → **Pass Type IDs** → Continue.
3. Description: `Sellos` · Identifier: `pass.com.TUDOMINIO.sellos` → **Register**.

Un solo Pass Type ID sirve para todos los negocios (cada pase lleva el nombre de su
negocio). El identificador **no se puede cambiar** una vez emitidos pases.

> Con uno solo, el Wallet apila las tarjetas de todas las tiendas como si fueran de
> la misma. Una tienda puede tener **el suyo** dentro de la misma cuenta: sección 4.

### 1.3 Certificado del Pass Type ID

1. Abre el Pass Type ID recién creado → **Create Certificate**.
2. Sube `certs/pass.certSigningRequest` → Continue → **Download**.
3. Guarda el fichero como **`certs/pass.cer`**.

### 1.4 Convertirlo en variables de entorno

```bash
npm run apple:env
```

El script:
- comprueba que el certificado corresponde a tu clave privada,
- lee el **Pass Type ID** y el **Team ID** del propio certificado,
- descarga el intermedio **Apple WWDR G4** de apple.com,
- escribe `certs/apple.env` con las 5 variables (certificados en base64, una línea).

Te muestra también **la fecha de caducidad**: apúntala. Antes de que caduque, repite
1.3–1.4 (mismo Pass Type ID) y actualiza las variables; los pases ya instalados siguen
funcionando.

## 2. Configurar el deploy

En Vercel → *Settings → Environment Variables* pega el contenido de `certs/apple.env`
y revisa:

| Variable | Valor |
|----------|-------|
| `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT`, `APPLE_PASS_KEY`, `APPLE_WWDR_CERT` | de `certs/apple.env` |
| `APP_URL` | la URL **HTTPS definitiva** (ver aviso abajo) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | obligatorias: los registros de iPhones se guardan ahí |
| `AUTH_SECRET`, `CLAVE_<NEGOCIO>_MANAGER`, `CLAVE_<NEGOCIO>_CAJA` | obligatorias en producción |

Ejecuta de nuevo [`supabase/schema.sql`](../supabase/schema.sql) (es idempotente: añade
las tablas `dispositivos`, `registros`, `intentos` y las columnas nuevas).

> ⚠️ **Elige el dominio antes de emitir pases reales.** Cada pase guarda su
> `webServiceURL` (= `APP_URL/api/wallet`) al emitirse. Si luego cambias de dominio,
> los pases ya instalados seguirán preguntando al dominio viejo. Apple **solo** acepta
> HTTPS con certificado válido (el de Vercel vale).

Cuando esté desplegado, el manager de cualquier negocio muestra **Estado de la
integración**: tiene que salir 🟢 en Apple Wallet, URL HTTPS, base de datos y login.

## 3. Probar en un iPhone

1. En Safari del iPhone abre `https://TU-APP/api/tap?b=delicanteria` (o toca el tag NFC).
   → Pide el nombre; al continuar sale la tarjeta con **Añadir a Cartera de Apple**. Añade.
2. En otro móvil abre `https://TU-APP/delicanteria/caja`, entra con el usuario `delicanteria-caja`,
   **Escanear pase** → apunta al QR del pase → **Añadir punto**.
3. En unos segundos el iPhone recibe la notificación *"Tienes 1 de 8 sellos"* y la
   banda del pase muestra el primer café relleno.
4. En el manager: **Lanzar** una promo → llega a todos los iPhone del negocio.

## 4. Pass Type ID propio de una tienda

Wallet **apila en un solo montón** todos los pases que comparten Pass Type ID: con
el general, la tarjeta de una tienda sale agrupada con las de las demás y hay que
tocar el montón para pasar de una a otra. Para que una tienda vaya aparte, se le da
un Pass Type ID propio dentro de la misma cuenta (la tienda no necesita cuenta de
Apple). **Hazlo antes de repartir tarjetas reales**: un pase no cambia nunca de Pass
Type ID, así que las ya instaladas siguen en el montón hasta que el cliente las borre
y las vuelva a añadir (mientras tanto, se siguen actualizando con el general).

1. [Identifiers → Pass Type IDs](https://developer.apple.com/account/resources/identifiers/list/passTypeId)
   → **+** → descripción `<Nombre de la tienda>`, identificador con el mismo prefijo
   que el general y el slug al final (`pass.com.tudominio.<slug>`).
2. En ese ID → **Create Certificate** → sube el **mismo** `certs/pass.certSigningRequest`
   del general. Así comparte `APPLE_PASS_KEY` y no hay secreto nuevo que guardar.
3. Descarga el `.cer` como `certs/<slug>.cer` y ejecuta:
   ```bash
   npm run apple:env -- --tienda <slug>
   ```
   Escribe `certs/apple-<slug>.env` con dos variables: `APPLE_PASS_TYPE_ID_<SLUG>` y
   `APPLE_PASS_CERT_<SLUG>` (slug en mayúsculas, `-` → `_`).
4. Pégalas en Vercel (Production) y vuelve a desplegar. En `/admin`, **Estado de la
   integración** debe tener una fila `iPhone · <slug>` con
   `pass.com.tudominio.<slug> (solo de esta tienda)`.
5. Añade en un iPhone su tarjeta y la de otra tienda: tienen que salir separadas.

Cada certificado caduca al año y se renueva por separado (pasos 2–4, mismo ID).

**Las tarjetas que ya estaban instaladas siguen en el general.** Para Wallet un pase
es Pass Type ID + serial: si una de esas se volviera a descargar firmada con el ID
nuevo, el iPhone la tomaría por otra y el cliente tendría dos, con los mismos sellos y
sin apilar. Por eso `/api/pase/<serial>` firma con el ID con que la tarjeta ya está
registrada (`configDeDescarga`) y solo las que no están en ningún iPhone estrenan el
de la tienda. Si a alguien ya le pasó, puede borrar cualquiera de las dos: son la
misma tarjeta.

## Cómo funciona por dentro

```
EMITIR   /api/tap?b=delicanteria ──▶ /delicanteria pide el nombre
         POST /api/tap { nombre } ──▶ crea cliente {serial, auth_token, nombre}
         /p/<serial>/listo ──▶ /api/pase/<serial> ──▶ generarPkpass() ──▶ .pkpass firmado ──▶ "Añadir a Wallet"
                   └─▶ al salir la hoja de la Cartera, la página dice «Todo listo»

REGISTRO (lo hace el iPhone solo al añadir el pase)
  POST /api/wallet/v1/devices/:id/registrations/:passType/:serial   Authorization: ApplePass <auth_token>
       └─▶ guarda {dispositivo, push_token} + registro (dispositivo ↔ serial)

ACTUALIZAR (cada sello, canje, nombre, promo, cambio de config)
  saveCliente() marca `actualizado`
    └─▶ APNs: push VACÍO a cada push_token del pase (cert del Pass Type ID, topic = passTypeId,
          alert + prioridad 10: con background/5 llegaba más de una hora tarde)
          └─▶ el iPhone pregunta:  GET  /api/wallet/v1/devices/:id/registrations/:passType?passesUpdatedSince=<tag>
                                   GET  /api/wallet/v1/passes/:passType/:serial   (pase nuevo firmado)
                └─▶ si un campo con changeMessage cambió → notificación en pantalla de bloqueo
```

| Pieza | Fichero |
|-------|---------|
| Contenido del pase (pass.json) | [`src/lib/apple/pase.js`](../src/lib/apple/pase.js) |
| Imágenes (icono, logo, banda de sellos) | [`src/lib/apple/imagenes.js`](../src/lib/apple/imagenes.js) |
| Firma del .pkpass | [`src/lib/apple/firmar.js`](../src/lib/apple/firmar.js) |
| Web service (protocolo de Apple) | [`src/lib/apple/servicio.js`](../src/lib/apple/servicio.js) + [`src/app/api/wallet/v1`](../src/app/api/wallet/v1) |
| Avisos APNs | [`src/lib/apple/apns.js`](../src/lib/apple/apns.js) |
| Elegir proveedor / orquestar | [`src/lib/wallet.js`](../src/lib/wallet.js) |

### Qué muestra cada pase

| Negocio | Estilo Apple | Cabecera | Banda | Campos | Extra |
|---------|-------------|----------|-------|--------|-------|
| sellos (La Delicantería, con dos cartillas) | `storeCard` | premios canjeados | cartilla dibujada | sellos "3 de 8", premio, nombre | ubicación de la tienda |
| descuento (cupón) | `coupon` | — | porciones de pizza | descuento, estado | `voided` al usarse |

Todos: colores del tema del negocio, `sharingProhibited` (no se puede reenviar por
AirDrop/Mensajes), la promo en la CARA del pase (en el reverso no notificaría) y, en el
reverso, cómo funciona y el código del cliente.

**Ubicación:** en el manager → *Ubicación de la tienda* (o 📍 *Usar mi ubicación
actual* estando en la tienda). El pase se sugiere en la pantalla de bloqueo al llegar.

## Los dos botones de debajo de la tarjeta (iOS 27)

La tienda los pone en los recuadros con puntitos de debajo de su tarjeta (editor), y viven en
`contacto.botones` (`lib/botones.js`). El pase los lleva en `featuredActions`: dos como mucho, cada uno con
su tipo y su enlace o teléfono. El texto y el icono los pone Apple según el tipo, en el idioma del iPhone: no
se puede escribir un título propio. En iOS 26 y anteriores no salen: ahí quedan como enlaces en la (i). Un
enlace abre Safari; solo abriría la app de la tienda si su dominio publica `apple-app-site-association`.

## Los tipos de tarjeta nuevos: a pantalla completa

En una tienda con uno de los tipos de [TIPOS-DE-TARJETA.md](TIPOS-DE-TARJETA.md), el pase lleva los dos
estilos: `posterGeneric` (iOS 27, con `artwork` a tres escalas) y `storeCard` con su banda, para los iPhone
de antes. Los campos salen del tipo (`camposDePrograma`), no de la cartilla.

- **Suena un campo por actualización**: el del tipo, o `aviso` si lo que cambia es la promo o el PARA TI.
- **Lo que cambia solo con el tiempo no suena** (una racha que se rompe, un mes de socio que acaba): se
  compara lo que decía el día que se tocó la tarjeta con lo de hoy. El reloj lo pone al día en silencio
  una vez al día (`refrescarLoDelDia`).
- **passkit-generator quita en silencio lo que no entiende**, a veces el pase entero: `firmar.js` compara lo
  firmado con lo pedido y lanza si falta algo.
- El «Abierto hasta…» no sale en estos pases.

## Probar en local sin iPhone

```bash
npm run apple:prueba          # certificados FALSOS en certs/prueba.env
```

Copia esas líneas a `.env.local` y arranca `npm run dev`. La firma, la descarga del
`.pkpass` y todo el web service funcionan (puedes llamarlos con `curl`), pero un
iPhone **no** aceptará esos pases y Apple rechazará los avisos (certificado falso; el
error sale en el log y la acción sigue funcionando). Los tests
(`npm test`) cubren lo mismo automáticamente, incluida la verificación de la firma.

## Problemas típicos

| Síntoma | Causa probable |
|---------|----------------|
| Safari: "no se puede descargar el archivo" / el pase no abre | Firma inválida: variables mal pegadas, clave que no corresponde al certificado (repite `npm run apple:env`), o certificado caducado. Mira los logs de Vercel. |
| El pase se añade pero no se actualiza | `APP_URL` no es HTTPS público; el pase se emitió con otra URL; no hay Supabase (los registros no persisten); revisa que la tabla `registros` tenga filas tras añadir el pase. |
| La caja suma el punto pero la tarjeta de UN iPhone no cambia | En su iPhone: abrir la tarjeta → «…» (o la ⓘ, según el iOS) → *Detalles del pase* y deslizar hacia abajo. Si se pone al día, el servidor va bien y lo que no llegó fue el aviso: en esa misma pantalla, *Actualizaciones automáticas* tiene que estar encendido (apagarlo y encenderlo vuelve a apuntar el iPhone). Si no cambia, el pase del móvil no es la tarjeta que sella la caja (una vieja que se fusionó): que la añada otra vez desde el QR de la tienda. Los logs de Vercel (Hobby) solo guardan una hora: para verlo, `vercel logs --follow` mientras se da el punto. |
| Logs `[apns] avisos con error` | `BadCertificate`/`403`: certificado de otro Pass Type ID o caducado. `TopicDisallowed`: `APPLE_PASS_TYPE_ID` (o el `_<SLUG>` de la tienda) no coincide con el certificado. `DeviceTokenNotForTopic`: el token de ese iPhone no vale para ese Pass Type ID; no se borra nada. |
| Las tarjetas de varias tiendas salen apiladas en el Wallet | Comparten el Pass Type ID general: dale uno propio a la tienda (sección 4). Si ya lo tiene, esas tarjetas se instalaron antes: bórralas y añádelas de nuevo. |
| Logs `[apple-wallet] ...` | Son errores que manda el propio iPhone (`/api/wallet/v1/log`): suelen decir exactamente qué falla. |
| Llega la actualización pero sin notificación | Solo notifican los campos con `changeMessage` que cambian de valor (sellos, estado del cupón, nivel, premios, promo). |

Depuración avanzada: con el modo desarrollador activado, *Ajustes → Desarrollador*
tiene opciones de registro de PassKit; los mensajes se ven conectando el iPhone a un
Mac con la app *Consola*.

## Antes de publicar

- El botón de `/p/<serial>` ya es el **badge oficial**: el SVG de `ES/RGB` del paquete
  de Apple (*Download badge files* en las Add to Apple Wallet Guidelines; pide aceptar
  su licencia), tal cual, en `public/marcas/apple-wallet-anadir.svg`. En España dice
  "Añadir a Cartera de Apple". `tests/marcas.test.js` fija su hash.
- Revisa que `organizationName`, textos del reverso y colores son los definitivos.
- Renovación del certificado: pon un recordatorio con la fecha que imprimió `apple:env`.
