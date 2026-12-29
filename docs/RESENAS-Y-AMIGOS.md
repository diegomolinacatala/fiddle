# Pedir reseñas en Google e invitar a un amigo

Las dos (28-12-2026) vienen **apagadas en todas las tiendas**: un despliegue no escribe a nadie ni
cambia ninguna tarjeta. Las enciende el dueño: las reseñas en **Avisos → Automáticos**, las
invitaciones en **Ajustes**.

## Una reseña en Google

La meta **«Que te dejen una reseña en Google»** (`resena` en `lib/metasAvisos.js`, disparo
`tercera_visita`). Va por el motor de siempre ([AVISOS.md](AVISOS.md)): su hora, la pausa de una
semana entre avisos, el tope al día, y es promo, así que quien tiene `promos_no` no la recibe por
ningún canal.

- **A quién y cuándo** (`RESENA` en `lib/resenas.js`): con 3 visitas o más, pasadas al menos 2 horas
  de la última y no más de 14 días. **Una sola vez en la vida.**
- **«En la vida» no cabe en el historial del motor**, que mira un año. `DISPAROS[x].unaVez` hace que
  mire todos los envíos de esa meta, sin fecha (`serialesDelGrupo`), y siga a quien juntó su tarjeta
  con otra. No hay columna ni tabla: la memoria es `campanas`, como en los demás avisos.
- **20 al día por tienda** (`alDia`): encenderla con quinientos clientes de siempre sería pedir
  quinientas reseñas de golpe, y una tanda el mismo día es lo que Google toma por falsas.
- **Ni se compara ni cuenta en «¿cuántos volvieron?»** (`sinComparar`): no busca que vuelvan.
- **El enlace** vive en `contacto.resena` y se pone en la propia meta. Sin él no se enciende (400) ni
  sale. Está en la información de la tarjeta de Apple, en los botones de la de Google y en la web, a la
  vista de todos, se les haya pedido o no. En el editor, tocarlo dice dónde se cambia (como la promo).

**Qué enlaces valen** (`enlaceDeResena`): `g.page/r/…/review` (el que da Google hoy), los cortos de
antes, `search.google.com/local/writereview?placeid=`, y los de Maps (`maps.app.goo.gl/…`,
`/maps/place/…`, `?cid=`), que abren la ficha. Solo https, y se vuelve a montar con lo justo. **No**
valen `google.com/url?q=` (manda a cualquier web) ni `share.google` y `g.co` (tampoco se ve a dónde
van). Google no publica el formato: si un día da otro, se añade ahí con su test.

