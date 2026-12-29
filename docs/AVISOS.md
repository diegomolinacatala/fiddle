# Avisos automáticos

**Desde el 18-12-2026, Avisos → Automáticos son metas** ([`src/lib/metasAvisos.js`](../src/lib/metasAvisos.js)):
lo que el dueño quiere conseguir, cada una dicha en una frase y con UN interruptor.

| Meta | A quién |
|---|---|
| Que recojan sus premios | tiene un premio esperando y lleva 3 días sin venir |
| Que completen la cartilla | le falta un punto y ya tarda lo que suele en volver (al menos 2 días) |
| Que vuelvan una segunda vez | vino una vez y en una semana no ha vuelto |
| Recuperar a quien deja de venir | ha venido 2 veces o más y lleva más de 2,5 veces lo que suele tardar, nunca antes de 3 semanas ni pasados 4 meses |
| Que te dejen una reseña en Google | ha venido 3 veces o más y la última fue hace entre 2 horas y 14 días. **Una vez en la vida**, 20 al día como mucho. Necesita el enlace de sus reseñas ([RESENAS-Y-AMIGOS.md](RESENAS-Y-AMIGOS.md)) |

Lo demás lo pone fiddle y no se ofrece en la pantalla:

- **Cuándo**: a cada cliente, una hora antes de la hora a la que suele venir
  ([`src/lib/horaDeAviso.js`](../src/lib/horaDeAviso.js)). Su hora es la mediana de sus
  visitas (con 3 o más). Sin costumbre propia, la de los clientes de su mismo estado del
  CRM (si hay al menos 5 con hora). Sin eso, un rato tranquilo de la tienda (la hora con
  menos gente de entre las que tienen movimiento: a quien aún no tiene costumbre se le
  invita cuando hay sitio, no a la hora punta). Sin historial, a las 11. Siempre con la
  tienda abierta: antes de abrir, al abrir; después del cierre, ese día no.
- **Qué día**: si alguien viene siempre los mismos días de la semana, uno de esos días
  (`diasHabituales`). Solo si los números lo sostienen: 6 visitas o más, sus días (los que
  repite) se llevan al menos el 80 % de las visitas, dejan fuera al menos dos días que la
  tienda abre, y que cayeran ahí por azar (binomial) es menos de un 1 %. Si no, cualquier
  día que abra.
- **Cuánto**: una vez por ausencia (hasta que vuelve a pasar por caja), la pausa de una
  semana entre avisos (compartida con lo de a mano) y como mucho uno al día.
- **Orden**: si alguien encaja en dos, le llega la de arriba de la tabla.
- **Qué dice**: nuestro texto. El dueño puede cambiarlo (el lápiz) y volver al nuestro.

Por dentro, una meta es una regla más (`reglasDeMetas`) con `horaPropia`: va por el mismo
motor, deja su envío en `campanas` con `grupo = "auto:meta-<clave>"` y pasa por los
mismos topes. Se guarda en `negocios.config.metasAvisos` (`{clave: {activa, texto}}`).
Todas apagadas de partida.

**Una tienda que ya avisaba sigue igual** (`metasDeConfig`): mientras no haya guardado sus
metas, cada regla de partida encendida (`premio-pendiente`, `a-un-paso`, `segunda-visita`,
`te-echamos-de-menos`, con el interruptor de las reglas encendido) cuenta como su meta
encendida, con su texto, y no sale además como regla. La primera vez que se guarda algo de
Avisos, las metas quedan guardadas así y esas reglas, apagadas. Cambia lo que fiddle pone
(la hora de cada cliente; «a un paso» solo a quien ya tarda; «te echamos de menos» con la
regla de Recuperar), no qué tiene encendido.

**Las reglas a medida** (lo de antes: Automáticas y Programadas) siguen, escondidas tras el
enlace «Reglas a medida» al pie de Automáticos, para el dueño que quiera algo muy concreto.
Llevan su propio interruptor (`avisosActivos`) y salen después de las metas. Lo que sigue
en este documento («Cómo decide», «Añadir un tipo de aviso», «Programados») es de ellas.

