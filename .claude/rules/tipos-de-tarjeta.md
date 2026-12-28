---
paths:
  - "src/lib/tipos/**"
  - "src/lib/poster/**"
  - "src/app/api/poster/**"
  - "src/app/CaraPoster.js"
  - "src/app/muestras/**"
  - "src/app/w/*/CajaPrograma.js"
  - "src/app/*/manager/EditorPrograma.js"
  - "src/app/admin/Tarjetas.js"
  - "src/app/admin/tarjetasDeSiempre.js"
  - "scripts/ver-poster.mjs"
---

## Los tipos de tarjeta nuevos y la tarjeta a pantalla completa (22-12-2026)

Ver [docs/TIPOS-DE-TARJETA.md](docs/TIPOS-DE-TARJETA.md). Además de la cartilla (`sellos`) y el cupón
(`descuento`), nueve tipos: puntos por euro, cashback, saldo, niveles, tarjeta regalo, bono, socio,
racha y colección. Los pidió Víctor, modulares y con varios diseños cada uno.

- **Un tipo = un fichero en `lib/tipos/`** con el contrato de `contrato.js` y su línea en `indice.js`.
  La caja, los pases, el editor, el CRM y los avisos preguntan al motor (`motor.js`); nunca
  `if (tipo === "saldo")` fuera de su fichero. `tests/tipos-motor.test.js` prueba cualquiera.
  Quien solo pregunta qué tipo es (`conPrograma`, `esTipo`, `contexto`) importa de `cual.js`: el motor arrastra
  el código de los nueve (32 KB comprimidos) hasta el móvil de una tienda de puntos. Sus claves van a mano, con test.
- **Un diseño = un fichero en `lib/poster/disenos/`** y su línea en `disenos/index.js`. Dibuja una `vista`, no un tipo:
  por eso uno vale para varios. Fondo (se guarda) y frente (de cada cliente) aparte. No hay `<text>`.
  Mirarlo siempre: `node scripts/ver-poster.mjs --diseno <id>` lo pinta como en el iPhone.
- **Todo es puro**: sin reloj, azar ni red. El dinero, en céntimos enteros. El estado va en
  `clientes.programa` con su revisión (`programa_v`), y se guarda con `guardarPrograma`, que escribe
  a la vez la línea del libro (`movimientos`). **El libro no se borra ni se corrige**: se anula con otra línea.
- **En la caja NO se pinta antes de que conteste el servidor** (al revés que con los puntos): aquí hay
  dinero. Cada toque lleva su `idem`, y un reintento usa el mismo.
- **La cartilla de siempre** entra por `lib/poster/clasicas.js` (no por el motor) y solo con un diseño elegido; el
  cupón, no. Lo que pinte una tarjeta entera pregunta `aPantallaCompleta(negocio)`, no `conPrograma`. Un diseño
  suyo vale para una, dos y tres cartillas y con cualquier icono, también uno subido por la tienda.
- **Nada que cuente algo va debajo del QR** (x 111-247, y 201-350 del arte): lo tapa entero. Los diseños acaban
  en y 196. Las medidas, en `lib/poster/medidas.js`, sacadas de una captura de un iPhone (26-12-2026): el código
  de 3 letras va DENTRO de la caja blanca y la hace crecer hacia arriba.
- **A pantalla completa el pase no lleva `logoText`**: el nombre ya va dibujado y Wallet lo escribía encima. En la
  tarjeta de respaldo (iOS 26) lo lleva el logo (`logoConNombre`, `lib/apple/imagenes.js`).
- **Los dueños eligen entre clásica y especial** (`lib/poster/especiales.js`, la lista que va al navegador; un test la
  compara con los diseños de `tipos: ["sellos"]`): un diseño nuevo para la cartilla va en los dos sitios. Los de otros
  tipos no se ofrecen a una cartilla aunque le valgan. Con la tarjeta de color entero, las paletas «marca» salen de
  ESE color (`paletaDeMarca`). La demo los pide a `/api/poster/demo` (pública, a la CDN: todo por `limpiar`).
- **/admin → Tarjetas es el escaparate** (26-12-2026, lo pidió Víctor): todos los diseños en baldas, también en
  producción, donde es el único sitio que los enseña. No hay lista que mantener: `lib/poster/galeria.js` pone cada
  diseño en la balda de su `tipos[0]` y `tarjetasDeSiempre.js` una por modo de la banda. No lee tiendas de la base.
  Las ideas del hueco libre son tareas del tablero con «Tarjeta nueva · <balda>:» delante.
- **`lib/poster` es solo de servidor**: arrastra 600 KB de letras dibujadas. Al navegador van las
  imágenes de `/api/poster` y la lista de `catalogoDeDisenos`.
- **Dibujar cuesta de 0,1 a 1,5 s de CPU: que no se dibuje dos veces** (28-12-2026, el portátil de Diego iba a tirones).
  El fondo se guarda y lo demás se pinta encima DENTRO del mismo SVG (`artePlano`, `sobreBase` en `render.js`), que da
  los mismos píxeles; componer dos imágenes, no. Vale con escalas de píxeles enteros. Lo fija `tests/poster-rapido.test.js`:
  si un cambio de velocidad mueve un píxel, está mal. Lo del cliente o del nombre va en `frente` o por `k.cabecera`,
  nunca en el resto del `fondo`.
- **La galería del admin pide cada carta en dos imágenes**: el arte sin nombre y la cabecera (`c=1`). Teclear otra tienda
  solo pide cabeceras. Las grandes van a la caché de datos de Vercel (`webpPorPartes`), que solo se usa en rutas del
  admin: en una pública, cualquiera la llenaría. Con `dynamic = "force-dynamic"`, Next se la salta.
- **Las vistas previas de lo GUARDADO salen de la CDN** (`PaseVista guardada`, `rutaDeVista`); solo un borrador va por
  `/api/poster/previa`, y por `manager/previas.js`, que no pide dos veces lo mismo.
- **Nada de `backdrop-filter` en algo que se repite**: el navegador lo recalcula en cada fotograma. El panel esmerilado de
  `CaraPoster` se pinta una vez en un lienzo. Y muchas cosas giradas en una página que se desliza, con `will-change: transform`.
- **En producción no se ofrecen** hasta poner `TIPOS_NUEVOS=1` en Vercel (`disponibles.js`); las especiales, `ESPECIALES=1`. Antes: cerrar
  lo legal del dinero por adelantado y lo que dice `/privacidad` (docs, «Antes de abrirlo»).
- **El orden de `indice.js` fija los seriales de las muestras** (`tiposDePrueba.js`): un tipo nuevo, al final.
- El pase lleva `posterGeneric` (iOS 27) y `storeCard` de respaldo. passkit-generator tira el pase
  ENTERO en silencio con algunos errores: lo comprueba `tests/pase-tipos.test.js`.
