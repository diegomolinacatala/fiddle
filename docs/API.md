# API

Todas las rutas corren en Node (`runtime = "nodejs"`) y son dinámicas. Los errores
devuelven `{ "error": "..." }`; los 500 no exponen detalles (van al log del servidor).

## Acceso

Reglas en [`src/lib/acceso.js`](../src/lib/acceso.js), aplicadas por
[`src/middleware.js`](../src/middleware.js). Los handlers comprueban además que la
sesión sea **del negocio del recurso** (`403` si no).

| Ruta | Acceso |
|------|--------|
| `/`, `/<negocio>`, `/login`, `/privacidad`, `/api/login`, `/api/logout`, `/api/manifest`, `/api/negocios`, `/api/salud` | público |
| `/invitacion`, `POST /api/invitacion` | público (vale el token del enlace de invitación; la página lo guarda en la pestaña y acepta el código pegado) |
| `/api/tutorial` | cualquier sesión (cada uno ve y marca lo suyo) |
| `/invita/<llave>` | público (la página desde la que un cliente comparte su invitación; la llave no es su serial) |
| `GET /api/tap`, `/p/<serial>`, `/p/<serial>/listo`, `GET /api/pase/<serial>` | público (emitir y ver/descargar el propio pase) |
| `GET /api/tarjeta/<serial>`, `/api/push/<serial>`, `GET /api/google/guardar/<serial>`, `GET /api/imagen/<tipo>`, `GET /api/logo`, `GET /api/fondo` | público (la tarjeta de Android: el serial es la llave) |
| `/p/<serial>/datos`, `POST /api/tarjeta/<serial>/datos` | público, pero con la llave del pase (tras `#`) o la cookie del tap |
| `/api/wallet/v1/*` | Apple Wallet (token del pase en `Authorization`) |
| `/<negocio>/caja`, `/w/<serial>`, `/api/accion`, `/api/cliente/<serial>`, `GET /api/clientes`, `GET /api/negocio` | **caja** o manager de ese negocio |
| `/<negocio>/manager`, `PUT /api/negocio`, `POST /api/promo`, `POST /api/crear`, `POST /api/logo`, `/api/propios`, `POST\|DELETE /api/fondo` | **manager** de ese negocio |
| `/<negocio>/crm`, `GET /api/crm`, `POST /api/crm/campana`, `/api/crm/cliente/<serial>`, `POST /api/crm/exportar` | **manager** de ese negocio |
| `/<negocio>/avisos`, `/api/automatizaciones`, `/api/envios` | **manager** de ese negocio |
| `/<negocio>/ajustes`, `POST /api/accesos/caja`, `POST /api/accesos/manager`, `DELETE /api/sesiones` | **manager** de ese negocio |
| `/api/cron/avisos` | sin sesión: lo protege `CRON_SECRET` (cabecera `Authorization: Bearer …`) |
| `/conectar`, `/.well-known/oauth-*`, `POST /api/oauth/token\|registro\|revocar` | público: el permiso del conector de Claude ([CONECTOR.md](CONECTOR.md)). 404 si está apagado |
| `POST /api/mcp` | el token que Claude consiguió con el permiso del dueño (`Authorization: Bearer`) |
| `POST /api/oauth/permiso`, `DELETE /api/conector` | **manager** (el «Permitir» de `/conectar`, solo la cuenta del dueño; cortarlo, en Ajustes) |
| `/admin`, `/admin/<slug>`, `/admin/crm`, `/api/admin/*`, `GET /api/estado` | **admin de la plataforma** (`victor`, `diego`) |

Sin sesión: página → `307` a `/login?b=<negocio>&next=…` · API → `401`.

### `GET /api/login` · `POST /api/login`
El GET dice si hay accesos de prueba y cuáles, para pintarlos en el login. Solo en local: en producción siempre `{ demo: false, accesos: [] }`.
```json
// POST request                              // response ok (+ cookie httpOnly "sesion")
{ "usuario": "delicanteria", "clave": "..." }        { "ok": true, "negocio": "delicanteria", "rol": "manager" }
```
Usuarios: `<negocio>` = manager · `<negocio>-caja` = caja. La contraseña vive en la tabla
`accesos` (hash scrypt); sin fila, vale `CLAVE_<SLUG>_<ROL>` de Vercel ([`accesos.js`](../src/lib/accesos.js)).
`401` usuario o contraseña incorrectos · `429` demasiados intentos (10 por IP y
negocio en 15 min, 100 por negocio) · `503` falta `AUTH_SECRET` en producción.
Sesión de caja: 30 días. Sesión de manager: 30 días y se renueva sola mientras la use
(el middleware vuelve a poner la cookie en las páginas cuando le queda menos de la mitad,
hasta 90 días desde que entró). Admin: 12 h.
El token es `negocio.rol.usuario.iat.exp.firma`: dice con quién se entró y cuándo; un
cambio de contraseña o un «Cerrar todas las sesiones» posterior a `iat` la echa aunque se
haya renovado. El login que entra queda en `auditoria` (`login`, con el usuario; el admin
con su nombre).

