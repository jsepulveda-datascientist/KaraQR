# Estado de la documentación

**Revisión:** 8 de diciembre de 2026

## Resultado de la reorganización

- Cada repositorio conserva su documentación funcional y técnica en su propia carpeta `docs/`. KaraQR mantiene la referencia compartida en `docs/compartido/`.
- Las bitácoras de implementaciones de 2025 quedaron en `docs/historico/2025`.
- Los textos contradichos por el código quedaron en `docs/obsoleto`.
- Los README de cada aplicación enlazan a su índice local. Singer referencia la documentación compartida de KaraQR.

## Discrepancias pendientes

| Tema | Estado observado | Acción pendiente |
| --- | --- | --- |
| Backend “Metabase” | El código usa Supabase; no hay integración Metabase. | Confirmar arquitectura externa o corregir denominación. |
| Esquema de base de datos | El SQL existente está incompleto y no coincide con todos los servicios. | Exportar esquema/RLS real como migraciones. |
| Tipo de `queue.id` | El esquema desplegado confirma UUID. Angular y Singer lo representan como cadena. | Los valores del enum y las firmas RPC en Angular provienen de la migración inicial. |
| Apertura de fila | Anotarse y Favoritos validan `queue_open` en el servicio común. | [Migración 002](../../supabase/migrations/002_enforce_queue_open.sql) aplicada y prueba SQL aprobada. Aviso de cierre verificado en Anotarse. Favoritos validado con la fila abierta y cerrada tras la [migración 003](../../supabase/migrations/003_allow_authenticated_tenant_reads.sql). |
| Seguridad de operador | PIN fijo en el cliente y políticas históricas abiertas. | Implementar autorización de servidor. |
| PWA Singer | Hay manifest/configuración Quasar, pero el build activo es Vite. | Verificar instalación/offline o integrar plugin PWA. |
| URLs de producción | Singer es consistente en redirecciones; KaraQR y staging no. | Registrar dominios oficiales. |
| Pruebas Singer | La suite cubre redirecciones, el servicio de cola y las respuestas de Realtime con dobles de Supabase. | Validar OAuth, Realtime y el trigger de cola en un entorno de prueba. |
| Configuración duplicada | Singer define Supabase en `.env` y en código. | Elegir una única fuente. |

## Criterio de obsolescencia aplicado

Se marcó como obsoleto un documento cuando cumplía al menos una condición:

- describe una API REST que no existe en el repositorio;
- usa puertos, URLs o tenants por defecto contradichos por la configuración actual;
- corresponde al changelog de una plantilla y no al producto;
- documenta interfaces/esquema que ya no coinciden con los contratos usados;
- fue reemplazado por esta documentación consolidada y contiene instrucciones operativas riesgosas.

No se eliminaron archivos. Los documentos históricos pueden contener detalles todavía útiles, pero requieren validación contra el código antes de reutilizarlos.
