# Spec Delta

## ADDED Requirements

### Requirement: Supabase SDK dependency
The system **SHALL** usar `@supabase/supabase-js` como cliente de PostgreSQL para la persistencia de leads. The system **SHALL NOT** declarar dependencias de Prisma en `apps/api`.

#### Scenario: Supabase SDK instalado
- **GIVEN** se ejecuta `pnpm install` en el workspace
- **WHEN** se inspecciona `apps/api/package.json`
- **THEN** `@supabase/supabase-js` figura como dependencia runtime
- **AND** no existe ninguna dependencia de Prisma (`prisma`, `@prisma/client`)

### Requirement: SupabaseModule lifecycle
The system **SHALL** proveer un `SupabaseModule` global con `SupabaseService` que inicializa el cliente de Supabase al arrancar y expone su disponibilidad vía `isConnected`.

#### Scenario: Cliente inicializado al arrancar
- **GIVEN** el `.env` define `SUPABASE_URL` y `SUPABASE_SECRET_KEY`
- **WHEN** la API ejecuta `SupabaseService.onModuleInit()`
- **THEN** el cliente de Supabase queda inicializado
- **AND** `SupabaseService.isConnected` retorna `true`

#### Scenario: API arranca sin Supabase configurado
- **GIVEN** `SUPABASE_URL` no está definido en `.env`
- **WHEN** la API inicia
- **THEN** la API arranca correctamente con un warning "SUPABASE_URL not configured"
- **AND** `SupabaseService.isConnected` retorna `false`

## MODIFIED Requirements

### Requirement: Environment file structure
The system **SHALL** tener un archivo `apps/api/.env` con las siguientes secciones:

#### Scenario: Estructura del .env
- **GIVEN** se inspecciona `apps/api/.env`
- **WHEN** se lee el archivo
- **THEN** contiene las secciones: Aplicación, CORS, Firebase Admin SDK, Supabase y Webhook de revalidación (Coolify)
- **AND** `FIREBASE_PROJECT_ID` tiene el valor del proyecto (`api-web-agencia`)
- **AND** `FIREBASE_CLIENT_EMAIL` tiene el email del service account
- **AND** `FIREBASE_PRIVATE_KEY` tiene la private key formateada con `\n`
- **AND** `FIREBASE_STORAGE_BUCKET` es opcional (bucket por defecto si se omite)
- **AND** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` y `SUPABASE_JWKS_URL` están definidos con credenciales de Supabase
- **AND** `REVALIDATION_WEBHOOK_TOKEN` y `COOLIFY_REBUILD_WEBHOOK_URL` configuran el webhook de revalidación del sitio público

#### Scenario: Sin DATABASE_URL ni Prisma
- **GIVEN** se inspecciona `apps/api/.env` y `apps/api/.env.example`
- **WHEN** se buscan referencias a `DATABASE_URL` o Prisma
- **THEN** no existe ninguna: el acceso a PostgreSQL es exclusivamente vía credenciales `SUPABASE_*` consumidas por `@supabase/supabase-js`

## REMOVED Requirements

### Requirement: Prisma client dependency
**Reason**: La spec describía una capa Prisma que nunca fue implementada. El stack real de persistencia para leads es `@supabase/supabase-js` (Supabase PostgreSQL); Firestore cubre usuarios, roles, artículos y categorías vía firebase-admin.
**Migration**: El requisito "Supabase SDK dependency" (ADDED en este delta) documenta la dependencia real del cliente de PostgreSQL.

### Requirement: PrismaModule lifecycle
**Reason**: No existe `PrismaModule` ni `PrismaService` en el código. La conexión a PostgreSQL se gestiona mediante `SupabaseModule`/`SupabaseService` con disponibilidad condicional (`isConnected`).
**Migration**: El requisito "SupabaseModule lifecycle" (ADDED en este delta) documenta el ciclo de vida real del cliente de base de datos.
