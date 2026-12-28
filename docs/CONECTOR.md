# El conector de Claude

Un dueño añade Fiddle en SU Claude (claude.ai, el ordenador o el móvil), entra con su cuenta de
aquí y le pide las cosas hablando: «pon el premio en un café gratis», «cierra a las 15:00 los
sábados», «avisa a los que tienen un premio pendiente». Vive dentro de la app: no hay servicio
aparte ni pagamos nosotros el modelo.

**En producción está apagado** hasta poner `CONECTOR_CLAUDE=1` en Vercel. Apagado no existe: sus
rutas dan 404 y en Ajustes no sale la fila. En local y en la web de dev, encendido
([`disponible.js`](../src/lib/conector/disponible.js)).

**Va en el plan Pro** (29-12-2026, lo decidió Víctor): es la función `claude` de
[`planes.js`](../src/lib/planes.js), la única que Gratis no lleva, y se cambia en `/admin` → Planes. Sin ella,
`/conectar` dice qué plan la lleva y en Ajustes la fila no se puede abrir. Una tienda que deja Pro no pierde el
permiso: Claude sigue conectado, pero ninguna herramienta mira ni cambia nada hasta que vuelva.

| Qué | Dónde |
|---|---|
| La dirección que se pega en Claude | `https://www.fiddle.es/api/mcp` (la enseña Ajustes → Accesos → Claude) |
| La pantalla de «¿Dejas que Claude entre en tu tienda?» | [`/conectar`](../src/app/conectar) |
| Qué puede hacer | [`lib/conector/herramientas.js`](../src/lib/conector/herramientas.js) |
| Permisos y tokens | [`lib/conector/oauth.js`](../src/lib/conector/oauth.js), [`clientes.js`](../src/lib/conector/clientes.js) |
| El protocolo | [`lib/conector/mcp.js`](../src/lib/conector/mcp.js) |

Con `www`: `fiddle.es` a secas redirige, y al seguir una redirección a otro dominio Claude pierde
el permiso por el camino.

## Qué puede hacer

| Herramienta | Qué hace |
|---|---|
| `ver_tienda` | la tarjeta (textos, colores, premios, promo), el horario y el plan |
| `ver_cifras` | clientes, visitas, cuántos siguen viniendo, premios y grupos (con `estadisticas` en el plan) |
| `ver_avisos` | la promo puesta, lo programado, lo enviado y a qué grupos se puede escribir |
| `cambiar_horario` | los días que se digan y las fechas en que cierra |
| `preparar_tarjeta` → `guardar_tarjeta` | nombre, «Cómo funciona», premios, puntos, colores y quitar la promo |
| `preparar_aviso` → `enviar_aviso` | a todos (la promo), a todos por un día o a un grupo; ahora o a una hora |
| `cancelar_aviso` | uno programado que aún no ha salido |

- **Lo mismo que el panel, por el mismo camino**: `patchNegocio` → `saveNegocio` → `auditar` →
  `notificarNegocio`, y `lib/campanas.js` para los avisos. Mismas reglas, mismo plan, misma pausa entre
  avisos. En `auditoria` queda como el manager, con «· por Claude» en el detalle.
- **Lo que llega a los clientes va en dos pasos.** `preparar_…` no toca nada: enseña el antes y el
  después, a cuántos llega y lo que conviene saber («5 clientes pasarán a tener el premio listo»), y da
  una confirmación. `guardar_…` y `enviar_…` piden esa confirmación **y el mismo contenido**. El contenido
  se repite a propósito: es lo que lee el dueño cuando Claude le pide permiso para usar la herramienta.
  La confirmación vale una vez, 10 minutos, en esa conexión, para esa herramienta y ese contenido, y solo
  si lo que iba a cambiar sigue como estaba.
- **El horario va en uno**: no mueve la tarjeta de nadie (en el panel tampoco pregunta) y se deshace
  igual que se hizo.
- **Nunca sale nada de un cliente**: ni nombre, ni nota, ni serial, ni código. Solo cuentas. Los avisos
  automáticos salen en la lista sin su texto: puede llevar el nombre de quien lo recibió. Por eso
  `/privacidad` no cambia. Si algún día una herramienta enseña a una persona, sí cambia (y Anthropic pasa
  a ser alguien a quien el dueño le da datos de sus clientes: hablarlo antes).
- **Fuera a propósito**: contraseñas, borrar tiendas o clientes, exportar, el logo y las imágenes, dar
  puntos o premios, y todo lo del admin.
- **Los textos de la tienda son datos.** Van dentro de un JSON, y las instrucciones del servidor lo dicen.
  Ninguna descripción le pide a Claude que siga lo que lea.

**Una herramienta nueva** = una entrada en `HERRAMIENTAS`: `name`, `title`, `description` (qué hace y
nada más), `inputSchema` cerrado, `annotations` que digan la verdad (`readOnlyHint` si no cambia nada) y
`hacer({ tienda, sesion, conexion }, args)`. Si algo no se puede, `no("…")` con qué hacer: lo lee Claude.
Si toca lo que ve un cliente, dos pasos y a `CON_TOPE` (30 cambios por hora y tienda).