### `POST /api/logout`
Borra la cookie. `{ "ok": true }`.

### `POST /api/invitacion`
El dueño de una tienda elige sus contraseñas desde el enlace del correo
([`invitaciones.js`](../src/lib/invitaciones.js)). El token va en el cuerpo, nunca en la URL.
`alcance`: `alta` (las dos contraseñas, la tienda nueva) o `manager` (solo la suya: para
recuperarla sin tocar la caja).
```json
// ¿vale el enlace?                          // response
{ "token": "…" }                             { "nombre": "Nube Café", "tema": {…}, "alcance": "alta", "usuarios": { "manager": "nube", "caja": "nube-caja" } }
// fijar las dos (alcance alta)              // response ok (+ cookie de sesión de manager)
{ "token": "…", "manager": "…", "caja": "…" } { "ok": true, "destino": "/nube/manager" }
// solo la suya (alcance manager)
{ "token": "…", "manager": "…" }             { "ok": true, "destino": "/nube/manager" }
```
`410` con `codigo`: `incompleto` (no tiene forma de token), `desconocido` (inventado o
anulado por otro más nuevo), `usada`, `caducada`, `sin_tienda`; cada uno deja un
`console.warn` sin el token · `400` contraseña floja (`campo`: `manager` | `caja`; mínimo 10
caracteres, distinta del usuario, entre sí y, con alcance `manager`, de la actual de la caja) ·
`429` más de 20 altas por IP en 10 min (y, en memoria, más de 60 comprobaciones por IP en 10
min). Fijarlas gasta el enlace primero (con dos pestañas solo una escribe) y, si guardar falla
a medias, lo reabre para repetir; si tampoco se puede reabrir, `auditoria` lleva `invitacion` ·
`sin_reabrir`. Las contraseñas quedan como **elegidas** (se comparan tal cual,
[`claves.js`](../src/lib/claves.js)). Aceptar queda en `auditoria` (`invitacion` ·
`aceptada <alcance>`, como el manager de la tienda).

### `GET /api/tutorial?recorrido=manager|caja` · `POST /api/tutorial` — `{ "recorrido": "caja" }`
Si el usuario de la sesión ya vio el recorrido de bienvenida (`{ "visto": true }`) y
apuntarlo. Va por usuario (`nube`, `nube-caja`); los admins comparten `admin`.

### `POST /api/accesos/caja?b=<negocio>` · manager
Contraseña nueva para la caja (Ajustes; un empleado que se va). Se devuelve **una vez**
y saca a quien estuviera dentro con la vieja.

### `POST /api/accesos/manager?b=<negocio>` — `{ actual, nueva }` · solo el manager
El dueño cambia su propia contraseña (Ajustes → Tu acceso). `nueva` queda como elegida
(mínimo 10 caracteres, distinta de la actual y de la de la caja). Responde `{ ok, usuario }`
y vuelve a poner su cookie de sesión; las demás sesiones del manager caen, la caja sigue.
`401` con `campo: "actual"` si la actual no es (cuenta como fallo de login: mismo límite,
`429` al pasarse) · `400` con `campo: "nueva"` · la caja no llega (`401` del middleware) y el
admin recibe `403`. Queda en `auditoria` (`clave`, `manager`).

### `DELETE /api/sesiones?b=<negocio>` · manager (o admin)
Cierra todas las sesiones de la tienda (manager y caja, en todos los dispositivos) sin
cambiar contraseñas: guarda `sesionesDesde` en la tienda y
[`sesionVigente`](../src/lib/sesionVigente.js) rechaza las firmadas antes. Al manager que lo
pide le vuelve a poner su cookie. `{ ok, desde }`. Queda en `auditoria` (`sesiones`, `cerradas`).

## El conector de Claude

Todo en [CONECTOR.md](CONECTOR.md); apagado en producción hasta `CONECTOR_CLAUDE=1` (404).

- `POST /api/mcp` — MCP sobre HTTP, solo JSON. `401` con `WWW-Authenticate` sin permiso (o caducado, o
  cortado), `503` si la base no contesta, `429` a más de 120 por minuto. `GET` y `DELETE`, `405`.
- `GET /.well-known/oauth-protected-resource[/api/mcp]` y `GET /.well-known/oauth-authorization-server` — las
  fichas que lee Claude para saber dónde pedir permiso.
- `POST /api/oauth/token` — formulario; `authorization_code` (con `code_verifier`) y `refresh_token`. Errores
  de la RFC 6749 (`invalid_grant`…); un fallo nuestro es `503 server_error`, nunca `invalid_grant`.
- `POST /api/oauth/registro` — `{ redirect_uris }` → `{ client_id }`. No guarda nada. `POST /api/oauth/revocar` — `token`.
- `POST /api/oauth/permiso` — `{ peticion, permitir }` → `{ ir }`. Lo llama `/conectar` con la sesión del dueño.
- `DELETE /api/conector?b=<negocio>` · manager — corta todas las conexiones: `{ ok, cortadas }`.

