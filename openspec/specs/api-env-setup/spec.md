# Capability: api-env-setup

## Purpose

Configurar las variables de entorno de la API NestJS para que Firebase Admin SDK se inicialice correctamente y el cliente de Supabase (`@supabase/supabase-js`) quede disponible para la persistencia de leads.

## Requirements

### Requirement: Firebase Admin SDK initialization
The system **SHALL** initialize Firebase Admin SDK con credenciales de service account al iniciar la API.

#### Scenario: API inicia con Firebase Admin SDK
- **GIVEN** el archivo `apps/api/.env` existe con `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY`
- **WHEN** la API ejecuta `npm run start:dev`
- **THEN** `FirebaseService.onModuleInit()` completa sin errores
- **AND** el log muestra "Firebase Admin SDK initialized successfully"

#### Scenario: API falla sin credenciales de Firebase
- **GIVEN** el archivo `.env` no existe o falta alguna de las 3 variables de Firebase
- **WHEN** la API intenta iniciar
- **THEN** `FirebaseService.onModuleInit()` lanza Error "Firebase configuration is incomplete"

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

### Requirement: .env file security
The system **SHALL** excluir el archivo `.env` del control de versiones.

#### Scenario: .env en gitignore
- **GIVEN** se verifica `.gitignore` de `apps/api/`
- **WHEN** se busca la entrada `.env`
- **THEN** `.env` está excluido del tracking de git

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
