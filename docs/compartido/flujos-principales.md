# Flujos funcionales principales

**Estado:** Vigente  
**Última revisión:** 8 de diciembre de 2026

## 1. Ingreso del cantante

1. El local muestra la pantalla `/queue/{tenantId}` con un QR.
2. El QR dirige a `/join?tenant={tenantId}` en KaraQR web.
3. KaraQR redirige a `https://karaqr-singer.pages.dev/login?tenant={tenantId}`.
4. Singer guarda el tenant en `localStorage`.
5. El usuario entra con Google o como invitado.
6. Singer conserva la sesión local y lleva al usuario al inicio.

## 2. Solicitud de canción

1. El cantante abre **Anotarse** o agrega un favorito a la cola.
2. Indica canción, artista y, opcionalmente, un enlace de YouTube.
3. El sistema valida que exista un tenant.
4. El servicio compartido de Singer consulta `tenants.queue_open` para Anotarse y Favoritos. Si la fila está cerrada, detiene el envío.
5. Se inserta una fila en `queue` con estado `waiting`.
6. La aplicación confirma el envío.

El trigger de la [migración 002](../../supabase/migrations/002_enforce_queue_open.sql) comprueba la regla al insertar. La migración está aplicada y la prueba SQL de apertura, cierre y reapertura pasó. En Singer, se verificó el aviso de cierre desde Anotarse y el comportamiento con la fila abierta y cerrada desde Favoritos. La [migración 003](../../supabase/migrations/003_allow_authenticated_tenant_reads.sql) habilita la lectura del local con sesión de Google.

## 3. Operación de la cola

1. El operador abre `/remote?tenant={tenantId}`.
2. Ingresa el PIN del control remoto.
3. Puede llamar al siguiente cantante, iniciar o pausar la presentación, reordenar entradas en espera, editar el enlace de YouTube, reiniciar una entrada terminada y eliminar entradas.
4. Puede abrir o cerrar la recepción de nuevas canciones mediante `tenants.queue_open`.
5. La pantalla pública actualiza la cola periódicamente y presenta el turno actual.

## 4. Presentación en pantalla

1. La pantalla del tenant consulta la cola.
2. Identifica una entrada `performing` y otra `called`.
3. Si la entrada en presentación tiene una URL válida de YouTube, activa el reproductor de pantalla completa.
4. Si no hay video, mantiene la vista de cola.
5. Las reacciones recibidas por Realtime se muestran en la pantalla.

## 5. Reacciones

1. Singer y la pantalla se conectan al canal de Supabase Realtime del tenant.
2. El cantante envía una reacción o comentario por broadcast.
3. La pantalla recibe el evento, actualiza contadores y alimenta la animación visual.
4. Los servicios aplican reconexión con espera progresiva ante fallos.

Las reacciones son efímeras: no se observó una tabla que las persista.

## 6. Favoritos

1. Un usuario autenticado con Google abre **Favoritos**.
2. Puede crear, editar o eliminar canciones guardadas.
3. Los registros se almacenan en `favorite_songs` asociados a `auth.users`.
4. Desde un favorito puede iniciar el flujo para agregar la canción a la cola.

Los invitados no tienen un usuario de Supabase Auth y, por tanto, no disponen de persistencia equivalente para favoritos.
