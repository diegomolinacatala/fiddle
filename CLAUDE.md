# CLAUDE.md

Notas para Claude Code al trabajar en este repo. Lo que hay aquí son las reglas
que no se deducen leyendo el código.

Para ponerse en marcha (instalar, arrancar, desplegar): [NEXT-STEPS.md](NEXT-STEPS.md).

## Lo del negocio: el vault (`Victrozz/fiddleobsidian`)

Todo lo que NO es código vive en un repo privado de Victor y Diego, el vault de
Obsidian: tiendas (clientes y prospectos, en qué estado está cada una), personas,
citas, tareas, ideas y documentos (logo de Fiddle, plan ante una brecha…). Para
cualquier duda sobre el negocio (qué quiere una tienda, quién es quién, qué hay
pendiente, qué se ha hablado) **míralo ahí antes de suponer o preguntar**. Las
tareas y el estado del negocio salen de ahí, no de `NEXT-STEPS.md`.

- Leerlo: `gh repo clone Victrozz/fiddleobsidian` (o `gh api` a sus ficheros). Empieza
  por su `CLAUDE.md` e `Inicio.md`; las fichas de tienda están en `Tiendas/`.
- **Este repo es público y el vault no.** Nada del vault (nombres, teléfonos, precios,
  notas de reuniones) se copia aquí: ni en el código, ni en los docs, ni en commits o
  PRs. Se enlaza o se resume sin datos.
- Si algo del trabajo aquí cambia el negocio (una tienda pide algo, se cierra una
  tarea), se apunta en el vault siguiendo sus reglas, no en este repo.
- **Las tareas están en dos sitios y van a la par** (16-11-2026, lo pidió Víctor): las notas
  de `Tareas/` del vault y el tablero de `/admin/tareas`. Claude mira los dos: antes de leer
  o tocar tareas, y después de cambiarlas, `npm run tareas -- <copia del vault>` (enseña qué
  cambiaría) y luego con `--aplicar`, y commit y push en el vault. Ver «El tablero de tareas».
- **Las tiendas también** (13-12-2026): `Tiendas/` del vault y el CRM de `/admin/crm` van a la par
  con `npm run cartera -- <copia del vault>` (y `--aplicar`), igual que las tareas. Lo que Claude
  saque de nuestras conversaciones o del grupo de WhatsApp se apunta en el vault (la nota de la
  tienda y su `## Historial`) y luego se sincroniza. Ver «El CRM».

## Qué es esto