**Lo que Google no deja** ([su política](https://support.google.com/contributionpolicy/answer/7400114),
mirada el 28-12-2026), y cómo se cumple:

| No se puede | Aquí |
|---|---|
| Dar algo a cambio (dinero, descuentos, regalos) | nunca suma puntos, y `pideMal` no deja escribirlo en el texto del aviso |
| Pedirla solo a los contentos, o disuadir a los demás | le llega a todo el que cumple las visitas; no se pregunta antes qué tal |
| Presionar para que la escriban dentro del local | espera 2 horas desde la visita |
| Pedir la nota o qué decir | `pideMal`: «5 estrellas», «si te ha gustado»… no se guardan |

## Invita a un amigo

`lib/amigos.js` (lo de la tienda y las cuentas, puro), `lib/amigosServidor.js` (apuntar, dar y
quitar) y `lib/llaveDeAmigo.js` (el enlace).

1. Quien **ya ha venido** lleva «Invita a un amigo» en la información de su tarjeta (Apple), en sus
   botones (Google) y en la tarjeta web. Lleva a `/invita/<llave>`, que tiene un botón: compartir.
2. El amigo abre `/<tienda>?amigo=<llave>` y saca **su** tarjeta (`POST /api/tap?…&amigo=`). Se apunta
   en la tabla `amigos` quién le invitó y cuántos puntos se les prometieron. **Abrir el enlace no crea
   nada**: WhatsApp lo abre para enseñar su tarjetita.
3. En la caja, su ficha dice «Viene invitado por un amigo». Con **su primer punto** (`/api/accion`, un
   `sellar` con `visitas` a 0), los dos ganan los suyos en la primera cartilla.
4. A quien invitó le sale como PARA TI («Ha venido un amigo con tu invitación…»): en el iPhone, sin eso,
   vería cambiar sus puntos sin saber por qué. No se escribe si no quiere mensajes o ya tenía uno.

- **La tienda elige una cosa**: 1, 2 o 3 puntos para cada uno (`config.amigos = {activo, puntos}`; null =
  nunca lo encendió, y entonces la caja ni pregunta). No se ofrecen los que llenarían la cartilla del
  amigo en su primera visita.
- **Vale lo prometido.** `amigos.puntos` guarda lo de ese día: si la tienda lo cambia o lo apaga, quien ya
  tiene su tarjeta tendrá sus puntos al venir. La ventana de apagarlo lo dice.
- **Solo en tarjetas de puntos.** Ni cupones (no hay dónde sumar) ni los tipos de `lib/tipos` (un punto
  más no quiere decir nada, o es dinero).
- **El plan**: función `amigos`. Gratis y Pro sí, Básico no (se cambia en /admin → Planes).
- **Si se le llena la cartilla a quien invitó**, que no está en la caja, el premio se le guarda y se sigue
  contando (`sumarPuntos`, la misma cuenta que al juntar dos tarjetas).
- **«Deshacer cambios»** de esa primera visita quita también los puntos de quien invitó, su mensaje y el
  apunte: la siguiente vuelve a ser la primera. Si ya había gastado el premio, no se le puede quitar. Y al
  revés: deshacer en la ficha de quien invitó no se lleva los puntos que un amigo le trajo mientras tanto
  desde otra caja (`devolverPuntosDeAmigos`).
- **Nadie sabe quién es el otro**: ni en el pase, ni en el historial, ni en la descarga de sus datos.

**La llave no es el serial.** El serial es la llave de la tarjeta (va en su QR) y este enlace se manda por
WhatsApp. Es el serial cifrado con `AUTH_SECRET`: ni se guarda ni hay que escribir en la base para firmar un
pase. Cambiar `AUTH_SECRET` deja sin promesa los enlaces ya compartidos (dan una tarjeta normal).

**Lo que no cuela**

| Intento | Qué pasa |
|---|---|
| Abrir su propio enlace en su móvil | ya tiene tarjeta (cookie): le sale la suya. Con `?nuevo=1`, otra sin promesa |
| Lo mismo en Safari privado, y al Wallet | al añadirla, el iPhone la junta con la suya y la invitación se quita (`mismoTelefono`) |
| Quien ya era cliente en ese iPhone, aunque borrara su tarjeta o siga en su iPad | lo mismo |
| Una tarjeta juntada con otra (`fusionado_en`) | sus invitaciones pasan a la nueva (`pasarInvitaciones`) |
| Tarjetas recién sacadas que se invitan en cadena | solo invita quien ya ha venido |
| Muchos amigos | `MAX_AMIGOS` (10) por cliente, en total. El amigo se lleva lo suyo igual |
| Borrar la tarjeta del amigo y sacar otra | sigue contando para ese tope: la fila se queda sin decir de quién era |
| Dos cajas a la vez | la primera visita se reclama con un `update` condicional |

**Lo que se acepta**: dos Android de la misma persona no se distinguen (no hay identificador del teléfono,
como en `lib/unaTarjeta.js`). Lo acotan el tope, que hace falta venir y que la caja sume un punto de verdad.

**Sin la tabla `amigos`** (el código antes que el SQL): todo se lee vacío, la caja funciona igual y Ajustes
no deja encenderlo (503). No cuenta en el diagnóstico (`TABLAS` en `store.js`): a la base no le falta nada
que se use hasta que una tienda lo encienda.
