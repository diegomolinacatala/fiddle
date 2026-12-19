# El pase de póster de iOS 27 (`posterGeneric`)

Lo que Apple no publica, medido en un iPhone con iOS 27 el 18-12-2026 con el laboratorio de
la rama `lab/poster-ios27` (`src/app/prueba-poster-fiddle/lab.js`, `?lab`). Ni el laboratorio
ni las tarjetas por niveles van a producción: viven en esa rama, nunca en `dev`.

## Qué es

- Estilo nuevo `posterGeneric`: una imagen (`artwork.png`) ocupa toda la cara y Wallet pone
  los campos encima. Solo iOS 27.
- **El pase puede llevar a la vez `posterGeneric` y el estilo de siempre** (`storeCard` con su
  banda, `generic`…). iOS 27 elige el póster; iOS 26 o anterior no conoce la clave y usa el otro.
  No hace falta caer a `generic`: nuestra tarjeta de siempre vale de respaldo.
- **Una tarjeta `storeCard` ya instalada pasa a póster** si le llega la misma (Pass Type ID +
  serial) con `posterGeneric` añadido: probado abriendo a mano la nueva sobre la instalada. Por
  el web service (en silencio, como se ponen al día de verdad) queda por probar en producción con
  una tienda de prueba: la web de dev está tras el acceso de Vercel y el iPhone no llega a ella.
- Hasta dos `featuredActions` debajo (ver docs/TARJETA-DUENO.md): Apple pone icono y texto.

## Dónde pone Wallet cada cosa

Coordenadas en puntos del arte, dibujado a 358×448 pt (1074×1344 px a @3x):

| Zona | Qué hay |
|---|---|
| x < 20 y x > 338 | **No se ve.** La tarjeta es más estrecha que el arte: Wallet lo escala a toda la altura y recorta ~20 pt por lado |
| y 0–45, derecha | El campo de cabecera (etiqueta y valor) |
| y 0–340 | El arte tal cual, sin oscurecer ni desenfocar |
| y 340–448 | **Un panel esmerilado**: una copia borrosa del arte. Lo que se dibuje ahí se ve como mancha de color |
| y ≈ 370–400, en el panel | Los `primaryFields`: 1 a la izquierda, 2 a izquierda y derecha, 4 en columnas con la etiqueta cortada («Primari…»). Más de 2 no caben |
| y ≈ 430, en el panel | El primer `footerFields`. **El segundo no sale** aunque Apple diga que admite dos |
| x 109–248, y 211–350 | El QR de Apple (`barcodes`), unos 139 pt, centrado y montado sobre el panel |

- **La letra de los campos es monoespaciada y Wallet cambia las etiquetas**: «DESCUENTO FIJO»
  sale «Descuento Fijo». No se eligen mayúsculas en el póster.
- **El `logo` no sale en el póster** (sí en la `storeCard` de respaldo). El laboratorio lleva
  ahora también `primaryLogo` para ver si es el logo del póster: pendiente de mirarlo.
- Sin `barcodes` no sale QR de Apple ni ocupa nada: el arte se ve entero.

## Qué se puede dibujar en el arte

Lo que se ve es **x 20–338, y 0–340**. Ahí va lo que dibujamos nosotros (título, progreso, QR
propio) y lo que no deba cambiar. Debajo de 340, solo fondo.

- **Nada que deba avisar va dibujado.** Los avisos salen de un CAMPO que cambia con
  `changeMessage`, igual que en la `storeCard`; el arte se actualiza en silencio. Lo que suene
  («¡Subiste a Oro!», «Te falta 1 punto») tiene que ser también un campo.
- **Lo dibujado no lo lee VoiceOver ni sale en el Apple Watch** (el Watch no enseña el arte).
- **Un QR dibujado en el arte** (en la esquina, como en `?lab=foto`) funciona en el iPhone, pero
  sin `barcodes` el Watch y la tarjeta de respaldo de iOS 26 se quedan sin QR. `barcodes` es del
  pase entero, no de cada estilo: o QR de Apple en los dos, o en ninguno.
- El arte de la prueba de niveles salió de una captura ampliada al doble; para algo de verdad,
  ilustración generada a 1074×1344 o más, sin letras, logos ni QR, con el motivo dentro de la zona
  visible y un medallón vacío donde dibujemos el progreso.

## Pendiente de probar

- Si `primaryLogo` es el logo del póster.
- Que pase a póster una tarjeta instalada por el web service, y que avisen sus campos
  (`changeMessage`), también los del reverso.
- Cómo se ve la `storeCard` de respaldo en un iPhone con iOS 26.
- El tamaño del `.pkpass`: con el arte en PNG a tres escalas pesa unos 2,8 MB.
