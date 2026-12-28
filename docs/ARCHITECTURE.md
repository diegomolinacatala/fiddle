# Arquitectura

## El modelo mental

**El pase es una tarjeta de identidad tonta. La inteligencia vive en la caja + el
backend.** Su QR lleva una sola cosa: `APP_URL/w/<serial>` ("este soy yo"). Qué
significa un escaneo hoy, y qué muestra el pase, lo decide el servidor.

- **Escaneo** (pase → caja): solo un ID. Si el QR no se deja leer, vale el
  **código corto** de 3 caracteres del pase, que solo significa algo dentro de
  su negocio ([`codigo.js`](../src/lib/codigo.js)).
- **Actualización** (backend → pase): un aviso *después* del escaneo; el iPhone baja
  el pase nuevo, Google empuja el suyo y la tarjeta web de Android se refresca y
  suena. Ahí es cuando "se rellena el café".

## Piezas

| Pieza | Rol | Código |
|-------|-----|--------|
| **Negocio** | Preset (nombre, tipo, tema) + config editable (meta, premio, acciones, promo, ubicaciones) | [`negocios.js`](../src/lib/negocios.js), `store.getNegocio` |
| **Pase** | Identidad del cliente. Su cara es un espejo del estado | [`apple/pase.js`](../src/lib/apple/pase.js), [`apple/imagenes.js`](../src/lib/apple/imagenes.js) |
| **Tarjeta web** | El pase en Android: misma cara que el de Apple, instalable, en vivo y con avisos | [`p/[serial]`](../src/app/p/[serial]), [`lib/push`](../src/lib/push), [ANDROID.md](ANDROID.md) |
| **Google Wallet** | Clase por tienda + objeto por cliente, reescritos con cada cambio | [`lib/google`](../src/lib/google), [GOOGLE-WALLET.md](GOOGLE-WALLET.md) |
| **Caja** | Escanea → perfil → acción. PWA por negocio | [`[negocio]/caja`](../src/app/[negocio]/caja), [`w/[serial]`](../src/app/w/[serial]) |
| **Manager** (pestaña Tienda) | La tarjeta (se edita tocándola en la vista previa Apple/Google), la caja, horario, ubicación y QR | [`[negocio]/manager`](../src/app/[negocio]/manager) |
| **Clientes** | Quién viene, quién dejó de venir, grupos, "lo que dicen los números" y exportar | [`[negocio]/crm`](../src/app/[negocio]/crm), [`lib/crm.js`](../src/lib/crm.js) |
| **Avisos** | Enviar a todos o a un grupo, ahora o a una hora; automáticos y programados si el admin los enciende | [`[negocio]/avisos`](../src/app/[negocio]/avisos), [AVISOS.md](AVISOS.md) |
| **Plantilla** | Quién atiende la caja: cada empleado se identifica en su móvil con su PIN y cada sello lleva su nombre; Equipo, Rendimiento (conclusiones por reglas) y Registro | [`[negocio]/plantilla`](../src/app/[negocio]/plantilla), [`lib/plantilla.js`](../src/lib/plantilla.js), [`lib/quien.js`](../src/lib/quien.js) |
| **Ajustes** | La contraseña de la caja | [`[negocio]/ajustes`](../src/app/[negocio]/ajustes) |
| **Admin** | Crea, edita, archiva y borra tiendas; contraseñas, invitaciones, datos legales, estado de la integración; comenta campos del pase para Claude | [`admin/`](../src/app/admin) |
| **Backend** | Guarda estado, aplica acciones, avisa al Wallet | [`src/lib`](../src/lib), `/api/*` |

## Proveedores de Wallet

[`src/lib/wallet.js`](../src/lib/wallet.js) es la única puerta: `emitirPase`,
`notificarCliente`, `notificarNegocio`. Elige solo:

| Proveedor | Cuándo | Firma | Actualización |
|-----------|--------|-------|---------------|
| **apple** | hay variables `APPLE_*` | nosotros (passkit-generator) | web service propio + APNs |
| demo | nada | — | — (el estado vive en el store) |

Las rutas no saben cuál hay debajo.

Los **avisos** van por todos los canales a la vez, cada uno a quien lo tenga
(tabla `registros`, columna `pass_type`):

| Canal | Quién | Cómo |
|-------|-------|------|
| iPhone | añadió el pase a Apple Wallet | APNs vacío → el iPhone baja el pase |
| Android (web) | activó los avisos en su tarjeta | web push firmado con VAPID → aviso del navegador |
| Google Wallet | guardó la tarjeta en Google | PUT del objeto (en silencio) o `addMessage` (suena) |

