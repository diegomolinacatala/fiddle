# Copias de la base

La copia nocturna de la base de producción NO vive en este repo: este es público, y en un
repo público los artefactos y los logs de GitHub Actions los ve cualquiera. Está en el repo
privado **`Victrozz/fiddle-copias`**, con su README (ponerla en marcha y recuperar una copia).

- Cada noche: `pg_dump` del esquema `public`, restaurada en una Postgres vacía para ver que
  sirve, cifrada con age y guardada **30 días**.
- Ese plazo es `DIAS_COPIAS` en [`src/lib/legal.js`](../src/lib/legal.js), lo que promete
  `/privacidad`. Está escrito a mano en el workflow de allí: cambiar uno es cambiar el otro.
- La clave privada de las copias, en el gestor de contraseñas; nunca en GitHub.
- Nada de la copia (workflow, secretos, artefactos) vuelve a este repo.
