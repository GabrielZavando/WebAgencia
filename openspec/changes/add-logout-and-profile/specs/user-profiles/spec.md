# Spec Delta: user-profiles

## ADDED Requirements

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
