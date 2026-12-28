-- Esquema MULTI-NEGOCIO + APPLE WALLET (Supabase). Idempotente: seguro de re-ejecutar
-- sobre una base existente (añade lo que falte, no borra datos).
-- Ejecuta en Supabase: SQL Editor -> New query -> pega esto -> Run.

-- Negocios (config editable por su manager; el diseño vive en el código).
create table if not exists negocios (
  slug   text primary key,
  nombre text,
  tipo   text,
  config jsonb not null default '{}'::jsonb,   -- { meta, premio, acciones, promo, ubicaciones }
  creado timestamptz not null default now()
);

-- Clientes (la identidad detrás de cada pase). Un cliente pertenece a un negocio.
create table if not exists clientes (
  serial      text primary key,          -- nuestro id (va en el QR: /w/<serial>)
  negocio     text,                       -- slug del negocio
  codigo      text,                       -- clave corta de 3 caracteres, única DENTRO del negocio
  sellos      int  not null default 0,
  premios     int  not null default 0,
  nombre      text,                       -- personalización (aparece en el pase)
  auth_token  text,                       -- authenticationToken del pase (Apple Wallet)
  actualizado timestamptz not null default now(),  -- Apple pregunta "¿qué cambió desde...?"
  creado      timestamptz not null default now()
);
-- Por si la tabla clientes ya existía de antes (añade columnas nuevas):
alter table clientes add column if not exists negocio text;
alter table clientes add column if not exists codigo text;
alter table clientes add column if not exists nombre text;
alter table clientes add column if not exists auth_token text;
alter table clientes add column if not exists actualizado timestamptz not null default now();

-- CRM: lo que hace falta para agrupar clientes por comportamiento sin recorrer
-- el historial entero en cada pantalla. `visitas` y `ultima_visita` son un
-- resumen de `eventos` que se mantiene al vuelo (ver store.registrarVisita).
alter table clientes add column if not exists visitas       int not null default 0;
alter table clientes add column if not exists ultima_visita timestamptz;
alter table clientes add column if not exists instalado     timestamptz;  -- primera vez que el pase entró en un Wallet
alter table clientes add column if not exists desinstalado  timestamptz;  -- y la última vez que salió de todos
alter table clientes add column if not exists origen        text;         -- "tap" | "manager" | null (los de antes)
alter table clientes add column if not exists mensaje       text;         -- aviso personal que sale EN el pase (campañas)
alter table clientes add column if not exists nota          text;         -- lo que la tienda apunta del cliente
-- Segunda cartilla en el mismo pase (galletas y cafés): la primera sigue en `sellos`.
alter table clientes add column if not exists sellos2       int not null default 0;
-- Premios que el cliente se guardó sin gastar (uno por cartilla, ver lib/acciones.js).
alter table clientes add column if not exists guardados     int not null default 0;
alter table clientes add column if not exists guardados2    int not null default 0;
-- Tercera cartilla (10-12-2026: bollería, café y una de Navidad), igual que la segunda.
alter table clientes add column if not exists sellos3       int not null default 0;
alter table clientes add column if not exists guardados3    int not null default 0;
-- Tarjeta sustituida por otra del mismo iPhone (ver lib/unaTarjeta.js): serial de la nueva.
alter table clientes add column if not exists fusionado_en  text;
-- RGPD (docs/RGPD.md). Promos: null = las recibe; la fecha, cuándo dijo que no
-- (soft opt-in, LSSI 21.2). `aviso_version`: el aviso de privacidad que vio al
-- darse de alta. `borrado_en`: se pidió borrarla; la fila cae en la pasada diaria.
alter table clientes add column if not exists promos_no     timestamptz;
alter table clientes add column if not exists aviso_version text;
alter table clientes add column if not exists borrado_en    timestamptz;
-- Los tipos de tarjeta nuevos (puntos por euro, saldo, bonos…; lib/tipos). `programa` es
-- { "<tipo>": estado }: cambiar de tipo no borra lo del otro. `programa_v` sube con cada
-- cambio y es lo que compara el guardado optimista (comparar jsonb no vale).
alter table clientes add column if not exists programa      jsonb;
alter table clientes add column if not exists programa_v    int not null default 0;
-- Clientes antiguos sin token: se les genera uno (32 hex) para poder actualizar su pase.
update clientes set auth_token = replace(gen_random_uuid()::text, '-', '') where auth_token is null;
create index if not exists clientes_negocio on clientes (negocio);
-- Búsqueda por código corto dentro de un negocio (la caja teclea "K7M").
-- Índice NO único a propósito: la unicidad la garantiza la app al emitir
-- (mira los códigos de ese negocio); los clientes antiguos sin código lo
-- deducen de su serial al leerlos, así que no hay filas que migrar.
create index if not exists clientes_negocio_codigo on clientes (negocio, codigo);

