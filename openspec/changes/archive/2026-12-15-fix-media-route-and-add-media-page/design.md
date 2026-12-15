# Design

## Context

Ver `proposal.md` — Why. Estado observado (leído del código, no asumido):

- **Prefijo global:** `apps/api/src/main.ts:43` aplica `app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health' }] })`. Todos los controllers del proyecto declaran solo el recurso: `@Controller('leads')`, `@Controller('articles')`, `@Controller('users')`, `@Controller('categories')`, `@Controller('auth')`, `@Controller('webhooks')`. Excepción confirmada: `MediaController` usa `@Controller('api/v1/media')` (línea 60), que en producción se compone como `/api/v1/api/v1/media`.
- **Por qué los E2E pasaron pese al bug:** `apps/api/test/media.e2e-spec.ts` monta `MediaModule` con `Test.createTestingModule(...)` + `createNestApplication()` + `app.init()`, **sin** aplicar `setGlobalPrefix`. En la app de test la ruta registrada es literalmente la del decorador (`/api/v1/media`), que coincide con las peticiones de supertest → tests verdes con el bug latente. Los otros E2E (`app.e2e-spec.ts`, `security`, `rate-limit`, …) tienen el mismo patrón de bootstrap, pero sus rutas declaran solo el recurso, así que el desajuste solo perjudica a media.
- **Admin:** `MediaLibrary.tsx` (React island, 383 líneas) es modal de selección (`open/onClose/mode: 'cover'|'pdf'/onSelect`), con fetch paginado, filtro client-side (Todos/Imágenes/PDFs), subida y manejo de 401 → `/login`. El modo "página completa" no existe. `Sidebar.astro` define links estáticos (Panel/Artículos/Categorías) con lógica `isActive` y estado `disabled` ("Pronto"). Páginas admin en `apps/admin/src/pages/admin/{index,articles,categories}` (patrón `.astro` + isla hidratada).
- **Estilos:** el proyecto migra a Tailwind utility-first con constantes tipadas en `src/styles/class-names.ts` (`mediaLibraryClassNames` ya existe); prohibido BEM nuevo.
- **Docs:** `docs/api-spec.yml` ya documenta `/api/v1/media` y `/api/v1/media/{id}` (líneas 1063, 1194) — correctas, sin cambios; `openspec/specs/firebase-storage/spec.md` también usa `/api/v1/media` — correcto como comportamiento esperado; lo que falta es exigir el registro de ruta sin duplicación y su verificación E2E.

## Goals / Non-Goals

**Goals:**

- Ruta efectiva de media en producción: `/api/v1/media` (401 sin token, no 404), alineada al patrón real del proyecto.
- Cerrar el gap de tests que permitió el bug: E2E que replique el bootstrap de producción (prefijo global aplicado) y falle en RED antes del fix.
- Página standalone `/admin/media` de gestión de catálogo (listar/subir/eliminar) reutilizando `MediaLibrary` en modo dual sin duplicar lógica.
- Editor de artículos intacto: los tests de caracterización del modal pasan sin cambios.

**Non-Goals:**

- Edición de medios (renombrar, reemplazar archivo): solo placeholder "Pronto" documentado como follow-up.
- Cambios a `docs/api-spec.yml` (ya correcto), `docs/data-model.md` o endpoints nuevos.
- Filtros server-side por tipo en la API (el filtro Imágenes/PDFs sigue siendo client-side, igual que hoy).
- Subida múltiple / drag-and-drop / paste.

## Decisions

### D1 — Fix del MediaController: `@Controller('media')`

El patrón real del proyecto (verificado en los 7 controllers restantes) es declarar solo el recurso y dejar que `setGlobalPrefix('api/v1')` componga la ruta final. MediaController es la única desviación.

- **Alternativa descartada:** quitar el prefijo global y poner `api/v1/...` en cada controller — cambio masivo, rompe convención establecida y no aporta nada.
- **Alternativa descartada:** `@Controller('api/v1/media')` + excluir media del prefijo global con `exclude` — introduciría una excepción por-módulo frágil y ensancharía la brecha con el resto del codebase.

### D2 — Test de ruta real: E2E con bootstrap idéntico a producción

Nuevo E2E (o ajuste del existente) en `apps/api/test/media.e2e-spec.ts` cuyo `beforeAll` aplique `app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health' }] })` igual que `main.ts`, más un test de humo de ruta: `GET /api/v1/media` sin token → `401`. En RED (con `@Controller('api/v1/media')`) responde 404; en GREEN responde 401. Los 3 E2E existentes del módulo se adaptan a este bootstrap para que dejen de probar una ruta fantasma.

- **Alternativa descartada:** extraer la configuración de bootstrap a un helper compartido (`createTestApp`) para TODOS los E2E — correcto a futuro, pero excede el alcance: se crea el helper solo para media y se documenta como follow-up de refactor.
- **Alternativa descartada:** test unitario que inspeccione el decorador — no ejercita la composición real de rutas, que es justo lo que falló.

### D3 — Refactor dual de `MediaLibrary`: prop `variant` con default retrocompatible