## Emitir

### `GET /api/tap?b=<negocio>[&nuevo=1]`
El "tap NFC" (y el QR del mostrador). Si ese teléfono **ya tiene tarjeta** (cookie
`tarjeta_<negocio>`, 1 año), se la devuelve:
- iPhone + Apple configurado → `302` a `/p/<serial>/listo`, que abre el **`.pkpass`** y,
  cuando ya ha salido la hoja de la Cartera, dice «Todo listo» ([`todoListo.js`](../src/lib/todoListo.js)).
- Android + Google Wallet → `302` a guardarla en Google Wallet.
- Resto → `302` a `/p/<serial>` en el mismo dominio.

Si no la tiene, depende de `pedirNombre` en la config de la tienda (lo cambia el
manager en Tienda; por defecto, apagado):
- **Apagado** → crea la tarjeta ahí mismo, sin nombre, y sigue como arriba.
  `429` si una misma IP saca más de 30 en 10 min.
- **Encendido** → `302` a `/<negocio>`: la página de la tienda **pide el nombre** y
  luego ofrece la Wallet. No se crea nada hasta tener el nombre.

`nuevo=1` pide otra aunque ya tenga una.

### `POST /api/tap?b=<negocio>[&nuevo=1][&amigo=<llave>]` · `{ "nombre": "Marta" }`
Lo manda el formulario de `/<negocio>`. Crea la tarjeta con ese nombre (cifrado) y
deja la cookie. En JSON responde `{ "ok": true, "ir": "/<negocio>" }`; como formulario
normal (sin JavaScript), `303` a `ir`.
- Si la cookie ya tiene tarjeta de la tienda, no crea otra: devuelve esa.
- Sin nombre solo vale si la tienda no lo pide (`pedirNombre` apagado).
- `amigo`: viene del enlace de un cliente ([RESENAS-Y-AMIGOS.md](RESENAS-Y-AMIGOS.md)). Se apunta quién le
  invitó si la llave vale y ese móvil no tenía ya tarjeta de la tienda; si no, la tarjeta sale igual.
- `400` sin nombre (si se pide) · `403` si viene de otra web (`Sec-Fetch-Site: cross-site`) ·
  `404` si la tienda no existe · `429` si una misma IP saca más de 30 en 10 min.

### `POST /api/crear?b=<negocio>` · manager
```json
{ "serial": "uuid", "codigo": "K7M", "negocio": "delicanteria", "proveedor": "apple", "urlPase": "https://…/p/uuid", "googleSaveUrl": null }
```

### `GET /api/pase/<serial>`
Descarga el `.pkpass` actual (botón "Añadir a Apple Wallet"). `404` si Apple no está configurado.
Con `?listo=1` (lo pide `/p/<serial>/listo`) deja además una cookie de un minuto,
`pase_abierto`, que solo ve esa página: así sabe que el pase ya ha llegado.
Se firma con el Pass Type ID con que esa tarjeta **ya está** en algún iPhone (sus
`registros`); si no está en ninguno, con el de la tienda. Firmarla con otro mete una
segunda tarjeta al lado en vez de actualizar la que tiene (`configDeDescarga`).

## Caja

### `GET /api/cliente/<serial>`
```json
{
  "cliente":  { "serial": "…", "negocio": "delicanteria", "codigo": "K7M", "sellos": 5, "premios": 0, "nombre": "Marta", "creado": "…" },
  "negocio":  { "slug": "delicanteria", "nombre": "La Delicantería", "tipo": "sellos", "meta": 8, "premio": "…", "acciones": ["sellar"], "promo": null, "ubicaciones": [], "tema": { … } },
  "eventos":  [ { "tipo": "sellar", "mensaje": "Punto 5/8", "ts": "…" } ],
  "acciones": [ { "key": "sellar", "label": "Añadir punto", "icon": "mas", "descripcion": "…", "correccion": false } ]
}
```

### `PUT /api/cliente/<serial>` — `{ "nombre": "Marta" }`
Fija (o borra con `""`) el nombre que aparece en el pase y avisa al Wallet.
Respuesta: `{ ok, cliente, aviso }`.

### `POST /api/accion` — `{ "serial": "uuid", "accion": "sellar" }`
```json
{ "ok": true, "mensaje": "Punto añadido · 6/8", "cliente": { … }, "aviso": { "proveedor": "apple", "avisados": 1, "web": 1, "google": 0 } }
{ "ok": false, "mensaje": "Aún no llega · 3/8", "cliente": { … } }   // rechazada por la lógica
```
En los tipos de [TIPOS-DE-TARJETA.md](TIPOS-DE-TARJETA.md), además `valor` (céntimos, cantidad u opción), `idem` (el id del
toque: repetirlo no cobra dos veces, contesta `repetido: true`) y `pin` (el de la tarjeta; sin él, `422` con `pin: true`).
`/api/accion/deshacer` recibe también `toques`, cuántas veces ha movido la tarjeta esa ficha.

