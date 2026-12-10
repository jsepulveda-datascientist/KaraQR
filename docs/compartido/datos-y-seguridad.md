# Datos y seguridad

**Estado:** Vigente con puntos por confirmar

## Tablas observadas

### `tenants`

| Campo | Uso |
| --- | --- |
| `id` | Identificador estable usado en URLs y relaciones. |
| `display_name` | Nombre visible del local. |
| `primary_hex` / `accent_hex` | Identidad visual. |
| `logo_url` | Logo opcional. |
| `queue_open` | Permite o bloquea nuevas solicitudes. |
| `created_at` | Fecha de creación. |

### `queue`

| Campo | Uso |
| --- | --- |
| `id` | Identificador de entrada; el código no es consistente entre `uuid` y `number`, debe confirmarse el tipo real. |
| `tenant_id` | Aislamiento lógico del local. |
| `name` | Nombre del cantante. |
| `title_raw` | Canción y artista en texto libre. |
| `youtube_url` | Video opcional. |
| `status` | `waiting`, `called`, `performing` o `done`. |
| `created_at` | Orden base de la cola. |

### `favorite_songs`

| Campo | Uso |
| --- | --- |
| `id` | UUID del favorito. |
| `user_id` | Referencia a `auth.users`. |
| `song_title` / `artist_name` | Canción. |
| `youtube_url` | Video opcional. |
| `created_at` | Orden de creación. |

## Supabase Auth

El login con Google crea una sesión real de Supabase. Los invitados sólo existen en `localStorage` y no deben recibir permisos equivalentes a un usuario autenticado.

## Supabase Realtime

- Cambios de cola: suscripción a `postgres_changes` en KaraQR.
- Reacciones/comentarios: eventos `broadcast` por canal de tenant.
- Las reacciones no quedan persistidas según el código observado.

## Riesgos actuales

1. El SQL histórico define políticas públicas amplias para `anon`, incluso actualización y borrado de cola. Debe verificarse el RLS real de producción.
2. El PIN del operador (`1234`) está embebido en Angular y no autoriza operaciones en el backend.
3. El aislamiento por tenant depende en varios puntos de filtros enviados desde el cliente. RLS debe imponer el mismo límite en servidor.
4. Singer guarda usuario y tenant en `localStorage`; esos valores son modificables por el usuario.
5. Los tipos de `queue.id` difieren entre archivos (`uuid`, `number`), lo que indica deuda de tipado.
6. El script SQL conservado tiene fragmentos incompletos y no debe ejecutarse como migración de producción.

## Recomendaciones prioritarias

- Exportar el esquema real y las políticas de Supabase a migraciones versionadas.
- Reemplazar el PIN local por autorización de operador verificable en backend.
- Generar tipos de Supabase desde el esquema real y compartir contratos entre las aplicaciones.
- Probar RLS con usuarios anónimos, autenticados e intentos entre tenants.
