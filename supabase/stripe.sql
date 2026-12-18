-- Ejecutar antes de habilitar los cobros. Solo el servidor accede con service_role.
create table if not exists public.cobros_stripe (
  tienda text primary key references public.negocios(slug) on delete cascade,
  cliente text unique,
  suscripcion text unique,
  turno uuid,
  hasta timestamptz,
  actualizado timestamptz not null default now()
);
alter table public.cobros_stripe enable row level security;
revoke all on public.cobros_stripe from public, anon, authenticated;
grant select, insert, update, delete on public.cobros_stripe to service_role;

-- Checkout, portal y eventos de una misma tienda no deciden en paralelo.
-- Si muere la función de Vercel, el turno caduca. Un proceso viejo no puede escribir.
create or replace function public.reservar_cobro(p_tienda text, p_turno uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.cobros_stripe as c (tienda, turno, hasta)
  values (p_tienda, p_turno, now() + interval '90 seconds')
  on conflict (tienda) do update set turno = excluded.turno, hasta = excluded.hasta
  where c.turno is null or c.hasta < now();
  return found;
end;
$$;

-- El vínculo y el plan cambian en una sola transacción. No sobrescribir el resto de Ajustes.
create or replace function public.aplicar_cobro(p_tienda text, p_turno uuid, p_cliente text,
  p_suscripcion text, p_plan text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  anterior text;
  anterior_sub text;
begin
  if p_plan is null or p_plan not in ('gratis','basico','pro') or
     (p_plan = 'gratis') <> (p_suscripcion is null) then
    raise exception 'Plan o suscripción no válido';
  end if;
  select suscripcion into anterior_sub from public.cobros_stripe
    where tienda=p_tienda and cliente=p_cliente and turno=p_turno and hasta>now() for update;
  if not found then raise exception 'Turno o cliente incorrecto'; end if;
  select config->>'plan' into anterior from public.negocios where slug=p_tienda for update;
  if anterior_sub is null and anterior is distinct from 'gratis' then
    raise exception 'Plan gestionado manualmente';
  end if;
  update public.cobros_stripe set suscripcion=p_suscripcion, actualizado=now() where tienda=p_tienda;
  if anterior is not distinct from p_plan then return false; end if;
  update public.negocios set config=jsonb_set(config,'{plan}',to_jsonb(p_plan)) where slug=p_tienda;
  insert into public.auditoria (negocio, usuario, rol, accion, detalle)
    values (p_tienda, 'stripe', 'reloj', 'config', 'Stripe plan=' || p_plan);
  insert into public.plataforma as p (clave, valor) values ('refrescar_pases', jsonb_build_array(p_tienda))
    on conflict (clave) do update set valor=p.valor || excluded.valor, actualizado=now()
    where not (p.valor ? p_tienda);
  return true;
end;
$$;
revoke execute on function public.reservar_cobro(text,uuid), public.aplicar_cobro(text,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.reservar_cobro(text,uuid), public.aplicar_cobro(text,uuid,text,text,text) to service_role;