`MediaLibraryProps` gana `variant: 'selection' | 'manage'` (default `'selection'`) y dos props opcionales nuevas: `onDelete` (solo `manage`) y `title`/`subtitle` derivados del modo. El cuerpo actual queda intacto cuando `variant='selection'`; en `variant='manage'`:

- Las tarjetas dejan de ser `<button>` de selección; muestran acciones de fila: "Eliminar" (con confirmación) y "Editar" deshabilitado con badge "Pronto" (placeholder del follow-up).
- Se agrega `onDelete?: (media: Media) => Promise<void>` y estado de eliminación en curso; la llamada real a `DELETE /api/v1/media/{id}` vive en el contenedor de la página, no dentro del componente.
- El modal de overlay solo se renderiza en `selection`; en `manage` el componente renderiza el catálogo embebido (la página aporta el marco/layout).

Los tests de caracterización existentes (`MediaLibrary.test.tsx`) se ejecutan sin modificar sus expectativas (modo selection); los casos nuevos cubren manage.

- **Alternativa descartada:** duplicar la lógica en un `MediaManagerPage` nuevo — viola "no duplicar lógica" y bifurcaría los fixes futuros.
- **Alternativa descartada:** props booleanas sueltas (`showDelete`) — menos explícito que un variant tipado y propenso a combinaciones inválidas.

### D4 — Página `/admin/media`: `.astro` SSR + isla React

`apps/admin/src/pages/admin/media/index.astro` replica el patrón de `pages/admin/articles/index.astro`: layout del panel + `Sidebar` + island (`client:load`) `MediaManagerPage` (o equivalente) que monta `MediaLibrary variant="manage"` y ejecuta el `DELETE` vía `apiClient` con `getAuthHeaders()` (401 → `/login`, mismo mecanismo del resto del panel). El estado de autenticación de la ruta lo aporta el mecanismo existente de las rutas `/admin/*`.

### D5 — Item "Medios" en Sidebar

Nuevo link `{ href: '/admin/media', label: 'Medios', icon: ImageIcon }` (lucide) en `Sidebar.astro`, **habilitado** (no "Pronto"). La lógica `isActive` existente (`startsWith`) marca activo `/admin/media` sin cambios adicionales.

### D6 — Filtro de tipo: client-side, igual que el modal

La API ya acepta `mime_type` exacto (`image/jpeg`) pero no `image/*`, y la UI actual filtra en cliente. Se mantiene ese comportamiento en la página (sin tocar `query-media.dto.ts`); si más adelante se requiere filtro server-side, es un change aparte.

### D7 — Gate de auth-ready solo en la página de medios (fix post-verificación 3.4)

La verificación manual 3.4 expuso un bug específico de `/admin/media`: la isla monta `MediaLibrary` y dispara el primer fetch de inmediato; `getAuthHeaders()` lee `auth.currentUser` **síncronamente** (`auth-headers.ts:9`) y, si la restauración de sesión de Firebase aún no terminó, devuelve `{}` → `GET` sin `Authorization` → `401` → el redirect spec'd de `MediaLibrary` (`:144-146`) manda a `/login`, donde el `AuthGuard` con `redirectToAdmin` rebotará a `/admin` (pierde el destino). Las páginas de artículos/categorías sufren el mismo race pero su handler de `401` solo muestra error, por eso no rebotan.

**Fix elegido (Opción A):** gate de `authReady` en `MediaManagerPage.tsx` — suscripción a `onAuthStateChanged` y render condicional de `MediaLibrary` solo tras la primera emisión (con estado de carga mientras tanto). El primer fetch y el `401` espurio nunca ocurren; el comportamiento `401 → /login` spec'd de la biblioteca se preserva para sesiones genuinamente expiradas o ausentes.

- **Alternativa descartada:** quitar el redirect `401` de `MediaLibrary` — violaría el escenario spec'd ("ante 401 redirige al login") y tocaría el modal del editor.
- **Alternativa descartada:** volver async `getAuthHeaders` esperando la primera emisión — cambia el contrato usado por 4 islas existentes (riesgo de regresión global para un fix local).

### D8 — Follow-up explícito fuera de alcance: preservación de destino en /login