Qué texto suena en Android lo decide [`avisos.js`](../src/lib/avisos.js) comparando
el estado de antes y el de después (un sello sí; una corrección, no).

## Los bucles

### 1. Emitir (tap NFC)
```
tag NFC / QR → GET /api/tap?b=delicanteria
   pedirNombre apagado (de partida): emitirPase() ahí mismo, sin nombre → directo a su Wallet
   pedirNombre encendido: 302 /delicanteria (pide SOLO el nombre)
        → POST /api/tap { nombre } → emitirPase(): cliente {serial uuid, auth_token aleatorio, nombre cifrado}
        → /delicanteria enseña la tarjeta y el botón de su Wallet:
            iPhone: /p/<serial>/listo → /api/pase/<serial> → generarPkpass() → .pkpass → "Añadir a Wallet"
                    (y detrás de la hoja, «Todo listo»: se puede cerrar)
            Android: Google Wallet, o /p/<serial> (avisos · instalar)
cookie tarjeta_<negocio>: el siguiente tap del mismo teléfono va directo a SU tarjeta
```

### 2. Registrar (automático, al añadir el pase)
```
iPhone → POST /api/wallet/v1/devices/<id>/registrations/<passType>/<serial>
         Authorization: ApplePass <auth_token>   { pushToken }
       → tablas dispositivos + registros
```

### 3. Escanear y actualizar
```
caja escanea QR → /w/<serial> (sesión de caja de ESE negocio)
  → POST /api/accion → acciones.js (lógica pura) → saveCliente (marca `actualizado`)
  → notificarCliente(antes, después) → APNs push vacío a los push tokens del serial
                                      → web push "Llevas 5 de 8…" a sus navegadores
                                      → PUT del objeto de Google (con aviso)
  → iPhone: GET …/registrations/<passType>?passesUpdatedSince=<tag>  → [serial]
            GET /api/wallet/v1/passes/<passType>/<serial>          → pase nuevo
  → notificación en pantalla de bloqueo (campos con changeMessage)
```
Promos y cambios de config usan `notificarNegocio`: marcan todos los clientes del
negocio y avisan a todos sus dispositivos.

**El aviso nunca tumba la acción**: si APNs falla, el estado ya está guardado y el
iPhone lo recogerá en su próxima sincronización. Los tokens que Apple rechaza
(`410`, `BadDeviceToken`) se borran.

**Dar, guardar o usar un premio espera unos segundos en la caja** (`SEGUNDOS_DESHACER`)
antes del `POST /api/accion`, con «Deshacer» a la vista. Deshacer cancela la petición: el
servidor no se entera y no queda rastro. Al salir de la página se manda con `sendBeacon`
(o `fetch keepalive`); si el móvil muere en esos segundos, ese premio no queda apuntado.

Los puntos van de uno en uno (`lib/filaCaja.js`), así que **irse de la ficha con la fila ocupada
espera a que conteste** (`TarjetaCaja.js`, todos los enlaces): una página nueva corta lo que la
anterior tenga a medias. Y tras un fallo de red la ficha vuelve a lo último que dijo el servidor y
pregunta antes de refrescar: `router.refresh()` sin conexión acaba en la página de error del navegador.

## Modo demo vs real

Cada dependencia se detecta por separado:
- **Almacenamiento**: `hasSupabase()` → Supabase; si no, JSON en `.data/` (operaciones
  en fila para que las peticiones simultáneas no se pisen).
- **Wallet**: `proveedorWallet()` (tabla de arriba).
- **Google Wallet**: `hayGoogle()` → botón "Añadir a Google Wallet" y actualizaciones.
- **Avisos web**: `hayPush()` → hay claves VAPID (propias o derivadas de `AUTH_SECRET`).

## <a name="seguridad"></a>Seguridad

