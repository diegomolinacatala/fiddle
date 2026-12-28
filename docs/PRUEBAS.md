# Pruebas

| | Qué prueba | Cuánto tarda |
|---|---|---|
| `npm test` | Las funciones y las rutas, sin navegador (vitest, `tests/`) | minuto y medio |
| `npm run e2e` | La app compilada, en un navegador de verdad (Playwright, `e2e/`) | un minuto, compilar incluido |

## Las de navegador

Del login a canjear un premio: entrar como dueño y como caja, sacar la tarjeta con el tap, abrirla
en la caja por su código y por su dirección, sumar, llenar la cartilla, dar el premio, guardarlo y
usarlo otro día, «Deshacer», deslizar «Deshacer cambios», verlo en Clientes, quién atiende con su
PIN, y que ni la caja entre en lo del dueño ni una tienda en otra. Y de punta a punta, invitar a un amigo
(encenderlo, compartir, que venga y deshacerlo) y encender las reseñas de Google con su enlace.

- **No tocan nada de verdad.** Compilan en `.next/e2e` (`CARPETA_NEXT`, así no rompen el `npm run dev`
  abierto) y arrancan en el puerto 3530 con las tiendas inventadas de `lib/datosDePrueba.js`, ficheros en
  una carpeta temporal, contraseñas inventadas en cada pasada y sin una sola clave de fuera, aunque
  haya un `.env.local`.
- **Usan el Chrome ya instalado.** Con Edge, `E2E_NAVEGADOR=msedge`; en otro puerto, `E2E_PUERTO=3531`.
- **Una sola**: `npm run e2e -- caja -g "se guarda"`. Viéndola: `--headed`, o `--ui` paso a paso.
- **Si falla**, la captura y lo que había en pantalla quedan en la carpeta que dice el error. No hay
  reintentos: una prueba que falla a veces se arregla.

Al añadir una: cada prueba saca SU tarjeta (`sacarTarjeta`, van cuatro a la vez), los elementos se buscan
por lo que lee una persona (`getByRole`, `getByLabel`) y se espera a que algo pase, nunca unos segundos.
Lo que cuenta se mira en el servidor (`enElServidor`), que la caja pinta antes de que conteste.
