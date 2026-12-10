# Arquitectura técnica

**Estado:** Vigente según el código observado  
**Última revisión:** 8 de diciembre de 2026

## Vista general

```text
Cantante (KaraQR Singer / Vue)
        |  SQL, Auth y Realtime por HTTPS/WSS
        v
Supabase (Postgres + Auth + Realtime)
        ^
        |  SQL, RPC y Realtime por HTTPS/WSS
Pantalla/operador (KaraQR / Angular)
```

No hay una API REST intermedia en el repositorio. Ambos clientes usan la clave pública `anon` y acceden a Supabase con `@supabase/supabase-js`.

## KaraQR

- Angular standalone components y lazy loading.
- PrimeNG para componentes de interfaz.
- `QueueService` para CRUD, polling, RPC y suscripción a cambios.
- `TenantService` para configuración y estadísticas de tenants.
- `ReactionsService` para broadcasts efímeros.
- YouTube IFrame API para la presentación.

## KaraQR Singer

- Vue 3 con Composition API y Vue Router.
- Quasar como sistema de interfaz.
- `SupabaseService` como singleton para base de datos y Auth.
- `QueueService` para operaciones de cola.
- `ReactionsService` para broadcasts.
- Composables `useTenant`, `useUser` y `useQueue` para estado y flujos compartidos.

## Integración por tenant

- Datos persistentes: columna `tenant_id` en `queue`.
- Configuración: fila con `id` en `tenants`.
- Reacciones: canal Realtime nombrado por tenant.
- Navegación Singer: query param `tenant` y `localStorage`.

## Estados de la cola

```text
waiting -> called -> performing -> done
```

Las RPC controlan transiciones y orden. El código también permite devolver una entrada terminada a `waiting`.

## RPC observadas

- `karaqr_call_next(p_tenant)`
- `karaqr_toggle_pause(p_tenant)`
- `karaqr_start_performance(p_tenant)`
- `karaqr_move_queue_entry(p_tenant, p_entry, p_direction)`

El SQL conservado en `docs/obsoleto` no define todas estas funciones ni refleja todos los campos actuales; no debe tratarse como migración reproducible.

## Discrepancia Metabase/Supabase

La descripción inicial del proyecto menciona Metabase. Sin embargo, no hay dependencias, endpoints, embeds ni configuración de Metabase. La arquitectura verificable es Supabase. Si Metabase existe en producción, debe documentarse su función y conexión como componente externo.
