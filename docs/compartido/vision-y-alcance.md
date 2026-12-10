# Visión y alcance

**Estado:** Vigente  
**Última revisión:** 8 de diciembre de 2026

KaraQR coordina una experiencia de karaoke multi-tenant. Cada local tiene su propia cola, identidad visual y operación independiente. El sistema se divide en una aplicación web para el local y una aplicación web móvil para los cantantes.

## Actores

- **Cantante:** accede desde un QR, inicia sesión, solicita una canción y participa con reacciones.
- **Operador del local:** controla la cola y el turno actual desde el control remoto.
- **Público:** consulta la pantalla del local, ve los próximos turnos y las reacciones.
- **Administrador de plataforma:** crea y mantiene tenants desde el área administrativa de KaraQR.

## Componentes del producto

### KaraQR web

Aplicación Angular orientada a pantallas y operación. Incluye:

- pantalla pública de cola por tenant;
- reproducción del video de YouTube del turno en curso;
- QR para ingresar a KaraQR Singer;
- visualización de reacciones en tiempo real;
- control remoto protegido por PIN;
- gestión de tenants;
- emparejamiento de una pantalla con un tenant.

### KaraQR Singer

Aplicación Vue 3 + Quasar pensada para el teléfono. Incluye:

- acceso por tenant desde el QR;
- autenticación con Google o como invitado;
- solicitud de canciones con enlace opcional de YouTube;
- favoritos para usuarios autenticados con Supabase;
- reacciones y comentarios en tiempo real;
- perfil y nombre artístico;
- vista informativa de cupones.

## Multi-tenant

El tenant identifica el local. KaraQR web lo recibe principalmente como segmento de ruta (`/queue/:tenantId`) o query param (`/remote?tenant=...`). Singer lo recibe como `?tenant=...`, lo conserva en `localStorage` y lo propaga al navegar.

No existe un tenant funcional por defecto en Singer: sin un tenant válido, la aplicación solicita escanear el QR del establecimiento.

## Fuera de alcance observado

- No existe un servidor REST propio dentro de este repositorio.
- No se encontró una integración con Metabase en el código. Las aplicaciones consumen Supabase directamente. Debe confirmarse si Metabase es un servicio externo no versionado o una referencia nominal al backend.
- La página de cupones presenta ejemplos; no se observó persistencia ni canje de cupones.
