-- KaraQR. Instalación inicial en un proyecto Supabase sin tablas de KaraQR.
-- Supabase proporciona auth.users y los roles anon y authenticated.
-- La demo queda disponible desde la primera instalación.
-- Las actualizaciones de una instalación existente se agregan como migraciones posteriores.

begin;

-- UUID de las entradas de cola y de las canciones favoritas.
create extension if not exists "pgcrypto";

-- Estados utilizados por Angular y Singer.
create type public.queue_status as enum ('waiting', 'called', 'performing', 'done');

-- Locales y sus datos de presentación.
create table public.tenants (
  id           text primary key,                 -- ej: 'default', 'boliche_x'
  display_name text not null,
  primary_hex  text default '#00B8FF',
  accent_hex   text default '#FF3FA4',
  logo_url     text,
  queue_open   boolean not null default true,   -- Permite recibir nuevas solicitudes
  created_at   timestamptz not null default now()
);


-- Solicitudes de canciones por local.
create table public.queue (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   text not null references public.tenants(id) on delete cascade,
  name        text not null,         -- nombre de la persona
  title_raw   text not null,         -- texto libre: "Artista - Canción" o lo que escriba
  youtube_url text,                  -- opcional (puede venir vacío)
  status      public.queue_status not null default 'waiting',
  created_at  timestamptz not null default now()
);

-- Índices útiles
create index idx_queue_tenant_status_created
  on public.queue (tenant_id, status, created_at asc);
create index idx_queue_tenant_created
  on public.queue (tenant_id, created_at asc);

-- Favoritos de usuarios registrados en Supabase Auth.
create table public.favorite_songs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  song_title  text not null,
  artist_name text not null,
  youtube_url text,
  created_at  timestamptz not null default now()
);

-- Políticas de acceso de la instalación inicial.
alter table public.tenants enable row level security;
alter table public.queue enable row level security;
alter table public.favorite_songs enable row level security;

-- Invitados y usuarios con Google consultan el local y el estado de su cola.
create policy tenants_select_public on public.tenants
  for select to anon, authenticated using (true);

-- Ambos tipos de usuarios pueden consultar y enviar solicitudes.
create policy queue_select_public on public.queue
  for select to anon, authenticated using (true);
create policy queue_insert_public on public.queue
  for insert to anon, authenticated with check (true);

-- Permisos de prototipo que usa el panel actual de Angular.
-- El rol anon tiene acceso de escritura amplio. Revisar estos permisos
-- al incorporar autorización de operador en la base.
create policy tenants_insert_public on public.tenants
  for insert to anon with check (true);
create policy tenants_update_public on public.tenants
  for update to anon using (true) with check (true);
create policy queue_update_public on public.queue
  for update to anon using (true) with check (true);
create policy queue_delete_public on public.queue
  for delete to anon using (true);

-- Cada usuario autenticado administra sus propias canciones favoritas.
create policy "Users can manage their favorite songs" on public.favorite_songs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Funciones RPC utilizadas por el control remoto de Angular.
-- Llamar al siguiente turno.
-- Finaliza el turno llamado o en curso y llama a la primera entrada en espera.
create or replace function public.karaqr_call_next(p_tenant text)
returns void
language plpgsql
as $$
begin
  -- cerrar el actual
  update public.queue
     set status = 'done'
   where tenant_id = p_tenant
     and status in ('called','performing');

  -- promover al siguiente a CALLED (no performing)
  update public.queue
     set status = 'called'
   where id = (
     select id
       from public.queue
      where tenant_id = p_tenant
        and status = 'waiting'
      order by created_at asc
      limit 1
   );
end;
$$;

-- Iniciar el turno llamado. Se conserva el permiso del panel actual.
create or replace function public.karaqr_start_performance(p_tenant text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  -- Finaliza cualquier performance activo
  update public.queue
     set status = 'done'
   where tenant_id = p_tenant
     and status = 'performing';

  -- Toma el primero en "called"
  select id
    into v_id
    from public.queue
   where tenant_id = p_tenant
     and status = 'called'
   order by created_at asc
   limit 1;

  if v_id is null then
    -- Nada que iniciar
    return null;
  end if;

  update public.queue
     set status = 'performing'
   where id = v_id;

  return v_id;
end;
$$;

grant execute on function public.karaqr_start_performance(text) to anon, authenticated;

-- Pausar/retomar: performing <-> called
create or replace function public.karaqr_toggle_pause(p_tenant text)
returns void language plpgsql as $$
begin
  update public.queue
     set status = case when status = 'performing' then 'called'::public.queue_status
                       else 'performing'::public.queue_status end
   where id = (
     select id from public.queue
      where tenant_id = p_tenant and status in ('performing','called')
      order by created_at asc limit 1
   );
end$$;

-- Reordenar manualmente la cola (solo entradas en waiting)
-- p_direction: 'up' para adelantar, 'down' para retrasar
create or replace function public.karaqr_move_queue_entry(
  p_tenant text,
  p_entry uuid,
  p_direction text
)
returns boolean
language plpgsql
as $$
declare
  v_current_created timestamptz;
  v_target_id uuid;
  v_target_created timestamptz;
begin
  if p_direction not in ('up', 'down') then
    return false;
  end if;

  select created_at
    into v_current_created
    from public.queue
   where tenant_id = p_tenant
     and id = p_entry
     and status = 'waiting';

  if not found then
    return false;
  end if;

  if p_direction = 'up' then
    select id, created_at
      into v_target_id, v_target_created
      from public.queue
     where tenant_id = p_tenant
       and status = 'waiting'
       and created_at < v_current_created
     order by created_at desc
     limit 1;
  else
    select id, created_at
      into v_target_id, v_target_created
      from public.queue
     where tenant_id = p_tenant
       and status = 'waiting'
       and created_at > v_current_created
     order by created_at asc
     limit 1;
  end if;

  if v_target_id is null then
    return false;
  end if;

  update public.queue
     set created_at = v_target_created
   where id = p_entry;

  update public.queue
     set created_at = v_current_created
   where id = v_target_id;

  return true;
end;
$$;

-- Datos de demostración de la primera instalación.
insert into public.tenants (id, display_name, primary_hex, accent_hex, logo_url)
values ('default','KaraQR – Demo','#00B8FF','#FF3FA4', null);

-- Tres turnos de ejemplo para probar la pantalla y el control remoto.
insert into public.queue (tenant_id, name, title_raw, youtube_url, status)
values
('default','Carla','Alanis Morissette - Ironic','https://www.youtube.com/watch?v=Jne9t8sHpUc','performing'),
('default','Diego','Oasis - Wonderwall',null,'waiting'),
('default','Paula','The Cranberries - Zombie',null,'waiting');

commit;



