# Tasks

## 1. Fix de ruta del MediaController (TDD e2e)

- [x] 1.1 Ajustar el bootstrap de `apps/api/test/media.e2e-spec.ts` para aplicar el prefijo global de producción (`app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health' }] })`) antes de `init()`, y añadir test de humo de ruta `GET /api/v1/media` sin token → `401`. Verificar: `pnpm --filter @webastro/api test:e2e -- media` en RED (el test de humo responde 404) mientras los 3 E2E existentes se mantienen en su estado.
- [x] 1.2 Implementar el fix mínimo en `apps/api/src/media/media.controller.ts`: `@Controller('api/v1/media')` → `@Controller('media')`. Verificar: el test de humo pasa en GREEN (401) y el flow completo del E2E media pasa; `pnpm --filter @webastro/api test:e2e` verde completo.

## 2. Refactor dual de MediaLibrary (TDD caracterización + casos nuevos)

- [x] 2.1 Ejecutar los tests de caracterización existentes de `apps/admin/src/components/admin/media/MediaLibrary.test.tsx` y confirmar que quedan verdes antes de tocar el componente (línea base). Verificar: `pnpm --filter @webastro/admin test -- MediaLibrary` verde.
- [x] 2.2 Añadir tests RED para `variant="manage"`: tarjetas sin `onSelect`, acción Eliminar con confirmación que invoca `onDelete`, placeholder "Editar" deshabilitado con "Pronto", render sin overlay de modal ni cierre con Escape. Verificar: los tests nuevos fallan.
- [x] 2.3 Implementar el modo dual en `MediaLibrary.tsx`: prop `variant: 'selection' | 'manage'` (default `'selection'`), prop opcional `onDelete`, render de catálogo embebido en `manage` con acciones de tarjeta; extraer a `apps/admin/src/styles/class-names.ts` las constantes nuevas con `as const satisfies Record<string, string>`. Verificar: tests nuevos en GREEN y tests de caracterización del modo `selection` siguen verdes sin cambios.
- [x] 2.4 Añadir tests de la eliminación en el contenedor (estado de eliminación en curso, error de eliminación visible, actualización del listado tras `DELETE` 200). Verificar: `pnpm --filter @webastro/admin test -- media` verde completo.

## 3. Página /admin/media + item Sidebar (TDD)

- [x] 3.1 Test RED del Sidebar: render de `Sidebar.astro` (o test de caracterización equivalente) que verifique el link habilitado "Medios" → `/admin/media` y estado activo en esa ruta. Verificar: falla en RED.
- [x] 3.2 Añadir `{ href: '/admin/media', label: 'Medios', icon: ImageIcon }` a `Sidebar.astro`. Verificar: test del link en GREEN; `pnpm --filter @webastro/admin build` verde.
- [x] 3.3 Crear `apps/admin/src/pages/admin/media/index.astro` con el layout del panel (Sidebar + marco) y la isla React que monta `MediaLibrary variant="manage"` con `onDelete` real vía `DELETE /api/v1/media/{id}` usando `apiClient` + `getAuthHeaders()` (401 → `/login`). Verificar: `pnpm --filter @webastro/admin build` genera la ruta `/admin/media`; test de la isla (carga, vacío, error con Reintentar) verde.
- [x] 3.4 Verificar manualmente con la API local levantada: login admin → `/admin/media` lista, sube y elimina un medio real; los 401 redirigen a login. Verificar: registro de la verificación manual en el resumen de la tarea. **Evidencia runtime (usuario, sesión real + bucket):** subir imagen/PDF desde `/admin/media` funciona, eliminar funciona; el flujo de editor → Seleccionar portada → Subir archivo sube sin navegar ni crear artículo espurio (fix heredado de main); crear/publicar artículo con portada desde Medios funciona.

## 4. Docs y specs de referencia

- [x] 4.1 Verificar `docs/api-spec.yml`: confirmar que `POST /api/v1/media`, `GET /api/v1/media`, `GET /api/v1/media/{id}` y `DELETE /api/v1/media/{id}` siguen correctos tras el fix (no requieren cambio; corregir solo si se detecta desviación). Verificar: lectura del spec y, si se corrigiera algo, nota en el resumen.
- [x] 4.2 Confirmar que ningún delta requiere cambios en `docs/data-model.md` (entidades sin cambios). Verificar: revisión rápida del modelo `media` en `docs/data-model.md` sin ediciones necesarias.

## 5. Verificación integral

