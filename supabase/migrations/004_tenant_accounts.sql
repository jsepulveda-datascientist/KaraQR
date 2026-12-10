-- Una cuenta de Supabase Auth por local. Las altas se realizan desde el Dashboard.
begin;

create table public.tenant_accounts (
  tenant_id text primary key references public.tenants(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade
);

alter table public.tenant_accounts enable row level security;

revoke all on table public.tenant_accounts from public, anon, authenticated;
grant select on table public.tenant_accounts to authenticated;
grant all on table public.tenant_accounts to service_role;

create policy tenant_accounts_read_own
  on public.tenant_accounts for select to authenticated
  using (user_id = (select auth.uid()));

commit;
