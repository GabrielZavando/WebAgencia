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

### Requirement: Actualización del perfil propio

`PATCH /api/v1/auth/me` con ID token válido MUST actualizar el documento `users/{uid}` del usuario autenticado (uid del token como doc ID) aceptando únicamente `full_name` y `avatar_url`, y MUST retornar el perfil actualizado dentro del envelope `{ data }` con `updated_at` refrescado.

#### Scenario: Actualización exitosa de full_name

- **WHEN** `PATCH /api/v1/auth/me` recibe un Bearer token válido con `{ "full_name": "Ana Pérez" }`
- **THEN** responde 200 con `data.full_name === "Ana Pérez"` y `data.id === uid`
- **AND** el documento `users/{uid}` queda con el nuevo `full_name` y `updated_at` posterior al anterior

#### Scenario: Actualización exitosa de avatar_url

- **WHEN** `PATCH /api/v1/auth/me` recibe un Bearer token válido con `{ "avatar_url": "https://storage.googleapis.com/bucket/media/abc.png" }`
- **THEN** responde 200 con `data.avatar_url` igual a la URL enviada
- **AND** el documento `users/{uid}` persiste ese valor

#### Scenario: Petición sin token

- **WHEN** `PATCH /api/v1/auth/me` se invoca sin header `Authorization` o con un token inválido
- **THEN** responde 401 y no modifica ningún documento

#### Scenario: Usuario autenticado sin perfil

- **WHEN** `PATCH /api/v1/auth/me` recibe un Bearer token válido de un usuario sin documento `users/{uid}`
- **THEN** responde 404 con mensaje "Usuario no encontrado"

### Requirement: El perfil propio no altera campos de privilegio

El endpoint de actualización del perfil propio MUST rechazar cualquier campo distinto de `full_name` y `avatar_url`. En particular MUST rechazar `role`, `is_active` y `email`, de modo que ningún usuario pueda elevar su propio rol ni cambiar su identidad desde su perfil.

#### Scenario: Intento de cambiar el rol propio

- **WHEN** `PATCH /api/v1/auth/me` recibe un Bearer token válido de un editor con `{ "role": "admin" }`
- **THEN** responde 400 y el campo `role` del documento `users/{uid}` permanece `editor`

#### Scenario: Intento de cambiar is_active o email

- **WHEN** `PATCH /api/v1/auth/me` recibe `{ "is_active": false }` o `{ "email": "otro@ejemplo.com" }` con un token válido
- **THEN** responde 400 y ningún campo del documento `users/{uid}` cambia

#### Scenario: Body vacío

- **WHEN** `PATCH /api/v1/auth/me` recibe un body sin `full_name` ni `avatar_url` con un token válido
- **THEN** responde 400 y el documento `users/{uid}` no se modifica

### Requirement: Persistencia del avatar del usuario

El campo `avatar_url` MUST persistirse en `users/{uid}` como la URL pública del medio seleccionado, MUST aceptar `null` para remover el avatar actual y MUST conservarse tras un ciclo completo de cierre de sesión e inicio de sesión.

#### Scenario: El avatar sobrevive al logout y login

- **GIVEN** un usuario que guardó su `avatar_url` desde su perfil
- **WHEN** cierra sesión, vuelve a iniciar sesión y consulta `GET /api/v1/auth/me`
- **THEN** la respuesta incluye el mismo `avatar_url` guardado

#### Scenario: Remoción del avatar

- **WHEN** `PATCH /api/v1/auth/me` recibe `{ "avatar_url": null }` con un token válido
- **THEN** responde 200 con `data.avatar_url === null` y el documento `users/{uid}` queda con `avatar_url: null`

#### Scenario: El avatar no se pierde al actualizar otros campos

- **WHEN** un usuario con `avatar_url` guardado actualiza únicamente su `full_name`
- **THEN** `avatar_url` conserva su valor previo en la respuesta y en Firestore
