-- Las instalaciones anteriores pueden tener tenants_select_public solo para anon.
-- Singer con Google necesita leer el local y queue_open antes de enviar un tema.
-- Se conserva la condición de lectura existente y los permisos de escritura.
begin;

alter policy tenants_select_public on public.tenants
  to anon, authenticated;

commit;
