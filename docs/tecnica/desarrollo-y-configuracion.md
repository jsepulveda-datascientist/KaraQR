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

## Precauciones

- Una clave `anon` de Supabase puede estar en el frontend, pero sólo es segura si RLS restringe correctamente todas las operaciones.
- No documentar ni copiar secretos de servidor (`service_role`) en el repositorio.
