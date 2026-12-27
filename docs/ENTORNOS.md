# Dos entornos: `dev` para probar, `main` para los clientes

Desde octubre de 2026 hay clientes de verdad. Se trabaja igual que antes (subir y verlo
en una web al minuto), pero en `dev`. `main` solo recibe lo que ya se ha visto en `dev`.

| | `dev` | `main` |
|---|---|---|
| Web | <https://fiddle-dev.vercel.app> (dominio asignado a la rama `dev`) | <https://fiddle-zeta.vercel.app> |
| Datos | **inventados**, sin base de datos (`lib/datosDePrueba.js`) | Supabase, clientes reales |
| Se despliega | en cada `git push` a `dev` | al aceptar el PR `dev → main` |
| Variables en Vercel | *Preview*, solo rama `dev` | *Production* |

## El día a día

```bash
git switch dev
git pull
# ...cambios...
npm test
git commit -am "feat: lo que sea"
git push            # al minuto está en la web de dev
```

Cuando está bien probado en `dev`, a producción con un PR:

```bash
npm test
npm run build
gh pr create --base main --head dev --title "Lo que sube a producción"
```

- **Nunca `git push` a `main`.** Todo entra por PR desde `dev`.
- **Columna nueva = `supabase/schema.sql` en producción ANTES de aceptar el PR** (si no,
  producción da 500). Dev no lo nota: no tiene base.
- Ramas largas (`feat/...`) siguen valiendo: salen de `dev` y vuelven a `dev`.

## Cómo funciona dev sin base de datos

Sin `SUPABASE_URL`, el store guarda en ficheros (`DATA_DIR`). En Vercel eso es `/tmp`, y
con `DATOS_DE_PRUEBA=1` lo que falta arranca con La Delicantería inventada: unos 30
clientes de las últimas tres semanas, con un sello fuera de horario, una corrección y siete
sellos de golpe, y otros 30 de hace uno o dos meses (unos siguen, otros se enfrían, alguno
vuelve) para que Clientes → Resumen enseñe el puente de activos y la curva de vuelta.

- **Lo que se toca en dev no dura**: vive mientras la función de Vercel siga despierta.
  Tras un rato sin uso o un despliegue nuevo, vuelve a los datos de partida. Sirve para
  mirar pantallas y tocar; no para probar que algo se guarda de un día para otro.
- Dos personas a la vez pueden ver datos distintos si Vercel abre dos funciones.
- `DATOS_DE_PRUEBA` no hace nada en producción (`VERCEL_ENV=production`).
- **El PIN de toda la plantilla inventada es `1234`**, con un hash fijo en la semilla: un
  PIN elegido en dev vive en el `/tmp` de UNA función y la siguiente petición puede caer en
  otra que no lo tiene (la cookie lleva la huella del hash), y la caja lo pedía sin parar.
  Para ver el «elige tu PIN», quitárselo a alguien desde Plantilla → Equipo; el que elija vive
  en una sola función, así que puede volver a pedirlo al rato (en producción no pasa).
- **Las invitaciones de dev no sirven**: el enlace vive en el `/tmp` de UNA función y la
  siguiente petición (la del dueño al abrirlo) puede caer en otra. La ficha del admin lo avisa
  (`fiable: false` en `GET /api/admin/invitacion`, `enlacesFiables` en `lib/invitaciones.js`):
  un enlace para un dueño de verdad se crea desde producción.
- En local, lo mismo con `preview_start como-dev` (`.claude/launch.json`).

## Las muestras: `/muestras`

Delante va la cartilla de siempre (una y tres en un pase, `lib/clasicasDePrueba.js`); detrás, los tipos nuevos.

Para probar en un iPhone los tipos de tarjeta (`lib/tipos`) y los diseños a pantalla completa
(`lib/poster`). Abrir <https://fiddle-dev.vercel.app/muestras>, elegir un tipo y añadir a la
Cartera los diseños que se quieran. En producción da 404: solo existe con `DATOS_DE_PRUEBA=1`.

- Hay **una tienda inventada por tipo**, `muestra-<tipo>`, en Pro (`lib/tiposDePrueba.js`), con sus
  clientes, su caja de los últimos dos meses y su libro de dinero, que cuadra. Un tipo nuevo sale
  solo, sin tocar ese fichero.
- **Los seriales son fijos**, `00000000-0000-4000-8000-` y doce cifras: (posición del tipo + 1) ×
  1000 + k. Con k de 1 a 9, un cliente por estado; de 11 a 40, uno por diseño; desde 41, clientes
  con historia. Cambiar el ORDEN de los tipos cambia los seriales: un pase ya instalado pasaría a
  ser de otra tienda.
- **Dos diseños de la misma tienda no se juntan en el iPhone** aunque la regla sea una tarjeta por
  iPhone y tienda: cada una nace registrada en un teléfono de mentira, y nunca se fusiona una que
  sigue en otro teléfono.
- **Para entrar en sus tiendas** (caja, panel, clientes), la cuenta de admin, que abre todas. En
  local sin `AUTH_SECRET`, el usuario es la contraseña: `muestra-<tipo>` el dueño y
  `muestra-<tipo>-caja` la caja. Para entrar en dev como una de ellas, su variable de siempre
  (`CLAVE_MUESTRA_<TIPO>_MANAGER` o `_CAJA`).
- Lo que se toca no dura, como todo en dev: al rato la tarjeta vuelve a lo de partida.
- Los enlaces para un informe o un QR: `enlacesDeMuestras(catalogoDeDisenos)`.

