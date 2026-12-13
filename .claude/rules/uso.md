---
paths:
  - "src/lib/uso.js"
  - "src/app/*/UsoPanel.js"
  - "src/app/api/uso/**"
---

## El uso del panel (/admin/<slug> → Uso, 10-12-2026)

Lo pidió Víctor con Forn Almenar recién dada de alta sola: ver si una tienda nueva entra, qué
mira y dónde se atasca. Ver [`src/lib/uso.js`](src/lib/uso.js).

- **`UsoPanel` (en el layout de `[negocio]`) solo con la sesión de dueño o caja de ESA tienda**:
  manda cada pantalla, cada toque en algo con `data-uso` y cuándo se esconde la pestaña a
  `/api/uso`, que saca la tienda y el rol de la SESIÓN (nunca del cuerpo) y contesta 204 a todo.
  La sesión del admin y los dispositivos `fiddle:yo` no cuentan. Tabla `uso`, se borra a los
  `MESES_USO` (pasada diaria); lo dice /privacidad. Antes de llevarlo a `main`, crear la tabla.
- **Nunca el texto de la pantalla**: en el panel hay nombres y notas de clientes. Solo la ruta
  (sin slug ni seriales, `rutaDeUso`) y etiquetas escritas en el código: `data-uso="…"` o
  `apuntarUso("…")`. `Bloque` (su botón y su interruptor, con el título) y `Solapas` ya lo llevan.
  Un botón importante nuevo lleva su `data-uso`; nunca con un nombre o un texto del cliente dentro.
