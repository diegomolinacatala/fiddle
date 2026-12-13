---
paths:
  - "src/lib/cartera.js"
  - "src/lib/sincroniaCartera.js"
  - "src/app/admin/crm/**"
  - "src/app/api/admin/cartera/**"
  - "src/app/api/admin/crm/**"
  - "src/app/admin/tablero.js"
  - "scripts/sincronizar-cartera.mjs"
---

## El CRM (/admin/crm, 13-12-2026)

Las cafeterías con las que hablamos y en qué punto está cada una. Ver [`src/lib/cartera.js`](src/lib/cartera.js)
y [`src/lib/sincroniaCartera.js`](src/lib/sincroniaCartera.js). Sustituye a la pantalla que comparaba las
tiendas de fiddle, que sigue dentro como la vista «En fiddle» (`admin/crm/EnLaApp.js`, `/api/admin/crm`).

- **Es para MIRAR; lo apunta sobre todo Claude** (lo pidió Víctor): junta el vault, nuestras
  conversaciones y el grupo de WhatsApp, lo escribe en el vault y sincroniza. A mano solo se crea una
  cafetería, se mueve de etapa, se pone el próximo paso y se apunta algo que pasó. No añadir más a mano.
- **Una cuenta = una cafetería**, sea tienda en fiddle (`negocio`, su slug) o no. Tablas `cartera` y
  `cartera_actividad` (lo que pasó: visitas, llamadas, WhatsApp, notas y cada cambio de etapa, que
  apunta el servidor). Las cuentas no se borran: «No sigue» o «No volvemos».
- **No todas importan**: `prioridad` alta (estrella), media o baja («No volvemos»: visitamos muchas a
  las que no vamos a volver). Las de baja y las cerradas no salen salvo con «Todas», ni se enfrían.
- **Las etapas son los `estado` del vault con el mismo nombre** (`ETAPAS`). «Quiere pagar» es de ahora
  y puede quitarse pronto: se borra su entrada y las que estén en ella pasan a «Probando» (`RETIRADAS`).
- **Hoy**: se pasó la fecha, hoy, esta semana, se enfrían (días sin nada según la etapa, `dias`), sin
  próximo paso, y las tiendas dadas de alta solas que aún no están (un botón las mete en «Probando»).
- **A la par con `Tiendas/`** (`npm run cartera`), como las tareas: `crm: <id>` en la nota y
  `vault = { archivo, base }` en la fila. Van y vienen los `CAMPOS` (etapa ↔ `estado`, quién ↔
  `responsable`, próximo paso ↔ `proxima_accion`, tienda ↔ `slug`…). Solo del vault (aquí se leen): el
  `## Resumen`, las personas de `Personas/` y las citas de `Citas/`. El historial de aquí va a la nota
  en `## Historial` (`- AAAA-MM-DD · Tipo · Quién: texto ^crm-<id>`); una línea sin `^crm-` que
  escribe Claude entra aquí y se marca. `personas` (teléfonos y correos de los dueños) va **en claro a propósito** (13-12-2026, lo
  decidió Víctor): contactos de negocio que ya están en claro en el vault, tabla solo del admin, y la
  sincronía corre sin la clave de producción. No es la regla de los clientes de las tarjetas. Con alguien en `Personas/`, el vault manda;
  sin nadie, se queda lo que haya (el contacto del alta).
- Mismas piezas y mismo vidrio que el tablero de tareas (`app/admin/tablero.js`). En dev, cafeterías
  inventadas (`carteraDePrueba` en `datosDePrueba.js`), nunca las del vault.