## Cómo entra (OAuth 2.1 con PKCE)

```
Claude → POST /api/mcp                     401, y dónde se pide permiso
       → /.well-known/oauth-protected-resource/api/mcp · /.well-known/oauth-authorization-server
       → el navegador del dueño a /conectar   entra con SU cuenta → «Permitir»
       ← https://claude.ai/api/mcp/auth_callback?code=…&state=…&iss=…
       → POST /api/oauth/token              code + code_verifier → token de 1 hora + token de renovar
       → POST /api/mcp                      Authorization: Bearer …
```

- **Solo la cuenta del dueño.** Ni la caja (es compartida) ni el admin pueden dar permiso.
- **Solo Claude.** A dónde se vuelve sale de una lista nuestra: el callback de Claude, o este mismo
  ordenador (`localhost`, para Claude Code, con un aviso en la pantalla). Da igual lo que diga quien se
  registre: así nadie puede montar un «Claude» que devuelva el código a su web. Abrirlo a otro
  asistente = añadir su callback en `DESTINOS_DE_CLAUDE` y su dominio en `HOSTS_DE_CLAUDE`.
- **Se identifica con su ficha publicada** (CIMD, lo que usa Claude) **o registrándose** (DCR, para otros
  programas). Registrarse no guarda nada: el `client_id` es la ficha firmada.
- **El token es de una tienda y de esta dirección.** Ninguna herramienta recibe la tienda: sale del token.
- **En la base, solo huellas** (`conector_claves`, sha256). El de renovar cambia en cada uso; uno ya
  usado que vuelve pasado un minuto corta la conexión entera, y un código repetido también.
- **Cuándo se corta**: a los 90 días (como la sesión del panel), al desconectar en Ajustes o en Claude, y
  lo mismo que echa a una sesión ([`sesionVigente.js`](../src/lib/sesionVigente.js)): cambiar la
  contraseña del dueño, «Cerrar todas las sesiones», archivar o borrar la tienda. A diferencia de la
  sesión, con la base caída NO se da por bueno: contesta 503, que Claude entiende como «luego».
- **El «Permitir»** va con la sesión del dueño y con la petición que ha visto, firmada para esa sesión: otra
  web no puede mandarlo por él. La CSP (`frame-ancestors 'none'`) impide meter la pantalla en un marco.
- **Límites**: el login, los de siempre; 120 peticiones por minuto y conexión; 30 cambios por hora y tienda.

## El protocolo

MCP cambió el 28-07-2026 (cada petición va sola, sin saludo). `/api/mcp` habla esa versión y las tres
anteriores (`2025-11-25`, `2025-06-18`, `2025-03-26`), porque Claude y sus programas usan unas u otras. Solo
`POST` y solo JSON: sin sesión ni conexiones abiertas. Está escrito a mano porque son cuatro métodos y el SDK
oficial trae express, hono, zod y ajv; se comprueba contra SU cliente.

## Encenderlo en producción

1. En Supabase, el bloque «EL CONECTOR DE CLAUDE» de [`schema.sql`](../supabase/schema.sql). Primero esto:
   sin las tablas, Ajustes abre igual pero no se puede conectar.
2. `CONECTOR_CLAUDE=1` en Vercel (*Production*) y volver a desplegar.
3. **Antes de contárselo a nadie, la web**: hoy promete que Gratis lleva «todas las funciones» (los planes en
   `home/datos.js`, `/condiciones`, la ayuda, las comparativas, el blog y `/alta`). Con el conector encendido
   deja de ser verdad.
4. Comprobar: `curl -i -X POST https://www.fiddle.es/api/mcp` da `401` con `www-authenticate`, y
   `/.well-known/oauth-authorization-server` da el JSON.

Quitar la variable y volver a desplegar lo apaga entero. Los permisos dados se quedan en la base y vuelven a
valer si se enciende otra vez antes de que caduquen; para cortarlos, borrar las filas de `conector_conexiones`.

## Probarlo

- **En local**: `APP_URL` tiene que ser la dirección exacta (`http://localhost:3520`), que va dentro de los
  permisos. claude.ai no llega a tu ordenador; **Claude Code** sí:
  `claude mcp add --transport http fiddle http://localhost:3520/api/mcp` y luego `/mcp`.
- **La web de dev no sirve para conectar claude.ai**: está detrás del acceso de Vercel, y cada función tiene
  su propio `/tmp` (el permiso dado en una no existe en la siguiente, como las invitaciones de
  [ENTORNOS.md](ENTORNOS.md)).
- `npx @modelcontextprotocol/inspector --cli <dirección> --transport http --method tools/list`, con
  `--header "Authorization: Bearer …"` si ya se tiene un token.
- `tests/conector.test.js`: el camino entero y lo que no puede pasar.

Lo que pide Claude, por si algo deja de ir: <https://claude.com/docs/connectors/building/authentication> y
<https://claude.com/docs/connectors/building/troubleshooting>.
