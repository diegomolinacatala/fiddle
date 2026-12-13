---
paths:
  - "src/lib/tareas.js"
  - "src/lib/sincronia.js"
  - "src/app/admin/Tareas.js"
  - "src/app/admin/tareas/**"
  - "src/app/admin/tablero.js"
  - "src/app/api/admin/tareas/**"
  - "scripts/sincronizar-tareas.mjs"
---

## El tablero de tareas (/admin → Tareas)

Un Trello de Víctor y Diego (16-11-2026, `lib/tareas.js`, `admin/Tareas.js`). Es de la
plataforma: no llega a ninguna tienda.

- **Una fila por tarea en la tabla `tareas`**, no un JSON en `plataforma`: si los dos mueven a
  la vez, cada uno toca SU fila. Las etiquetas (nombre y color, `#rrggbb`) sí van en
  `plataforma` (`etiquetas_tareas`; las de partida hasta que se toquen). Antes de llevarlo a
  `main`, crear la tabla (`schema.sql`).
- **Va a la par con `Tareas/` del vault** (`lib/sincronia.js`, `scripts/sincronizar-tareas.mjs`,
  `npm run tareas`). Columnas y responsables son los mismos (`estado` pendiente / en curso /
  esperando / hecha; `responsable` Víctor, Diego o Ambos) y la etiqueta va en la nota como
  `etiqueta:` con su nombre. La pareja se reconoce por `tablero: <id>` en la nota y la columna
  `vault = { archivo, base }` en la fila: `base` es cómo quedó cada campo en la última vuelta,
  y con eso gana el lado que cambió (los dos: el último, y lo dice). **Borrar en el tablero
  borra la nota** (01-12-2026, lo pidió Víctor: el vault se llenaba de tareas viejas): la fila
  queda de lápida (`borrada`, fuera de la pantalla) y la siguiente `npm run tareas` borra la
  nota y luego la fila; queda en el historial de git del vault. Una fila que falta SIN lápida
  solo deja la nota `descartada` (borrar pide lápida: así una base equivocada no vacía el
  vault). `descartada` en el vault la saca del tablero; una tarea nueva en cualquiera de los
  dos entra en el otro. Fecha límite, prioridad, tienda y
  «Por decidir» son solo del vault. El script lee la base de `.env.local` y, sin `--aplicar`,
  no toca nada.
- El orden es `orden`: la hora al crearla y la mitad entre las vecinas al soltarla
  (`ordenEntre`). «Hecho» va por `terminada`, la última arriba.
- Se arrastra con el ratón; en el móvil la columna se cambia desde la propia tarea (arrastrar
  al tacto no es fiable). **Lo que mueve el otro aparece solo** (16-11-2026, lo pidió Víctor):
  con el tablero a la vista, `useEnVivo` pregunta cada 5 s por `GET /api/admin/tareas?huella=1`
  (`huellaDeTareas`: tres consultas de una fila) y solo si cambió pide el tablero entero.
- Quitar una etiqueta no toca las tareas: salen sin etiqueta.
- **Es una pantalla APARTE: `/admin/tareas`** (16-11-2026, lo pidió Víctor), a pantalla completa y sin la cabecera del admin, con un «‹ fiddle» para volver. Sus piezas y estilos (`tk-…`) los comparte con el CRM en `app/admin/tablero.js`, y **desde el 13-12-2026 llevan el vidrio de la app** (lo pidió Víctor): la página pone `<EstiloModerno />` y los paneles beben de sus variables (`--c-panel`, `--vidrio-filo`…). Iconos propios (`TRAZOS`), no `app/Icono.js`. En `/admin`, «Tareas» es un enlace.
- **La tarjeta es su color**: la etiqueta la rellena entera (`tintaSobre` elige letra blanca u oscura); lo terminado va en blanco con su punto. Listas que se desplazan por dentro, tarea nueva escrita en su lista, y al arrastrar queda el hueco donde caería. Terminar, archivar y borrar salen al pasar el ratón; con el dedo, dentro de la tarea.
- **Lo que mete Claude va abajo, en montones** (`esDeClaude`, `repartir`): las que entran del vault llegan sin `autor` y se apilan por etiqueta en «De Claude». Un montón se abre y cada tarea tiene ahí «Al tablero» (`adoptar` en el PATCH: el autor lo pone la sesión), archivar y borrar. Lo creado en el tablero lleva siempre autor.
- **Nada pregunta «¿seguro?»** (01-12-2026, lo pidió Víctor): borrar, archivar, terminar y subir
  se hacen al momento y el aviso de abajo lleva «Deshacer» (o la tecla Z; `borrada: false` en el
  PATCH). El aviso se pinta dentro de la ventana abierta: fuera, `showModal` lo deja inerte.
  Editar una tarea guarda al cerrar.
- **Repasar, como fichas** (`Repaso` en `admin/Tareas.js`): las de Claude (botón del muelle, del
  montón o la R) y las del tablero sin tocar en `DIAS_PARA_REPASAR` (`paraRepasar`, botón de la
  barra), de una en una: izquierda borrar, arriba se queda / sigue, derecha al tablero / hecha.
  Se arrastra, o tres botones, o las flechas; «Atrás» deshace (`adoptar: false` devuelve una a
  Claude). Teclas del tablero: N, /, R, Z.
- **Archivar no borra** (`archivada`, una fecha): la quita de la vista sin tocar el vault; se devuelve o se borra desde el archivo. Archivar y borrar salen al pasar el ratón; con el dedo, dentro de la tarea. Antes de llevarlo a `main`, añadir las columnas `archivada` y `borrada` (`schema.sql`).