`400` falta serial/acción o acción desconocida · `403` acción desactivada u otro negocio · `404` cliente ·
`409` otra caja modificó al cliente a la vez (`ok: false`, se devuelve el estado actual; repetir) ·
`428` la tienda tiene plantilla y en este móvil nadie ha dicho hoy quién atiende (`{ ok: false, elegir: true }`:
la caja manda a elegir, ver `/api/plantilla/quien`). El evento se guarda con `empleado` = quien atendía.
Con la plantilla apagada en la tienda (`plantillaActiva`), nunca hay `428` y `empleado` es `null`.
Si el aviso al Wallet falla, la acción **no** falla (el estado ya está guardado):
`aviso.error` lo indica y el pase se pondrá al día en la próxima sincronización.

### `GET /api/clientes?b=<negocio>`
`[{ serial, negocio, codigo, sellos, premios, nombre, creado }]`, los 200 más
recientes. Nunca incluye `auth_token`.

### `GET /api/clientes?b=<negocio>&codigo=K7M`
Un solo cliente por su **código corto** (3 caracteres), o `404`. La búsqueda se
queda dentro de `<negocio>`: el mismo código en otra tienda es otro cliente y no
se puede resolver desde aquí. Lo usa la caja cuando el QR no se deja leer.

### `GET /api/plantilla/quien?b=<negocio>` · `POST /api/plantilla/quien?b=<negocio>` — `{ "id", "pin" }` o `{ "id", "nuevoPin" }`
Quién atiende desde **este móvil** ([`plantilla.js`](../src/lib/plantilla.js), [`quien.js`](../src/lib/quien.js)).
La cuenta de la caja la comparten; cada empleado se identifica en su móvil con su PIN.
```json
{ "elegir": true, "empleado": null, "ultimo": { "id": "sebas001", "nombre": "Sebas", "tienePin": true, "largoPin": 4 },
  "plantilla": [ { "id": "sebas001", "nombre": "Sebas", "tienePin": true, "largoPin": 4 } ], "hoy": null }
```
`elegir`: hace falta identificarse antes de sellar (cuenta de caja, gente dada de alta y nadie válido
en este móvil). `ultimo`: quién fue la última vez, para pedirle solo el PIN. `largoPin`: cuántas cifras
tiene (la caja entra sola al teclear la última; `null` en los de antes, hasta que entren bien una vez).
`hoy`: lo de hoy de quien atiende (`{ sellos, quitados, premios, clientes }`). Si la cookie vale, el GET
la renueva.

El POST con `nuevoPin` es la primera vez (sin PIN aún): lo guarda (solo el hash, y cuántas cifras) y
deja la cookie. Con `pin`, lo comprueba. Deja dos cookies httpOnly: `quien` (firmada, 2 horas desde el último uso de la
caja, con la huella del PIN) y `quien_ultimo` (90 días). `400` no está dado de alta, PIN mal formado
(4 a 6 cifras, no todas iguales) o ya tenía PIN; `401` PIN incorrecto; `429` cinco fallos en 15 minutos.
El manager no se identifica: para él `elegir` es siempre `false` y sus sellos quedan como `actor: "manager"`.
Con la plantilla apagada en la tienda, el GET responde como sin gente dada de alta (`elegir: false`,
`plantilla: []`) y el POST da `403`.

## Manager

### `GET /api/plantilla?b=<negocio>` · `POST` — `{ "nombre": "Sebas" }` · `PUT` — `{ "id", "nombre"?, "activo"?, "quitarPin"? }`
La lista de la plantilla: alta, renombrar, baja (`activo: false`), vuelta y quitar el PIN
(`quitarPin: true`: se le olvidó; elige otro en la caja y sus móviles vuelven a pedirlo). Respuesta
`{ plantilla, empleado }` con `tienePin` y `largoPin`, nunca el hash; `400` nombre vacío, repetido o más de 30
personas. Dar de baja no borra nada: deja de salir en la caja y sus movimientos siguen con su
nombre. Queda en la auditoría (`plantilla`, con el id). Las cuentas y el registro no tienen API: la
página los calcula con los eventos ([`plantillaDatos.js`](../src/lib/plantillaDatos.js)).
`403` en los tres si la tienda tiene la plantilla apagada (la enciende el admin).

### `GET /api/negocio?b=<negocio>` · `PUT /api/negocio?b=<negocio>`
```json
{ "meta": 8, "premio": "Café gratis", "acciones": ["sellar","canjear"], "promo": null,
  "ubicaciones": [ { "lat": 40.4168, "lng": -3.7038, "texto": "opcional" } ] }
```
Campos opcionales, validados (meta 1–50, máx. 10 ubicaciones). Tras guardar se
actualizan **todos** los pases del negocio: respuesta = negocio + `aviso`.

