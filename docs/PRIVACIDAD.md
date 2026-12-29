# Privacidad y cifrado de datos

Qué datos personales guarda fiddle, cuáles van cifrados y por qué, y lo que queda
fuera del código para trabajar con una tienda real.

## Qué datos hay

| Dato | Dónde | Cómo se guarda | Por qué así |
|---|---|---|---|
| Nombre del cliente (lo escribe él al sacar la tarjeta) | `clientes.nombre` | **Cifrado** | Identifica a una persona. No sale en ningún pase (Apple ni Google) ni en la tarjeta web |
| Nota de la tienda ("el del perro") | `clientes.nota` | **Cifrado** | Texto libre: la pantalla pide no apuntar salud ni alergias (art. 9) |
| Si quiere promos y qué aviso vio | `clientes.promos_no`, `clientes.aviso_version` | En claro | El registro del soft opt-in (docs/RGPD.md, 2.3) |
| Constancia de borrados y auditoría | `borrados`, `auditoria` | En claro | Sin datos personales: tienda, quién, cuándo, cuántos |
| Texto de un aviso con `{nombre}` | `clientes.mensaje`, `campanas.texto`, `eventos.mensaje` | **En claro** (pendiente, abajo) | Se guarda ya relleno, con el nombre de pila dentro |
| Sellos, visitas, fechas, historial | `clientes`, `eventos` | En claro, ligado al `serial` (un uuid) | El CRM agrupa y ordena por ellos en SQL. Sin nombre no dicen de quién son |
| Quién invitó a quién | `amigos` | En claro, dos `serial` | Para dar los puntos a los dos. A ninguno se le dice quién es el otro; al borrar una tarjeta, su serial sale de la fila ([RESENAS-Y-AMIGOS.md](RESENAS-Y-AMIGOS.md)) |
| Tokens de avisos (Apple, web, Google) | `dispositivos`, `registros` | En claro | Hacen falta tal cual para mandar el aviso y no identifican a nadie |
| Token del pase de Apple | `clientes.auth_token` | En claro | Apple lo manda en cada consulta y hay que compararlo |
| IP de quien abusa (login, tap...) | `intentos.clave` | **Huella HMAC** con `AUTH_SECRET`, nunca la IP; se borra al día | Para contar "la misma IP" basta con la huella. Sin `AUTH_SECRET` (solo demo) la huella se podría revertir |

No se guarda email, teléfono, dirección ni nada de pagos.

**Pendiente: el nombre en los avisos.** Un aviso automático o programado con `{nombre}`
se guarda ya relleno, y `PERSONALES` solo cifra `nombre` y `nota`: el nombre de pila
queda en claro en `clientes.mensaje` (lo que enseña el pase), en `campanas.texto` (el
motor agrupa por texto: con `{nombre}`, una campaña por nombre) y en `eventos.mensaje`.
Arreglo posible: guardar en `campanas` y `eventos` el texto sin rellenar y cifrar
`clientes.mensaje` fila a fila (el cifrado va atado al serial). Hasta entonces, borrar a
un cliente también tiene que limpiar esas dos tablas.

## Qué protege cada capa

- **Supabase** cifra el disco y las copias de seguridad (AES-256), y la conexión
  va por TLS. RLS está activado sin políticas: la clave pública no lee nada. Solo
  el servidor, con la `service_role`, que vive en Vercel.
- **La app** cifra nombre y nota con AES-256-GCM antes de guardarlos
  ([`src/lib/cifrado.js`](../src/lib/cifrado.js)). Quien vea la base (el editor
  SQL, una exportación, una copia filtrada) ve `v1:...`. Cada valor va atado a su
  cliente y su columna: copiarlo a otra fila no sirve.
- **Lo que NO cubre:** quien tenga las variables de Vercel tiene la base y la
  clave a la vez. Por eso importa el acceso a Vercel (abajo).

Consecuencia en el código: por nombre o nota no se puede buscar en SQL, se filtra
en JS después de leer. Todo pasa por el store (`normalizarCliente`).

## Ponerlo en marcha (una vez)

1. `npm run clave-cifrado` genera `certs/cifrado.env` (ignorado por git). Nunca
   sobrescribe: si ya existe, esa es la clave.
2. Vercel → Settings → Environment Variables: `CIFRADO_CLAVE` con ese valor,
   en Production, marcada *Sensitive*.
3. Redesplegar.
4. Panel del admin, *Estado de la integración* → **Datos de clientes cifrados**.
   Si quedan datos de antes en claro, el admin ve **Cifrar ahora**. Una vez basta.
5. **Guardar una copia de la clave fuera del ordenador** (gestor de contraseñas
   compartido). Perderla es perder los nombres y notas cifrados.

Sin clave, en local y en demo todo funciona igual pero en claro (ahí no hace falta).
En producción, sin clave **no se guarda** ningún nombre ni nota: `cifrar` lanza y
el alta con nombre falla. Mejor eso que guardarlos en claro sin que nadie se entere.

## Lo que no es código

Esto es la parte técnica. Para una tienda real hace falta también (conviene que
lo revise alguien que sepa de RGPD):

- **Contrato de encargado del tratamiento** con cada tienda (art. 28 RGPD): la
  tienda es la responsable de los datos de sus clientes y fiddle los trata por
  ella.
- **Aviso de privacidad** para el cliente: HECHO en `/privacidad?b=<tienda>`. La lista
  completa de lo legal pendiente está en [NEXT-STEPS.md](../NEXT-STEPS.md).
- **Supabase y Vercel:** aceptar sus DPA y comprobar que el proyecto de Supabase
  está en una región de la UE.
- **Borrar a un cliente cuando lo pida**: HECHO, en su ficha o desde su tarjeta
  ([RGPD.md](RGPD.md), 3.3). Y los plazos se cumplen solos con el reloj encendido.
- **Verificación en dos pasos** en Supabase, Vercel, GitHub y Google: son las
  llaves de todo lo anterior.