-- Historial de acciones.
create table if not exists eventos (
  id      bigint generated always as identity primary key,
  serial  text not null,
  tipo    text not null,
  mensaje text not null,
  ts      timestamptz not null default now()
);
create index if not exists eventos_serial_ts on eventos (serial, ts desc);

-- CRM: `negocio` desnormalizado. Sin él, "toda la actividad de esta tienda"
-- obliga a leer antes sus miles de seriales para filtrar por ellos. `actor` dice
-- desde dónde se hizo (caja, manager, admin, el propio cliente o Apple).
alter table eventos add column if not exists negocio text;
alter table eventos add column if not exists actor   text;
-- Quién de la plantilla lo hizo (id de `config.plantilla` de la tienda, ver
-- lib/plantilla.js). null: antes de la plantilla, el dueño, o no fue la caja.
alter table eventos add column if not exists empleado text;
update eventos e set negocio = c.negocio from clientes c
 where e.negocio is null and c.serial = e.serial;
create index if not exists eventos_negocio_ts on eventos (negocio, ts desc);

-- Relleno del resumen de visitas para los clientes que ya existían. Cuenta como
-- visita lo que la caja hace con el cliente delante (ver TIPOS_VISITA en crm.js).
update clientes c set
  visitas       = v.n,
  ultima_visita = v.ultima
from (
  select serial, count(*) as n, max(ts) as ultima
    from eventos where tipo in ('sellar', 'canjear', 'confirmar', 'sellar2', 'canjear2',
                                'guardar', 'usarGuardado', 'guardar2', 'usarGuardado2') group by serial
) v
where v.serial = c.serial and c.visitas = 0;

-- Instalación: la fecha del registro más antiguo de cada pase.
update clientes c set instalado = r.primera
from (select serial, min(creado) as primera from registros group by serial) r
where r.serial = c.serial and c.instalado is null;

-- ===================== CRM: CAMPAÑAS =====================
-- Un envío a un GRUPO de clientes (los que iban seguido y dejaron de venir, los
-- que están a un sello del premio...). Se guarda para poder mirar después si
-- sirvió de algo: a cuántos llegó y cuántos volvieron.
create table if not exists campanas (
  id            bigint generated always as identity primary key,
  negocio       text not null,
  grupo         text not null,              -- clave del grupo (ver lib/crm.js)
  texto         text not null,              -- lo que se ve en el pase
  destinatarios int  not null default 0,    -- clientes del grupo en ese momento
  avisados      int  not null default 0,    -- a cuántos les llegó el aviso al teléfono
  seriales      jsonb not null default '[]'::jsonb,  -- a quién, para medir quién volvió
  creado        timestamptz not null default now()
);
create index if not exists campanas_negocio_creado on campanas (negocio, creado desc);
alter table campanas add column if not exists objetivo text;

-- Una tarjeta solo puede ganarla un envío, aunque compitan dos funciones de
-- Vercel. El orden evita interbloqueos entre grupos que se solapan.
alter table public.clientes add column if not exists ultima_reserva_promo timestamptz;
create or replace function public.reservar_promociones(tienda text, tarjetas text[], dias integer)
returns text[] language sql volatile security invoker set search_path = '' as $$
  with libres as (
    select c.serial from public.clientes c
    where c.negocio = tienda and c.serial = any(tarjetas)
      and c.promos_no is null and c.borrado_en is null and c.fusionado_en is null
      and (c.ultima_reserva_promo is null or
           c.ultima_reserva_promo <= statement_timestamp() - greatest(7, dias) * interval '24 hours')
    order by c.serial for update
  ), reservadas as (
    update public.clientes c set ultima_reserva_promo = statement_timestamp()
    from libres where c.serial = libres.serial returning c.serial
  )
  select coalesce(array_agg(serial), '{}'::text[]) from reservadas;
