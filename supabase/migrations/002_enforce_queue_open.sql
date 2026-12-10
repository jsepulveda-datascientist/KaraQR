-- SINGER-002. Exige que la fila esté abierta cuando se inserta una solicitud.
-- Requiere public.tenants.queue_open y public.queue de la migración 001.
begin;

create or replace function public.karaqr_require_open_queue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_open boolean;
begin
  -- Coordina el alta con una actualización concurrente del tenant.
  select queue_open into is_open
  from public.tenants
  where id = new.tenant_id
  for share;

  if not found then
    raise exception 'No se encontró el local para esta solicitud' using errcode = '23503';
  end if;

  if is_open is distinct from true then
    raise exception 'La fila está cerrada y no acepta nuevos temas en este momento'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.karaqr_require_open_queue() from public;

create trigger karaqr_require_open_queue
before insert on public.queue
for each row execute function public.karaqr_require_open_queue();

commit;
