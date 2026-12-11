# Copias de la base

Cada noche (03:17 UTC) una GitHub Action ([`.github/workflows/copia-base.yml`](../.github/workflows/copia-base.yml))
copia el esquema `public` de Supabase con `pg_dump`, la **restaura en una Postgres vacía**
para comprobar que sirve, la **cifra con age** y la guarda como artefacto de esa ejecución
**30 días** (`DIAS_COPIAS` en [`src/lib/legal.js`](../src/lib/legal.js), lo que dice `/privacidad`).

- **El repo es público**: el artefacto y el log los ve cualquiera con cuenta de GitHub. Por
  eso la copia va cifrada a una clave pública y el log solo enseña cuántas filas hay.
- **La clave privada no está en GitHub ni en este repo**: en el gestor de contraseñas de
  Víctor y Diego. Sin ella las copias no se pueden abrir; perderla = las copias no valen.
- Los nombres y notas de los clientes van además cifrados por la app (`CIFRADO_CLAVE`, ver
  [PRIVACIDAD.md](PRIVACIDAD.md)): para leerlos tras restaurar hace falta también esa clave.
- **No copia** los logos subidos (Storage, cubo `logos`), ni `auth`, `cron` (el reloj) o
  `vault` de Supabase: un proyecto nuevo los trae vacíos y el reloj se vuelve a programar.
- Solo corre desde `main` (GitHub ignora los `schedule` de otras ramas) y GitHub apaga los
  cron de un repo público tras 60 días sin commits. Si falla, GitHub manda un correo a quien
  tocó el cron por última vez.

## Ponerla en marcha (una vez)

1. **La pareja de claves**, en tu ordenador (`winget install FiloSottile.age`):

   ```powershell
   age-keygen -o fiddle-copias.key
   ```

   Guarda el contenido de `fiddle-copias.key` entero en el gestor de contraseñas («fiddle —
   clave de las copias») y **borra el fichero**. La línea `# public key: age1…` es la pública.

2. **La pública como variable** del repo (no es secreta):

   ```powershell
   gh variable set COPIA_CLAVE_PUBLICA --body "age1..."
   ```

3. **La conexión como secreto**: Supabase → *Connect* → **Session pooler** (los runners de
   GitHub no tienen IPv6 y la conexión directa solo va por IPv6; el *Transaction pooler*, el
   del puerto 6543, no sirve para `pg_dump`). Con la contraseña de la base dentro:

   ```powershell
   gh secret set SUPABASE_DB_URL
   ```

   (lo pide por teclado: así no queda en el historial de la consola).

4. Tras el PR a `main`: *Actions → Copia de la base → Run workflow* y mirar que sale verde.

## Recuperar una copia

```powershell
gh run list --workflow copia-base.yml --limit 10
gh run download <id> --dir copia
age --decrypt --identity fiddle-copias.key --output fiddle.dump copia\fiddle-AAAA-MM-DD.dump.age
```

(`fiddle-copias.key` con la clave privada sacada del gestor, solo mientras dure, y luego
fuera junto con `fiddle.dump`: lleva los datos de todos los clientes.)

- **En una Postgres local, para mirar algo**: `pg_restore --no-owner --no-privileges -d <url> fiddle.dump`.
- **Una tabla o unas filas en producción**: restaurar en local y copiar solo lo que falta.
  Nada se borra ni se pisa en producción sin hablarlo entre los dos.
- **Todo en un proyecto nuevo de Supabase**: `pg_restore --no-owner --no-privileges -d <url del
  proyecto nuevo> fiddle.dump`, cambiar `SUPABASE_URL` y `SUPABASE_SERVICE_KEY` en Vercel,
  volver a programar el reloj (pg_cron) y subir los logos. La región, la misma que las
  funciones (`vercel.json`).