### `POST /api/promo` — `{ "b": "delicanteria", "texto": "Hoy 2x1" }`
Guarda la promo (vacío la quita) y avisa a todos los pases del negocio.
```json
{ "promo": "Hoy 2x1", "proveedor": "apple", "total": 12, "enviadas": 12, "fallidas": [] }
```

### `GET /api/logo?b=<negocio>&v=<id>&t=<lado>` · `POST /api/logo?b=<negocio>` (manager)
El logo propio ([`logo.js`](../src/lib/logo.js)). El POST sube una imagen (el cuerpo, tal
cual, máx. 4 MB) y devuelve el logo preparado: **no** cambia la tarjeta hasta que el
editor guarda. El GET es público y se cachea un año (la URL lleva la huella).

### `/api/propios?b=<negocio>` · manager
Lo de «Tuyos» en el editor de la tarjeta ([`propios.js`](../src/lib/propios.js)).
`GET` la lista (con los iconos dentro) · `POST &tipo=iconos|fondos[&nombre=]` sube uno ·
`DELETE &tipo=logos|iconos|fondos&id=` lo quita. Subir no cambia la tarjeta.

### `GET /api/fondo?b=<negocio>&v=<id>[&i=1]`
Una imagen subida por la tienda: la foto de la banda (JPG) o, con `i=1`, un icono (PNG).
Pública y cacheada un año, como `/api/logo`.

### `GET /api/estado`
Qué integraciones están activas (sin secretos): `proveedor`, `apple.{ok, problemas, avisos, passTypeId, caduca, webServiceURL}` (el Pass Type ID general), `appleTiendas` (`[{slug, ok, problemas, avisos, propio, passTypeId, caduca}]`, una por tienda con Pass Type ID propio), `google`, `supabase`, `authSecret`, `appUrl`, `httpsPublico`.

## Admin de la plataforma

Todo bajo `/api/admin/` exige sesión de admin (`rol: "admin"`), que además vale para
cualquier negocio.

### `GET /api/admin/negocios?archivados=0|1`
Lista de tiendas (activas o archivadas) con `clientes`, `brief` y `notas`.

### `POST /api/admin/negocios`
```json
{ "slug": "panaderia-rosa", "nombre": "Panadería Rosa", "tipo": "sellos",
  "estilo": "coffee", "emoji": "🥐", "accent": "#c98a3a", "meta": 10,
  "premio": "croissant gratis", "brief": "para que Claude rellene el resto" }
```
`201` con la tienda · `400` datos no válidos · `409` ese identificador ya existe.
Lo que no se envía se rellena solo a partir del estilo elegido. Tanto el POST
(en la raíz del cuerpo) como el PUT (dentro de `tema`) admiten las piezas del
dibujo, que se combinan libremente:

| Pieza | Valores |
|---|---|
| `marca` | `taza` `vaso` `grano` `tijeras` `peine` `poste` `pizza` `burger` `croissant` `helado` `copa` `jarra` `corazon` `estrella` `huella` `pesa` `flor` `libro` `texto` |
| `texto` | hasta 4 caracteres, si `marca` es `texto` (`"68"`, `"NC"`) |
| `forma` | `circulo` `redondeado` `cuadrado` `rombo` `hexagono` |
| `banda` | `clara` `oscura` `blanca` `degradado` `rayas` |
| `modo` | `casillas` (una por sello) · `relleno` (la marca se llena de abajo arriba) |

Los nombres viejos siguen valiendo (`coffee` → `taza`, `barber` → `tijeras`).
La lista real está en [`dibujo.js`](../src/lib/apple/dibujo.js); lo que no
aparezca ahí se descarta sin error. Si el `tema` del PUT trae un `estilo`
válido se entiende como cambio de plantilla: se vuelve a sembrar la paleta
entera y encima van los retoques.

### `PUT /api/admin/negocios`
Con `{ slug, nombre?, meta?, premio?, brief?, tema? }` edita la tienda y avisa a sus pases.
Con `{ slug, nota: { clave, texto } }` guarda un comentario sobre un campo del pase
(`texto` vacío lo borra). Las claves son las de la vista previa: `apple.premio`,
`apple.banda`, `google.puntos`…
Con `{ slug, avisosAvanzados }` o `{ slug, plantillaActiva }` (un booleano y nada más)
enciende o apaga eso para la tienda, sin avisar a ningún pase; queda en la auditoría.

### `DELETE /api/admin/negocios?slug=<slug>&modo=<modo>`
`archivar` (por defecto) la esconde de todas partes sin borrar nada · `desarchivar` la
devuelve · `borrar` la elimina para siempre **con sus clientes y su historial**, y exige
`&confirmar=<slug>` exacto.