$$;
revoke all on function public.reservar_promociones(text, text[], integer) from public, anon, authenticated;
grant execute on function public.reservar_promociones(text, text[], integer) to service_role;
alter table campanas add column if not exists hasta timestamptz;
-- El grupo de comparación (lib/comparacion.js, solo si el admin lo enciende para la
-- tienda): a quién se le dejó SIN el aviso, al azar, para comparar sus visitas con
-- las de quien lo recibió. null = ese envío no tuvo grupo de comparación (apagada, o
-- un envío de menos de 10 personas, que sale a todos).
alter table campanas add column if not exists excluidos jsonb;

-- ===================== DINERO Y BONOS EN LA TARJETA =====================
-- El libro de los tipos con dinero o unidades pagadas (lib/tipos: saldo, tarjeta regalo,
-- cashback, bono, socio). NUNCA se borra ni se corrige una fila: un error se anula con otra
-- (concepto 'anulacion'). Aparte de `eventos`, que se recorta a los dos años y del que
-- «Deshacer cambios» sí borra. Si el cliente borra su tarjeta, `serial` queda a null.
create table if not exists movimientos (
  id       bigint generated always as identity primary key,
  negocio  text not null,
  serial   text,
  tipo     text not null,              -- el tipo de tarjeta (lib/tipos)
  concepto text not null,              -- recarga, pago, bono, uso, anulacion… (CONCEPTOS)
  centimos int  not null default 0,    -- lo que cambia el saldo de la tarjeta
  cobrado  int  not null default 0,    -- lo que entró en la caja de la tienda, en céntimos
  unidades int  not null default 0,    -- lo mismo, en unidades (los cafés de un bono)
  actor    text,
  empleado text,
  ts       timestamptz not null default now()
);
create index if not exists movimientos_negocio_ts on movimientos (negocio, ts desc);
create index if not exists movimientos_serial_ts on movimientos (serial, ts desc);

-- Guarda el estado nuevo de la tarjeta Y sus líneas en el libro, o nada. Solo si nadie la tocó
-- desde que se leyó (`revision`): dos cajas a la vez no cobran dos veces. `movimiento`: una línea
-- o una lista (usar cashback gasta y da en el mismo toque).
create or replace function public.mover_programa(tarjeta text, revision int, estado jsonb, movimiento jsonb default null)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
declare tienda text;
begin
  update public.clientes c set programa = estado, programa_v = revision + 1, actualizado = now()
   where c.serial = tarjeta and c.programa_v = revision and c.fusionado_en is null and c.borrado_en is null
  returning c.negocio into tienda;
  if not found then return false; end if;
  if jsonb_typeof(movimiento) in ('object', 'array') then
    insert into public.movimientos (negocio, serial, tipo, concepto, centimos, cobrado, unidades, actor, empleado)
    select tienda, tarjeta, m->>'tipo', m->>'concepto', coalesce((m->>'centimos')::int, 0),
           coalesce((m->>'cobrado')::int, 0), coalesce((m->>'unidades')::int, 0), m->>'actor', m->>'empleado'
      from jsonb_array_elements(case jsonb_typeof(movimiento) when 'array' then movimiento else jsonb_build_array(movimiento) end) as m;
  end if;
  return true;