## La demo de Play Padel: `/playpadel`

Para la visita al club de pádel de Castellón (`lib/demoPadel.js`, 27-12-2026). Dos cartillas, partidos y
bebidas, y unos 50 jugadores inventados con dos meses de caja: tardes llenas y mañanas flojas, para que
Clientes → Resumen lo diga solo. Premios y promo son propuestas nuestras, no del club.

- La tarjeta de la visita, a un partido del premio: `/p/00000000-0000-4000-8000-000000095001`. La recién
  sacada, con sus 2 puntos de regalo: la misma acabada en `95002`.
- En local, `playpadel` el dueño y `playpadel-caja` la caja (la contraseña es el usuario). En la web de
  dev, con la cuenta de admin.
- `CONFIG_PADEL` es lo que habría que ponerle si se monta de verdad en `/admin`. Pasada la visita, el
  fichero y su línea en `datosDePrueba.js` se pueden quitar; la pala y la pelota se quedan.

## Lo que NUNCA se le da a dev

- **`SUPABASE_URL` / `SUPABASE_SERVICE_KEY`**: con ellas, dev escribe en los clientes
  reales.
- **El `AUTH_SECRET` de producción**: con el mismo, una sesión de dev valdría allí.
- **Google Wallet**: la clase de una tienda es `issuer + slug`: dev reescribiría la de La
  Delicantería y cambiaría la tarjeta de todos sus clientes de Android.
- **El reloj** (`pg_cron`) solo llama a producción.

**Apple, con su propio Pass Type ID** (desde el 24-12-2026): dev firma todas sus tarjetas
con `pass.com.fiddle.pruebas`, para que en el Wallet no se apilen con las de verdad. Son
cuatro variables solo de la rama `dev`, que mandan sobre las de *Preview*:
`APPLE_PASS_TYPE_ID`, `APPLE_PASS_CERT` y las dos con `_DELICANTERIA` (la de la tienda va
por delante de la general). Si otra tienda estrena ID propio en *Preview*, dev necesita
también su par. El Team ID, la clave y el WWDR sí se comparten: el certificado se pidió con
el mismo CSR. Caduca el 23-01-2028 y se renueva con
`node scripts/apple-setup.mjs env --tienda pruebas --cer certs/pruebas.cer` (sin `--tienda`
machaca `certs/apple.env`, el de producción).

Con la protección de Vercel puesta en las previews, el iPhone no llega al web service de
dev y esos pases no se actualizan.

## Variables de dev (Vercel → *Preview*, rama `dev`)

`DATOS_DE_PRUEBA=1`, `DATA_DIR=/tmp/fiddle`, `AUTH_SECRET` (uno propio de dev), `APP_URL`
(la web de dev) y las contraseñas: `CLAVE_DELICANTERIA_MANAGER`, `CLAVE_DELICANTERIA_CAJA`,
`CLAVE_ADMIN_VICTOR`, `CLAVE_ADMIN_DIEGO` (las que se pongan; ninguna es la de producción;
las de la tienda y la de Diego las puso Diego el 11-10-2026). `CIFRADO_CLAVE` y lo de
Apple que se comparte ya estaban en *Preview*; el Pass Type ID de pruebas, arriba.

Como dev no tiene base, **esas variables son la única contraseña que vale**: si falta una,
ese usuario no entra («Usuario o contraseña incorrectos»). Para verlas o cambiarlas: panel
de Vercel → `fiddle` → Settings → Environment Variables, filtro *Preview*, rama `dev`; o
`vercel env ls` y `vercel env add CLAVE_X preview dev` (pide el valor en pantalla). Una
variable nueva no vale hasta el siguiente despliegue (`vercel`).

## Vercel Hobby y el repo privado

Con el repo privado, Vercel Hobby solo despliega commits de quien es dueño de la cuenta
(Victor, con su GitHub conectado en *Account Settings → Authentication*). Los commits de
Diego, y los merges de PR que haga él desde GitHub, **no se despliegan**, ni en dev ni en
producción: el check de GitHub sale «Vercel: failure, Deployment was blocked» y el
«Redeploy» del panel pide pasar a Pro. Hasta pasar a Pro, los merges a `main` los hace
Victor.

**La salida mientras tanto: la CLI de Vercel**, que sube la carpeta tal cual y no mira el
autor del commit. Una vez por ordenador, con la cuenta `victrozz` (no la personal de cada
uno: el proyecto vive en `victrozzs-projects` y en Hobby no se puede añadir a nadie):

```bash
npm install -g vercel
vercel login
vercel whoami     # tiene que decir victrozz
```

Y luego, desde la carpeta del repo con la rama que se quiere desplegar:

```bash
vercel            # despliegue de Preview; desde `dev` se queda con fiddle-dev.vercel.app
vercel --prod     # producción (fiddle-zeta.vercel.app)
```

La primera vez pregunta a qué proyecto enlazar (`fiddle`) y si traer las variables a
`.env.local`: **no** (traería secretos a local). El `.vercelignore` del repo hace que solo
suba el código (sin certificados, `.env`, worktrees ni material de marca). Comprobar que
el despliegue cogió el dominio con `vercel inspect <url>` (apartado *Aliases*). Hecho así
en dev el 11-10-2026.

## Proteger `main` en GitHub (lo hace el dueño del repo)

*Settings → Rules → New ruleset* para `main`: pedir PR para entrar y no dejar forzar.
