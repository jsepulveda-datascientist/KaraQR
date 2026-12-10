-- Ejecutar en una base de prueba después de 001 y 002.
-- La transacción revierte el tenant y las solicitudes de prueba.
begin;

do $$
declare
  test_tenant text := 'test-' || gen_random_uuid()::text;
begin
  insert into public.tenants (id, display_name)
  values (test_tenant, 'Prueba de cierre de fila');

  insert into public.queue (tenant_id, name, title_raw)
  values (test_tenant, 'Cantante de prueba', 'Tema con fila abierta');

  update public.tenants set queue_open = false where id = test_tenant;

  begin
    insert into public.queue (tenant_id, name, title_raw)
    values (test_tenant, 'Cantante de prueba', 'Tema con fila cerrada');
    raise exception 'Se permitió una solicitud con la fila cerrada';
  exception
    when check_violation then
      if SQLERRM <> 'La fila está cerrada y no acepta nuevos temas en este momento' then
        raise;
      end if;
  end;

  update public.tenants set queue_open = true where id = test_tenant;

  insert into public.queue (tenant_id, name, title_raw)
  values (test_tenant, 'Cantante de prueba', 'Tema con fila reabierta');

  if (select count(*) from public.queue where tenant_id = test_tenant) <> 2 then
    raise exception 'La fila debía conservar exactamente las dos solicitudes aceptadas';
  end if;
end;
$$;

rollback;
