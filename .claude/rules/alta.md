---
paths:
  - "src/lib/alta.js"
  - "src/app/alta/**"
  - "src/app/api/alta/**"
  - "src/lib/avisoDeAlta.js"
  - "src/lib/prefijos.js"
  - "src/lib/primerosPasos.js"
  - "src/app/*/primeros-pasos/**"
  - "src/app/api/primeros-pasos/**"
  - "src/app/*/manager/AvisoPrimerosPasos.js"
---

## El alta sola desde la web (/alta, 20-11-2026)

Ver [`src/lib/alta.js`](src/lib/alta.js) y [`src/app/api/alta/route.js`](src/app/api/alta/route.js).

- **Una cafetería se da de alta sin nosotros**: nombre, su nombre, su WhatsApp y el local
  marcado en el mapa (sin email desde el 21-12-2026: lo pide y comprueba la invitación, justo
  después; en /alta era donde más gente se iba) (OpenStreetMap: Nominatim y teselas, lo único que abre la CSP). La tienda
  nace en el plan **Gratis** (en la misma escritura: `crearNegocio(datos, extra)`; sin plan sería
  Pro), con `ubicaciones` en ese punto, `negocio.alta` (quién y dónde, solo para el admin:
  `negocioDelPersonal` lo quita) y los interruptores de automáticos y plantilla encendidos, que es
  lo que promete la web (cada regla sigue naciendo apagada). Si viene de «Diseña tu tarjeta», con ese diseño
  (`sessionStorage` `fiddle:eleccion`, `temaDe` de `home/tarjeta/opciones.js`).
- **Después va a `/invitacion#<token>`** (alcance `alta`): elige su contraseña y la de la caja como
  cualquier tienda nueva. No hace falta proveedor de correo para empezar.
- **Lo que frena los abusos es saber dónde está el local**: no hay correo verificado (aún no hay
  cuentas de persona). Cada alta queda en `auditoria` y en su ficha de `/admin/<slug>`, con aviso
  si hay otra tienda a menos de `METROS_MISMO_LOCAL`. Si algo huele mal, se la llama o se va.
  Además: límite por conexión (`alta`, 3 por hora), campo trampa y nada desde otra web.
- **El teléfono lleva su prefijo** (11-12-2026, lo pidió Víctor; `lib/prefijos.js`, `alta/Telefono.js`):
  bandera y prefijo delante (España de partida) con buscador por nombre o cifras, y escribir o
  pegar «+52…» cambia el país solo. Se manda «+34 612…». Las banderas son SVG redondos de `public/banderas/`
  (circle-flags, MIT; no emojis: en Windows salían como «ES»). Un país nuevo, con su fichero.
- **Lo que para un alta queda apuntado** (`apuntarParada` en `alta/Formulario.js`): un clic
  «Alta parada: <campo>» (o «rechazada» si lo dice el servidor, «fallida: <estado>» si falla)
  por campo, el teléfono con su prefijo. Solo el nombre del campo, nunca lo escrito. Se ve en
  `/admin` → Web.
- **Cada alta nos llega por correo** (10-12-2026, `lib/avisoDeAlta.js`): a `CORREO_ALTAS` o al de
  `home/datos.js`, con la tienda, el `ref`, su plan, su ficha del admin, el enlace del tap, su QR y
  un botón de WhatsApp por quien firma con la bienvenida escrita.
- **Escribirle por WhatsApp** (21-12-2026, `lib/whatsappAlta.js`, en `/admin/<slug>` → «Se dio de
  alta sola»): el mensaje que toca según cómo va (no eligió contraseña, recién llegada, sin QR, QR sin
  clientes, con clientes), editable, y abre `wa.me` al teléfono del alta. Lo manda una persona desde
  WhatsApp Business: nada sale solo. Casi ninguna alta de diciembre llegó a tener clientes.
- **Los primeros pasos llevan «¿Te ayudamos?»** (`Marco.js`): WhatsApp a nuestro número con la
  tienda y el paso en que va.
  Sale tras contestar (`after`), nunca frena ni tumba el alta y sin Resend no hace nada.

## Los primeros pasos (18-12-2026, lo decidió Víctor)

Ver [`src/lib/primerosPasos.js`](src/lib/primerosPasos.js) y `src/app/[negocio]/primeros-pasos/`.

- **Guían, no bloquean.** Una tienda nueva (la del alta Y la que crea el admin en `/admin`) da
  tarjetas de verdad desde el primer minuto. Hubo un «modo de prueba» (Codex, 15-12-2026) que
  bloqueaba el tap, `/api/crear`, `emitirPase` y los avisos hasta pulsar «Activar»: se quitó. La
  demo de verdad (sacarse la tarjeta, sumar un punto desde la caja, que suene el aviso) no se
  podía hacer, y quien escaneaba antes de «Activar» se quedaba sin tarjeta. No volver a meter un
  cerrojo sobre las tarjetas: lo que se quiera exigir, en el aviso de Tienda.
- **Cuatro pasos: tarjeta → QR del mostrador → pruébala en tu móvil → horario.** Lo exigido es el
  diseño y el QR (`terminado`); probarla y el horario son `opcional`. Hasta tener el QR, el aviso
  de Tienda no se puede ocultar (`sePuedeOcultar`, también en `/api/primeros-pasos`): sin QR
  nadie saca la tarjeta. Guardar o confirmar el diseño en el editor cuenta como el paso de la tarjeta.
- **Vender en persona es este mismo camino**: nosotros o el dueño escaneamos su QR (o «Sacar mi
  tarjeta» en el paso de prueba), sumamos un punto desde la caja con el código de 3 caracteres y
  suena el aviso. No hay tarjetas «de prueba»: las de la demo son tarjetas normales (cuentan en el
  cupo) y, si molestan, se borran desde la ficha del cliente.
- Lo guardado de antes (pasos `clientes` y `promos`, `enPruebas`, `lanzadoEn`) se ignora al leerlo.