Tarjetas de fidelización en Apple Wallet y Google Wallet (en Android también la
tarjeta web con avisos), multi-tienda, en
Next.js 15 + Supabase, desplegado en Vercel desde `main`
(<https://fiddle-zeta.vercel.app>). Los dueños son Victor y Diego.

**Desde el 30-09-2026 hay un cliente de pago: La Delicantería.** Producción ya no es
un sitio de pruebas: hay clientes de verdad con sus sellos. Nada de accesos de
prueba, y nada se borra en la base sin preguntar.

**Se trabaja en `dev`, nunca en `main`** (desde el 08-10-2026, ver
[docs/ENTORNOS.md](docs/ENTORNOS.md)). `dev` se despliega solo en su web, SIN base de
datos: ficheros en `/tmp` que arrancan con datos inventados (`lib/datosDePrueba.js`). A
`main` se llega con un PR `dev → main`. Nada de `git push` a `main`, ni de dar a dev la
base, el `AUTH_SECRET` o las credenciales de Google de producción.

**Vercel Hobby solo despliega los commits de Víctor.** Un push o un merge con el git de
Diego queda «Deployment was blocked» (ni dev ni producción). Se despliega a mano con la CLI
de Vercel desde la carpeta del repo, con la sesión de `victrozz`: `vercel` para dev,
`vercel --prod` para producción (ver [docs/ENTORNOS.md](docs/ENTORNOS.md)). Tras un push,
comprobar siempre que de verdad desplegó.

## Reglas de la casa

- **El código habla español.** Nombres, comentarios, textos de pantalla y
  mensajes de commit. Los comentarios explican *por qué*, no *qué*.
- **En pantalla no se dice «sello»** (15-10-2026). fiddle son tarjetas de fidelización
  y lo que suma la caja son **puntos**: «Añadir punto», «Le faltan 2 puntos», «Tu tarjeta
  de fidelización». Vale para todo lo que lee una persona (caja, manager, tarjeta, avisos,
  /home, /privacidad, exportaciones). El código y la base siguen con `sellos`, `sellos2` y
  `sellar`: renombrarlos es migrar producción y nadie los ve. Lo guardado antes (eventos
  «Sello 3/8», el «Cómo funciona» que escribió una tienda) se queda como estaba.
- **Guardada en el móvil, la web es fiddle** (`lib/marcaFiddle.js`): la caja, el panel y
  la tarjeta web se instalan con el lacre y «fiddle» debajo, no con la tienda. Dentro,
  cada pantalla sigue con los colores y el logo de la suya. Los PNG salen de
  `scripts/gen-marca-web.mjs`.
- **La vista previa sale de las funciones de verdad.** `PaseVista` usa
  `camposDelPase()`, `stripDelPase()` y `svgLogo()` — los mismos que arman el
  `.pkpass`. Nunca hacer una maqueta paralela: si se separan, mienten. Cómo coloca
  iOS la fila bajo la banda (`lib/vistaWallet.js`, visto en un iPhone): si no cabe,
  encoge la fila ENTERA hasta un 40 % y solo entonces el campo largo pasa a dos
  líneas; un «PARA TI» de unas 100 letras cabe junto al premio.
- **Nada de `<text>` en los SVG del pase.** En serverless no hay fuentes
  fiables; las letras se dibujan (`lib/apple/glifos.js`).
- **`npm test` y `npm run build` antes de abrir el PR.** Los dos, siempre.
- **PowerShell 5.1**: nada de `&&`. Encadenar con `;` o `if ($?) { ... }`.
  Y ejecutarlo uno mismo, no pasárselo al usuario para que lo pegue.
- **Cada cosa en UN sitio: el más intuitivo.** Nada de repetir una acción en cada
  pantalla "por si acaso". El dueño tiene cuatro pestañas, una por pregunta: **Tienda**
  (tarjeta, caja, horario, ubicación, QR), **Clientes** (quién viene; exportar va junto
  a la lista y baja lo que se ve), **Avisos** (enviar a todos o a un grupo, ahora o a una hora)
  y **Plantilla** (quién atiende la caja y qué hace cada uno; solo si el admin la enciende). Y aparte,
  al final, **Ajustes**: los interruptores de la tienda («Abierto hasta…», «Pedir el nombre al
  escanear») y lo de la cuenta (contraseña de la caja, sesiones). Antes de añadir un
  botón, mirar si esa acción ya vive en otra pestaña.
- **Tienda y Ajustes se arman con filas iguales** (`app/[negocio]/Bloque.js`): icono en
  su cuadrado, título, una línea de cómo está y UN botón pequeño debajo (o, si se enciende
  y se apaga, `interruptor` a la derecha en vez del botón). Lo que se pone
  una vez (horario, mapa) va plegado. Nada de títulos, colores o botones distintos
  para cosas del mismo nivel.
- **Encender/apagar = interruptor** (`app/Interruptor.js`), nunca una casilla: una
  casilla vacía no se lee como "apagado".
- **Nunca la ventana del navegador** (31-10-2026, lo pidió Víctor): ni `window.confirm`, ni
  `alert`, ni `prompt`. Se ve distinta en cada móvil y parece un error. Para preguntar,
  `await confirmar({ titulo, texto, si, peligro, accent })` de `app/Dialogo.js` (devuelve
  true/false como confirm); para un texto que copiar a mano, `ensenarParaCopiar`.
- **Lo que se VE en la tarjeta se cambia tocándolo en ella**: Tienda → "Editar tarjeta"
  (`manager/EditorTarjeta.js`). Cada trozo de `PaseVista` abre su panel (`seccionDe`).
  Un dato nuevo del pase = su control en ese panel, no un campo suelto en Tienda. Enseña
  Apple y Google A LA VEZ (con sitio): lo de una sola plataforma lo dice su panel.
  **Guardar algo que se ve en la tarjeta pregunta antes** (`confirmarTarjetas`, 31-10-2026):
  pone al día la de todos los clientes (en silencio, pero tarda y gasta CPU). Lo hacen el
  editor, «Abierto hasta…» y la ubicación; un sitio nuevo que guarde algo de `PASE`
  (`/api/negocio`) pregunta igual. El
  manager NO cambia cupón ↔ cartilla (el pase de Apple no puede cambiar de tipo).
  Excepción a propósito: «● Abierto hasta…» (`tema.abierto`) tiene su PROPIA FILA en
  **Ajustes** (el botón de arriba a la derecha), con interruptor, junto a «Pedir el nombre
  al escanear» (31-10-2026, lo pidió Víctor: es donde busca los ajustes). En el editor
  solo sale al tocar su línea en la vista previa. La
  tarjeta web lo respeta igual que Wallet.
- **En Apple no hay "detrás"**: la (i) abre la hoja de información de la tarjeta. La
  vista previa la abre con su botón «ⓘ Información», que tiene que verse tocable.

## Lo que hay que saber del pase de Apple

- Con imagen de banda (*strip*), **iOS junta `secondaryFields` y
  `auxiliaryFields` en UNA fila**. Por eso el pase lleva pocos campos: no caben.
- **Cada campo del pase con su clave, y ninguna repetida** (hay un test): con dos iguales
  passkit tira la segunda en silencio («another field already owns this key»). Así se perdía
  el «Premios guardados» del reverso, que compartía `guardados` con la cabecera.
- **El nombre del cliente NO va en el pase**, ni en Apple ni en Google (nada de
  `accountName`), ni en lo que llega al navegador por el serial (`clienteDeTarjeta`). Lo
  sabe él y lo ve la caja; el serial va en el QR.
- Los avisos en la pantalla de bloqueo los dispara un **campo que cambia**, no
  una imagen. La banda se actualiza en silencio: por eso `changeMessage` vive en
  PREMIO, cuyo valor cambia con cada sello.
- **El empujón a APNs va con prioridad alta** (`alert` y 10, `lib/apple/apns.js`). Con
  `background` y 5 el iPhone lo entrega cuando le conviene: el 21-10-2026 la caja de La
  Delicantería sumaba el punto y la tarjeta del cliente seguía igual (causa más probable,
  ver la tabla de problemas de docs/APPLE-WALLET.md para las otras). No bajarla sin
  probarlo antes con un iPhone de verdad.
- **Wallet apila los pases que comparten Pass Type ID.** Una tienda puede tener
  uno propio (`APPLE_PASS_TYPE_ID_<SLUG>` + `APPLE_PASS_CERT_<SLUG>`, ver
  `lib/apple/config.js`). Un pase instalado no cambia nunca de ID: por eso el
  web service y los avisos aceptan el de la tienda Y el general
  (`configsDeTienda()`), y cada aviso sale con el certificado de su ID.
- **Para Wallet, un pase es Pass Type ID + serial.** Volver a descargar una tarjeta
  firmada con otro ID NO la actualiza: mete otra al lado (mismos sellos, sin apilar).
  `/api/pase/<serial>` firma con el ID con que ya está registrada
  (`configDeDescarga`, mirando `registros`). Toda descarga nueva tiene que pasar por ahí.
- El QR lleva el `serial`; debajo va el **código de 3 caracteres**, único dentro
  de su tienda (`lib/codigo.js`).

## El alta: ¿nombre o directo?

El QR y el tag llevan a `/api/tap`. Quien ya tiene tarjeta (cookie) va directo a
ella. Al resto, según `pedirNombre` de la tienda (Ajustes → "Pedir el nombre al
escanear"; **apagado de partida**):

- **Apagado**: el GET crea la tarjeta sin nombre y va directo a la Wallet. Un paso
  menos en el mostrador; a cambio, quien escanea y se va deja un cliente vacío.
- **Encendido**: el GET no crea nada y manda a `/<slug>`, que pide SOLO el nombre;
  la tarjeta la crea el POST y luego enseña el botón de su Wallet.
- Es lo primero que ve el cliente: pocas palabras, los colores de la tienda y los
  botones oficiales de Wallet (`app/BotonesWallet.js`) sin tocar.
- La tarjeta de esa página es `app/CaraDelPase.js`, la misma que la tarjeta web.
- **En iPhone el `.pkpass` se abre desde `/p/<serial>/listo`** (el tap y el botón de
  Apple de la tienda): al cerrar la Cartera queda esa página y dice «Todo listo». Solo
  cuando la hoja ya ha salido (`lib/todoListo.js`: la cookie que deja el pase, o la
  página tapada). Sin señal, el botón oficial: nunca «listo» por tiempo.

## Una tarjeta por iPhone y tienda

Ver [`src/lib/unaTarjeta.js`](src/lib/unaTarjeta.js). Dos capas:

- **Cookie del tap** (`lib/recordar.js`): quien vuelve a escanear recibe la misma
  tarjeta. En iPhone el `.pkpass` va tras una redirección para que la cookie viaje
  en una respuesta normal.
- **Fusión al registrar en el Wallet**: si un iPhone (`deviceLibraryIdentifier`)
  añade una tarjeta nueva de una tienda de la que ya tuvo otra, la vieja se fusiona
  en la nueva (sellos, premios, código, nombre, historial) y queda anulada con
  `fusionado_en`. `tarjetas_de_dispositivo` NO se borra al quitar el pase: es lo
  que permite devolverle los sellos.
- **Nunca se fusiona una tarjeta que sigue registrada en OTRO teléfono**
  (`dispositivosDeTarjeta`). El `deviceLibraryIdentifier` lo pone quien llama y el
  serial va en el QR: sin esto, quien viera el QR de otro se llevaba sus sellos. Una
  tarjeta sin registro en ningún sitio sigue pudiendo fusionarse: el serial es su llave.
- **La página de la tienda recuerda la tarjeta un año** y saluda por el nombre; debajo,
  «¿No eres Ana?» saca otra (`?nuevo=1`) para quien usa un teléfono que no es el suyo.
- Una tarjeta con `fusionado_en` **no es un cliente**: `listClientes` la esconde,
  `/api/accion` la rechaza y `/w`, `/p`, `/api/pase` y el tap saltan a la vigente
  (`clienteVigente`). Lo que lea `clientes` a mano tiene que filtrarla igual.
- En Android no hay id del teléfono: ahí solo está la cookie.

## RGPD

Ver [docs/RGPD.md](docs/RGPD.md) (qué hace cada punto) y [`src/lib/legal.js`](src/lib/legal.js).

- **Todo lo que escribe la tienda es promo** (`negocio.promo`, campañas, automáticos,
  programados); lo que hace la caja, servicio. A quien tiene `promos_no` no le llega ninguna
  promo por ningún canal: `camposDelPase` (Apple y tarjeta web), el objeto de Google, el web
  push y `perfil.avisable` (campañas, reglas, conteos). Un canal o un tipo de aviso nuevo
  filtra igual. **En Google, los mensajes van en el OBJETO, nunca en la clase**: uno de la
  clase llega a todas las tarjetas de la tienda.
- **Borrar es en dos tiempos** (`lib/derechos.js`, `lib/limpieza.js`): al momento se vacía y
  se anula (`borrado_en`, el pase baja `voided`) y la fila cae al día siguiente. Nunca borrar
  la fila al momento: el iPhone se quedaría la tarjeta vieja con pinta de válida. Una tarjeta
  con `borrado_en` no es un cliente, como una con `fusionado_en`: lo que lea `clientes` a
  mano filtra las dos.
  Todas las de una tienda a la vez (la tienda sigue): `borrarClientesDeTienda`, que usan la
  baja de una archivada y «Vaciar tarjetas» del admin.
- **El serial no basta para tocar una tarjeta sin login** (va en el QR): la llave del pase
  tras `#` o la cookie del tap (`lib/gestion.js`).
- **Plazos, subencargados y versión del aviso, en `lib/legal.js`**: los lee `/privacidad` y
  los cumple la pasada diaria. Cambiar lo que dice `/privacidad` = subir `VERSION_AVISO`.
  La pasada diaria va en el reloj: sin reloj no se borra nada solo.
- **Queda apuntado** (`auditar`, tabla `auditoria`): exportar, borrar, contraseñas y config.
  Pantalla nueva de una tienda = `apuntarEntradaAdmin`. `detalle` y `borrados` nunca llevan
  datos personales (un código de tarjeta como mucho).
- **Ruta nueva de `/api` = clasificarla en `tests/aislamiento.test.js`** (del personal, del
  admin o pública); si es del personal, el test la llama con la sesión de otra tienda.

## Lo que hace que la web vaya rápida

- **Vercel corre en `lhr1` (Londres) porque Supabase está en eu-west-2** (`vercel.json`).
  Si la base cambia de región, la de las funciones va con ella.
- **Manager, CRM y la caja cargan en el servidor** (`page.js` lee y pasa `inicial` al panel de
  cliente) y cada ruta tiene `loading.js` con su esqueleto (`app/Esqueleto.js`).
  Nada de pantallas que arrancan vacías y piden sus datos con `fetch`. En la caja pesa
  más: se vuelve a abrir tras cada cliente y cada `fetch` al abrirse era una función de
  Vercel más (06-11-2026). Por eso también el recorrido llega sabido (`lib/tutorial.js`),
  «quién atiende» solo se pregunta con gente en la plantilla y el manifest va a la CDN.
- **La cabecera del dueño vive en el layout** (`[negocio]/MarcoGestion.js`): marca, nombre y
  pestañas no se vuelven a pintar al cambiar de pestaña, y `loading.js` solo pone en gris lo
  de debajo. Las pestañas de dentro (`Solapas`) salen ya con su texto en el loading. Lo que
  cambie en Tienda (nombre, tema) sube con `useGestion().actualizar`.
- **Clientes vuelve sin esqueleto y se pone al día solo** (06-11-2026, lo pidió Víctor). El
  layout guarda lo último que pintó en esta visita (`memoria` de `MarcoGestion`, solo en
  memoria: lleva nombres) y su `loading.js` lo pinta mientras el servidor calcula. Con la
  pantalla abierta, `useEnVivo` pregunta cada 30 s por `/api/crm/huella` (`huellaDeTienda`:
  tres consultas de una fila) y solo si cambió pide el CRM entero; los clientes nuevos entran
  iluminados. «Hoy en la caja» pregunta igual. Nada de `staleTimes` global: la ficha `/w/…`
  cacheada enseñaría puntos viejos.
- **Las cifras ruedan desde lo último que vio ESE dispositivo** (`useVisto`, `Visto`,
  `NumeroVisto`, `Rueda`; la cuenta pura en `lib/animar.js`): en localStorage, por tienda,
  solo cuentas (nunca un nombre); la primera vez, desde cero; lo de abajo, al bajar hasta
  ello. Una fecha o una ventana que no deba moverse va en `FIJOS`. Una cifra nueva del
  Resumen va dentro de un `Visto`. Las gráficas se mueven a medio camino; las cifras
  grandes, con `Rueda` (NumberFlow), que recibe SOLO el valor de antes y luego el final
  (cambiarle el número en cada fotograma era un parpadeo) y no gira hasta `gira` (si no,
  giraba atrás y luego adelante); las frases van ya con el final. Mirado fotograma a
  fotograma con Chrome sin ventana (07-11-2026): el panel oculto de Claude no anima.
- **La caja pinta la acción al instante**: aplica `ACCIONES[x].aplicar` en el navegador y
  la petición va detrás, en fila (`TarjetaCaja.js`). Por eso `aplicar` tiene que seguir
  siendo PURA y sin imports del servidor.

## La caja

Qué PUEDE hacer la caja son las `acciones` de la tienda; cómo se le ENSEÑA, `config.caja`
(`lib/caja.js`, todo con el valor de siempre de partida). Se edita en Tienda → "Editar vista
de caja", con la caja de verdad (`TarjetaCaja demo`) al lado. Una FILA por cartilla que suma
entera, con el "−" pequeño dentro (corregir no merece un botón igual de grande), y el "+2"
si la tienda lo quiere. Un botón nuevo de la caja = una fila en `filasDeCaja`, no un botón suelto.

- **Dar, guardar o usar un premio se puede deshacer unos segundos** (`SEGUNDOS_DESHACER`,
  las acciones con `deshecho` en `lib/acciones.js`). NO es una acción del servidor: la
  caja se pinta al instante pero se guarda la petición ese tiempo y, si se deshace, no la
  manda (como el «Deshacer envío» del correo). Así no queda evento, ni visita, ni aviso al
  cliente: un premio dado sin querer y vuelto a poner a mano serían dos movimientos falsos
  en las cuentas. Otro toque lo confirma al momento; al salir de la página o pasar a
  segundo plano se manda con `sendBeacon` (o `fetch keepalive`). Lo que se acepta a cambio:
  si el móvil muere en esos segundos, el premio dado no queda apuntado. No meter un
  «deshacer» en `/api/accion`: habría que borrar eventos. La cuenta de la fila y del premio
  en espera vive en `lib/filaCaja.js` (pura, con sus tests): nada sale dos veces.
- **«Deshacer cambios» deja la tarjeta como al escanearla** (26-10-2026, `lib/deshacer.js`,
  `POST /api/accion/deshacer`): con algo hecho en la ficha, debajo de lo que acaba de pasar.
  **Se desliza, no se pulsa** (`app/Deslizar.js`, la cuenta en `lib/deslizar.js`, 12-11-2026):
  va pegado a «Escanear al siguiente» y en La Delicantería se tocaba sin querer. Un toque solo
  asoma el tirador; lo demás que no deba pasar con un toque sin querer, con esa misma pieza. Ahí SÍ se borran eventos, a propósito: los de la caja (`TIPOS_DE_CAJA`) de esa
  tarjeta desde que se abrió la ficha, y la tarjeta recupera saldo, `visitas`,
  `ultima_visita` y el `mensaje` que sumar la visita le quitó. Para las cuentas, esa visita
  no pasó (con el «−» el sello y su corrección se quedan, y la visita cuenta). Cómo estaba
  lo dice una instantánea que FIRMA el servidor al pintar la ficha (`firmarInstantanea`,
  caduca a los `MINUTOS_DESHACER_CAMBIOS`): nunca un estado que mande el navegador. Va por
  la misma fila que las acciones y deja en el historial una línea `deshacer`, que no es de
  la caja ni una visita. El teléfono del cliente se pone al día sin `antes` (no suena).
- **Un premio guardado se enseña con SU dibujo** (la cookie, la taza: `premiosDe` lleva la
  `marca` de su cartilla) y su nombre en grande, no con un icono genérico.
- **Sin tocarla, la ficha vuelve al escáner** (`volverSinTocar`, Editar vista de caja,
  encendido de partida desde el 11-12-2026; lo pidió La Delicantería, con un móvil fijo en el
  mostrador): a los `SEGUNDOS_SIN_TOCAR` (30, fijos) sin toques, scroll ni teclado va a
  `/<slug>/caja`, con una pastilla arriba los últimos 10 s y los segundos en un círculo que se
  vacía (`lib/sinTocar.js`, `VueltaSinTocar`). Antes de irse,
  lo pendiente sale por la fila con `vaciar` y se espera la respuesta, nunca con
  `sendBeacon` (desde el panel del ordenador no llega). Si alguien toca mientras, o algo
  no se guardó, se queda.
- **Debajo del escáner, «Hoy en la caja»** (`atendidosHoy` en `lib/actividad.js`,
  `/api/clientes?hoy=1`): los que ha atendido el personal hoy (hora de la tienda), el
  último arriba, con lo último que se les hizo. Para volver a abrir al que se acaba de ir.
  Antes eran las últimas tarjetas CREADAS y no se entendía. Con el móvil fijo, esa lista
  la ve cualquiera: solo código, nombre y lo de hoy, nada más de la ficha.
- **La ficha dice cuándo fue el último sello** («Último punto hace 12 min»,
  `ultimoSelloTexto`), discreto, bajo las visitas: zanja el «no me has sellado» sin
  depender del historial (que la tienda puede apagar). Solo el cuándo (la cuenta la enseña
  la tarjeta) y sin nombre de quién lo dio: al navegador de la caja nunca va eso.

## La plantilla: quién atiende la caja

Ver [`src/lib/plantilla.js`](src/lib/plantilla.js). La cuenta de la caja sigue siendo UNA por
tienda y compartida; lo que cambia es que cada sello lleva quién lo dio.

- **Apagada salvo que el admin la encienda** (`plantillaActiva`, interruptor en `/admin/<slug>`,
  desde el 15-10-2026): es para tiendas donde cada empleado sella desde su móvil; con un móvil
  fijo en el mostrador (La Delicantería) solo estorba. Apagada es apagada del todo: sin pestaña
  (su ruta manda a Tienda), `/api/plantilla` da 403 y la caja, la ficha `/w/…` y `/api/accion`
  trabajan como sin gente dada de alta: ni preguntan quién atiende ni piden PIN, y el sello
  sale sin nombre aunque el móvil traiga la cookie de antes. Todo lo de quién atiende va con
  `plantillaDeCaja(negocio)`, nunca con `negocio.plantilla` a pelo; la lista entera solo para
  poner NOMBRE a lo que ya pasó (Actividad, la hoja). Apagarla no borra nada: la lista, los PIN
  y el `empleado` de cada movimiento vuelven tal cual al encenderla. El manager no puede
  encenderla (`patchNegocio` no la deja pasar). En la web de dev viene encendida (la fila de
  `datosDePrueba.js`), para enseñar la plantilla inventada.
- **La lista vive en `config.plantilla`** (`{id, nombre, alta, baja}`), la lleva el manager en
  la pestaña **Plantilla** → Equipo. Solo nombre o apodo: ni PIN ni turnos. **Dar de baja no
  borra nada** (sus movimientos siguen con su nombre); el id no cambia nunca. Tope de 30 de
  alta a la vez (y 200 contando bajas). Ninguna semilla mete gente en una tienda: la plantilla
  inventada de dev va en la fila de `lib/datosDePrueba.js`, y un despliegue no da de alta a nadie.
- **Cada empleado se identifica en SU móvil con su PIN** (`lib/quien.js`): lo elige la primera
  vez que se elige en la caja (4 a 6 cifras, solo su hash scrypt en `plantilla[i].pin`) y la
  cookie `quien` va **firmada** con el secreto de las sesiones (sin firma se forjaría y el PIN
  no serviría), dura `HORAS_PIN` (2) y **cada uso de la caja la renueva**: con cola no se
  teclea, tras el descanso sí. Lleva la huella del PIN: **cambiar el PIN es quitárselo** desde
  Plantilla → Equipo («Quitar el PIN»), que invalida la cookie de todos sus móviles y la persona
  elige otro. Nadie puede leer un PIN. Cinco fallos seguidos, 15 minutos (`limitador.js`).
  Con el hash se guarda `largoPin` (cuántas cifras): la caja entra sola al teclear la
  última, sin botón (`QuienAtiende`). **En dev, el PIN de todos es `1234`** con hash fijo
  en `datosDePrueba.js`: cada función de Vercel tiene su `/tmp`, y un PIN elegido en una
  no existe en las demás (docs/ENTORNOS.md).
  `quien_ultimo` (90 días, sin firmar) solo propone «¿Sigues siendo Sebas?». Lo pide la caja y
  también `/w/<serial>` (el QR entra ahí directo desde la cámara). `/api/accion` lo exige por
  detrás (428 con `elegir: true`) **solo** con la cuenta de caja y con gente dada de alta: sin
  plantilla, la caja funciona como siempre. **El dueño no se identifica**: desde su cuenta sale
  como «Dueño» (`actor: "manager"`, `empleado` null). Al navegador va `plantillaPublica`
  (`tienePin`, `largoPin`), nunca el hash.
- **`eventos.empleado`** es la única columna nueva. De ahí salen Rendimiento y Registro de la
  pestaña y el nombre en Clientes → Actividad (`quienTexto`). Un movimiento de la caja sin
  `empleado` es «Sin nombre» (lo de antes de la plantilla).
- **Las cuentas son puras y con la hora de la tienda** (`cuentasDePlantilla`): una «hora de
  caja» es una hora del reloj con algún movimiento suyo (lo más parecido al tiempo trabajado
  sin apuntar turnos) y el **ritmo esperado** de cada uno es lo que da el equipo en los mismos
  (día de la semana, tramo) que trabajó, para que cubrir las tardes flojas no penalice. Sin
  podio: cada uno contra lo normal en sus franjas.
- **Las conclusiones son reglas fijas** (`observacionesPlantilla`), como «lo que dicen los
  números»: cada frase lleva la cifra de la que sale. Una conclusión nueva = una regla ahí.
- Lo del empleado en su móvil es SOLO lo suyo de hoy; los números del equipo son del manager.

## Los planes: qué puede usar cada tienda

Ver [`src/lib/planes.js`](src/lib/planes.js) (06-11-2026; desde el 24-11-2026, tres planes).

- **Tres planes desde el 24-11-2026: Gratis, Básico y Pro** (antes Esencial, Plus y Pro; y antes
  Tarjetas y Completo). **Gratis es para siempre**: hasta 50 tarjetas EN USO y con todo, sin margen; es el
  de la tienda que se da de alta sola (`PLAN_DEL_ALTA`, ver «El alta sola desde la web»). Los de
  pago, sin límite: **Básico** (`basico`, 29 €/mes o 276 € al año) con promociones y estadísticas,
  y **Pro** (49 €/mes o 468 € al año) con todo. Gratis lleva todo a propósito: quien se queda
  corto elige si paga por el límite (Básico) o por todo (Pro). Lo que lleva cada uno NO
  está en el código: lo cambia el admin en `/admin` → Planes (tabla `plataforma`, clave
  `planes`) y el código solo tiene lo de partida.
- **Cada tienda elige su plan en `/admin/<slug>`; sin plan es Pro, y un plan que ya no existe
  (`esencial`, `plus`) también.** Una tienda de antes no pierde nada por un despliegue. Por eso
  Básico es `basico` y no reutiliza `plus`: una tienda en Plus bajaría sola. La
  Delicantería va en Pro a propósito.
- **El plan dice qué PUEDE usarse, no qué está encendido, y nunca borra.** Los avisos automáticos
  y la plantilla siguen con su interruptor del admin; el «Abierto hasta…» con el suyo en Ajustes.
  Lo que el plan no deja no sale ni se manda, y vuelve tal cual con otro plan. Por eso el store
  le pone a la tienda `funciones`, `planId` y `cupo` al leerla (`conPlan`) sin tocar lo guardado:
  `saveNegocio` mezcla con la tienda leída y escribiría lo escondido.
- **Lo que depende del plan pregunta con `tiene(negocio, "promos")`** (o `conAvisosAvanzados`,
  `conAbierto`, `promoDe`, `conPlantilla`), nunca por el nombre del plan. Sin `funciones` (una
  tienda que no pasó por el store, un test) es Pro. Una función nueva = una entrada en
  `FUNCIONES` (sale sola en el admin) y su `tiene` donde se usa, en el servidor y en la pantalla.
- **Lo escondido, igual en todas partes**: la promo en el pase de Apple, el objeto de Google y la
  tarjeta web (`negocioDeTarjeta` lleva `funciones`); el «Abierto hasta…» con `estadoDeTienda`; el
  aviso al pasar cerca en `ubicacionesApple` y en Google. Enviar: a todos y «solo ese día» son
  `promos`, lo demás `grupos` (`funcionDeDestino`, `fueraDelPlan` en `lib/campanas.js`). En
  Clientes, el Resumen es `estadisticas` y Grupos va con `grupos` (`pestanasDe`).
- **El límite cuenta las tarjetas EN USO** (`contarTarjetas`): ni borradas ni fusionadas, y
  tampoco las descartadas (sin visitas, sin instalar nunca y de antes de
  `UMBRALES.descartadaDias`, la misma regla que `perfil.descartada` del CRM). Quien escanea y se va
  no le quita sitio a nadie; una tarjeta con puntos de alguien que no viene hace meses SÍ cuenta
  (es de alguien) y nunca se libera sola. Avisa al dueño al 90 % y al llegar (Ajustes → Tu plan);
  **el plan va junto al nombre de la tienda en la cabecera del dueño** («· Gratis 38/50», lleva a
  Tu plan) y, desde el 80 %, la caja enseña «40/50» discreto arriba, en rojo desde el 90 %
  (`cupoALaVista`, 11-12-2026);
  pasado el límite + el margen, el cliente nuevo puede apuntarse a la **lista de espera**. Las que
  ya existen funcionan siempre, también las de una tienda gratis que no paga nunca. Solo se cuenta
  si el plan tiene límite: a las demás no les cuesta nada.
- **La lista de espera** (`lib/listaDeEspera.js`, tabla `espera`): quien escanea una tienda llena
  deja su correo (cifrado, `/api/espera`); cuando la tienda pasa a un plan de pago le llega un correo con el
  enlace de la página de la tienda (`/<slug>`, no el tap: un antivirus que abre el enlace no saca
  tarjetas), por orden de llegada y `MAX_POR_PASADA` cada vez. **Solo escribe una tienda SIN
  límite** (Básico o Pro, lo pone el admin), nunca una gratis que libera sitio: cualquiera crea una gratis
  en /alta, y el correo sale con nuestro dominio y su nombre. Lo manda el reloj (`atenderTodas`) y,
  al momento, el cambio de plan del admin. Cada fila se reclama (se borra) antes de mandar: dos
  pasadas a la vez no escriben dos veces; un fallo pasajero la devuelve a su sitio y una dirección
  que no vale (400/422) se queda fuera. **La fila se borra al mandarle el correo**, o a los
  `MESES_ESPERA` (6) en la pasada diaria: nunca se guarda más. Sin proveedor de correo no se manda
  nada y la fila se queda: nunca se da por avisado a quien no lo fue.
- **Los correos van por Resend** (`lib/correo.js`, un fetch a su API): `RESEND_API_KEY` y
  `CORREO_DESDE` (con el dominio verificado en Resend). Sin las dos, `hayCorreo()` es false.
  `mandarCorreo` nunca lanza. Resend está en `SUBENCARGADOS`.
- Los planes van un minuto en memoria (`planesGlobales`): se leen con cada tienda. Cambiar un plan
  no empuja los pases de nadie (serían miles de firmas): lo recogen al ponerse al día. Cambiar el
  plan de UNA tienda sí la pone al día en silencio.

## El premio: dar o guardar

Con la cartilla llena la caja pregunta "¿lo quiere ahora o se lo guardas?"
(`premiosDe()` en `lib/acciones.js`). Guardar vacía la cartilla y suma en
`guardados` / `guardados2` (una columna por cartilla, como `sellos` / `sellos2`).
Todo lo que mueva el saldo pasa por `SALDO` en `store.js`, que es lo que compara el
guardado optimista: una columna de saldo nueva va ahí.

En la tarjeta, **lo guardado dice QUÉ es** (lo pidió La Delicantería, 15-10-2026): el
`GUARDADOS` de la cabecera es la suma y no dice si es un café o una cookie. En Apple, un premio
(cartilla llena o guardado) va bajo la banda en UN campo corto: «TU PREMIO ¡café gratis!» o, con
varios, «TUS PREMIOS 2 gratis» (`filaDePremios`; cuáles, en el reverso. Ver «Avisos» → la fila
bajo la banda). En Google cada cartilla tiene su hueco de puntos («Cookies 3/8 ·
2 gratis», `puntosDe`). Mientras tenga un premio, sellar no suena en Apple: la fila no cambia.

Con las dos que se llenan lado a lado (La Delicantería), **los guardados se dibujan bajo la
cuenta de su cartilla** (31-10-2026, `svgStripLlenar`): hasta `GUARDADOS_A_LA_VISTA` (3)
galletas o tazas llenas, solo las que tiene (nada de huecos claros), pegadas a la raya como la
cuenta; los demás los dice su campo. Por eso la clave de la banda en caché
(`lib/apple/imagenes.js`) lleva `guardados` y `guardados2`.

## Puntos de regalo al empezar

Ver [`src/lib/regalo.js`](src/lib/regalo.js). La tarjeta nueva no empieza en 0/6 sino en
2/8: las mismas visitas, pero con camino hecho el cliente vuelve más (13-12-2026). Se elige
en la demo de la web, en los primeros pasos y en el editor (Tienda → Editar tarjeta → la
primera cartilla). Nunca llena la cartilla (`regaloValido`) y solo vale en la primera.

- **Sin columna en `clientes`**: la tienda guarda cuántos regala y desde cuándo
  (`config.regalos`, `[{n, desde}]`; del manager llega `regalo` y `saveNegocio` lo apunta).
  Cuántos de los puntos de un cliente fueron regalo sale de su `creado`: encenderlo hoy no
  marca a los de antes y cambiar de 2 a 3 no cambia a los de ayer.
- **La tarjeta nace con ellos** (`emitirPase` → `crearCliente({ sellos })`). Al fusionar dos
  tarjetas del mismo iPhone, el regalo cuenta una vez (`regaloRepetido`).
- **Se ve como regalo hasta el primer premio** (`regaloVisible`): lacito en cada casilla
  regalada y «2 de regalo» bajo la cuenta en los demás modos (`dibujo.js`); recién sacada,
  la fila del pase dice «2 PUNTOS DE REGALO» en vez de «PREMIO», y el reverso lo cuenta.
  Por eso la tarjeta web recibe `creado` y `regalos`.
- Subir la meta para «que sigan siendo las mismas visitas» lo decide el dueño (el editor
  lo ofrece de un toque): la meta también cuenta para quien ya tiene tarjeta.

## Android

Ver [docs/ANDROID.md](docs/ANDROID.md) y [docs/GOOGLE-WALLET.md](docs/GOOGLE-WALLET.md).

- **La tarjeta web (`/p/<serial>`) es el pase de Android** y sigue la misma regla que
  la vista previa: `camposDelPase()`, `stripDelPase()`, `svgLogo()`. Nada de estilos
  dibujados a mano por tienda. Lo mismo el objeto de Google (`lib/google/pase.js`).
- **Al navegador del cliente solo va `clienteDeTarjeta()` / `negocioDeTarjeta()`**
  (`lib/tarjeta.js`). Nunca `clientePublico()` ni el negocio entero: llevan la nota
  interna de la tienda, el brief y los comentarios del admin.
- **Los avisos van por canales** en la tabla `registros` (`pass_type`): Pass Type ID
  de Apple, `"web"` y `"google"`. Todo envío filtra por su canal; sin filtro solo
  para "¿le llega algo?" (CRM). No hacen falta tablas nuevas para un canal nuevo.
- **Qué suena en Android lo decide `avisoDeCambio(antes, después)`** en `lib/avisos.js`.
  Por eso `notificarCliente` recibe `{ antes }`: sin él no se sabe si fue un sello o
  una corrección, y no suena.
- **El reverso es de las dos**: `negocio.contacto` (teléfono, web, Instagram; `lib/contacto.js`)
  sale en los `backFields` de Apple y en `linksModuleData` de la clase de Google. La vista
  previa enseña la cara y la información (la i) de las dos, y todo se edita desde ahí.
- **Ningún canal tumba la acción.** Apple, web push y Google se llaman después de
  guardar y nunca lanzan hacia fuera.
- **Endpoints de push**: solo servicios reales (`push/suscripcion.js`). Aflojar esa
  lista convierte el servidor en un proxy para pegar a URLs internas.
- **Claro u oscuro, de cada dispositivo** (`app/BotonTema.js`, al lado de «Salir» en manager, caja
  y admin; claro de partida; un toque cambia). **El aspecto es siempre el vidrio** (`app/EstiloModerno.js`,
  11-12-2026, lo pidió Víctor tras la maqueta del móvil) en las pantallas del personal: panel del dueño,
  caja, ficha `/w`, admin, login, invitación y recuperar; en el móvil, el panel lleva además las
  pestañas en una barra que flota abajo. El aspecto de antes NO se ofrece pero no se borra: vuelve
  con `VIDRIO = false` en `app/temprano.js`. Es CSS que da otro valor a las variables de `C`, pone el
  vidrio a lo que pinta su fondo con `C.panel` y hace entrar las capas y ventanas: una pantalla nueva
  que use `C` y `panel` sale bien sola, pero una PÁGINA nueva del personal pone `<EstiloModerno />`.
  Nunca en /home, /alta, primeros pasos ni lo del cliente. Un padre con vidrio atrapa a los
  `position: fixed`: lo que flote sobre todo va con `createPortal`. Lo que flota abajo a 24 px sube
  sobre la barra.
- **Los colores se eligen con `app/SelectorColor.js`**, nunca con `<input type="color">` (la
  ventana de Windows; 11-12-2026, lo pidió Víctor).
- **Los colores de `C` son variables CSS con su valor claro y oscuro
  en `COLORES` (`app/ui.js`): nada de `"#fff"` de fondo en lo del personal (`C.panel`), nada de
  `${C.x}55` (alfa: `tinte`) y el color de la tienda como TEXTO va con `legible(accent)`. Lo del
  cliente (`/<slug>`, `/p/…`, `/privacidad`) lleva la clase `claro`: siempre de día.
- **Emojis fuera de la interfaz.** Iconos con `app/Icono.js` y la marca de la tienda
  con `app/MarcaTienda.js`.

## El aspecto se arma con piezas

Ver la cabecera de [`src/lib/apple/dibujo.js`](src/lib/apple/dibujo.js). Un tema
no es una plantilla cerrada: es `marca` + `texto` + `forma` + `banda` + `modo`,
y se combinan libres. Un ESTILO solo es una combinación de partida con nombre.

- **Añadir una marca** = una entrada en `DIBUJOS` (SVG de un color en un lienzo
  512x512). Sale sola en el logo, el icono, los sellos, el modo relleno y el
  selector del admin. Si se usa en modo relleno, añadirla también a `CAJA` con su tinta
  de arriba abajo Y de lado a lado (`[y0, y1, x0, x1]`, rasterizándola): el ancho coloca
  en fila los premios guardados.
- **Los modos son los básicos** (31-10-2026): casillas, relleno, porciones, pizza, barra,
  anillos y cifra. La luna, la constelación, la planta, la torre, las pesas, el pulso, la
  aguja, el camino, la escalera y el mosaico se quitaron por recargados, con sus seis
  plantillas (nutrición, floristería, bar de noche, taller, academia, clínica). Lo guardado
  con uno de ellos se pinta con su sustituto (`MODOS_RETIRADOS`, `resolverModo`) y al
  guardar ya queda así. Antes de añadir uno, que no sea un adorno.
- **La pizza es UNA pizza redonda** (`bandaPizza`): sin huecos entre trozos, los ganados
  con todo y los que faltan desvaídos, con los cortes finos. Los ingredientes van por toda
  la pizza (no por porción) en sitios fijos: igual con 6 trozos que con 12.
- **La cuenta («5/8») se escribe con `tema.cifras`** (`gruesas`, `normales` o `cuadradas`; `cifrasDe`). Sin
  elegir, cada banda sigue como estaba: cuadradas, menos las dos cartillas que se llenan lado a
  lado, que van normales (La Delicantería se queda así a propósito, 10-11-2026). Se elige en Editar tarjeta → puntos y en el Color de «Diseña tu tarjeta».
- **Dos o tres cartillas**: `tema.doble` = `filas` (una encima de otra) o `lados`, y cada
  cartilla guarda su `modo` y su `forma`. **El editor las iguala** (10-12-2026, lo pidió Víctor):
  todas cuentan igual y la colocación sale de ahí, casillas y barras en `filas` y lo demás en `lados`
  (`ponCuenta` en `EditorTarjeta.js`); no se elige aparte. El dibujo sí aguanta mezclas (lo de
  antes). Cada
  modo se pinta en su trozo con la caja que aguanta (`ASPECTO` en dibujo.js: un modo
  nuevo que se coma la cifra en una mitad necesita su entrada ahí). Dos casillas en filas
  y dos rellenos lado a lado tienen dibujo propio, y las barras en filas también
  (`svgStripBarras`, 11-12-2026, con Forn Almenar): iconos, barras y cuentas en columnas
  comunes y colores planos, en tres estilos (`tema.barras`: `tramos` de partida,
  `continua`, `fichas`), que se eligen en Editar tarjeta → puntos. `llenar` es el nombre viejo de lados+relleno.
- **De dos cartillas a una no se borra nada**: la segunda se aparca en
  `cartillasAparcadas` y los `sellos2`/`guardados2` de cada cliente se quedan. Nunca
  limpiar esas columnas al quitar la segunda cartilla.
- **Logo propio** (`lib/logo.js`, `lib/logoImagen.js`): `tema.logoImagen = {id, b, opaco}`,
  la imagen en Storage (cubo privado `logos`, se crea solo) o `.data/logos/`. Se sirve por
  `/api/logo` y cada sitio la compone a su manera (a sangre si es opaca). Los SELLOS
  siguen siendo el dibujo. Lo que pinte un logo en el navegador usa `LogoTienda` o
  `MarcaTienda`, nunca `svgLogo` a pelo.
- **Lo que se sube se ENCUADRA antes** (02-12-2026, lo pidió Víctor; `manager/Encuadre.js`, las
  cuentas en `lib/encuadre.js`): logo, icono de los puntos y foto de la banda abren una ventana
  como la de una foto de perfil (arrastrar, dos dedos o rueda, barra) con «Así quedará» debajo,
  pintado con las funciones de verdad (`svgStripSellos`, `svgLogo`; la silueta del icono es la de
  `lib/silueta.js`, la misma que guarda `procesarIcono`). Lo del marco es lo que se sube, y el
  servidor no le quita margen (`?e=1` en `/api/logo`). Si el navegador no abre la imagen (HEIC),
  se sube como antes.
- **Logo ancho** (`tema.logoAncho = {id, b, ancho}`, `lib/logo.js`): el marco del logo se estira
  por los lados de cuadrado a 160×50 (lo que deja Apple). Ancho va SOLO en la cabecera: en Apple
  sin `logoText` (el logo ya dice el nombre) y en Google como `wideProgramLogo` (`/api/imagen/ancho`,
  1280×400). Lo cuadrado (círculo de Google, iconos, `MarcaTienda`) sigue con `logoImagen` o el
  dibujo: el ancho no lo quita y se quita con su botón. Lo que pinte la cabecera usa `LogoCabecera`.
- **Google tiene UN color** (el fondo, `fondoGoogle`: el de la tienda, el de la tarjeta u
  otro, `tema.google`); el texto lo elige Google. «Abierto hasta…» en Google es un módulo
  de la CLASE (`estadoPase`), que el reloj reescribe con una llamada por tienda.
- **`accent` nunca es claro**: además del pase, pinta los botones de la caja y de las
  pantallas, con texto blanco. Para la tarjeta verde con todo en blanco está
  `tema.detalle`, el color del logo, los sellos y las etiquetas DEL PASE. Lo que dibuje
  el pase pasa por `temaDelPase` / `colorDelPase` (las bandas ya lo hacen solas), y
  también lo que destaca sobre `pageBg` en las pantallas del cliente (el botón del alta,
  el aviso de la tarjeta web): en un diseño de kit ese fondo ES el color de la tienda.
  La interfaz del personal (`MarcaTienda`, botones sobre blanco) sigue con `accent`. Una
  banda translúcida fuera del pase va con `svgBandaOpaca(…, cardBg)` (la caja).
- **Kit de marca** (`lib/kits.js`): lo de UNA tienda, sacado de su manual. Sus diseños
  son estilos que solo salen en su editor (`estilosDelKit`; a los demás, `ESTILOS_GENERALES`),
  y su logo en vector va en `lib/apple/marcasPropias.js` (fuera de `MARCAS`). La Delicantería
  tiene el suyo: el grano y la D de `docs/marca`, nunca redibujados a ojo.
- **Predeterminados y Tuyos** (editor de la tarjeta, `lib/propios.js`): en cada sitio
  donde se elige algo, dos cajones. «Predeterminados» es lo de todos (`MARCAS`,
  `ESTILOS_GENERALES`, `BANDAS`) y NUNCA lleva nada de un kit. «Tuyos» es su kit y lo
  que ha subido la tienda (`config.propios`): imágenes de logo, **iconos propios**
  (`tema.marca = "propia:<id>"`, valen de logo y dentro de los sellos) y **fotos de
  banda** (`tema.banda = "foto"` + `tema.fondoFoto`). Que sea solo suyo lo decide el
  SERVIDOR al guardar (`prepararPropios`, en `/api/negocio` y en el admin): kit ajeno,
  id que no está en su lista o `b` de otra tienda = 400.
- **Un icono propio es una silueta de UN color**, como los de `DIBUJOS`: blanca sobre
  transparente (`procesarIcono`) y hace de máscara del color que toque. Los que usa la
  tarjeta van DENTRO del tema (`tema.iconos[id]`, data URI de pocos KB, lo rellena el
  servidor): así lo dibujan igual el .pkpass y la vista previa sin pedir nada.
- **La foto de la banda NO va en el tema** (pesa): se guarda en el almacén y se mete
  como `tema.fotoBanda` justo al dibujar (`conFotoBanda` en el servidor, `useConFotoBanda`
  en el navegador: un SVG dentro de un `<img>` no carga nada de fuera). `versionDe` la
  ignora; un dibujo nuevo que pinte la banda tiene que pasar por uno de los dos.
- **Compatibilidad**: los temas guardados solo tenían `estilo`. `piezasDeTema()`
  deduce las piezas de ahí y hay un test que fija que el SVG no cambia.
- **Los colores del tema solo se guardan como `#rrggbb`** (`HEX` en `lib/validacion.js`).
  No aflojarlo: la chincheta del mapa del manager mete `accent` en HTML crudo
  (`L.divIcon`) y la CSP deja scripts en línea. Un color sin validar sería un script en
  una pantalla que también abre el admin.

## El CRM agrupa por RITMO, no por calendario

Ver [`src/lib/crm.js`](src/lib/crm.js). Quien viene a diario y lleva una semana
sin aparecer está tan perdido como quien viene una vez al mes y lleva cuatro: casi
nada se mide en días sueltos, sino en `retraso` = días sin venir ÷ su cadencia.

- **Una visita es un rato en el mostrador, no un sello.** `registrarVisita` no suma si
  la anterior fue hace menos de `UMBRALES.horasVisita` (3 h), y `perfilDe` no cree más
  visitas de las que caben en el tiempo pasado (los contadores viejos sí sumaban cada
  sello). La cadencia no baja de un día y nadie está "en riesgo" por faltar menos de
  `riesgoMinDias` (7). Sin esto, diez sellos de prueba = "habitual que viene cada
  segundo y lleva horas sin venir".

- **Quien aún no tiene costumbre se mide con la de la tienda** (`perfilesDe`, 16-10-2026).
  Con menos de 3 visitas no hay ritmo propio, y un «nuevo» que vino una vez hace tres
  semanas contaba en «Siguen viniendo» sus 30 días. Ahora se le pide el del cliente típico
  (`ritmoDeTienda`: la mediana de las cadencias, solo con `ritmoTiendaMin` clientes con
  ritmo) y pasa a «En riesgo» si lleva `retraso` veces eso sin venir (nunca antes de
  `riesgoMinDias`). Con dos visitas, el más largo de su hueco y el de la tienda: un solo
  hueco no es una costumbre. En un café, a la semana; en una barbería mensual, no. Sin
  ritmo de tienda, como antes. **Todo lo que juzga a los clientes de una tienda (CRM,
  ficha, avisos, campañas, admin) va por `perfilesDe`, nunca por `perfilDe` a secas**: si
  no, un cliente saldría «En riesgo» en la lista y «Nuevo» para el aviso.
- **Una visita se cuenta igual en todas partes.** La ficha lleva su contador
  (`registrarVisita`) y lo que sale del historial (Resumen: visitas de 30 días, la
  rejilla horaria, la curva de vuelta, lo que dicen los números) pasa por `soloVisitas`:
  siete cafés de golpe son una visita. Una cuenta nueva de visitas sobre `eventos` va por ahí.
- **«Siguen viniendo» es UNO: `esActivo`** (a su ritmo o recién llegado). Lo usan la cifra,
  el puente y la cartilla. El estado `activo` se llama «A su ritmo», no «Activo»: con los
  dos nombres iguales, arriba salían 41 activos y en el reparto 24. El ritmo del cliente
  típico va con la MEDIANA: un habitual diario arrastra la media.
- **Las flechas no mienten con poco** (`cambio`): sin un mes anterior ENTERO (dos meses
  de tienda y el historial cubriéndolos) no hay flecha; con menos de `tendenciaMin`
  detrás, la diferencia en unidades («+6»), nunca «+100 %» de 2 a 4.
- **El Resumen se entiende sin que nadie lo explique** (15-10-2026, tras enseñárselo a Jesús
  de La Delicantería: preguntaba qué era cada cosa). Cada bloque es una PREGUNTA pequeña, su
  respuesta en una frase con la cifra (el titular) y la gráfica que lo demuestra (`Tarjeta`
  en `crm/piezas.js`; las gráficas en `crm/graficas.js`). Nada solo al pasar el ratón: cada
  porcentaje dice de qué es («62 % de los que la estrenaron») y las gráficas tienen una línea
  de lectura que cambia al tocarlas o con las flechas (`usePuntero`). Lo que aún no tiene
  datos no ocupa un panel vacío: va a «Lo que verás con más días», con cuándo saldrá.
- **Las cifras del Resumen cuadran a la vista**: «Clientes» es el escalón «Se la quedaron»
  del embudo y la suma de los estados; «Siguen viniendo» es el «Hoy» del puente; «Premios
  por dar», el grupo «Premio pendiente» y el aviso «Tiene un premio sin recoger» miran lo
  mismo (las dos cartillas y los guardados: `perfil.faltan` es el de la cartilla más cerca y
  `completa`, cualquiera llena); «con la tarjeta en el móvil» de Clientes es iPhone + Android
  + los dos de «¿En qué móviles la llevan?» (`telefonosDe`, con los `registros` VIVOS por
  canal: quien la quitó sigue con `instalado`, y va aparte en «La quitaron»). Una cifra nueva tiene que cuadrar igual, y un mismo nombre
  no puede contar dos cosas («Volvieron» del embudo es la segunda visita; en el puente, los
  que vuelven tras irse son «Recuperados»).
- **El Resumen pregunta si la tarjeta funciona**: el embudo (`embudo`, cada escalón sale
  del anterior), cuánto tardan en volver (`curvaDeVuelta`), los premios por dar (`porDar`)
  y cuántos puntos lleva cada uno (`repartoCartillas`). **Una sola medida de si vuelven**:
  la curva, de Kaplan-Meier, porque contar «cuántos han vuelto» a secas hunde la cifra con
  los que la estrenaron ayer (aún no han tenido tiempo). Cada cliente cuenta mientras se le
  ha podido seguir; la curva se corta cuando quedan menos seguidos que `vueltaMinBase` o
  que `vueltaSeguidos` de todos (en la cola, uno solo la llevaba al 100 %). Sustituye a
  «Vuelven en 14 días» y a las cohortes, que daban otras dos cifras de lo mismo en la misma
  pantalla (y su semana 1 salía al 100 % porque contaba el estreno).
- **El pasado se reconstruye, no se guarda**: el puente de activos (`puenteActivos`: hace
  30 días + nuevos + recuperados − se alejaron = siguen viniendo hoy) pasa a cada cliente
  por `perfilDe` con su fila de entonces (visitas de hoy menos las posteriores, la última de
  antes). Pide historial hasta 30 + `dormidoDias` atrás; si el tope de eventos no llega,
  no sale.
- **El tiempo de la tienda manda en las gráficas**: con menos de 30 días de fiddle, la serie
  de visitas empieza el primer día (`serieVisitas` con `desde`: antes salían dos semanas de
  ceros) y las cifras dicen «desde el 1 oct», no «últimos 30 días»; hoy va aparte, a medias.
  La rejilla horaria es la MEDIA de un día normal (`rejillaHoraria`: visitas ÷ veces que ese
  día de la semana abrió, sin hoy, con la hora de la tienda): con la suma, el día que había
  salido más veces en el calendario parecía el más fuerte.
- **Actividad** (Clientes → Actividad, `lib/actividad.js`): un día, una semana, un mes o
  unas fechas de la caja para cuadrarlos con los tickets (Día / Semana / Mes y «Otras
  fechas»; el modo se recuerda en el navegador). Sale de `eventos` (hora y `actor`), con la
  hora de la TIENDA (`horario.zona`). De un día, cada movimiento; de varios, una fila por
  día que abre ese día (`actividadDelRango`). Las flechas comparan con el periodo anterior
  y, si el de ahora no ha acabado, con sus mismos días hasta la misma hora
  (`periodoAnterior`); sin flechas si la tienda no existía entonces (`comparable`). Si el
  historial del panel llegó al tope, el día más viejo está a medias y no se enseña
  (`historialCompletoDesde`). Su hoja no lleva nombres.

- **Una tarjeta que nadie guardó ni usó no es un cliente** (`perfil.descartada`: sin visitas,
  sin instalar nunca, de hace más de `descartadaDias`). `metricas`, el reparto y las tasas la
  dejan fuera y la cuentan aparte (`descartadas`); en el embudo es la caída de «Sacaron la
  tarjeta» a «Se la quedaron». En la lista solo sale si se pide («Sin guardar ni usar») o se
  busca. Nunca se borra por esto.
- **Sin datos, ni rejilla ni patrones** (`suficiencia` en `lib/observaciones.js`): cada día
  que abre la tienda visto con visitas 2 veces (o 4 semanas abierto sin nadie) y 30 visitas.
  Los días cerrados del horario no cuentan. Hasta entonces la rejilla va a «Lo que verás con
  más días» con lo que falta; los grupos (premios, a punto…) sí salen, que son hechos, no
  patrones.

- **Añadir un grupo** = una entrada en `GRUPOS` con su `incluye(perfil)`. Sale
  solo en el panel, en el selector de campañas y en la exportación.
- `ESTADOS` son EXCLUYENTES (cada cliente está en uno) y `GRUPOS` SE SOLAPAN a
  propósito: estar a un sello del premio y llevar semanas sin venir es la misma
  persona, y las dos cosas merecen un aviso.
- **Apple no tiene mensajes propios.** El aviso lo dispara un CAMPO del pase que
  cambia, así que una campaña escribe `clientes.mensaje` a cada uno y ese texto
  sale como PARA TI **en el sitio de los "Faltan"** (misma clave, `premio`, para que
  suene al ponerlo y al volver el sello). En la siguiente visita se borra y vuelven los
  "Faltan".
- **La fila de debajo de la banda lleva como mucho dos cosas** (10-12-2026, lo pidió Víctor,
  `camposDelPase`): sin nada, los «Faltan» de cada cartilla; con un mensaje (PARA TI o, si no,
  la PROMO), el mensaje ocupa la fila entera; con un premio, «TU PREMIO» (o «TUS PREMIOS 2
  gratis»); con premio y mensaje, los dos, el premio a la izquierda. PARA TI y PROMO se ven
  igual: la promo es la misma para todos y se queda hasta que la tienda la quita; el PARA TI es
  de ese cliente y se va en su siguiente visita. **El mensaje va SIEMPRE en la clave `premio`**,
  la que está en todos los casos, para que suene siempre (un campo que aparece no suena); el
  premio va en `premio` si está solo y en `listo` si hay mensaje (llenar la cartilla con un
  mensaje puesto no suena: el cliente está en la caja). Mientras haya mensaje o premio, sellar
  no suena. Los mensajes, también enteros en el reverso. Google usa `soloCuentas`: sus huecos
  de puntos y los mensajes aparte. En Google el mensaje va en
  `messages` y los textos siguen siendo los de la cuenta. Consecuencia: **solo se
  puede avisar a quien instaló el pase**; la pantalla lo dice antes de enviar.
- Una campaña **recalcula el grupo en el servidor**. Del navegador llega su
  clave, nunca la lista de a quién.
- El reloj: lo que dependa de la hora local (a qué hora viene la gente) se
  calcula **en el navegador**. El servidor vive en UTC y sacaría el café de las 9
  a las 7.

## Avisos

Ver [docs/AVISOS.md](docs/AVISOS.md), [`src/lib/envios.js`](src/lib/envios.js) y [`src/lib/automatizaciones.js`](src/lib/automatizaciones.js).

- **Automáticos y Programados, apagados por tienda salvo que el admin los encienda**
  (`avisosAvanzados`, interruptor en `/admin/<slug>`). Apagados NO es solo esconder
  las pestañas: el motor no manda ninguna regla (tampoco «Enviar ahora» de una regla)
  y `/api/automatizaciones` no deja guardarlas. Las reglas se quedan como estaban.
- **Enviar** (lo que siempre está): a todos (la promo), a «Todos, solo ese día»
  (`momento`: mensaje que se quita al último cierre) o a un grupo del CRM. Ahora, o
  «Enviar a las…» **solo hoy hasta el último cierre (descanso incluido) o mañana de la
  primera apertura al primer cierre** (`horasParaEnviar`; el servidor lo vuelve a
  comprobar con `horaValida`). Queda en `config.enviosProgramados` y lo manda el reloj
  (`enviarPendientes`): se saca de la lista ANTES de mandarlo (mejor uno perdido que
  uno doble) y el grupo se calcula al mandarlo. Sin horario o sin reloj, no se ofrece.
  Mandar a mano y lo programado van por `lib/campanas.js`: un solo camino.
- **Un destino que no es grupo** (un hueco de «lo que dicen los números», "las tardes
  de martes"): va a `momento`, con el día y la hora propuestos (`horaSugerida`); si no
  es hoy ni mañana, la pantalla dice cuándo tocaría. Un destino nuevo = una entrada en
  `DESTINOS_ESPECIALES` con su `incluyeDestino`.

### Automáticos (si el admin los enciende)

- **Todo apagado de partida.** Nada sale solo sin el interruptor de la tienda
  (`avisosActivos`) Y la regla encendida (`activa`) Y horario. Plantillas y semillas
  van con `activa: false`, y una regla guardada sin `activa` cuenta como apagada.
  No cambiar eso: un despliegue no puede empezar a escribir a los clientes de nadie.

- **Un tipo de aviso = una entrada en `DISPAROS`.** Sale solo en el selector del
  manager y en el motor. Cualquier grupo del CRM ya vale con el disparo `grupo`.
- **Lo de una tienda se cambia desde su manager** (a quién, cuántos días, hora, días,
  texto, horario). Si una tienda pide otro texto u otra hora, no se toca código.
- **La memoria es `campanas`** (`grupo = "auto:<id>"`): de ahí salen "ya se lo
  dijimos", la pausa entre avisos y el "¿volvió?". Nada de tablas nuevas ni de
  apuntar "ya corrió hoy": el motor es idempotente y el reloj puede pasar de más.
- **La hora es la de la tienda** (`horario.zona`), nunca la del servidor: todo lo que
  mire el reloj pasa por `lib/horario.js`. **Sin horario, nada sale solo**: el reloj
  pasa por todas las tiendas de la base, también las de prueba.
- **El horario admite dos tramos por día** (mañana y tarde): `semana[i]` es una lista
  de `{abre, cierra}` o null. Lo de antes (un tramo suelto) lo pasa a lista
  `normalizarDia`. "¿Está abierta a las 15:00?" es `tramoEn`, no `tramoDe` (que va de
  la primera apertura al último cierre, descanso incluido).
- **"● Abierto hasta las 14:00" en el pase de Wallet**: no hay campo bajo el nombre,
  así que se DIBUJA en lo alto de la banda, sobre `cardBg` (se lee como cabecera) y
  los sellos bajan `ALTO_ESTADO` puntos (`lineaDeEstado` en `dibujo.js`). Las letras
  son contornos de Inter generados en `lib/apple/letras.js` (`scripts/gen-letras.mjs`;
  una letra nueva = añadirla ahí y volver a generar), escritos con `lib/apple/texto.js`.
  Se calcula al firmar (`estadoDeTienda`, que respeta `tema.abierto === false`) y el reloj empuja los iPhone cada vez que el
  texto cambia (`refrescarEstadoDelPase`, lo último en `config.estadoPase`). **Solo si
  el reloj anda** (`relojVivo`): sin él diría "Abierto" toda la noche. La tarjeta web
  no la lleva en la banda: tiene su propia línea viva (`AbiertoAhora`).
- **El reloj NO va en `vercel.json`** mientras el plan sea Hobby: un cron de más de
  una vez al día hace fallar el despliegue. Lo llama Supabase (`pg_cron`).
- **Programados** (Avisos → Programados): reglas con `cada: "vez"` en la misma lista,
  un día (`fecha`) o cada semana, a todos (disparo `todos`, solo programado) o a un grupo.
  Salen una vez por envío (no por ausencia) y pueden saltarse la pausa (`ignorarPausa`),
  pero NUNCA `limiteAvisosDia` (1–3, de partida 1: Google suena como mucho 3 al día).
- **Lo escaso viene de partida; lo frecuente se elige y la pantalla avisa.** Un
  programado nuevo sale UN día; "Cada semana" es UN día; varios días se eligen aparte
  con aviso (`frecuenciaSemanal`: todos los que abre = aviso DIARIO). Pausa de partida
  7 días, máximo 1 al día; menos pausa o más al día, con aviso (`Limites.js`).
- **El texto de un aviso no enseña llaves sueltas** (`avisos/TextoAviso.js`): botones
  con nombre (`VARIABLES[].nombre`), el texto ya relleno debajo y las `FRASES`, que
  solo ven los que encajan (`{si_cerca}`…). Una variable nueva lleva su `nombre`.
- **Lo que dicen los números** (Clientes → Resumen, `lib/observaciones.js`): reglas fijas,
  sin IA, sobre la rejilla horaria y el horario. Su botón abre SIEMPRE Avisos → Enviar
  ya relleno (`?grupo=&texto=&dia=&hora=&por=`): aquí se ve a quién, allí se dice qué.
  Un grupo que hoy está vacío sale igual, apagado y explicado; nunca se cambia por otro.
- Un aviso ocupa `clientes.mensaje`, como una campaña: solo le llega a quien tiene la
  tarjeta en el teléfono, y la caja lo ve arriba de la ficha ("En su tarjeta pone…").

## Imprimibles del mostrador (12-12-2026)

Ver [docs/IMPRIMIBLES.md](docs/IMPRIMIBLES.md) y `src/lib/imprimibles/`. Tienda → «QR y tag del
mostrador» → **Imprimir para el mostrador** (`/<slug>/imprimir`): apaisado, vertical o el triángulo
que se dobla de un A4, en PDF. Lo pidió Víctor, desde las tarjetas de Efecto y Forn Almenar.

- **Un dibujo para la pantalla y el PDF** (`hojas.js`, puro): la vista previa lo pinta en SVG en el
  navegador y `/api/imprimir` lo pasa a PDF con sharp. La tarjeta pequeña sale de `camposDelPase`,
  `stripDelPase` y `svgLogo`, como el pase. Las letras van en trazos (`letras.js`, nada de `<text>`).
- **Los diseños son variantes del de color** (el original, con marco y QR grande): los de fondo
  blanco quedaban genéricos (lo dijo Víctor). Nada de diseños «creativos» aparte.
- **`/api/imprimir` se abre con la sesión del dueño o con `Authorization: Bearer
  <CLAVE_API_IMPRIMIR>`** (para pedirlo sin navegador); el middleware la deja pasar y la ruta mira
  las dos. La llave vive en Vercel y en `.env.local`, nunca en el repo.

## La tarjeta del dueño (de prueba, desde el 16-11-2026)

Ver [docs/TARJETA-DUENO.md](docs/TARJETA-DUENO.md) y `src/lib/dueno/`. Un pase de Wallet para
el DUEÑO: el informe de la última semana entera cada lunes y, cuando «lo que dicen los
números» tiene algo que se puede hacer hoy, un aviso con el enlace a Avisos → Enviar relleno.

- **No comparte nada con el pase de los clientes**: su web service es `/api/dueno` (una sola
  ruta a propósito: en dev cada función tiene su `/tmp`), firma con el Pass Type ID GENERAL
  (no debe apilarse con las tarjetas de la tienda) y lleva los colores de fiddle, no los de
  la tienda. Lo de `lib/apple/pase.js`, `/api/wallet` y `/api/pase` no se toca por ella.
- **Todo vive en `negocio.tarjetaDueno`** (config, sin tabla): serial, token, los iPhone
  registrados y lo último que calculó el reloj. Lleva el token del pase: **nunca sale a un
  navegador** (`negocioDelPersonal` lo quita; la caja es una cuenta compartida) y ninguna
  ruta que guarda config lo deja escribir.
- **Apagada de partida** (`tarjetaDueno.activa`). La enciende el admin en `/admin/<slug>` → «Tarjeta del dueño» (y la semilla de dev). Apagar no borra: al reencender es la misma (serial y token). «Cambiar la llave» es la forma de anular un pase perdido: token nuevo y sin iPhone.
- **Vive en Tienda, debajo del QR** (`manager/TarjetaDueno.js`), plegada en una línea; no en
  Ajustes (desde el 18-11-2026). Al abrirla, lo que el dueño elige recibir
  (`tarjetaDueno.recibir`, `lib/dueno/recibir.js`: el resumen del lunes, ideas para sus
  clientes y cuántas a la semana) y su tarjeta. `PUT /api/dueno/recibir` solo escribe esas
  tres claves. Una opción nueva = una clave ahí y su efecto en `estado.js` o `pase.js`.
- **En el ordenador, un QR para el iPhone** (`manager/AnadirEnIphone.js`); en el iPhone, el
  botón. El QR lleva una llave firmada de 10 minutos atada al token del pase
  (`lib/dueno/enlace.js`): `/api/dueno/pase?t=` es la ÚNICA descarga sin sesión, y el
  middleware la deja pasar solo sin `?b=`.
- **Solo cifras**: ni nombres, ni códigos, ni seriales de clientes en el pase ni en sus enlaces.
- **Los botones de debajo son de Apple** (`featuredActions`, iOS 27, dos como mucho,
  `accionesDelDueno`): el texto y el icono salen del `type`, que tiene que ser de su lista.
- **Las claves de los campos son fijas y los campos están siempre**: un campo nuevo no
  suena; suena el que cambia de valor con `changeMessage` en la versión nueva. `semana`
  cambia cada lunes (su mensaje es el informe); `aviso` lleva `changeMessage` solo con
  aviso y vuelve a «PREMIOS DADOS» en silencio.
- **Nada sale solo hacia los clientes**: el aviso al dueño le lleva a Enviar ya relleno
  (`enlaceDeAccion`), como el botón de «lo que dicen los números». Un aviso nuevo para el
  dueño = una observación con `accion` en `lib/observaciones.js`, no un caso aquí.
- **La banda se dibuja entre x=42 y x=333**: Wallet la pinta a 139 de alto y recorta los
  lados (`WALLET` en `lib/vistaWallet.js`). El número grande va dibujado, no en un campo.
- **En dev el iPhone no llega al web service** (la web de dev está tras el acceso de
  Vercel): la tarjeta se instala y se ve, pero no se actualiza ni suena.

## Contraseñas

Ver [`src/lib/accesos.js`](src/lib/accesos.js) y [`src/lib/claves.js`](src/lib/claves.js).

- **Viven en la tabla `accesos`, solo como hash scrypt.** Se generan al crear la tienda
  en `/admin`, se enseñan UNA vez y se cambian desde la ficha de la tienda en `/admin`
  o, la de la caja, desde el manager. Las elige una persona en la **invitación**
  (`lib/invitaciones.js`: el dueño pone la suya y la de la caja, cada una escrita dos veces)
  y en **Ajustes → Tu acceso → «Cambiar mi contraseña»** (la actual y la nueva dos veces,
  `POST /api/accesos/manager`, con el límite de intentos del login). Mínimo 10 caracteres
  y sin reglas de mayúsculas o números a propósito: se aconseja una frase («un café por
  favor»), que es más larga y más fácil de recordar.
- **El dueño entra con su correo; la caja, con el usuario que eligió** (24-11-2026, columna
  `accesos.login`, `lib/accesos.js`). Los pone la invitación: correo verificado con un código de
  6 cifras por Resend (`lib/codigos.js`, sin tabla: un reto firmado y los fallos en `intentos`),
  su contraseña, y usuario y contraseña de la caja. Hasta que la tienda lo hace, entra con el
  usuario de siempre (`delicanteria`, `delicanteria-caja`); con `login`, SOLO con él. La sesión
  sigue llevando el usuario de siempre. Un correo por tienda; el usuario de la caja es único y
  nunca el de siempre de otra tienda (`usuarioCajaOcupado`), y una tienda nueva no puede tener
  un slug que ya es el login de alguien (`slugChocaConLogin`). «¿Has olvidado tu contraseña?»
  (`/recuperar`) solo sirve al dueño con correo. Sin Resend (local, web de dev) el código es
  siempre `123456`.
- **La invitación nunca lleva la contraseña.** Lleva un token de un solo uso que caduca,
  detrás de `#` (no llega a los logs) y en la base solo su huella. Se envía con `mailto`
  desde el correo del admin: no hay proveedor de correo. Tiene **alcance**
  (`invitaciones.alcance`): `alta` fija las dos; `manager` solo la del dueño, para cuando
  la pierde, y NO toca la caja (el admin lo crea desde Accesos). Es el mismo enlace y la
  misma pantalla: cuando la recuperación la haga Supabase Auth por correo (Cuentas), se
  convierte en eso, no se duplica.
- **El hash dice si la contraseña es generada o elegida** (`lib/claves.js`): `scrypt$…`
  (generada, o de antes de distinguirlas) se compara sin mayúsculas, espacios ni guiones,
  que se dicta en el mostrador; `scrypt-elegida$…` se compara tal cual. `hashClave(clave,
  tipo)` prepara igual que `comprobarClave`: si se toca una, la otra también. Nunca
  guardar una elegida como generada: «micafeteria1» valdría también en mayúsculas.
- Si un usuario tiene contraseña en la base, **solo vale esa**. Sin fila, vale la
  variable `CLAVE_<SLUG>_<ROL>` de Vercel (las tiendas de antes). Si la base falla,
  también se cae a la variable: una caja sin poder entrar es peor.
- Los admins (victor, diego) siguen solo con variables: `CLAVE_ADMIN_VICTOR` y
  `CLAVE_ADMIN_DIEGO` en Vercel. Las eligen ellos y es decisión suya: no se cambian
  ni se "arreglan" desde el código. Una variable cambiada en Vercel **no vale hasta
  el siguiente despliegue** (Deployments → Redeploy).
- **Cambiar una contraseña saca a quien ya estaba dentro** (la caja perdida, el empleado
  que se va): `lib/sesionVigente.js` rechaza la sesión emitida (`iat` del token) antes de
  `accesos.actualizado` o de `negocio.sesionesDesde` (Ajustes → «Cerrar todas las
  sesiones», `DELETE /api/sesiones`: manager y caja fuera sin cambiar contraseñas), y
  también la de una tienda archivada o borrada. Lo miran `exigirNegocio` y las páginas del
  personal (`sesionDeCookie`), no el middleware (Edge, solo la firma). Página o API nueva
  del personal = por ahí, nunca `verificarSesion` a pelo. Quien cambia su contraseña o
  cierra las sesiones recibe su cookie firmada de nuevo en esa misma respuesta.
- **La sesión del manager y la de la caja duran 30 días y se deslizan** (la de la caja
  desde el 15-10-2026: el móvil fijo del mostrador pedía la contraseña cada mes a quien
  estuviera atendiendo). El middleware la vuelve a firmar
  cuando le queda menos de la mitad (`renovarSesion`), conservando el `iat`. Por eso la
  vigencia se compara con `iat` y nunca con la caducidad: una renovada sigue cayendo si la
  contraseña cambió después de entrar. El token es `negocio.rol.usuario.iat.exp.firma`;
  el de antes (4 partes, sin `iat`) se aceptó hasta el 15-11-2026 y ya no vale: no volver
  a meterlo.
- **Lo de `/api/admin/*` comprueba el admin también dentro** (`exigirAdmin`), aunque el
  middleware ya lo haga: si una ruta se le escapa, no queda abierta.
- **Una tienda no puede llamarse como un usuario** (`slugDeTiendaLibre`): `pan-caja` haría
  de su manager la caja de `pan`. Por lo mismo, `comprobarAcceso` ignora una fila de
  `accesos` que diga ser de otra tienda u otro rol.
- **Accesos de prueba (usuario = contraseña) solo en local y sin `AUTH_SECRET`**: con el
  de Vercel pegado en `.env.local`, una sesión firmada aquí valdría en producción.
  `USUARIOS_DEMO` ya no se lee: hasta el 01-10-2026 estaba a `1` en Vercel y
  `/api/login` publicaba todos los usuarios con su contraseña, también los de La
  Delicantería. No volver a meter un interruptor que los encienda en producción.
- **Tras el login, `next` solo se respeta si es de la tienda que entra** (lo decide
  `/api/login`, no el navegador). Una ficha `/w/<serial>` se comprueba por la tarjeta:
  quien escaneó su propio pase no puede acabar en ella al entrar en otra tienda.
- **`/login` es usuario y contraseña, vacíos, siempre** (24-11-2026). Nada de rellenar el
  usuario según de dónde se viene, ni botones «Soy la caja» / «Soy el dueño», ni usuarios
  recordados en el móvil: el gestor de contraseñas del navegador ya los rellena, y con
  cuentas distintas un usuario puesto por nosotros estorbaba. «Salir» manda `next` con su
  sitio. Hasta que haya recuperación por correo, «¿No puedes entrar?» dice a quién escribir (el contacto de
  `app/home/datos.js`). Lo que se aprendió con La Delicantería (15-10-2026) está en
  [docs/AUDITORIA-ACCESOS.md](docs/AUDITORIA-ACCESOS.md).
- **La página `/invitacion` NO quita el token de la barra**: lo guarda en la pestaña
  (`sessionStorage`), lo vuelve a leer si cambia el hash y, sin token, deja pegar el código
  del correo (`lib/tokenInvitacion.js`, sin imports del servidor; el correo lleva el token
  también en texto). Cada 410 de `/api/invitacion` lleva `codigo` y deja un `console.warn`
  sin el token. `aceptarInvitacion` gasta el enlace PRIMERO (es el cerrojo: con dos pestañas
  solo una escribe) y, si guardar las contraseñas falla a medias, lo reabre
  (`reabrirInvitacion`) para que el dueño repita. Crear y aceptar quedan en `auditoria`.
  `/login` no importa `lib/auth.js` (lleva los admins): lo suyo está en `lib/acceso.js`. La ficha del admin enseña si hay un enlace pendiente
  (`GET /api/admin/invitacion`) antes de ofrecer otro, y en la web de dev avisa de que no va
  a servir (`enlacesFiables`).

## Cuentas: lo decidido (01-10-2026, sin empezar)

Hoy una cuenta es una tienda con un rol (`delicanteria`, `delicanteria-caja`) y la
caja es una contraseña compartida. Vamos a lo más profesional a largo plazo, lo
cueste lo que cueste (es lo que hacen Square, Loopy o Boomerangme):

- **Cuentas de persona**: cada uno su email y su contraseña. Una tabla
  `miembros (persona, tienda, rol)` con los roles dueño, encargado y empleado. Un
  dueño con dos tiendas entra con una sola cuenta; quitar a alguien no toca a nadie más.
- **Quién entra lo decide Supabase Auth** (verificar el email, recuperar la contraseña,
  enlace mágico, Google/Apple, doble factor). **Qué puede hacer** lo deciden nuestras
  tablas, como ahora. Ni login hecho a mano ni Clerk (datos en EE. UU. y un encargado
  del tratamiento más).
- **La caja es un dispositivo vinculado**: el dueño pulsa "Añadir caja" en el manager y
  el móvil del mostrador escanea un código que dura unos minutos. Sin contraseña
  compartida; el manager ve sus cajas y desconecta la que quiera.
- **PIN personal por empleado** (4-6 cifras) en la caja. **Ya está** (11-10-2026, pestaña
  Plantilla, `lib/quien.js`): se pide al identificarse en cada móvil y cada dos horas sin
  usar la caja. Desde el 15-10-2026 la tienda lo tiene solo si el admin le enciende la
  plantilla (`plantillaActiva`). Queda por decidir si alguna tienda lo quiere solo para dar premios.
- **Sesiones guardadas en el servidor**: cambiar la contraseña o quitar a alguien cierra
  sus sesiones (hoy no pasa).
- **Registro de actividad**: quién dio cada sello y cada premio, desde qué caja, y quién
  cambió qué.
- Invitaciones por email para todos los roles (`lib/invitaciones.js`, ampliado).
  Victor y Diego pasarán a ser cuentas de persona con rol de plataforma.

Falta decidir: **dominio propio** (sin él los correos de recuperación no llegan bien),
el **PIN por defecto** (la propuesta es "solo para premios") y si se entra con
**Google/Apple**.

## El alta sola desde la web (/alta, 20-11-2026)

Ver [`src/lib/alta.js`](src/lib/alta.js) y [`src/app/api/alta/route.js`](src/app/api/alta/route.js).

- **Una cafetería se da de alta sin nosotros**: nombre, su nombre, email, teléfono y el local
  marcado en el mapa (OpenStreetMap: Nominatim y teselas, lo único que abre la CSP). La tienda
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
  `home/datos.js`, con la tienda, el `ref`, su plan, su ficha del admin, el enlace del tap y su QR.
  Sale tras contestar (`after`), nunca frena ni tumba el alta y sin Resend no hace nada.

## La web (/home)

Lo que se le da a una cafetería que aún no es cliente: qué es, cómo va, precios y
contacto (`app/home/`). Estática: no lee la base ni la sesión.

- **Precios, teléfono y correo viven en `app/home/datos.js`** y en ningún otro sitio
  (13-10-2026). Desde el 24-11-2026, tres planes: **Gratis** (0 €, para siempre, hasta 50
  tarjetas en uso y con todo; su botón lleva a `/alta`), **Básico** (29 €/mes o 276 € al año:
  23 €/mes; sin límite, promociones y estadísticas) y **Pro** (49 €/mes o 468 € al año: 39 €/mes;
  sin límite y con todo). Los de pago se los dejamos montados y se piden por WhatsApp; Ajustes →
  Tu plan saca sus precios de aquí.
  Lo que dice cada plan es lo que la app hace hoy. Lo que la app DEJA a cada plan está en
  `/admin` → Planes (ver «Los planes»): esta página no lo lee, así que si cambia allí se cambia
  aquí a mano.
- **«Ya funciona en cafeterías»** (`home/Cifras.js`, antes de los precios): dos cifras
  reales de La Delicantería (los segundos hasta tenerla en el Wallet y las visitas por
  semana), en `DELICANTERIA` de `datos.js` con cómo se sacaron (09-11-2026). Cifras fijas,
  no se leen de la base. Si se actualizan, solo semanas enteras y sin festivos.
- **El correo de contacto** (`home/Correo.js`): con dedo, `mailto:`; con ratón, Gmail web
  con el correo escrito (un `mailto:` en un ordenador sin app de correo no hace nada).
  Al lado, «Copiar».
- **«Sabes quién vuelve»** (`home/Panel.js`) enseña el panel del dueño con los nombres y
  frases de la app y números de ejemplo. Los grupos y el aviso de ubicación se importan
  (`GRUPOS`, `ubicacionesApple`); las etiquetas de las cifras y la frase de «Lo que dicen
  los números» están copiadas del Resumen: si cambian allí, se cambian aquí.
- **Las tarjetas de ejemplo son de verdad** (`demo.js`): tiendas inventadas con un estilo
  de partida, pintadas con `CaraDelPase`, y el aviso sale de `camposDelPase`. Nunca un
  kit de marca ni una tienda real. Salen de UN catálogo (`DISENOS`, 14-10-2026): cada una
  con su paleta (NO la de fiddle: se enseña la variedad) y todas «Tu cafetería», nunca un
  nombre inventado que parezca un cliente. El móvil de la portada pasa una cada 2,2 s
  (`CARRUSEL`; quién se ve lo decide `Carrusel.js`) y las dos cintas de tarjetitas que
  separan secciones (`CINTAS`, `Cinta.js`) no repiten diseño entre sí. **Lo básico** (07-11-2026): sobre todo la
  marca que se llena y dos cartillas lado a lado (la taza a la derecha: a la izquierda su asa
  pisa la cifra), café y cookies; nada de la banda «oscura» (lleva el poste de barbería),
  rayas ni porciones. Un diseño nuevo se mira rasterizado antes de entrar. Con el ratón
  encima, la cinta frena hasta pararse y la tarjeta de debajo se acerca y se inclina
  (`Desfile.js`, un bucle de rAF: el panel oculto de Claude no lo mueve, se mira en Chrome sin
  ventana). Una novedad del
  pase que se quiera enseñar = una entrada en `DISENOS`. «● Abierto hasta…» lo escribe
  `estadoParaPase`. Un test fija el contraste de cada una.
- **En el móvil es otra página** (`estiloMovil.js`, `CONSULTA_MOVIL`: hasta 759 px y el
  móvil en horizontal): menú desplegable (`Menu.js`), pasos, panel y precios en filas que
  se deslizan con pestañas o puntos (`Indicador.js`) y WhatsApp siempre abajo
  (`BarraMovil.js`). Lo que se diga en /home se mira a 320, 375 y 430 px y en horizontal.
- **Los precios entran por tiempo, no con el scroll** (`Aparece.js`): con la entrada de
  `.revela` (opacidad atada al scroll) la tarjeta clara se quedaba sucia a medio bajar.
- **La marca**: el lacre de `lib/lacre.js` (desde el 10-11-2026: cera que se derrite, anillo y
  la f recortada, con el nombre en trazos; las demás propuestas y el violín de antes están en el
  vault, en «Logo de Fiddle») y la paleta de `app/home/paleta.js` («Verde y
  espresso» desde el 13-10-2026: verde botella para la marca y camel, avena, visón y espresso,
  más el papel y los tintes que salen de ellos). El verde y el espresso se distinguen siempre:
  son las dos bandas oscuras y no pueden parecer el mismo color. Los colores
  de la marca en la web, todos de ahí (el iPhone de la portada lleva los de iOS). El logo viejo («f.» rosa)
  sigue en el Perfil de Empresa de Google Wallet hasta que se suba `docs/marca/fiddle-lacre-1024.png`.
- **`fiddle.es` (la raíz) es la web**: sin sesión, `/` lleva a `/home`; con sesión, a su
  sitio (`sitioDeSesion`: panel, caja o admin). «Entrar» va a `/login`, que a quien ya está
  dentro también lo manda a su sitio (salvo con `next`: ahí lo manda el middleware y tiene
  que poder entrar con otro usuario). El login enlaza de vuelta a `/home`. `home` está en
  `RESERVADOS`.
- Las imágenes (icono, vista previa de WhatsApp, logo para subir) salen de
  `scripts/gen-marca-web.mjs` y van en `public/marcas/`, que no pasa por el middleware.
- **Las medidas de la tarjeta salen de una captura de iPhone** (`WALLET` en `lib/vistaWallet.js`,
  09-11-2026): 360 × 506 puntos, y la banda a 139 de alto aunque el PNG sea de 123 (Wallet la
  agranda y recorta los lados). Las usan `CaraDelPase` y `PaseVista`. La letra es la San
  Francisco donde existe; en Windows y Android, Inter (`FUENTE_PASE`, `app/fuentePase.js`): Apple
  no deja servir la suya. /p y la página de la tienda no cargan Inter a propósito.
- **«Diseña tu tarjeta» se contesta de un toque** (`home/tarjeta`, 09-11-2026): elegir pasa solo
  al siguiente paso; con botón, solo el color (se desliza) y el nombre (se escribe). El orden es
  `SECCIONES`. El premio sale del icono (`ICONOS`), no se elige.
- **La tarjeta del probador se pinta al doble y la cámara la encoge** (`RESOLUCION`, el `zoom` de
  `.prob-tarjeta`): un `transform` agranda lo ya pintado y se veía borroso. Y la sombra es UNA,
  fuera de las capas del fundido: con una por capa, al quitar la vieja saltaba de golpe.
- **Quien termina deja un email, un teléfono o los dos, sin verificar** (con uno basta;
  `leerContactos`, `POST /api/interesados`, tabla `interesados`, cada uno cifrado en su columna)
  y sale en `/admin` → Interesados con la tarjeta que diseñó. Antes de llevarlo a `main`, crear
  la tabla (`schema.sql`).
- **Guardada, el probador se cierra** (10-11-2026, lo pidió Víctor): el panel entero (pestañas,
  flecha de atrás, pasos) pasa a «Tarjeta guardada» y la tarjeta ya no lleva a ningún paso. Con
  «Hecho» dentro del último paso se volvía atrás y se mandaba otra vez, una fila por vuelta.

## La cuenta de la web, los `?ref=` y los correos con píxel (01-12-2026)

Ver [`src/lib/analitica.js`](src/lib/analitica.js). Lo pidió Víctor: saber qué pasa en la web,
de dónde llega la gente y si abren los correos que mandamos.

- **Nuestra, sin nada de fuera**: `/api/web` guarda vistas, toques y metas (`alta`, `interesado`)
  en la tabla `web`. Solo en /home, la demo y /alta (`app/Analitica.js`), nunca en las páginas de
  una tienda ni del personal. Sin cookies ni IP: el visitante es una huella que cambia cada día.
  Se borra a los `MESES_WEB` (pasada diaria). Lo ve el admin en `/admin` → Web.
- **Nuestros dispositivos no cuentan**: `localStorage` `fiddle:yo` (lo pone entrar en /admin, o
  `?yo=1`; `?yo=0` lo quita) y el servidor ignora lo que llega con sesión de admin.
- **`?ref=` (o `utm_source`)** se queda en la pestaña (sessionStorage) y, `DIAS_REF` (30) días, en
  el dispositivo (localStorage `fiddle:ref-recordado`, solo el ref y su plazo; gana el último
  enlace; 10-12-2026, lo dice /privacidad). Se quita de la barra; va en cada evento, en
  `negocio.alta.ref` y en `interesados.ref`. `/` pasa la query a /home. **Lo que `normalizarAlta`
  deja fuera se pierde al primer guardado de la tienda**: un campo nuevo de `alta` va ahí.
  Un enlace por canal y por reel (`ig-bio`, `ig-reel-<tema>`…): un `ref` para todo no dice qué funciona.
  Los enlaces se arman en Web → «Enlace para saber de dónde llegan».
- **Correos con píxel** (`/admin` → Correos, tabla `correos`, `/api/abierto/<id>`): para los que
  mandamos a mano desde Gmail. Una apertura es una pista: el Mail del iPhone baja las imágenes
  solo y abrirlo desde «Enviados» también cuenta. Los correos de la lista de espera (a clientes
  de una tienda) van SIN píxel a propósito.
- **SEO y asistentes**: `app/robots.js` (fuera de producción, `Disallow: /`), `app/sitemap.js`,
  `/llms.txt` y el JSON-LD de /home salen de `app/home/seo.js`, con los precios de `datos.js`.
  Lo que diga ahí tiene que ser lo que la app hace hoy, y sin clientes con nombre. Las
  **Preguntas** de /home (`PREGUNTAS`) van también en la FAQPage y en llms.txt; la **guía**
  (`/home/guia`) es la página para «tarjeta de fidelización para cafeterías».
- **La web pública vive en www.fiddle.es** (`urlWeb()`, `esRutaWeb` en `lib/url.js`): en producción,
  el middleware manda ahí /home, /alta, /privacidad, llms.txt, robots y sitemap desde cualquier otra
  dirección. NO es `appUrl()`, que va dentro de los pases: la caja, /p, /w y las tiendas no se mueven.
  **El QR y el NFC del mostrador sí van a www.fiddle.es** (10-12-2026, lo pidió Víctor; `urlTap` en
  `lib/url.js`), salvo las tiendas que ya lo tienen impreso o grabado con la de antes (`TAP_EN_APP`:
  La Delicantería). Las dos direcciones sirven la misma app; un enlace del mostrador nuevo pasa por `urlTap`.
- **La demo, paso a paso** (tipo `paso`, `Experiencia.js`) y los botones con `data-clic` («Portada:
  demo»): cambiar el texto de un botón no parte sus cuentas. Un botón nuevo importante lleva el suyo.
- **El enlace de un correo** (`/api/ir/<id>`) cuenta clics y lleva SIEMPRE a /home?ref=correo: el
  destino no sale de la URL (nada de redirigir a donde diga el enlace).

## El uso del panel (/admin/<slug> → Uso, 10-12-2026)

Lo pidió Víctor con Forn Almenar recién dada de alta sola: ver si una tienda nueva entra, qué
mira y dónde se atasca. Ver [`src/lib/uso.js`](src/lib/uso.js).

- **`UsoPanel` (en el layout de `[negocio]`) solo con la sesión de dueño o caja de ESA tienda**:
  manda cada pantalla, cada toque en algo con `data-uso` y cuándo se esconde la pestaña a
  `/api/uso`, que saca la tienda y el rol de la SESIÓN (nunca del cuerpo) y contesta 204 a todo.
  La sesión del admin y los dispositivos `fiddle:yo` no cuentan. Tabla `uso`, se borra a los
  `MESES_USO` (pasada diaria); lo dice /privacidad. Antes de llevarlo a `main`, crear la tabla.
- **Nunca el texto de la pantalla**: en el panel hay nombres y notas de clientes. Solo la ruta
  (sin slug ni seriales, `rutaDeUso`) y etiquetas escritas en el código: `data-uso="…"` o
  `apuntarUso("…")`. `Bloque` (su botón y su interruptor, con el título) y `Solapas` ya lo llevan.
  Un botón importante nuevo lleva su `data-uso`; nunca con un nombre o un texto del cliente dentro.

## El tablero de tareas (/admin → Tareas)

Un Trello de Víctor y Diego (16-11-2026, `lib/tareas.js`, `admin/Tareas.js`). Es de la
plataforma: no llega a ninguna tienda.

- **Una fila por tarea en la tabla `tareas`**, no un JSON en `plataforma`: si los dos mueven a
  la vez, cada uno toca SU fila. Las etiquetas (nombre y color, `#rrggbb`) sí van en
  `plataforma` (`etiquetas_tareas`; las de partida hasta que se toquen). Antes de llevarlo a
  `main`, crear la tabla (`schema.sql`).
- **Va a la par con `Tareas/` del vault** (`lib/sincronia.js`, `scripts/sincronizar-tareas.mjs`,
  `npm run tareas`). Columnas y responsables son los mismos (`estado` pendiente / en curso /
  esperando / hecha; `responsable` Víctor, Diego o Ambos) y la etiqueta va en la nota como
  `etiqueta:` con su nombre. La pareja se reconoce por `tablero: <id>` en la nota y la columna
  `vault = { archivo, base }` en la fila: `base` es cómo quedó cada campo en la última vuelta,
  y con eso gana el lado que cambió (los dos: el último, y lo dice). **Borrar en el tablero
  borra la nota** (01-12-2026, lo pidió Víctor: el vault se llenaba de tareas viejas): la fila
  queda de lápida (`borrada`, fuera de la pantalla) y la siguiente `npm run tareas` borra la
  nota y luego la fila; queda en el historial de git del vault. Una fila que falta SIN lápida
  solo deja la nota `descartada` (borrar pide lápida: así una base equivocada no vacía el
  vault). `descartada` en el vault la saca del tablero; una tarea nueva en cualquiera de los
  dos entra en el otro. Fecha límite, prioridad, tienda y
  «Por decidir» son solo del vault. El script lee la base de `.env.local` y, sin `--aplicar`,
  no toca nada.
- El orden es `orden`: la hora al crearla y la mitad entre las vecinas al soltarla
  (`ordenEntre`). «Hecho» va por `terminada`, la última arriba.
- Se arrastra con el ratón; en el móvil la columna se cambia desde la propia tarea (arrastrar
  al tacto no es fiable). **Lo que mueve el otro aparece solo** (16-11-2026, lo pidió Víctor):
  con el tablero a la vista, `useEnVivo` pregunta cada 5 s por `GET /api/admin/tareas?huella=1`
  (`huellaDeTareas`: tres consultas de una fila) y solo si cambió pide el tablero entero.
- Quitar una etiqueta no toca las tareas: salen sin etiqueta.
- **Es una pantalla APARTE: `/admin/tareas`** (16-11-2026, lo pidió Víctor), a pantalla completa y sin la cabecera del admin, con un «‹ fiddle» para volver. Sus piezas y estilos (`tk-…`) los comparte con el CRM en `app/admin/tablero.js`, y **desde el 13-12-2026 llevan el vidrio de la app** (lo pidió Víctor): la página pone `<EstiloModerno />` y los paneles beben de sus variables (`--c-panel`, `--vidrio-filo`…). Iconos propios (`TRAZOS`), no `app/Icono.js`. En `/admin`, «Tareas» es un enlace.
- **La tarjeta es su color**: la etiqueta la rellena entera (`tintaSobre` elige letra blanca u oscura); lo terminado va en blanco con su punto. Listas que se desplazan por dentro, tarea nueva escrita en su lista, y al arrastrar queda el hueco donde caería. Terminar, archivar y borrar salen al pasar el ratón; con el dedo, dentro de la tarea.
- **Lo que mete Claude va abajo, en montones** (`esDeClaude`, `repartir`): las que entran del vault llegan sin `autor` y se apilan por etiqueta en «De Claude». Un montón se abre y cada tarea tiene ahí «Al tablero» (`adoptar` en el PATCH: el autor lo pone la sesión), archivar y borrar. Lo creado en el tablero lleva siempre autor.
- **Nada pregunta «¿seguro?»** (01-12-2026, lo pidió Víctor): borrar, archivar, terminar y subir
  se hacen al momento y el aviso de abajo lleva «Deshacer» (o la tecla Z; `borrada: false` en el
  PATCH). El aviso se pinta dentro de la ventana abierta: fuera, `showModal` lo deja inerte.
  Editar una tarea guarda al cerrar.
- **Repasar, como fichas** (`Repaso` en `admin/Tareas.js`): las de Claude (botón del muelle, del
  montón o la R) y las del tablero sin tocar en `DIAS_PARA_REPASAR` (`paraRepasar`, botón de la
  barra), de una en una: izquierda borrar, arriba se queda / sigue, derecha al tablero / hecha.
  Se arrastra, o tres botones, o las flechas; «Atrás» deshace (`adoptar: false` devuelve una a
  Claude). Teclas del tablero: N, /, R, Z.
- **Archivar no borra** (`archivada`, una fecha): la quita de la vista sin tocar el vault; se devuelve o se borra desde el archivo. Archivar y borrar salen al pasar el ratón; con el dedo, dentro de la tarea. Antes de llevarlo a `main`, añadir las columnas `archivada` y `borrada` (`schema.sql`).

## El CRM (/admin/crm, 13-12-2026)

Las cafeterías con las que hablamos y en qué punto está cada una. Ver [`src/lib/cartera.js`](src/lib/cartera.js)
y [`src/lib/sincroniaCartera.js`](src/lib/sincroniaCartera.js). Sustituye a la pantalla que comparaba las
tiendas de fiddle, que sigue dentro como la vista «En fiddle» (`admin/crm/EnLaApp.js`, `/api/admin/crm`).

- **Es para MIRAR; lo apunta sobre todo Claude** (lo pidió Víctor): junta el vault, nuestras
  conversaciones y el grupo de WhatsApp, lo escribe en el vault y sincroniza. A mano solo se crea una
  cafetería, se mueve de etapa, se pone el próximo paso y se apunta algo que pasó. No añadir más a mano.
- **Una cuenta = una cafetería**, sea tienda en fiddle (`negocio`, su slug) o no. Tablas `cartera` y
  `cartera_actividad` (lo que pasó: visitas, llamadas, WhatsApp, notas y cada cambio de etapa, que
  apunta el servidor). Las cuentas no se borran: «No sigue» o «No volvemos».
- **No todas importan**: `prioridad` alta (estrella), media o baja («No volvemos»: visitamos muchas a
  las que no vamos a volver). Las de baja y las cerradas no salen salvo con «Todas», ni se enfrían.
- **Las etapas son los `estado` del vault con el mismo nombre** (`ETAPAS`). «Quiere pagar» es de ahora
  y puede quitarse pronto: se borra su entrada y las que estén en ella pasan a «Probando» (`RETIRADAS`).
- **Hoy**: se pasó la fecha, hoy, esta semana, se enfrían (días sin nada según la etapa, `dias`), sin
  próximo paso, y las tiendas dadas de alta solas que aún no están (un botón las mete en «Probando»).
- **A la par con `Tiendas/`** (`npm run cartera`), como las tareas: `crm: <id>` en la nota y
  `vault = { archivo, base }` en la fila. Van y vienen los `CAMPOS` (etapa ↔ `estado`, quién ↔
  `responsable`, próximo paso ↔ `proxima_accion`, tienda ↔ `slug`…). Solo del vault (aquí se leen): el
  `## Resumen`, las personas de `Personas/` y las citas de `Citas/`. El historial de aquí va a la nota
  en `## Historial` (`- AAAA-MM-DD · Tipo · Quién: texto ^crm-<id>`); una línea sin `^crm-` que
  escribe Claude entra aquí y se marca. `personas` va cifrado (lleva teléfonos).
- Mismas piezas y mismo vidrio que el tablero de tareas (`app/admin/tablero.js`). En dev, cafeterías
  inventadas (`carteraDePrueba` en `datosDePrueba.js`), nunca las del vault.

## Pantallas en el móvil

- **Los contenedores de página van a `min(Npx, 100%)`, nunca a `vw`**: `96vw` más el margen
  de `pagina` ya se sale. Y `pagina` lleva `gridTemplateColumns: "minmax(0, 1fr)"`: sin
  eso, una tabla ancha hace crecer la rejilla y se desborda TODA la página, no la tabla.
- Tablas anchas dentro de `overflowX: "auto"`. Filas de botones con `flexWrap`.
- **Un botón que espera al servidor lleva `aria-busy`** (31-10-2026): gira a la izquierda del
  texto y no se ve apagado (la regla está en `app/layout.js`). Lo pidió Víctor tras entrar con mala
  cobertura: «Entrando…» en gris y quieto parecía la página rota. Si varios botones comparten un
  `ocupado`, gira solo el que se tocó (`ocupado` dice qué espera, no solo que algo espera). Si
  el botón lleva a otra página, sigue girando hasta que llega: no se apaga tras el `router.push`.
- **Recorrido de bienvenida** (`app/Recorrido.js`): cada paso señala un elemento con
  `data-recorrido="<ancla>"`. Mover o quitar ese atributo no rompe nada visible: el paso
  se salta en silencio. Al tocar manager o caja, mirar que las anclas siguen.
- **Dominios externos**: la CSP (`next.config.mjs`) solo abre OpenStreetMap (teselas y
  Nominatim, para el mapa del manager). Otro servicio = otra línea ahí, o no carga.

## Datos y permisos

- Las tiendas **viven en la base**, se crean y se borran desde `/admin`.
  `negocios.js` solo aporta semillas y plantillas.
- **La tienda es La Delicantería**: es la única semilla. En producción aún quedan
  Nube, Fade, Forno y "Project 68" en la base (pendiente de borrar desde `/admin`).
  Nube, Fade y Forno existen solo para los tests (`tests/tiendasDePrueba.js`, cargado por `setupFiles` de
  vitest; un test con `vi.resetModules()` lo vuelve a importar). No devolverlas a
  `negocios.js`.
- **En producción solo trabajamos con La Delicantería** (desde el 02-10-2026). Las de
  antes (`fade`, `forno`, `nube`, `project-68`) están **archivadas, no borradas**: no
  salen en ningún sitio ni dejan entrar, pero sus datos siguen por si hacen falta. No
  desarchivarlas ni borrarlas para siempre sin hablarlo entre los dos. Ni el
  directorio (`/api/negocios`) ni el reloj de avisos las ven: `listNegocios()` y
  `getNegocio()` esconden lo archivado salvo que se pida (`incluirArchivados`, solo
  en `/admin`). Se ven en `/admin` → Archivadas.
- Tres roles: `caja`, `manager`, `admin`. El admin (victor/diego) entra en todo.
- **El serial es la llave de la tarjeta** (va en su QR, no cambia): con él se usa en el
  mostrador, se baja el `.pkpass` con su `auth_token` y se activan sus avisos. Nunca
  enseñar a un cliente el serial de otro. Lo aceptado y lo pendiente de seguridad, en
  [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#seguridad): en una revisión, lo aceptado no
  es un hallazgo.
- El store tiene **dos backends** tras la misma API: Supabase o ficheros locales
  (`.data/`, sin variables de entorno). Todo cambio en `store.js` vale para los dos.
- **Supabase da como mucho 1000 filas por petición, y sin error**, aunque se pida
  `.limit(5000)` (26-10-2026: el Resumen perdía los días más viejos).
  Una lectura que pueda pasar de mil va por `porPaginas` en `store.js`, con un orden
  que desempate por una clave única. Los ficheros no tienen tope: ahí no se nota.
- **Nombre y nota del cliente van cifrados** (`lib/cifrado.js`, ver
  [docs/PRIVACIDAD.md](docs/PRIVACIDAD.md)). Se cifran al guardar y se descifran
  en `normalizarCliente`: leer y escribir `clientes` siempre por esas funciones
  del store. Un dato personal nuevo se añade a `PERSONALES`. No se puede buscar
  por ellos en SQL: se filtra en JS. **En producción, sin `CIFRADO_CLAVE` no se
  guardan**: `cifrar` lanza en vez de escribir en claro.
- **Al personal, `negocioDelPersonal()`** (`lib/tarjeta.js`): la tienda sin el brief ni
  los comentarios del admin. Al cliente, `negocioDeTarjeta()`. El negocio entero, solo
  en `/api/admin/*`.
- **El service worker no guarda las pantallas del personal** (`DEL_PERSONAL` en
  `public/sw.js`): llevan nombres y notas en el HTML. Si cambia lo que guarda, subir
  `CACHE` para que se borre lo de antes.
- **La copia de la base vive en el repo PRIVADO `Victrozz/fiddle-copias`**, nunca aquí
  ([docs/COPIAS.md](docs/COPIAS.md)): este repo es público y sus artefactos y logs de Actions
  los ve cualquiera. Cada noche, comprobada, cifrada con age y guardada `DIAS_COPIAS` (30,
  escrito a mano también allí); alargar el plazo es cambiar `/privacidad`.
- **`supabase/schema.sql` primero, código después.** Si una columna nueva se
  despliega antes de existir en la base, producción devuelve 500.

## Antes de dar algo por terminado

Mirarlo. Para el dibujo, rasterizar el SVG con sharp y abrir el PNG; para las
pantallas, levantar el preview y navegar (con User-Agent de Android para la
tarjeta: lo que se ofrece depende del teléfono). Los tests no ven si una taza
parece una taza.
