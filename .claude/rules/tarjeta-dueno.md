---
paths:
  - "src/lib/dueno/**"
  - "src/app/api/dueno/**"
  - "src/app/*/manager/TarjetaDueno.js"
  - "src/app/*/manager/VistaTarjetaDueno.js"
  - "src/app/*/manager/AnadirEnIphone.js"
  - "src/app/admin/TarjetaDuenoAdmin.js"
---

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
