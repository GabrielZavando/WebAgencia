# Spec Delta

## ADDED Requirements

### Requirement: Resolución de rol del usuario autenticado
El sistema MUST resolver el rol del usuario autenticado en cada request con token válido en este orden: (1) el custom claim `role` del ID token, si es un string no vacío; (2) el campo `role` del perfil en Firestore `users/{uid}`; (3) el default `'user'` (deny-by-default). Un claim `role` vacío o no-string MUST tratarse como ausente. Un error al leer Firestore en el fallback MUST loguearse y degradar a `'user'` sin elevar privilegios.

#### Scenario: Claim presente tiene precedencia
- **WHEN** un request llega con ID token válido cuyo claim `role` es `'admin'` y existe perfil Firestore con `role: 'editor'`
- **THEN** el rol efectivo del request es `'admin'` (el claim prevalece y no se lee Firestore)

#### Scenario: Claim ausente resuelve por Firestore
- **WHEN** un request llega con ID token válido sin claim `role` y existe `users/{uid}` con `role: 'admin'`
- **THEN** el rol efectivo del request es `'admin'` y un endpoint protegido por `@SetRoles('admin', 'editor')` responde distinto de 403

#### Scenario: Claim vacío se trata como ausente
- **WHEN** un request llega con ID token válido cuyo claim `role` es `''` (string vacío)
- **THEN** el sistema resuelve el rol por Firestore (el claim vacío no bloquea el fallback)

#### Scenario: Perfil ausente degrada a deny-by-default
- **WHEN** un request llega con ID token válido sin claim `role` y sin perfil en Firestore
- **THEN** el rol efectivo es `'user'` y un endpoint protegido por `@SetRoles('admin', 'editor')` responde 403 "Acceso denegado"

#### Scenario: Error de Firestore en el fallback se loguea y deniega
- **WHEN** durante el fallback la lectura de Firestore falla (indisponibilidad u otro error)
- **THEN** el sistema registra el error en el log estructurado con contexto (uid) y el rol efectivo degrada a `'user'` (403 en endpoints protegidos, nunca elevación de privilegios)