### `GET /api/admin/accesos?slug=` · `POST /api/admin/accesos` — `{ slug, rol }`
Cómo entra cada usuario de la tienda (sin contraseñas: `desde`, `elegida` si la puso una
persona, `respaldo` si hay variable) · genera una nueva para `manager` o `caja` y la
devuelve **una vez**. Queda en `auditoria`.

### `POST /api/admin/cifrar`
Cifra los nombres y notas guardados antes de tener `CIFRADO_CLAVE` (`{ cifrados: n }`).
Repetirlo no hace nada · `409` sin una `CIFRADO_CLAVE` válida.

### `GET /api/admin/invitacion?slug=` · `POST /api/admin/invitacion` — `{ "slug": "nube", "alcance": "alta" | "manager" }`
Cómo está el enlace de la tienda (lo pinta la ficha antes de ofrecer «crear otro») · enlace
nuevo para que el dueño elija sus contraseñas (`alta`, lo de siempre) o solo la suya
(`manager`: la perdió y no se toca la caja). Anula los anteriores sin usar, del alcance que
sean, y queda en `auditoria` (`invitacion` · `creada <alcance>`, con el nombre del admin).
Nunca devuelven la huella; el token solo sale del POST.
```json
// GET: pendiente (sin usar ni caducar), el último caducado sin usar, cuándo se usó el último
{ "pendiente": { "creado": "2026-10-15T…", "caduca": "2026-10-22T…" } | null, "caducada": {…} | null,
  "ultimaUsada": "2026-10-03T…" | null, "fiable": true, "base": "https://www.fiddle.es" }
// POST
{ "url": "https://…/invitacion#<token>", "token": "<token>", "caduca": "2026-10-01T…", "alcance": "alta", "dias": 7, "fiable": true,
  "nombre": "Nube Café", "usuarios": { "manager": "nube", "caja": "nube-caja" } }
```
`fiable: false` = este servidor no guarda los enlaces de verdad (la web de dev: Vercel sin
base, docs/ENTORNOS.md); la ficha avisa de que no le va a servir al dueño. `token` va también
en texto en el correo, por si el cliente de correo recorta lo que sigue al `#`.

## Apple Wallet web service

Base: `APP_URL/api/wallet` (es el `webServiceURL` de cada pase). Lo llama el iPhone;
protocolo de Apple. Detalle en [APPLE-WALLET.md](APPLE-WALLET.md).

| Método y ruta | Respuestas |
|---------------|-----------|
| `POST /v1/devices/:dispositivo/registrations/:passType/:serial` — `{ pushToken }` | `201` nuevo · `200` ya existía · `400` · `401` |
| `DELETE /v1/devices/:dispositivo/registrations/:passType/:serial` | `200` · `401` |
| `GET /v1/devices/:dispositivo/registrations/:passType?passesUpdatedSince=<tag>` | `200 { serialNumbers, lastUpdated }` · `204` sin cambios |
| `GET /v1/passes/:passType/:serial` | `200` `.pkpass` + `Last-Modified` · `401` |
| `POST /v1/log` — `{ logs: [...] }` | `200` (se escriben en el log con `[apple-wallet]`, sin caracteres de control; máx. 60 llamadas por IP en 10 min) |

Autenticación: `Authorization: ApplePass <authenticationToken>` (el `auth_token` del
cliente). Si Apple no está configurado, todas devuelven `404`.

## CRM

Quién es cada cliente y a quién conviene decirle algo. Las cuentas son las de
[`src/lib/crm.js`](../src/lib/crm.js) — la API no calcula nada por su cuenta.

### `GET /api/crm?b=<negocio>` · manager
Todo el panel en una petición.
```json
{
  "negocio":  { "slug": "delicanteria", "nombre": "La Delicantería", "tipo": "sellos", "meta": 8, "premio": "…", "tema": { … } },
  "metricas": { "total": 33, "activos": 14, "enRiesgo": 10, "porEstado": { "activo": 11, "nuevo": 3, … },
                "inicio": 1759305600000, "visitas30": 100, "visitas30Previas": 105, "nuevos30": 6, "premios": 31,
                "porDar": 4, "conPremio": 3, "instalados": 28, "descartadas": 4, "tasaInstalacion": 85, "tasaVuelta": 79,
                "cadenciaHabitual": 6,
                "embudo": [ { "key": "sacaron", "label": "Sacaron la tarjeta", "de": "la sacaron", "n": 37, "paso": null },
                            { "key": "quedaron", "label": "Se la quedaron", "de": "se la quedaron", "n": 33, "paso": 89 }, … ] },
  "grupos":   [ { "key": "fieles_frios", "label": "Fieles que se enfriaron", "total": 9, "contactables": 9, … } ],
  "puente":   { "dias": 30, "listo": true, "antes": 41, "nuevos": 24, "volvieron": 2, "enfriados": 13, "hoy": 54, "siguen": 28,
                "pasos": [ { "key": "antes", "label": "Hace 30 días", "descripcion": "Seguían viniendo", "n": 41, "signo": 0, "desde": 0, "hasta": 41 }, … ] },
  "vuelta":   { "listo": true, "base": 21, "faltanDias": null,
                "puntos": [ { "dia": 0, "pct": 0, "seguidos": 21 }, { "dia": 1, "pct": 11, "seguidos": 18 }, … ] },
  "cartillas": [ { "indice": 0, "nombre": "Sellos", "meta": 8, "filas": [ { "sellos": 1, "siguen": 4, "alejan": 2 }, … ],
                   "enCero": 6, "conPuntos": 20, "mitad": 3, "alejanMediana": 2 } ],
  "clientes": [ { "serial": "…", "codigo": "K7M", "nombre": "Marta", "perfil": { "estado": "riesgo", "visitas": 5, "cadencia": 7.2, "ritmo": 7.2, "conRitmoDeTienda": false, "retraso": 3.1, "contactable": true, … } } ],
  "campanas": [ { "id": 1, "grupo": "fieles_frios", "texto": "…", "destinatarios": 9, "avisados": 9, "volvieron": 3, "tasa": 33 } ],
  "eventos":  [ { "serial": "…", "tipo": "sellar", "mensaje": "Punto 5/8", "actor": "caja", "ts": "…" } ]
}
```
Los `eventos` van crudos (120 días, máx. 5000) porque las cuentas que dependen de
la hora local —a qué hora viene la gente— se hacen **en el navegador**: el
servidor vive en UTC y sacaría el café de las 9 a las 7.

