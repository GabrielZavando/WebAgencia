# user-profiles Specification

## Purpose

Gestionar el ciclo de vida del perfil de usuario en Firestore: provisionamiento con keying canónico `users/{uid}` (doc ID = Firebase Auth uid), idempotencia del seed de admin, auto-migración de perfiles legacy (doc ID auto-generado) en login, y recuperación del perfil propio vía `GET /api/v1/auth/me`.

## Requirements

### Requirement: Perfil keyeado por uid de Firebase Auth
Todo provisionamiento de perfil de usuario (seed de admin y auto-provisión en `POST /api/v1/auth/login` para usuarios nuevos) MUST escribir el documento en `users/{uid}` usando el uid de Firebase Auth como doc ID, de forma idempotente. El campo `email` MUST permanecer en el documento para soportar queries existentes por email.

#### Scenario: Seed de admin crea perfil con doc ID = uid
- **WHEN** el seed de admin (`create-admin-user`) se ejecuta para un usuario de Firebase Auth con uid `U` y no existe `users/U`
- **THEN** se crea el documento `users/U` con `role: 'admin'`, `email`, `full_name`, `is_active` y timestamps, y el doc ID es exactamente `U`

#### Scenario: Seed de admin es idempotente
- **WHEN** el seed de admin se re-ejecuta para un uid `U` que ya tiene perfil `users/U`
- **THEN** no se crea documento duplicado y el perfil existente queda con `role: 'admin'` e `is_active: true` actualizados

#### Scenario: Auto-provisión en login usa keying uid
- **WHEN** un usuario de Firebase Auth sin perfil inicia sesión vía `POST /api/v1/auth/login`
- **THEN** se crea `users/{uid}` con `role: 'editor'` y el doc ID es el uid del token

### Requirement: Auto-migración de perfiles legacy en login
Cuando en login no exista `users/{uid}` pero sí un documento legacy de la misma cuenta (doc ID auto-generado identificado por query `email == token.email`), el sistema MUST migrar el contenido del documento legacy a `users/{uid}` (sobrescribiendo con los datos legacy conservando su rol y timestamps) y MUST eliminar el documento legacy, retornando el perfil con id = uid.

#### Scenario: Login migra perfil legacy auto-ID
- **WHEN** un usuario con uid `U` y email `E` inicia sesión, no existe `users/U`, pero existe un doc legacy auto-ID con campo `email == E` y `role: 'editor'`
- **THEN** el contenido del doc legacy queda disponible en `users/U` con el mismo `role`, el doc legacy es eliminado y la respuesta de login retorna `data.user.id === 'U'`

#### Scenario: Login sin legacy crea perfil nuevo
- **WHEN** un usuario inicia sesión sin `users/{uid}` ni documento legacy por email
- **THEN** se crea `users/{uid}` con `role: 'editor'` (sin documento intermedio auto-ID)

### Requirement: Recuperación del perfil propio
`GET /api/v1/auth/me` con ID token válido MUST retornar el perfil del usuario autenticado leyendo `users/{uid}` (uid del token como doc ID) dentro del envelope `{ data }`.

#### Scenario: Perfil existente
- **WHEN** `GET /api/v1/auth/me` recibe un Bearer token válido de un usuario con perfil `users/{uid}`
- **THEN** responde 200 con `data.id === uid` y los campos del perfil (`email`, `full_name`, `role`, `avatar_url`, `is_active`, timestamps)

#### Scenario: Sin perfil
- **WHEN** `GET /api/v1/auth/me` recibe un Bearer token válido de un usuario sin perfil en Firestore
- **THEN** responde 404 con mensaje "Usuario no encontrado"
