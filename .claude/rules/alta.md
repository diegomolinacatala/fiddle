---
paths:
  - "src/lib/alta.js"
  - "src/app/alta/**"
  - "src/app/api/alta/**"
  - "src/lib/avisoDeAlta.js"
  - "src/lib/prefijos.js"
---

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