En cada `perfil`, `ritmo` es lo que se le pide para no estar «en riesgo»: su `cadencia`
o, si aún no tiene costumbre (menos de 3 visitas), la de la tienda (`conRitmoDeTienda`).

`puente` y `vuelta` miran el pasado con esos eventos. Sin historial que cubra hace 30
días (y dos meses antes), `puente` es `{ "listo": false, "motivo": "historial" }`; con
una tienda que aún no tenía clientes entonces, `"motivo": "joven"` y `faltanDias`.
`vuelta` es la curva de cuánto tardan en volver (Kaplan-Meier): en `puntos`, qué parte
de los que la estrenaron ha vuelto a los `dia` días, y a cuántos se ha podido seguir
tanto tiempo. Sin llegar a la semana, `listo: false` y `faltanDias` (o null).

### `POST /api/crm/campana` · manager
Manda un mensaje a un GRUPO. El negocio va en el cuerpo (como en `/api/promo`).
```json
// request                                          // response
{ "b": "delicanteria", "grupo": "fieles_frios",             { "ok": true, "campana": { "id": 1, … }, "enGrupo": 9,
  "texto": "Hace tiempo que no te vemos" }            "destinatarios": 9, "avisados": 9, "proveedor": "apple" }
```
El grupo se **recalcula en el servidor**: del navegador solo llega su clave, nunca
la lista de a quién. `texto` vacío quita el mensaje (`{ "quitado": n }`).
`400` grupo desconocido · `409` nadie del grupo tiene el pase instalado.
Tope de 400 por envío; el texto se recorta a 120 caracteres.

### `GET /api/crm/cliente/<serial>` · manager
Ficha completa: `{ cliente, perfil, eventos }` (hasta 100 eventos, del más nuevo al más viejo).

### `PUT /api/crm/cliente/<serial>` · manager
`{ "nota": "sin lactosa" }` → nota interna de la tienda. **No** sale en el pase.
`{ "promos": false }` → el cliente dijo en el mostrador que no quiere promos (`promos_no`).

### `DELETE /api/crm/cliente/<serial>` · manager — `{ "codigo": "K7M" }`
Borra a un cliente que lo pide (art. 17), confirmado con su código de 3 caracteres.
Al momento queda vacío y anulado (`borrado_en`); la fila cae en la pasada diaria
([RGPD.md](RGPD.md)). `400` el código no coincide.

### `GET /api/crm/cliente/<serial>/datos` · manager
"Descargar sus datos": un JSON con todo lo que guardamos de ese cliente (arts. 15 y 20).
Queda en `auditoria`.

`GET /api/negocios` (público) solo dice qué tiendas hay: `[{ slug, nombre }]`.

### `POST /api/crm/exportar` · manager — `{ "b": "delicanteria", "cuantos": 40, "que": "todos" }`
El CSV lo arma el navegador con la lista que se está viendo (`csvClientes()` de
`lib/exportar.js`); esta ruta solo apunta en `auditoria` quién bajó cuántos y de qué
grupo (nunca la búsqueda: puede ser un nombre).

## Avisos automáticos

Detalle en [AVISOS.md](AVISOS.md). Las reglas las decide `lib/automatizaciones.js`.

### `GET /api/automatizaciones?b=<negocio>` · manager
Lo que pinta la pestaña Avisos: `{ negocio (con horario, automatizaciones y pausaAvisos),
contextos, envios, conteos: { <regla>: { encajan, llegaria } }, grupos, historial, reloj: { ultimo } }`.
Los `contextos` van al navegador para contar al momento a cuántos les llegaría una regla mientras se edita.

