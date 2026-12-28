# Los tipos de tarjeta y la tarjeta a pantalla completa

Desde el 22-12-2026 una tienda puede llevar, en vez de la cartilla de puntos, uno de estos nueve tipos.
Una tienda, un tipo.

| Tipo | Clave | En una línea | De partida | Diseños |
| --- | --- | --- | --- | --- |
| Puntos por euro | `puntos` | Cada euro suma y el cliente elige el premio | 10 por euro; café a 250, café y bollo a 500, desayuno a 1.000; 50 de bienvenida | Cumbre, Órbita, Cartel |
| Cashback | `cashback` | Una parte de cada compra vuelve para la siguiente | 5 %, 1 € de bienvenida, se usa desde 1 € | Moneda, Marea, Recibo |
| Saldo | `saldo` | Recargan y pagan con la tarjeta | Recargas de 10, 20 y 50 €; 10 % de regalo desde 20 €; tope 100 € | Metal, Aurora, Billete |
| Niveles | `niveles` | Más visitas, mejor trato | Plata a las 12 visitas, Oro a las 50, un año | Gema, Lingote, Emblema |
| Tarjeta regalo | `regalo` | Se compra en la caja y la gasta otra persona | 10, 20, 30 y 50 €; no caduca | Lazo, Fiesta, Carta |
| Bono | `bono` | Pagan diez y los van gastando | 10 cafés por 15,30 €; no caduca | Ticket, Bombones, Troquel |
| Socio | `socio` | Una cuota al mes y algo cada día | Un café al día por 25 € al mes, sin cobro automático | Credencial, Neón, Esfera |
| Racha | `racha` | Una visita por semana, varias seguidas: premio | 4 semanas, con una perdonada | Fuego, Cadena, Bloques |
| Colección | `coleccion` | Prueba cada cosa de la carta | 8 cosas y una merienda | Pasaporte, Vitrina, Álbum |

Dos diseños más, Tinta y Ondas, valen para casi todos.

## Cómo está hecho

```
lib/tipos/contrato.js   qué es un tipo (leer su cabecera) y las cuentas de dinero y fechas
lib/tipos/<tipo>.js     uno por tipo: su config, su estado, lo que hace la caja, sus textos
lib/tipos/motor.js      lo único que ve el resto del código
lib/poster/lienzo.js    con qué dibuja un diseño (letras, luces, marcas, curvas)
lib/poster/disenos/     uno por diseño
lib/poster/render.js    de SVG a PNG, con el fondo guardado en memoria
lib/poster/simular.js   cómo queda en el iPhone, para mirarlo sin móvil
```

Un tipo devuelve una `vista` (la cifra, el progreso, las piezas…) y un diseño dibuja una vista. Por eso
son piezas sueltas: cualquier diseño que tenga lo que necesita vale para cualquier tipo.

**Añadir un tipo**: su fichero y su línea al final de `indice.js`. Sale solo en la caja, los dos pases, la
tarjeta web, el editor del dueño, el CRM, los avisos, la galería y los tests.

**Añadir un diseño**: su fichero, su línea en `disenos/index.js` y mirarlo:

```powershell
node scripts/ver-poster.mjs --diseno gema
node scripts/ver-poster.mjs --tipo saldo --banda
```

## La cartilla de siempre, a pantalla completa

Desde el 23-12-2026 (lo pidió Víctor) también puede ir a pantalla completa. No es un tipo de `lib/tipos`: su caja,
su CRM y sus avisos siguen con el código de siempre, y `lib/poster/clasicas.js` solo cuenta cómo va con la
misma `vista` que dan los demás. El cupón se queda como estaba.

Los diseños suyos son cinco (los eligió Víctor el 26-12-2026 de once) y valen para una, dos o tres cartillas:

| Diseño | Qué es | Qué hace con el icono |
| --- | --- | --- |
| Lacre | Lacre sobre papel | Estampado en cada lacre |
| Vidrio | Algo de cristal que se llena | Su silueta en cristal; los finos y los subidos, blancos en un frasco |
| Vaquero | Parches cosidos en un bolsillo | Bordado en cada parche |
| Horno | Algo redondo que se corta en porciones | Pizza, galleta, donut, roscón y hogaza tienen su dibujo; los demás, en cacao sobre una tarta |
| Pop | Troquelado, de colores | Un botón por punto |

- **Se elige entre clásica y especial** (26-12-2026) en la demo de la web, en los primeros pasos y en Editar tarjeta →
  Estilo. En una especial solo se toca cuál es y de qué color (uno de la tienda o los que trae): con todos los ajustes
  de siempre delante, el editor era un lío. Los premios, los iconos y el logo son los mismos y van donde siempre.
- **La que no está, a medida**: el último hueco de cada galería abre WhatsApp, y la web lo cuenta en «Si te la
  imaginas, la dibujamos» (`home/Escaparate.js`), con las más raras a propósito. **Va incluida en Pro**, una por
  tienda (28-12-2026); con otro plan se da precio.
- **Solo si la tienda lo elige** (`negocio.poster.diseno`). Sin él, el pase de siempre, sin póster ni nada
  distinto: hay un test. En producción no se ofrecen hasta poner `ESPECIALES=1` en Vercel y volver a desplegar: va
  aparte de `TIPOS_NUEVOS` porque aquí no hay dinero de por medio, solo es cómo se ve.