- [x] 5.1 Ejecutar `pnpm -r test`, `pnpm -r build`, `pnpm -r lint` y `pnpm exec openspec validate --all --strict` desde la raíz. Verificar: los 4 comandos en verde (0 fallos).
- [x] 5.2 Verificación de ruta real: con la API levantada localmente, `GET /api/v1/media` sin token responde `401` (no `404`) y los logs de arranque muestran `MediaController {/api/v1/media}` sin duplicación. Verificar: salida de los logs + status 401 registrado.
- [x] 5.3 Verificar que el working tree queda listo sin commits (no ejecutar git commit). Verificar: `git status` muestra los cambios sin commits nuevos.

## 6. Fix post-verificación 3.4: gate de auth-ready en la página de medios

La verificación manual 3.4 falló: `/admin/media` redirigía a `/login` con sesión válida (race entre el primer fetch de la isla y la restauración de sesión de Firebase + redirect 401 de MediaLibrary, ver design.md D7). Fix aprobado (Opción A): gate de auth-ready SOLO en `MediaManagerPage.tsx`. Follow-up explícito fuera de alcance (design.md D8): preservar `?redirect=` en `/login` (TailAdminLogin.tsx y AuthGuard.tsx) — no tocar en este change.

- [x] 6.1 Test RED: `MediaManagerPage.test.tsx` — con `auth.currentUser` inicialmente `null` y primera emisión de `onAuthStateChanged` pendiente: NO dispara fetch de medios, NO renderiza MediaLibrary, NO redirige a `/login`; tras la emisión con usuario válido: renderiza y fetch con `Authorization`. Verificar: los tests nuevos del gate fallan en RED.
- [x] 6.2 Implementar el gate en `apps/admin/src/components/admin/media/MediaManagerPage.tsx`: suscripción a `onAuthStateChanged`, estado `authReady`, render condicional con estado de carga; adaptar los tests existentes a la emisión. Verificar: tests del gate en GREEN y `pnpm --filter @webastro/admin test` verde completo (modal selection sin regresión).
- [x] 6.3 Re-verificación integral: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint` y `pnpm exec openspec validate --all --strict` en verde; confirmar que `MediaLibrary.tsx`, `TailAdminLogin.tsx`, `AuthGuard.tsx` y páginas de artículos/categorías NO fueron tocados. Verificar: `git diff --name-only` sin esos archivos + suites verdes.
- [x] 6.4 Verificación manual (usuario, con sesión real): login admin → `/admin/media` carga el catálogo sin rebote a `/login`; listar, subir y eliminar funcionan; los 401 con sesión expirada siguen redirigiendo al login. Verificar: confirmación del usuario; queda como última tarea antes del archive. **Evidencia runtime (usuario, sesión real):** `/admin/media` carga el catálogo sin rebote a `/login` (gate auth-ready operativo); listar, subir imagen/PDF y eliminar confirmados; sin redirecciones espurias durante la sesión.

## 7. Fix post-diagnóstico 6.4: fallback de rol a Firestore en AuthGuard

La verificación manual destapó un segundo bloqueador: 403 "Acceso denegado" en `/admin/media` con sesión válida — el rol vive en Firestore (`users/{uid}.role`) pero `AuthGuard` lo leía del custom claim `role` del token, que nadie setea (ver design.md D9). Fix aprobado (Opción B): fallback a Firestore SOLO en `AuthGuard`. Fuera de alcance (D9/D8): `setCustomUserClaims` en escrituras (Opción A, descartada), preservación de `?redirect=` en login.

- [x] 7.1 Test RED: `auth.guard.spec.ts` — cadena AuthGuard+RolesGuard con token verificado SIN claim `role` y Firestore `users/{uid}.role = 'admin'` → hoy 403 "Acceso denegado", tras el fix permite el acceso. Incluye: sin claim y sin doc Firestore → 403; con claim presente → se usa el claim sin lectura Firestore. Verificar: los tests nuevos fallan en RED.
- [x] 7.2 Implementar el fallback en `apps/api/src/common/guards/auth.guard.ts`: si `decoded.role` está ausente, leer `users/{uid}.role` vía `FirebaseService` (getFirestore) y asignarlo a `request.user.role`; sin doc → `'user'`. Sin caché. No tocar `roles.guard.ts` ni controllers. Verificar: tests en GREEN y `pnpm --filter @webastro/api test` verde completo.
- [x] 7.3 Re-verificación integral: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint`, `pnpm exec openspec validate --all --strict` en verde; E2E de media en verde. Verificar: suites completas + `git status` sin commits.
- [x] 7.4 Verificación manual (usuario, con sesión real): login admin → `/admin/media` lista, sube y elimina sin 403; el resto del panel sigue operativo. Verificar: confirmación del usuario; última tarea antes del archive. **Evidencia runtime (usuario, sesión real):** `/admin/media` lista sin 403 ni rebote (fallback de rol vía Firestore operativo); subida y eliminación funcionan; el resto del panel sigue operativo (crear/publicar artículo con portada desde Medios funciona).
