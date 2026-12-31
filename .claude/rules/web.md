---
paths:
  - "src/app/home/**"
  - "src/lib/analitica.js"
  - "src/lib/analiticaCliente.js"
  - "src/app/Analitica.js"
  - "src/app/api/web/**"
  - "src/app/api/abierto/**"
  - "src/app/api/ir/**"
  - "src/app/api/interesados/**"
  - "src/app/robots.js"
  - "src/app/sitemap.js"
  - "src/app/llms.txt"
---

## La web (/home)

Lo que se le da a una cafetería que aún no es cliente: qué es, cómo va, precios y
contacto (`app/home/`). Estática: no lee la base ni la sesión.

- **Precios, teléfono y correo viven en `app/home/datos.js`** y en ningún otro sitio
  (13-10-2026). Desde el 24-11-2026, tres planes: **Gratis** (0 €, para siempre, hasta 50
  tarjetas en uso y con todo; su botón lleva a `/alta`), **Básico** (29 €/mes o 290 € al año:
  2 meses gratis; sin límite, promociones y estadísticas) y **Pro** (49 €/mes o 490 € al año: 2 meses gratis;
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
- **Se empieza por lo que regala, y el nombre va al final** (19-12-2026, lo pidió Víctor: con las
  nueve plantillas delante parecía que solo se elegía eso). Cuatro pasos: **premio** (uno o dos,
  y su icono de los 16; con dos, dos veces), **color** (se desliza), **cómo se llena** (las cuatro
  de `formasDe`: se llena, casillas, aro y barra, cada una con SU banda de verdad,
  `stripDelPase`) y el **nombre**, que se puede saltar. Ni plantillas, ni fondo y números (van
  los de `INICIAL`), ni puntos de regalo: no se ofrecen; `limpiar` sigue leyendo lo guardado
  antes con ellos. Las `PALETAS` son colores con fuerza (19-12-2026, lo pidió Víctor:
  nada de pasteles ni de un punto dentro de la muestra) y se parte del verde. `PALETAS` e `ICONOS` los usan también
  los primeros pasos, el alta y el editor del dueño: lo que se añada sale en los tres.
- **«¿Cómo la quieres?»** (26-12-2026): donde se ofrecen las especiales (`lib/poster/especiales.js`), el tercer paso
  lleva dos pestañas, Especiales (delante) y Clásicas, y el último hueco pide una a medida. Van con el color, el icono
  y el nombre ya elegidos. `e.diseno` manda sobre `e.modo`, que se queda para cuando se vuelve. La cara la pinta
  `CaraDeDemo` en todas partes (escena, precios, alta, Interesados): nunca `CaraDelPase` a pelo con lo de la demo.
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
- **Los `/*/avisos`, `/*/caja`… de robots.txt son el panel de cada tienda, pero tapan cualquier página que acabe igual**
  (`/home/ayuda/avisos` estuvo sin indexar por eso, 31-12-2026). Gana la regla más larga: una carpeta nueva de la web
  con esos nombres se abre en `allow`. Y una página que pone su `openGraph` lleva `images: [IMAGEN_COMPARTIR]`: Next no
  mezcla la del layout y el enlace sale sin imagen en WhatsApp. Las dos cosas, en `tests/robots.test.js`.
- **SEO y asistentes**: `app/robots.js` (fuera de producción, `Disallow: /`), `app/sitemap.js`,
  `/llms.txt` y el JSON-LD de /home salen de `app/home/seo.js`, con los precios de `datos.js`.
  Lo que diga ahí tiene que ser lo que la app hace hoy, y sin clientes con nombre. Las
  **Preguntas** de /home (`PREGUNTAS`) van también en la FAQPage y en llms.txt; la **guía**
  (`/home/guia`) es la página para «tarjeta de fidelización para cafeterías».
- **«Te la diseñamos y te la montamos en tu tienda»** (31-12-2026, lo pidió Víctor: los asistentes no sabían ni de las
  especiales ni de que vamos en persona, y no lo ofrece nadie más). Su página es `/home/tarjeta-fidelizacion-a-medida`
  (`DISENO` en `paginas.js`), con las tres clases de tarjeta; lo resumen los tres pasos de `Escaparate.js`, una pregunta y
  `/llms.txt`. Solo existe donde `especialesActivos()`: desde otra página se enlaza con `conDiseno(texto)`. Dos límites que
  se dicen SIEMPRE: se va a la tienda **en Valencia y en los planes de pago** (en otra ciudad, por WhatsApp: Básico y Pro se
  contratan desde cualquier sitio) y el dibujo a medida va en Pro. De los tipos con dinero, nada hasta `TIPOS_NUEVOS`.
- **Bing, por IndexNow** (19-12-2026): ChatGPT busca sobre todo con Bing y Bing no tenía fiddle.es.
  Tras un despliegue a producción que cambie la web, `npm run indexnow` (`scripts/indexnow.mjs`) le
  avisa de todo el sitemap. La llave es `public/<32 hex>.txt` (pública a propósito, la deja pasar
  `PUBLICAS` en `lib/acceso.js`). Lo de Bing Webmaster (sitemap, qué tiene indexado) va en su panel.
- **Los precios se enlazan desde el texto, no solo desde el pie** (30-12-2026: el modo IA de Google decía que
  Fiddle no tiene página de precios). `/home/precios` es la oficial: la enlazan la portada, la guía, las de
  ciudad y negocio, las comparativas y la descripción de la demo dice lo que cuesta; `/precios` lleva a ella.
  Una página nueva de la web que hable de precios enlaza ahí.
- **La web pública vive en www.fiddle.es** (`urlWeb()`, `esRutaWeb` en `lib/url.js`): en producción,
  el middleware manda ahí /home, /alta, /privacidad, llms.txt, robots y sitemap desde cualquier otra
  dirección. NO es `appUrl()`, que va dentro de los pases: la caja, /p, /w y las tiendas no se mueven.
  **El QR y el NFC del mostrador sí van a www.fiddle.es** (10-12-2026, lo pidió Víctor; `urlTap` en
  `lib/url.js`), salvo las tiendas que ya lo tienen impreso o grabado con la de antes (`TAP_EN_APP`:
  La Delicantería). Las dos direcciones sirven la misma app; un enlace del mostrador nuevo pasa por `urlTap`.
- **La demo, paso a paso** (tipo `paso`, `Experiencia.js`) y los botones con `data-clic` («Portada:
  demo»): cambiar el texto de un botón no parte sus cuentas. Un botón nuevo importante lleva el suyo.
- **/admin → Web dice conclusiones, no listas** (20-12-2026, lo pidió Víctor): todo sale de VISITAS
  (persona y día, `visitasDe`) con su canal (`canalDe`: el ref, o la web con nombre, o «Sin saber»),
  si probó la demo, abrió el alta y acabó en alta o contacto. Arriba las cuatro cifras del camino con
  el periodo anterior (si los datos lo cubren), luego «Lo que dicen los números» (`lecturasWeb`:
  reglas fijas, cada frase con su cifra y un mínimo de datos), qué canal convierte, la demo y el alta
  paso a paso; páginas, toques y países, plegados. **El embudo de la demo cuenta solo la versión de
  ahora** (los nombres de `PASOS`, que pasa la ruta): las versiones de antes repetían números de paso
  («3. Puntos») y mezcladas pasaban del 100 %. Cambiar los pasos de la demo reinicia su embudo solo.
- **El enlace de un correo** (`/api/ir/<id>`) cuenta clics y lleva SIEMPRE a /home?ref=correo: el
  destino no sale de la URL (nada de redirigir a donde diga el enlace).