**Lo que deja usar todo esto es el plan** (`conAvisosAutomaticos`, función
`avisosAvanzados`). Hasta el 18-12-2026 también hacía falta que el admin lo encendiera
por tienda; ya no. **Enviar** (ahora, o «Enviar a las…» hoy hasta el último cierre o
mañana por la mañana) va aparte, con las promociones y los grupos de su plan
([`src/lib/envios.js`](../src/lib/envios.js), [`src/lib/campanas.js`](../src/lib/campanas.js)).

**Todo empieza apagado.** Una meta sale solo con su interruptor, horario y la tienda
abierta. Una regla a medida, con el interruptor de las reglas (`avisosActivos`), la regla
encendida (`activa`) y horario. Una tienda que nunca entra no manda nada: avisar a sus
clientes es algo que elige, no algo que le llega con un despliegue. «Enviar ahora» de una
regla a medida funciona sin `avisosActivos`, porque lo pide el manager.

Código: [`src/lib/automatizaciones.js`](../src/lib/automatizaciones.js) (las reglas,
funciones puras), [`src/lib/horario.js`](../src/lib/horario.js) (cuándo abre la
tienda) y [`src/lib/motorAvisos.js`](../src/lib/motorAvisos.js) (el motor que manda).

---

## Encender el reloj (una vez, lo hace fiddle)

**Ya está encendido en producción** (Supabase, `pg_cron`). Esto queda por si hay que
volver a montarlo (otra base, otro proyecto).

Los avisos los manda `/api/cron/avisos`, y alguien tiene que llamarlo cada 15
minutos. Hasta que no esté, la pantalla de Avisos lo dice en rojo y no sale nada
automático (el botón **Enviar ahora** de cada aviso sí funciona).

1. **Vercel → Settings → Environment Variables**: `CRON_SECRET` = una cadena larga
   y aleatoria (`openssl rand -hex 32`). Redesplegar. Sin ella el endpoint no hace
   nada (responde 503): cualquiera podría forzar envíos.
2. **El reloj**, una de las dos:

### Opción A — Supabase (gratis, vale con el plan Hobby de Vercel)

Supabase → **Database → Extensions**: activar `pg_cron` y `pg_net`. Después, en el
**SQL Editor** (cambiando el secreto y, si hace falta, la URL):

```sql
select cron.schedule(
  'avisos-automaticos',
  '*/15 * * * *',
  $$ select net.http_get(
       url := 'https://www.fiddle.es/api/cron/avisos',
       headers := jsonb_build_object('Authorization', 'Bearer PON-AQUI-EL-CRON_SECRET'),
       timeout_milliseconds := 30000
     ); $$
);
```

(Los 30 segundos son para la primera llamada tras un rato parado: por defecto
`pg_net` solo espera 5 y la daría por fallida aunque la web termine bien.)

- ¿Está pasando? `select * from cron.job_run_details order by start_time desc limit 5;`
  y la respuesta de la web: `select status_code, content from net._http_response order by created desc limit 5;`
- Quitarlo: `select cron.unschedule('avisos-automaticos');`
- De regalo, la base deja de dormirse a los 7 días sin uso (el reloj la toca cada 15 minutos).

### Opción B — Vercel Pro

Añadir a `vercel.json`:

```json
"crons": [{ "path": "/api/cron/avisos", "schedule": "*/15 * * * *" }]
```

Vercel manda solo la cabecera `Authorization: Bearer <CRON_SECRET>`.
**En el plan Hobby NO**: un cron de más de una vez al día hace fallar el despliegue.