La pérdida del destino original (`/login` → `/admin` fijo) tiene dos puntos fijos: `TailAdminLogin.tsx:126` (`window.location.assign('/admin')`) y `AuthGuard.tsx:35-37` (`redirectToAdmin` ignora query params). **Queda explícitamente como follow-up separado** (opciones #2 y #3 del diagnóstico), fuera del alcance de este change: honorar `?redirect=` sanitizado a rutas `/admin/*` en ambos puntos. No se modifica `TailAdminLogin.tsx`, `AuthGuard.tsx` ni las páginas de artículos/categorías en este change.

### D9 — Fallback a Firestore para el rol en AuthGuard (SUPERADO)

> **Estado: superado** por el change `fix-auth-role-resolution` (mergeado y archivado en main). Main ya trae el fallback endurecido a Firestore para el rol en `AuthGuard` (con keying por usuario y su respectivo spec), más `@Controller('media')` con el prefijo global `/api/v1`. Durante el rebase de esta rama, los archivos de API en conflicto (`auth.guard.ts`, `auth.guard.spec.ts`, `media.controller.ts`, `media.e2e-spec.ts`) se resolvieron a favor de main; el delta de spec `security-hardening/` de este change se eliminó porque ese requirement ya fue sincronizado a la spec principal por el change de main. Lo siguiente se conserva como registro histórico de la decisión original.

La verificación manual (task 6.4) destapó un segundo bug latente: con sesión válida, `GET /api/v1/media` responde `403 Acceso denegado`. Causa: el rol poblado vive en Firestore (`users/{uid}.role` — seed `scripts/create-admin-user.ts:63,74`, auto-provisión `auth.service.ts:62`, módulo users) pero `AuthGuard` lo lee del custom claim `role` del ID token (`auth.guard.ts:47`, fallback `'user'`), y **ningún código llama `setCustomUserClaims`** → el claim nunca existe → `'user' ∉ @SetRoles('admin','editor')` → 403. Artículos/categorías no lo exhibían porque sus GET de listado son públicos/optional; media es el primer GET protegido por rol que consume el panel. Los E2E no lo detectaron porque los mocks de `verifyIdToken` inyectan `role: 'admin'` artificialmente.

**Fix elegido (Opción B):** fallback en `AuthGuard` — cuando `decoded.role` esté ausente, leer `users/{uid}.role` de Firestore vía `FirebaseService` (ya inyectado) y asignarlo a `request.user.role`; si tampoco existe el documento, mantener `'user'`. Sin caché (decisión: 1 lectura por request con claim ausente; el claim presente evita la lectura).

- **Alternativa descartada (Opción A):** setear `setCustomUserClaims` en escrituras (`auth.service.ts`, seed) — requiere re-login/`getIdToken(true)` para propagar el claim y un backfill para usuarios existentes; queda descartada para este change (posible hardening futuro).
- **Alternativa descartada:** fallback en `RolesGuard` — rompería la separación de responsabilidades (el guard de roles no debe conocer Firestore) y duplicaría el fallback en cada endpoint.
- El `RolesGuard`, los controllers y la spec del modal (`401 → /login`) no se tocan.

### Resolución de rebase sobre main (fix-media-upload-button-submit)

Durante el rebase de esta rama sobre main, `MediaLibrary.tsx` se resolvió a favor de la versión parqueada (modo `variant='manage'`, constantes, `MediaManageCard`) **re-aplicando encima el fix heredado de main** (`fix-media-upload-button-submit`, mergeado y archivado): `type="button"` explícito en los 3 `<Button>` de shadcn del componente ("Subir archivo", "Reintentar", "Cargar más") para que no disparen el submit implícito del formulario del artículo cuando el modal vive inline. `MediaLibrary.test.tsx` quedó auto-fusionado con ambos conjuntos de tests: los de contrato `type="button"` de main y los de modo manage/gate de esta rama (los tests del gate `authReady` viven en `MediaManagerPage.test.tsx`).

## Risks / Trade-offs

- [El E2E con prefijo global podría marcar en RED otros E2E si compartieran el bootstrap] → el cambio de bootstrap se limita a `media.e2e-spec.ts`; los demás E2E no se tocan (follow-up documentado del helper compartido).
- [`variant='manage'` crece la superficie del componente y sus tests] → la lógica de datos (fetch/upload/401) no se toca; solo cambia la capa de render de tarjetas y acciones.
- [Eliminar un medio usado como portada/PDF rompería referencias en artículos existentes] → comportamiento igual al del modal (la API no bloquea); la confirmación en la página advierte que el archivo dejará de estar disponible. Un check de referencias queda como follow-up.
- [BUG latente similar en otros módulos futuros] → el delta de `firebase-storage` exige E2E con prefijo global de producción para media; generalizarlo a todos los módulos queda como follow-up (testing-standards).
- [El gate de auth-ready añade una emisión de espera en la página de medios] → el estado de carga es visible y breve (restauración de sesión local); el render vacío previo era peor UX y el race producía un bounce a `/login` → `/admin`.
- [`/login` sigue perdiendo el destino original tras un 401 genuino] → follow-up D8 documentado; fuera de alcance deliberadamente.
- [El fallback a Firestore añade una lectura por request cuando el claim está ausente] → sin caché por ahora (D9); la lectura solo ocurre en requests autenticados con claim ausente, y el perfil del admin es un doc puntual; optimización (caché TTL o claims) queda como hardening futuro.
- [Un usuario sin perfil Firestore obtiene rol `'user'` y recibe 403] → comportamiento correcto por diseño (deny-by-default), cubierto por escenario spec'd.

## Migration Plan

1. RED: ajustar bootstrap del E2E de media + test de humo de ruta (falla).
2. GREEN: fix `@Controller('media')` (una línea).
3. Refactor dual de `MediaLibrary` con caracterización del modal en verde.
4. Página + sidebar.
5. Despliegue normal (Coolify). Rollback: revert del commit del fix (una línea) — no hay migraciones ni datos en juego.
6. Verificación manual post-despliegue: logs muestran `MediaController {/api/v1/media}` y `GET /api/v1/media` sin token responde 401.

## Open Questions

- *(ninguna)*