end $$;
revoke all on function public.mover_programa(text, int, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mover_programa(text, int, jsonb, jsonb) to service_role;

-- ===================== INVITA A UN AMIGO =====================
-- Quién sacó su tarjeta con la invitación de quién (lib/amigosServidor.js). `serial`, la del
-- amigo; `de`, la de quien le invitó; cada una, null cuando se borra (la fila sigue: cuenta para
-- el tope de quien invita). `puntos`: lo que se les prometió a los dos ese día. `contado`: cuándo
-- vino por primera vez; `puntos_de`: lo que se le dio a quien invitó. Añadida el 28-12-2026. Sin
-- ella el código funciona, pero nadie puede encenderlo.
create table if not exists amigos (
  id        bigint generated always as identity primary key,
  serial    text unique references clientes(serial) on delete set null,
  negocio   text not null,
  de        text references clientes(serial) on delete set null,
  puntos    int  not null default 1,
  creado    timestamptz not null default now(),
  contado   timestamptz,
  puntos_de int  not null default 0
);
create index if not exists amigos_de on amigos (de);
create index if not exists amigos_negocio on amigos (negocio);
alter table amigos enable row level security;

-- ===================== APPLE WALLET: actualizaciones =====================
-- Cada iPhone que añade un pase se registra con su push token.
create table if not exists dispositivos (
  id         text primary key,            -- deviceLibraryIdentifier
  push_token text not null,
  creado     timestamptz not null default now()
);
create index if not exists dispositivos_push_token on dispositivos (push_token);

-- Qué pases tiene cada iPhone (n:m). `negocio` desnormalizado para avisar a
-- todo un negocio (promos) sin cruzar miles de seriales.
create table if not exists registros (
  dispositivo text not null references dispositivos(id) on delete cascade,
  pass_type   text not null,
  serial      text not null references clientes(serial) on delete cascade,
  negocio     text,
  creado      timestamptz not null default now(),
  primary key (dispositivo, pass_type, serial)
);
create index if not exists registros_serial on registros (serial);
create index if not exists registros_negocio on registros (negocio);

-- ===================== UNA TARJETA POR IPHONE Y TIENDA =====================
-- Qué tarjeta tiene (o TUVO) cada iPhone en cada tienda. No se borra al quitar
-- el pase: si lo vuelve a añadir desde otra tarjeta, la vieja se fusiona en la
-- nueva y no pierde los sellos (ver lib/unaTarjeta.js).
create table if not exists tarjetas_de_dispositivo (
  dispositivo text not null,                -- deviceLibraryIdentifier (estable en ese iPhone)
  negocio     text not null,
  serial      text not null,
  visto       timestamptz not null default now(),
  primary key (dispositivo, negocio)
);
-- Relleno con lo que ya está en los iPhone (solo Apple: web y Google no tienen id de teléfono).
insert into tarjetas_de_dispositivo (dispositivo, negocio, serial, visto)
select distinct on (dispositivo, negocio) dispositivo, negocio, serial, creado
  from registros
 where negocio is not null and pass_type not in ('web', 'google')
 order by dispositivo, negocio, creado desc
on conflict do nothing;

-- ===================== CONTRASEÑAS DE LAS TIENDAS =====================
-- Una fila por usuario (`nube` = manager, `nube-caja` = caja). Solo el hash
-- scrypt: nadie puede leer una contraseña, solo generar otra (lib/claves.js).
-- Sin fila, el login usa la variable de entorno CLAVE_<SLUG>_<ROL> de siempre.
create table if not exists accesos (
  usuario     text primary key,
  negocio     text not null,
  rol         text not null check (rol in ('manager', 'caja')),
  hash        text not null,
  actualizado timestamptz not null default now()
);
create index if not exists accesos_negocio on accesos (negocio);
-- Con qué se entra (lib/accesos.js): el correo verificado del dueño o el usuario que
-- eligió la caja, en minúsculas. Null = se entra con el usuario de siempre (`nube`,
-- `nube-caja`); con login, SOLO con él. Añadida el 24-11-2026: aplicar en producción
-- ANTES de desplegar el código que la lee.
alter table accesos add column if not exists login text;
create unique index if not exists accesos_login on accesos (login);

-- Invitación por correo: un enlace para que el dueño elija sus contraseñas
-- (lib/invitaciones.js). Se guarda la HUELLA (sha256) del token, nunca el token.
-- Un solo uso (`usada`) y caducidad; crear otra anula las anteriores sin usar.
create table if not exists invitaciones (
  huella  text primary key,
  negocio text not null,
  caduca  timestamptz not null,
  creado  timestamptz not null default now(),
  usada   timestamptz
);
create index if not exists invitaciones_negocio on invitaciones (negocio);
-- Qué fija el enlace: 'alta' (las dos contraseñas, la tienda nueva) o 'manager'
-- (solo la del dueño, para recuperarla sin tocar la caja). Añadida el 15-10-2026:
-- aplicar en producción ANTES de desplegar el código que la usa.
alter table invitaciones add column if not exists alcance text not null default 'alta';

-- Recorridos de bienvenida que ya vio cada usuario (`nube`, `nube-caja`, `admin`).
create table if not exists tutoriales (
  usuario   text not null,
  negocio   text not null,                 -- para borrarlos con la tienda
  recorrido text not null,                 -- "manager" | "caja", o la clave de una novedad (lib/novedades.js)
  visto     timestamptz not null default now(),
  primary key (usuario, recorrido)
);
create index if not exists tutoriales_negocio on tutoriales (negocio);

-- ===================== RGPD: CONSTANCIA Y AUDITORÍA =====================
-- Lo que queda de un borrado (un cliente o una tienda entera): SIN datos
-- personales. Es el certificado de borrado que pide el contrato con la tienda.
create table if not exists borrados (
  id       bigint generated always as identity primary key,
  negocio  text not null,
  tipo     text not null,               -- "cliente" | "tienda"
  motivo   text not null,               -- "manager" | "cliente" | "plazo" | "admin" | "baja"
  rol      text,                        -- quién lo pidió: manager, admin, cliente, reloj
  cuantos  int  not null default 1,     -- tarjetas borradas (las fusionadas cuentan)
  ts       timestamptz not null default now()
);
create index if not exists borrados_negocio_ts on borrados (negocio, ts desc);

-- Quién hizo qué fuera de las tarjetas: exportar, cambiar contraseñas o la
-- config, archivar o borrar, y las entradas del admin en una tienda. `detalle`
-- nunca lleva datos personales (un código de tarjeta como mucho).
create table if not exists auditoria (
  id       bigint generated always as identity primary key,
  ts       timestamptz not null default now(),
  negocio  text,
  usuario  text,
  rol      text,
  accion   text not null,
  detalle  text
);
create index if not exists auditoria_negocio_ts on auditoria (negocio, ts desc);

-- ===================== LÍMITES DE USO =====================
-- PINs fallidos ("login:nube:ip"), emisiones de pases ("tap:ip"), logs ("log:ip").
create table if not exists intentos (
  id    bigint generated always as identity primary key,
  clave text not null,
  ts    timestamptz not null default now()
);
create index if not exists intentos_clave_ts on intentos (clave, ts desc);
-- Limpieza opcional (p.ej. con pg_cron): delete from intentos where ts < now() - interval '1 day';

-- ===================== PLATAFORMA =====================
-- Lo que es de fiddle entero, no de una tienda. Hoy solo "planes": qué lleva cada
-- plan y cuántas tarjetas (lib/planes.js), lo cambia el admin en /admin → Planes.
-- Sin fila, valen los de partida del código.
create table if not exists plataforma (
  clave       text primary key,
  valor       jsonb not null,
  actualizado timestamptz not null default now()
);

-- ===================== SEGURIDAD =====================
-- El backend usa la service_role key (se salta RLS). Activar RLS SIN políticas
-- cierra estas tablas a la anon key pública: nadie puede leerlas desde fuera.
alter table negocios       enable row level security;
alter table clientes       enable row level security;
alter table eventos        enable row level security;
alter table dispositivos   enable row level security;
alter table registros      enable row level security;
alter table intentos       enable row level security;
alter table campanas       enable row level security;
-- ===================== INTERESADOS =====================
-- Quien deja su email, su teléfono o los dos en «Diseña tu tarjeta» y la tarjeta que
-- diseñó. Se ven en /admin → Interesados. `email` y `telefono` van cifrados (lib/cifrado.js).
create table if not exists interesados (
  id       text primary key,
  email    text,
  telefono text,
  eleccion jsonb not null,
  creado   timestamptz not null default now(),
  check (email is not null or telefono is not null)
);
create index if not exists interesados_creado on interesados (creado desc);
-- De qué enlace llegó (`?ref=`, lib/analitica.js), o null.
alter table interesados add column if not exists ref text;

-- ===================== LA WEB =====================
-- Lo que pasa en /home, la demo y /alta (lib/analitica.js, /admin → Web). Sin datos
-- personales: `visitante` es una huella que cambia cada día (IP + navegador + fecha +
-- secreto) y no se puede deshacer. Se borra a los MESES_WEB (lib/legal.js).
create table if not exists web (
  id        text primary key,
  tipo      text not null,            -- vista | clic | meta
  ruta      text not null,
  que       text,                     -- lo que se tocó, o la meta (alta | interesado)
  ref       text,                     -- el ?ref= con que llegó
  origen    text,                     -- el dominio que nos enlazó
  visitante text,
  movil     boolean not null default false,
  creado    timestamptz not null default now()
);
create index if not exists web_creado on web (creado, id);
-- El país y la región que dice Vercel por la IP (11-12-2026). La IP no se guarda.
alter table web add column if not exists pais text;
alter table web add column if not exists region text;

-- ===================== EL USO DEL PANEL =====================
-- Qué pantallas abre una tienda en su panel y su caja (lib/uso.js, /admin/<slug> → Uso).
-- La tienda y el rol salen de la sesión; `ruta` va sin slug ni seriales y `que` es una
-- etiqueta escrita en el código (data-uso), nunca un texto de la pantalla. Se borra a
-- los MESES_USO (lib/legal.js).
create table if not exists uso (
  id      text primary key,
  negocio text not null,
  rol     text not null,              -- manager | caja
  tipo    text not null,              -- vista | clic | sale
  ruta    text not null,
  que     text,
  movil   boolean not null default false,
  creado  timestamptz not null default now()
);
create index if not exists uso_negocio_creado on uso (negocio, creado, id);
create index if not exists uso_creado on uso (creado);

-- ===================== CORREOS CON SEGUIMIENTO =====================
-- Los que mandamos a mano con un píxel (/admin → Correos, /api/abierto/<id>).
-- `para` va cifrado (lib/cifrado.js).
create table if not exists correos (
  id        text primary key,
  para      text not null,
  asunto    text,
  creado    timestamptz not null default now(),
  aperturas integer not null default 0,
  abierto   timestamptz,                -- la primera vez
  ultima    timestamptz
);
create index if not exists correos_creado on correos (creado desc);
-- El enlace del correo (/api/ir/<id>): cuántas veces se tocó y la primera. Un clic es
-- más fiable que una apertura (el Mail del iPhone baja el píxel aunque nadie lo abra).
alter table correos add column if not exists clics   integer not null default 0;
alter table correos add column if not exists clicado timestamptz;

-- ===================== LISTA DE ESPERA =====================
-- Quien escanea el QR de una tienda que ya no puede dar tarjetas (lleno el límite de
-- su plan, lib/planes.js) y deja su correo para que se la mandemos cuando pueda
-- (lib/listaDeEspera.js). `email` va cifrado (lib/cifrado.js). La fila se borra al
-- mandarle el correo, o a los MESES_ESPERA (lib/legal.js) si la tienda nunca puede.
create table if not exists espera (
  id      text primary key,
  negocio text not null,
  email   text not null,
  creado  timestamptz not null default now()
);
create index if not exists espera_negocio on espera (negocio, creado);
create index if not exists espera_creado on espera (creado);

-- El tablero de tareas de Víctor y Diego (/admin → Tareas, lib/tareas.js). Una fila
-- por tarea; las etiquetas van en `plataforma` (clave `etiquetas_tareas`).
create table if not exists tareas (
  id          text primary key,
  titulo      text not null,
  nota        text,
  etiqueta    text,                                -- id de una etiqueta, o null
  quien       text,                                -- victor | diego | ambos | null
  columna     text not null default 'pendiente',   -- pendiente | en_curso | esperando | hecha
  orden       double precision not null,
  autor       text,                                -- quién la creó (victor | diego)
  creado      timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  terminada   timestamptz,                         -- cuándo pasó a «Hecho»
  vault       jsonb                                -- su nota del vault: { archivo, base } (lib/sincronia.js)
);
-- `vault` llegó después que la tabla (la de producción se creó sin ella).
alter table tareas add column if not exists vault jsonb;
-- Archivar: cuándo se quitó de la vista (null = a la vista). No borra ni toca el vault.
alter table tareas add column if not exists archivada timestamptz;
-- Borrar en el tablero: cuándo (null = viva). La fila queda de lápida hasta que
-- `npm run tareas` borra su nota del vault; entonces cae la fila (lib/sincronia.js).
alter table tareas add column if not exists borrada timestamptz;
create index if not exists tareas_orden on tareas (orden, id);

-- ===================== EL CRM DE VÍCTOR Y DIEGO =====================
-- Las cafeterías con las que hablamos, sean ya tienda en fiddle o no (/admin/crm,
-- lib/cartera.js). Van a la par con `Tiendas/` del vault (lib/sincroniaCartera.js,
-- `npm run cartera`): `vault = { archivo, base }` como en `tareas`. `personas` (las
-- de `Personas/` del vault, con teléfono y correo) va cifrado (lib/cifrado.js).
create table if not exists cartera (
  id            text primary key,
  nombre        text not null,
  etapa         text not null default 'prospecto',   -- lib/cartera.js ETAPAS
  prioridad     text not null default 'media',       -- alta | media | baja (baja: no volvemos)
  quien         text,                                -- victor | diego | ambos | null
  proximo       text,                                -- el próximo paso
  proxima_fecha date,
  negocio       text,                                -- el slug de su tienda en fiddle, si la tiene
  sector        text,
  direccion     text,
  origen        text,
  competencia   text,
  plan          text,
  cuota         numeric,                             -- €/mes que paga (o pagaría)
  motivo        text,                                -- por qué se paró o se perdió
  resumen       text,                                -- el `## Resumen` del vault (solo se lee aquí)
  personas      text,                                -- cifrado: [{nombre, rol, telefono, email}]
  autor         text,                                -- quién la creó aquí (null = entró del vault)
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now(),
  vault         jsonb
);
create index if not exists cartera_actualizado on cartera (actualizado desc);

-- Lo que pasó con cada una: visitas, llamadas, WhatsApp, notas y cambios de etapa.
-- Las de las citas del vault llevan `vault = { archivo }` y solo se leen aquí; las de
-- aquí van a la nota de la tienda (`## Historial`, una línea con `^crm-<id>`).
create table if not exists cartera_actividad (
  id       text primary key,
  cuenta   text not null,
  tipo     text not null,          -- visita | llamada | whatsapp | correo | reunion | nota | etapa
  fecha    date not null,
  texto    text,
  autor    text,
  creado   timestamptz not null default now(),
  borrada  timestamptz,            -- lápida: la sincronía quita su línea del vault y luego la fila
  vault    jsonb
);
create index if not exists cartera_actividad_cuenta on cartera_actividad (cuenta, fecha desc);
create index if not exists cartera_actividad_creado on cartera_actividad (creado desc);

alter table tarjetas_de_dispositivo enable row level security;
alter table accesos        enable row level security;
alter table invitaciones   enable row level security;
alter table tutoriales     enable row level security;
alter table borrados       enable row level security;
alter table auditoria      enable row level security;
alter table plataforma     enable row level security;
alter table interesados    enable row level security;
alter table espera         enable row level security;
alter table tareas         enable row level security;
alter table web            enable row level security;
alter table uso            enable row level security;
alter table correos        enable row level security;
alter table cartera        enable row level security;
alter table cartera_actividad enable row level security;
alter table movimientos    enable row level security;

-- ===================== EL CONECTOR DE CLAUDE =====================
-- Un dueño deja entrar a Claude en SU tienda (docs/CONECTOR.md, lib/conector). Cada permiso
-- es una fila de `conector_conexiones`; `creado` se compara con el cambio de contraseña y con
-- «Cerrar todas las sesiones», como la fecha de una sesión (lib/sesionVigente.js).
create table if not exists conector_conexiones (
  id       text primary key,
  negocio  text not null references negocios (slug) on delete cascade,
  usuario  text not null,               -- quién dio el permiso (el usuario de siempre del dueño)
  cliente  text not null,               -- el client_id de OAuth con el que se pidió
  destino  text not null,               -- a dónde volvió: claude.ai, localhost…
  recurso  text not null,               -- para qué dirección vale (…/api/mcp)
  creado   timestamptz not null default now(),
  caduca   timestamptz not null,
  usado    timestamptz,                 -- la última vez, más o menos
  revocado timestamptz                  -- cortada (Ajustes, o un token repetido)
);
create index if not exists conector_conexiones_negocio on conector_conexiones (negocio, creado desc);
create index if not exists conector_conexiones_caduca on conector_conexiones (caduca);

-- Lo que se enseña una vez y aquí solo es su huella (sha256): el código de entrada, los tokens
-- y la confirmación de un aviso o de un cambio de la tarjeta. `usado`: las de un solo uso.
create table if not exists conector_claves (
  huella   text primary key,
  tipo     text not null,               -- codigo | acceso | refresco | confirmacion
  negocio  text not null references negocios (slug) on delete cascade,
  conexion text,
  datos    jsonb not null default '{}'::jsonb,
  creado   timestamptz not null default now(),
  caduca   timestamptz not null,
  usado    timestamptz
);
create index if not exists conector_claves_caduca on conector_claves (caduca);
create index if not exists conector_claves_negocio on conector_claves (negocio);
alter table conector_conexiones enable row level security;
alter table conector_claves     enable row level security;
