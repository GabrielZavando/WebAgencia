# Tasks

## 1. API: `CreateLeadDto` acepta `meta` y `turnstileToken` opcionales

- [x] 1.1 RED — Añadir casos fallidos a `apps/api/src/leads/dto/create-lead.dto.spec.ts` para `meta`: (a) payload válido con `meta: { userAgent, referrer, page, ts }` pasa la validación con opciones pipe-equivalentes (`whitelist + forbidNonWhitelisted`); (b) `meta` como string falla con error en la propiedad `meta`. Verificar con `pnpm --filter @webastro/api test -- create-lead.dto`: el caso (a) falla antes de tocar el DTO (confirmado: 1 failed pre-cambio).
- [x] 1.2 GREEN — Declarar `meta?: Record<string, unknown>` en `apps/api/src/leads/dto/create-lead.dto.ts` con `@IsOptional()`, `@IsObject()` y `@ApiPropertyOptional`, sin modificar los campos requeridos existentes. Verificar con `pnpm --filter @webastro/api test`: suite del DTO 22/22 y suite completa del API 247/247 en verde.
- [x] 1.3 RED — Añadir casos fallidos para `turnstileToken` en `create-lead.dto.spec.ts`: (a) payload válido con `turnstileToken: '<token>'` pasa la validación con opciones pipe-equivalentes; (b) `turnstileToken` como número falla con error en la propiedad. Verificar con `pnpm --filter @webastro/api test -- create-lead.dto`: el caso (a) falla antes de declarar el campo (confirmado: 1 failed pre-cambio).
- [x] 1.4 GREEN — Declarar `turnstileToken?: string` en `apps/api/src/leads/dto/create-lead.dto.ts` con `@IsOptional()`, `@IsString()` y `@ApiPropertyOptional`, sin modificar los campos requeridos existentes. Verificar con `pnpm --filter @webastro/api test`: suite completa del API en verde (249/249).
- [x] 1.5 Docs de contrato — Actualizar `docs/api-spec.yml` (schema del request de `POST /api/v1/leads/contact`: propiedades `meta` y `turnstileToken` opcionales) y `docs/data-model.md` (vista cliente `Lead`: fila `meta` object opcional de telemetría; `turnstileToken` ya listado — marcar como aceptado por el DTO). Verificar con `pnpm exec openspec validate fix-contact-pipeline-and-cleanup --strict` (válido) y revisión manual de ambos archivos (YAML parsea OK).

## 2. E2E: corregir test de contacto 6.2

- [x] 2.1 RED (confirmación) — Ejecutar la suite de contacto actual y registrar el fallo pre-existente del test 6.2 (mensaje `'Test message'` de 12 chars vs `MIN_MESSAGE_LENGTH: 20`). Verificar con `pnpm --filter @webastro/web exec playwright test --config playwright-validation.config.ts contact`: el test 6.2 falla antes del fix (confirmado: 1 failed / 4 passed, "Expected: disabled, Received: enabled").
- [x] 2.2 GREEN — En `apps/web/tests/validation/e2e/contact.test.ts`, test 6.2: (a) cambiar el mensaje a `'Este es un mensaje de prueba válido'` (35 chars; cumple longitud, ≥ 3 palabras válidas, ratio de mayúsculas y vocales) y (b) añadir el mock de `window.turnstile` vía `addInitScript` (mismo patrón que 6.1/6.3/6.5), porque sin sitekey en el build E2E el `turnstile.getResponse()` real lanza "Could not find widget", el catch re-habilita el botón en microsegundos y `toBeDisabled` nunca lo observa. Verificar con el mismo comando: 5/5 verde en dos corridas consecutivas (26.7s c/u), incluido 6.2.

## 3. Admin: eliminar comentarios obsoletos de cookies

- [x] 3.1 GREEN — Reemplazar los 3 comentarios obsoletos de `apps/admin/src/components/admin/CategoriesTable.tsx` (líneas 6 y 72-73) y `CategoryForm.tsx` (línea 6) por descripciones de la autenticación real (Firebase Bearer token vía `getAuthHeaders()`), sin tocar código ejecutable. Verificar con `grep -rin "httponly\|cookie" apps/admin/src/components/admin/CategoriesTable.tsx apps/admin/src/components/admin/CategoryForm.tsx` → 0 matches (exit 1), y `pnpm --filter @webastro/admin test` en verde (125/125).

## 4. Verificación final del change

- [x] 4.1 Suite global: `pnpm -r test` verde en los tres paquetes (api 249/249, web 157/157, admin 125/125).
- [x] 4.2 Build y lint: `pnpm -r build` y `pnpm -r lint` verdes (nest build sin errores; astro build web/admin "Complete!"; eslint 0 errors, 8 warnings pre-existing en auth guard no tocado).
- [x] 4.3 Validación OpenSpec: `pnpm exec openspec validate --all --strict` → 26 passed, 0 failed.

## Workflow follow-up

- Sin commits en este ciclo: dejar el working tree listo para revisión (restricción del change).
- Archivar con `pnpm exec openspec archive fix-contact-pipeline-and-cleanup --yes` solo cuando el flujo lo indique (tras `/verify` y revisión adversarial).