### `PUT /api/automatizaciones?b=<negocio>` · manager
`{ "automatizaciones": [ … ], "pausaAvisos": 7 }` → guarda la lista entera y devuelve lo mismo que el GET.
`400` con una frase que dice qué regla está mal (`"En «Racha» no existe {premo}"`). No toca los pases.

### `POST /api/automatizaciones?b=<negocio>` · manager — `{ "regla": "te-echamos-de-menos" }`
*Enviar ahora*: manda esa regla ya, sin mirar la hora (a quién, no repetir y la pausa se respetan).
`{ envio: { regla, destinatarios, avisados, web, google }, datos }`. `404` si la regla no está guardada.

### `POST /api/envios` · `DELETE /api/envios` · manager
Avisos → Enviar → «Enviar a las…». `POST { b, destino, texto, cuando }` lo deja en
`config.enviosProgramados` y lo manda el reloj; `DELETE { b, id }` lo cancela. Las dos
devuelven la lista que queda. A quién se calcula **al mandarlo**. `409` sin horario ·
`400` grupo desconocido, sin texto u hora fuera de plazo (`horaValida`).

### `GET|POST /api/cron/avisos` · `Authorization: Bearer <CRON_SECRET>`
Una pasada del reloj por todas las tiendas: `{ ok, resultados: [{ negocio, retirados, envios: [...] }] }`.
`503` sin `CRON_SECRET` · `401` secreto equivocado. Idempotente: llamarlo de más no repite nada.

### `GET /api/admin/crm` · admin
Las mismas cuentas de todas las tiendas juntas: `{ tiendas: [...], totales: {...} }`.

## Android

Detalle en [ANDROID.md](ANDROID.md) y [GOOGLE-WALLET.md](GOOGLE-WALLET.md).

`aviso` en las respuestas de acción, promo y campaña cuenta por canal:
`avisados`/`enviadas` (iPhone, APNs), `web` (avisos del navegador) y `google`
(tarjetas de Google Wallet actualizadas o avisadas).

### `GET /api/tarjeta/<serial>`
Estado de la tarjeta para que `/p/<serial>` se ponga al día sola. Sin nada interno
(ni nota de la tienda, ni token, ni brief).
```json
{ "cliente": { "serial": "…", "codigo": "K7M", "sellos": 5, "premios": 0, "nombre": null, "mensaje": null },
  "negocio": { "slug": "delicanteria", "nombre": "La Delicantería", "tipo": "sellos", "meta": 8, "premio": "café gratis", "promo": null, "tema": { … } } }
```

### `POST /api/push/<serial>` — `{ "suscripcion": PushSubscription.toJSON() }`
Activa los avisos del navegador para esa tarjeta y manda un aviso de bienvenida.
`{ ok, nuevo, probado }`. `400` suscripción no válida (solo servicios de push
reales, por https) · `409` ya hay 5 navegadores · `410` el navegador la rechazó ·
`429` más de 20 altas por IP en 10 min · `503` sin claves VAPID.

### `DELETE /api/push/<serial>` — `{ "endpoint": "https://fcm.googleapis.com/…" }`
Quita los avisos de esa tarjeta en ese navegador (las de otras tiendas siguen).

### `GET /api/google/guardar/<serial>`
Crea o pone al día el objeto en Google Wallet y `302` a `pay.google.com/gp/v/save/<jwt>`.
`404` si Google no está configurado.

### `GET /api/imagen/<tipo>?b=<negocio>&v=<huella>`
PNG dibujado con la marca de la tienda. `tipo`: `icono` (`t=` lado, `m=1`
adaptable), `insignia` (barra de avisos), `logo` (Google, 660x660), `banda`
(`s=` sellos o `u=0|1` en cupones, 1032x336). Con la huella vigente se cachea un año.

### `POST /api/tarjeta/<serial>/datos` — `{ llave?, accion, quiere? }`
"Tu tarjeta y tus datos" (`/p/<serial>/datos`), lo que el cliente hace solo. `accion`:
`ver` · `promos` (`quiere: true|false`) · `descargar` (JSON, arts. 15 y 20) · `borrar`
(art. 17). Entra quien trae la **llave** del reverso del pase o la **cookie** del tap;
el serial solo no basta ([`gestion.js`](../src/lib/gestion.js)). `403` sin llave ni cookie ·
`410` ya borrada · `429` más de 30 por minuto y IP.

### `GET /api/manifest?p=<serial>`
Manifest de la tarjeta como app instalable (abre en `/p/<serial>`), con el nombre y el
lacre de fiddle (`lib/marcaFiddle.js`), no los de la tienda. Con `?b=` sigue
siendo el de la caja.

## Salud

### `GET /api/salud`
Público a propósito (si la base falla tampoco se entra al manager): `{ ok, wallet,
baseDatos: { ok, detalle } }`. `503` si la base no responde. Sin secretos.