- **Login por negocio.** Usuario (`delicanteria` manager · `delicanteria-caja`) y contraseña
  (hash scrypt en `accesos`; sin fila, `CLAVE_<SLUG>_<ROL>`). Sesión HMAC
  `negocio.rol.usuario.iat.exp.firma` en una cookie `HttpOnly` y `SameSite=Lax`: la sesión
  de una tienda no vale en otra, y dice con quién se entró (el admin, `victor` o `diego`) y
  cuándo (`iat`). El middleware aplica las reglas de
  [`acceso.js`](../src/lib/acceso.js), solo mira la firma y renueva la del manager cuando le
  queda menos de la mitad (30 días deslizantes; conserva `iat`); los handlers comprueban el
  negocio del recurso (cliente, `?b=`, body) con `exigirNegocio`, que además rechaza la
  sesión emitida antes de un cambio de contraseña, de un «Cerrar todas las sesiones»
  (`negocio.sesionesDesde`, Ajustes) o de que la tienda dejara de estar
  (`lib/sesionVigente.js`). Por defecto, cualquier `/api` nueva exige sesión. El admin no
  tiene fila en `accesos`: su sesión (12 h) solo se corta cambiando `AUTH_SECRET`, que
  echa a todos.
- **Contraseñas generadas y elegidas** ([`claves.js`](../src/lib/claves.js)). Las que
  generamos (`scrypt$…`) se comparan sin mayúsculas, espacios ni guiones; las que escribe
  una persona (invitación, Ajustes → «Cambiar mi contraseña»: `scrypt-elegida$…`) se
  comparan tal cual. El dueño cambia la suya dando la actual (`POST /api/accesos/manager`,
  con el límite del login) o, si la perdió, con un enlace de restablecimiento del admin
  (`invitaciones.alcance = 'manager'`): el mismo enlace del alta, pero solo fija la suya y
  no toca la caja.
- **Fallo cerrado en producción.** Sin `AUTH_SECRET` no se firman ni aceptan sesiones;
  sin contraseña configurada, ese usuario no entra. Los accesos de prueba (contraseña =
  usuario, visibles en el login) solo existen en local y sin `AUTH_SECRET` (con el de
  Vercel, una sesión firmada aquí valdría en producción); no hay variable que los encienda.
- **Límites de uso** (persistidos en `intentos`): login 10 fallos por IP+negocio y 100
  por negocio en 15 min; `/api/tap` 30 pases por IP en 10 min (firmar cuesta CPU);
  log de Apple 60 por IP en 10 min.
- **Doble canje.** `saveCliente` optimista: solo escribe si el estado sigue siendo el
  leído. Dos cajas canjeando a la vez → una recibe `409` y repite.
- **Cabeceras.** CSP (solo recursos propios, sin iframes), `X-Frame-Options: DENY`,
  `nosniff`, HSTS, `Permissions-Policy` (cámara y ubicación solo del propio sitio).
  En [`next.config.mjs`](../next.config.mjs).
- **HTML crudo, solo constantes o colores validados.** La CSP deja scripts en línea (Next
  sin nonces), así que un HTML inyectado se ejecuta. Los dos `dangerouslySetInnerHTML`
  llevan constantes (`app/temprano.js`); la chincheta del mapa del manager (`L.divIcon`)
  lleva `accent`, que solo se guarda como `#rrggbb` (`HEX` en `validacion.js`). Los SVG
  del pase van como `<img src="data:…">` o a PNG con sharp, los logos subidos se
  re-codifican a PNG y ninguna ruta sirve SVG ni HTML.
- **Token del pase.** `auth_token` (48 hex, `randomBytes`) autentica al iPhone ante el
  web service, comparado en tiempo constante. No va en ningún JSON al navegador, pero sí
  dentro del `.pkpass`: quien tiene el serial tiene el token.
- **El serial es la llave de la tarjeta.** Un uuid: no se adivina, pero va en el QR y no
  cambia. Con él se usa la tarjeta en el mostrador (basta una captura), se baja el
  `.pkpass` (`/api/pase/<serial>` es pública), se ve la tarjeta web y se activan sus
  avisos. Nunca enseñar a un cliente el serial de otro. El código de 3 caracteres no es
  secreto (`Math.random`): solo sirve con la sesión de caja de su tienda.
- **Redirecciones.** El `next` del login solo acepta rutas internas del mismo negocio.
- **Privacidad.** El QR se genera en el navegador (antes se enviaba el serial a un
  servicio externo de QR). La página pública de la tarjeta solo recibe los campos que
  pinta (`lib/tarjeta.js`): ni la nota interna de la tienda, ni el token, ni el brief.
  Nombre y nota van cifrados en la base ([PRIVACIDAD.md](PRIVACIDAD.md)); el resto del
  RGPD, en [RGPD.md](RGPD.md).
- **Avisos web.** El servidor solo manda avisos a endpoints de servicios de push reales
  (FCM, Mozilla, Apple, Windows) por https: una suscripción inventada no puede hacerle
  pegar a una URL interna. Máximo 5 navegadores por tarjeta, 20 altas por IP cada 10 min.