### Comprobarlo

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://www.fiddle.es/api/cron/avisos
```

Devuelve qué mandó cada tienda. En **Avisos → Automáticos** pasa a verde:
*"Funcionando… último repaso hace N min"*.

---

## Cómo decide

Cada 15 minutos, por tienda, el motor (las metas van primero, cada cliente a su hora;
lo de abajo es de las reglas a medida):

1. **Quita los mensajes de un solo día que ya pasaron** (reglas con *"Quitarlo de la
   tarjeta al cerrar"*, como la promo de la racha): al cerrar, fuera. Solo a quien
   sigue teniendo ese texto: si luego le llegó otro, no se toca.
2. **Manda las reglas a las que les toca**, en el orden de la lista. Una tienda **sin
   horario no manda nada solo** (el botón *Enviar ahora* sí funciona). Una regla toca:
   - un día que la tienda abre (`horario`: días de la semana y días cerrados),
   - si es uno de sus días (ninguno marcado = los que abre),
   - desde su hora (o desde que abre, si a esa hora aún no había abierto o estaba en
     el descanso de mediodía) y durante 2 horas, siempre con la tienda abierta. Si el
     reloj pasa tarde de más, ese día no sale.
3. **Pone al día el "● Abierto hasta las 14:00" del pase** (dibujado en lo alto de la
   banda) si ha cambiado (al abrir, al cerrar, a medianoche): lo apunta y empuja en
   silencio los iPhone de la tienda.

A cada cliente que encaja, **solo si**:

- tiene la tarjeta en un teléfono ahora (Wallet, avisos de Android o Google Wallet);
- no se le ha dicho **esa** regla desde su última visita (o, en la racha, desde que
  empezó la racha): una vez por ausencia, no cada día;
- no le llegó **ningún** aviso (automático o a mano) en los últimos `pausaAvisos`
  días (una semana de partida; se cambia en la pantalla, que avisa por debajo de 3);
- no ha llegado a su máximo del día (`limiteAvisosDia`, de partida 1; 2 o 3 se pueden
  elegir, con aviso de que cansa);
- no le ha llegado ya otra regla en esta misma pasada (en el pase cabe un mensaje).

El envío es el de una campaña: el texto (con sus variables rellenas) se escribe en
`clientes.mensaje`, se avisa por todos los canales y queda una fila en `campanas`
con `grupo = "auto:<id de la regla>"`. Esa fila es la memoria: de ahí sale "ya se
lo dijimos", la pausa y el *"¿volvieron?"* de la pestaña Enviados. Por eso el motor
es idempotente y no hacen falta tablas nuevas.

Cuando el cliente vuelve, la caja **ve el mensaje** que trae en la tarjeta (*"En su
tarjeta pone…"*), y al sumar la visita se quita del pase, como siempre.

## Dónde vive cada cosa

| Qué | Dónde |
|---|---|
| Las metas de una tienda | `negocios.config.metasAvisos` (`{clave: {activa, texto}}`) |
| Las reglas a medida | `negocios.config.automatizaciones` (lista) |
| La pausa entre avisos | `negocios.config.pausaAvisos` (días) |
| El horario | `negocios.config.horario` = `{ zona, semana[7], cerrados[] }`; cada día, null o uno o dos tramos `{abre, cierra}` (horario partido) |
| Lo último que el reloj empujó al pase | `negocios.config.estadoPase` ("Abierto hasta las 14:00") |
| Lo enviado | tabla `campanas`, `grupo = "auto:<id>"` |
| El latido del reloj | tabla `intentos`, `clave = "reloj:avisos"` |

Una tienda que nunca ha tocado sus reglas a medida usa las de su semilla (La Delicantería,
en [`negocios.js`](../src/lib/negocios.js)) o, si no tiene, ninguna (desde el 18-12-2026:
lo de partida son las metas). En cuanto el manager guarda algo, manda lo guardado.

## Añadir un tipo de aviso nuevo

Una entrada en `DISPAROS` (`automatizaciones.js`): `label`, `icon`, `descripcion`,
`valor` (el número que el manager cambia, con su `min`/`max`/`def`/`unidad`, o un
grupo), `frase(valor)`, `incluye(contexto, valor)` y un texto de partida
(`sugerencia`). Sale solo en el selector de la pantalla y en el motor. Con `unaVez` no se repite nunca
(mira todos los envíos, no solo el último año); con `alDia`, como mucho esos cada día; con
`sinComparar`, ni aparta a nadie ni cuenta en «¿cuántos volvieron?». Si necesita un
dato del cliente que el contexto no tiene, se añade en `contextoDe()`.

Cualquier grupo del CRM ya sirve sin tocar nada: el disparo **"Está en un grupo de
clientes"** usa `GRUPOS` de `lib/crm.js`.

Variables del texto. El manager no ve llaves sueltas: ve botones con nombre ("Su
premio · cookie gratis") y el texto ya relleno debajo (`TextoAviso.js`). Dos tipos:

- **Datos** (`VARIABLES`): `{premio}`, `{faltan}` ("1 cookie", "2 cafés"), `{dias}`,
  `{racha}`, `{visitas}`, `{nombre}` (si falta, se quita con su coma) y `{tienda}`.
- **Frases** (`FRASES`): una frase entera que solo ven los que encajan; al resto no
  les sale nada. `{si_cerca}` ("Te falta 1 cookie para tu cookie gratis."),
  `{si_premio}`, `{si_ausente}` y `{si_habitual}`. Así un mismo aviso a todos le
  dice algo más a quien está a un sello, sin otro aviso.

Una variable nueva = una entrada en `VARIABLES` (o `FRASES`, con su `frase(x)`) y,
si hace falta, su dato en `contextoDe()`. Lleva `nombre`: es lo que ve el manager.

## Programados: lo escaso, de partida

Uno nuevo sale **un día** (el próximo que abre). "Cada semana" es **un** día de la
semana; para más hay que elegir "Varios días", y la pantalla avisa según cuántos
(`frecuenciaSemanal`): dos ya es mucho, tres o más casi a diario, todos los que abre
es un aviso **diario**. La idea de "lo más tranquilo" de Clientes propone el día más
flojo, no todos.

## Los de La Delicantería

Vienen apagados, como todos: son la propuesta para enseñársela. Salen de lo que se sabe de ella por internet (septiembre de 2026): café bistró en
Av. dels Tarongers 1, junto al campus; estudiantes y gente que teletrabaja; abre
**L–J 7:30–18:30 · V 7:30–16:30 · S 8:30–13:00**, domingo cerrado. **Hay que
confirmarlo con ellos** (horario y festivos se cambian en **Tienda → Horario**).

| Aviso | A quién | Cuándo |
|---|---|---|
| Premio a la racha | 4 días seguidos (días que abre) | al día siguiente, 8:00 (sábado, al abrir); se quita al cerrar |
| Premio sin recoger | cartilla completa o premio guardado, 3 días sin venir | 10:00 |
| A un paso del premio | a 1 sello, en cualquiera de las dos cartillas | 16:00, de lunes a jueves (merienda) |
| Te echamos de menos | 21 días sin venir | 12:00 |
| Segunda visita | vino una vez, 7 días sin volver | 9:00, de lunes a viernes |
| Tarjeta sin estrenar | la tiene hace 3 días y nunca la usó | 11:00, de lunes a viernes |

**La racha promete una cookie gratis.** Es la única que da algo que no está ya en su
tarjeta: confirmad con la tienda el regalo (o cambiad el texto) antes de encenderla.

## Objetivos y seguimiento

Antes de desplegar, aplicar en Supabase el bloque de `schema.sql` que añade `campanas.objetivo`, `campanas.hasta`, `clientes.ultima_reserva_promo` y la función `reservar_promociones` con sus permisos. Las filas antiguas y los automáticos sin objetivo usan 14 días. Los envíos programados calculan el final al salir. El plazo no cambia la caducidad del mensaje.

El envío manual, el programado y las reglas reservan las tarjetas antes de avisar. Solo se envía a las que devuelve la base. Si la reserva falla se detiene el envío. Si falla después, se respeta la pausa porque el aviso pudo llegar. La promoción general puede seguir viéndose al actualizar la tarjeta. En la demo con ficheros, la cola solo coordina peticiones del mismo proceso.

Cada visita se asocia al último envío anterior a esa tarjeta, dentro de plazo. La cifra cuenta tarjetas únicas del grupo destinatario, sin confirmar lecturas ni demostrar causalidad.
