# Desarrollo y configuración

**Estado:** Vigente

## Requisitos

- Node.js compatible con las dependencias del monorepo; se recomienda Node 20 LTS.
- npm.
- Un proyecto Supabase con el esquema y políticas requeridos.

## Instalación

Desde el repositorio de Angular:

```bash
npm install
```

## Desarrollo local

```bash
npm start
```

- KaraQR usa `ng serve` (normalmente `http://localhost:4200`).

## Build

```bash
npm run build
```

## Configuración de KaraQR

Los archivos `karaQR/src/environments/environment.ts` y `environment.prod.ts` contienen:

- `supabaseUrl`;
- `supabaseAnonKey`;
- `apiBase` (actualmente apunta a Supabase);
- tenant y URLs por defecto usadas por algunos componentes.

## Alta de cuentas del portal de clientes

Aplica `supabase/migrations/004_tenant_accounts.sql` después de las migraciones anteriores. Usa el mismo proyecto de Supabase Auth que Singer, con el proveedor Google habilitado. En **Authentication → URL Configuration → Redirect URLs**, agrega `https://karaqr.pages.dev/cliente/login` y, para desarrollo, `http://localhost:4200/cliente/login`. Si el portal se publica en otro dominio, agrega su URL exacta de retorno.

En **Authentication → Users**, copia el **User UID** de la cuenta de Google del cliente. Si la cuenta todavía no aparece, el cliente puede usar **Continuar con Google** por primera vez para registrarla en Supabase y verá un aviso hasta que se vincule el local. En el editor SQL, vincula ese UUID al ID del local existente:

```sql
insert into public.tenant_accounts (tenant_id, user_id)
values ('id_del_local', '<uuid_de_la_cuenta>'::uuid);
```

El cliente entra por `/cliente/login` con Google y llega a `/cliente`. La política RLS permite a cada cuenta leer únicamente su vínculo y reserva las altas a la administración. Los enlaces del portal llevan a los aplicativos existentes, que conservan sus controles de acceso actuales.

## Precauciones

- Una clave `anon` de Supabase puede estar en el frontend, pero sólo es segura si RLS restringe correctamente todas las operaciones.
- No documentar ni copiar secretos de servidor (`service_role`) en el repositorio.