- **Supabase.** `service_role` solo en backend; RLS activado sin políticas (la anon key
  no puede leer nada).
- **Certificados.** Clave privada y `.cer` en `certs/` (ignorado por git); en Vercel,
  como variables de entorno.
- **Quién atiende la caja (plantilla).** La cuenta de la caja es una por tienda; el
  nombre lo pone una cookie `quien` firmada con `AUTH_SECRET` (`<slug>.<id>.<huella del
  PIN>.<exp>.<firma>`, 2 horas desde el último uso) que solo se emite al teclear el PIN
  de esa persona ([`lib/quien.js`](../src/lib/quien.js)). Del PIN solo se guarda el hash
  scrypt; quitarlo cambia la huella y echa a todos sus móviles. 5 fallos por persona e
  IP (y 30 por persona) cada 15 minutos. **Aceptado:** un PIN de 4 cifras lo adivina
  quien tenga la contraseña de la caja y paciencia (10.000 combinaciones a 5 por cuarto
  de hora); el PIN separa a compañeros, no a atacantes, y la contraseña de la caja sigue
  siendo la puerta. Al navegador de la caja nunca va quién dio cada sello ni el hash.
- **El conector de Claude** ([CONECTOR.md](CONECTOR.md)). OAuth 2.1 con PKCE para la cuenta del dueño; solo se
  devuelve el código al callback de Claude o a este ordenador, los tokens se guardan como huella, valen para una
  tienda y una dirección, y caen con lo mismo que una sesión. **Aceptado:** un token de renovar ya usado vale un
  minuto más (Claude repite la petición si no le llega la respuesta), y que Claude pregunte antes de cada cambio
  depende de los ajustes del dueño en Claude: por eso lo que llega a los clientes va en dos pasos.
- **Aceptado: fundir la tarjeta de otro con su serial.** Con el serial y el token de su
  `.pkpass`, un iPhone inventado registra la tarjeta ajena y luego la propia, y
  `unificarTarjeta` funde la ajena en la propia si no está registrada en ningún sitio
  (web sin avisos, nunca instalada). No da más que el serial: sus sellos ya se gastaban
  enseñando una captura, la vieja sigue llevando a la fusionada (`clienteVigente`) y no
  sale de la tienda. Si molestara: exigir una antigüedad mínima a la fila de
  `tarjetas_de_dispositivo` antes de fundir (frena la versión al momento, no a quien espera).
- **Pendiente: QR estático.** Una captura se puede *enseñar*, pero sin sesión de caja
  no se puede actuar y el pase no se puede reenviar (`sharingProhibited`). Cerrarlo del
  todo requiere código rotativo o NFC (aprobación de Apple); cerraría también lo de fundir.
- **Los kits de marca los guarda el servidor.** Los dibujos y diseños de un kit, los iconos
  y las fotos que ha subido una tienda solo se los puede poner ella: lo mira
  `prepararPropios` ([`propiosServidor.js`](../src/lib/propiosServidor.js)) en `PUT
  /api/negocio` y en el admin, no la pantalla.
- **Lo que llega de fuera no se busca a pelo en un objeto.** `objeto[slug]` encuentra
  también lo del prototipo (`constructor` pasa `esSlug`): con `Object.hasOwn`, como `kitDe`,
  `componer` y `componerNegocio`.
- **Revisiones.** 02-10-2026 (`7270539`): lo que hacía falta para clientes de verdad.
  04-10-2026: todo el código (`main` en `6984d41`, más `/p/<serial>/listo`), sin nada de
  gravedad alta ni media; de ahí salen lo *aceptado* y lo *pendiente* de arriba y el
  nombre en los avisos de [PRIVACIDAD.md](PRIVACIDAD.md). En la próxima, lo aceptado no
  es un hallazgo. 29-12-2026: el servidor entero y la caja (rama `fix/caza-de-fallos`), con
  las pantallas miradas en 320 y 375 px, en oscuro, sin red y con tres cartillas llenas; cada
  arreglo lleva su prueba. Desde entonces hay pruebas de navegador ([PRUEBAS.md](PRUEBAS.md)).
- **Pendiente: dos guardados a la vez en la config de una tienda.** `saveNegocio` lee la config
  entera, mezcla y la escribe: si el dueño guarda en el mismo instante que el reloj, se pierde uno
  de los dos. Cerrarlo pide mezclar dentro de la base (una función con `jsonb ||`).
