# Pruebas y despliegue

**Estado:** Vigente con infraestructura por confirmar

## Verificaciones locales

```bash
npm run build
npm test
```

Ejecuta los comandos desde el repositorio Angular. Para las pruebas de integración, inicia también Singer siguiendo la guía de su repositorio.

## Matriz mínima funcional

### Integración

- Abrir `/queue/{tenant}` en KaraQR.
- Escanear o abrir el QR generado y comprobar que Singer conserva el tenant.
- Iniciar sesión como invitado y con Google.
- Agregar una canción y verificar que aparece sólo en la cola del tenant correcto.
- Cerrar la fila y validar los dos puntos de entrada: formulario y favoritos.
- Ejecutar llamar/iniciar/pausar/reordenar desde el control remoto.
- Confirmar reproducción de YouTube en la pantalla.
- Enviar reacciones y comentarios desde dos dispositivos.

### Seguridad

- Intentar leer y modificar datos de otro tenant.
- Intentar operaciones administrativas sin autorización de operador.
- Verificar políticas de `favorite_songs` con dos usuarios.
- Confirmar que nunca se expone una clave `service_role`.

### Responsive y compatibilidad

- Control remoto en 360 px, 768 px y escritorio.
- Singer en Android/iOS y orientación vertical.
- Recuperación de sesión y tenant tras cerrar/reabrir el navegador.
- Reconexión Realtime después de pérdida temporal de red.

## Destinos observados

- Singer producción: `https://karaqr-singer.pages.dev` aparece en environment y redirecciones.
- KaraQR producción: el dominio exacto no queda definido de forma única en el repositorio.
- Staging: `https://staging.karaqr.com` aparece como configuración de Singer, pero no se puede confirmar que exista.

## Despliegue

Los artefactos se generan en los directorios de build de Angular y Vite. No se encontró una definición CI/CD completa en la raíz. Antes de desplegar se debe documentar:

- proveedor y proyecto de hosting de cada aplicación;
- variables de entorno configuradas en el proveedor;
- reglas SPA para reescritura de rutas;
- dominios autorizados para OAuth en Supabase;
- migraciones de base de datos asociadas a la versión.

## Criterio de salida

Un cambio no debe considerarse desplegable sólo porque compile. Para KaraQR se requiere al menos build Angular y flujo de cola; para Singer, build TypeScript/Vite, autenticación, tenant y envío de canción.