- Con una sola cartilla valen además los diseños de los tipos nuevos. Con dos o tres, no: solo saben contar una
  cosa y callarían las otras (la vista va sin `titular` ni `piezas`).
- **Suena lo mismo que en la tarjeta de siempre**: los mismos campos, con su clave y su `changeMessage`,
  colocados en los huecos del póster.
- En iOS 26 y anteriores, la banda sale del diseño y el nombre de la tienda va dentro del logo: como texto
  (`logoText`) es del pase entero, y en iOS 27 Wallet lo escribía encima del dibujado (visto el 26-12-2026).
- La tarjeta web, la página de la tienda, la de Google (su imagen grande), los imprimibles y los primeros pasos
  llevan el mismo dibujo: preguntan `aPantallaCompleta(negocio)`.
- Lacre se ha visto en un iPhone con iOS 27 (26-12-2026) y de ahí salen las medidas del QR y los campos. **Falta**
  ver ahí los otros cuatro, el nombre ya sin repetir y la de respaldo en uno con iOS 26.

```powershell
node scripts/ver-poster.mjs --tipo sellos3 --diseno horno
```

## Las de pádel

Desde el 28-12-2026, cinco diseños pensados para un club (`sector: "padel"`), con la pala y la pelota dibujadas en
`lib/poster/padel.js`. Un punto por partido y, al final, el premio con su dibujo (una jarra, una hamburguesa…).

| Diseño | Qué es | Cartillas |
| --- | --- | --- |
| Pista | La pista desde arriba, una pelota por partido | 1 a 3 |
| Caña | La cerveza sube y la pelota flota en la espuma | 1 |
| Carbono | La pala de cerca: cada partido remata un agujero en oro | 1 |
| Estudio | La foto de catálogo: una pala lacada con el puño de cuero | 1 |
| Sombra | La sombra de la pala en la pista, con el sol por sus agujeros | 1 |

- **No se ofrecen a los demás dueños**: salen en /admin → Tarjetas, en su balda, y en la tienda que ya lleva uno.
  Otro sector = su `sector` en el diseño, su tienda inventada en `DE_SECTOR` y su balda (`galeria.js`).
- **Pista son dos versiones de UNA tarjeta**: partidos, o partidos y cervezas. En la ficha de /admin → Tarjetas se cambia con
  «Qué cuenta» (`VERSIONES` en `galeria.js`); en una tienda, poniéndole una segunda cartilla.
- **Un material de verdad y mucho aire** (28-12-2026): Víctor quitó cuatro (Pala, Marcador, Globo y Dobles) porque no
  parecían caros. La pala se dibuja con sus proporciones y con luz (`relieve`, `carbono`), nunca como una pegatina.

```powershell
node scripts/ver-poster.mjs --diseno estudio --tipo sellos --marca jarra --premio "caña gratis"
```

## Dónde vive el dinero

- `clientes.programa` es `{ "<tipo>": estado }` y `programa_v` su revisión: cambiar el tipo de una tienda no
  borra lo del otro, y dos cajas a la vez no cobran dos veces.
- `movimientos` es el libro: cada recarga, pago, bono vendido o cuota, con lo que cambió el saldo y lo que
  entró en la caja. Se escribe en la misma operación que el estado (`mover_programa` en `schema.sql`). Una línea
  no se borra ni se cambia nunca: deshacer apunta una `anulacion`. Si el cliente borra su tarjeta, el
  movimiento se queda sin serial.
- Una tarjeta con algo pagado sin gastar no se borra por vieja (`debeAlgo`).
- **Fiddle no toca el dinero**: se cobra en la caja de la tienda, y el saldo solo vale allí.

## Probarlos

En la web de dev, `/muestras`: una tienda inventada por tipo, todos los diseños con sus colores y el botón de
Apple Wallet. Ver [ENTORNOS.md](ENTORNOS.md). En producción esa página no existe.

## Verlos todos: /admin → Tarjetas

Todas las tarjetas en baldas, con tiendas inventadas: la de siempre y cada diseño a pantalla completa por tipo.
Arriba se teclea el nombre de una tienda (y su icono y su color) y todas se ponen a su nombre: sirve para enseñarlas
en una visita. Un diseño nuevo en `disenos/` sale solo en su balda. En producción solo lo ve el admin; que una
tienda pueda elegirlos sigue detrás de `TIPOS_NUEVOS`.

## Antes de abrirlo a una tienda de verdad

1. **Probar los pases en un iPhone con iOS 27**: que suene al cambiar, y que un pase ya instalado se actualice.
2. **Preguntar a un abogado y a la gestoría** lo del dinero por adelantado (saldo, tarjeta regalo, bono y
   socio): qué se declara y cuándo, si puede caducar y cómo se devuelve.
3. **Actualizar `/privacidad`** con el libro de movimientos y subir `VERSION_AVISO` (docs/RGPD.md).
4. **El PIN frena, no blinda**: son cuatro cifras que salen en la información del pase, y el pase se puede
   bajar con el código del QR. Para importes grandes, que lo haga el dueño.
5. Poner `TIPOS_NUEVOS=1` en Vercel y volver a desplegar.
