# Documentación de KaraQR web

Este directorio cubre la aplicación Angular y mantiene la referencia compartida por ambas aplicaciones.

## Por dónde empezar

- [Pantalla pública, control remoto y gestión de tenants](funcional/karaqr-web.md)
- [Desarrollo y configuración de Angular](tecnica/desarrollo-y-configuracion.md)
- [Pruebas de Angular e integración](tecnica/pruebas-y-despliegue.md)
- [Visión y alcance](compartido/vision-y-alcance.md)
- [Flujos compartidos, incluido el ingreso por QR](compartido/flujos-principales.md)
- [Arquitectura y estados de la cola](compartido/arquitectura.md)
- [Supabase, datos y seguridad](compartido/datos-y-seguridad.md)
- [Discrepancias y decisiones pendientes](compartido/estado-documentacion.md)

## Estados documentales

| Estado | Significado |
| --- | --- |
| Vigente | Describe el código observado el 8 de diciembre de 2026. |
| Histórico | Registra una implementación o sesión anterior. Puede explicar por qué existe algo, pero no define el comportamiento actual. |
| Obsoleto | Contradice el código actual, contiene comandos no disponibles o fue reemplazado. No debe usarse para operar el sistema. |
| Por confirmar | No puede resolverse sólo con el repositorio. |

Los documentos de [histórico](historico/README.md) y [obsoleto](obsoleto/README.md) no se eliminaron. La clasificación permite revisarlos antes de decidir su eliminación.

## Criterio de mantenimiento

Cuando cambie una funcionalidad, debe actualizarse primero el documento vigente correspondiente. Los resúmenes de implementación pueden agregarse a `historico`, pero no deben convertirse en una segunda fuente de verdad.
