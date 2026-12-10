# KaraQR web

**Estado:** Vigente  
**Tecnología:** Angular 20, PrimeNG 20, Supabase JS

## Rutas funcionales

| Ruta | Propósito |
| --- | --- |
| `/` | Landing pública. |
| `/home` | Inicio alternativo. |
| `/queue/:tenantId` | Pantalla pública del local y cola. |
| `/join?tenant=...` | Puente hacia KaraQR Singer. |
| `/remote?tenant=...` | Control remoto del operador. |
| `/pairing` | Emparejamiento de una pantalla con un tenant. |
| `/admin/tenant-management` | Gestión de tenants. |
| `/admin/*` | Área administrativa basada en la plantilla Angular. |

## Pantalla pública

La pantalla carga los datos del tenant y la cola, genera la URL de ingreso, actualiza la hora y refresca la cola cada cinco segundos. Distingue los estados `performing`, `called` y `waiting`. Cuando detecta un video de YouTube en el turno `performing`, activa automáticamente el modo presentación.

## Control remoto

El control remoto usa el query param `tenant`; si falta, recurre al tenant configurado en el environment o a `default`. Ofrece operaciones sobre la cola y un interruptor de recepción de temas.

En la columna **YouTube**, la lupa abre el diálogo de búsqueda para solicitudes sin enlace. El botón **Buscar**, junto a los datos de la canción, abre YouTube con el tema, el artista y la palabra «karaoke». El operador puede copiar el enlace del video y usar **Pegar** en el campo **URL de YouTube** antes de guardarlo.

El PIN actual está definido en el cliente y se conserva en `sessionStorage`. Es un control de interfaz, no una barrera de seguridad del backend.

## Gestión de tenants

El módulo permite listar, crear, editar y eliminar tenants, además de mostrar estadísticas derivadas de la cola. Los atributos utilizados son nombre, colores, logo y estado de apertura de la cola.

## Emparejamiento

La pantalla de emparejamiento recibe un código de tenant y navega a `/queue/:tenantId`. Su propósito es facilitar la configuración de una pantalla de proyección sin escribir la URL completa.

## Observaciones

- La pantalla combina polling para la cola y Supabase Realtime para reacciones.
- La ruta `/admin` contiene varias pantallas heredadas de una plantilla (UI kit, ecommerce, bloques, etc.); no todas forman parte del dominio KaraQR.
- La redirección `/join` está implementada tanto en Angular como en `public/_redirects`; conviene definir un único mecanismo de despliegue.
