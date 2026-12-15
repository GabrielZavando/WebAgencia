# Proposal

## Why

El `MediaController` declara `@Controller('api/v1/media')` mientras `main.ts` aplica `setGlobalPrefix('api/v1')` globalmente, igual que el resto de los controllers (`'articles'`, `'leads'`, …). En producción la ruta queda duplicada como `/api/v1/api/v1/media` (visible en los logs de arranque: `RoutesResolver MediaController {/api/v1/api/v1/media}`), por lo que **cualquier llamada real a `/api/v1/media` —incluidas las que hace el propio `MediaLibrary` del editor— responde 404**. Los E2E del módulo pasaron porque montan la app de test sin aplicar el prefijo global. En paralelo, la gestión de medios solo existe como modal de selección incrustado en el editor de artículos: no hay una vista standalone para administrar el catálogo (listar, subir, eliminar).

## What Changes

- **BREAKING (fix de ruta):** `MediaController` se alinea al patrón del proyecto (`@Controller('media')`), eliminando el prefijo duplicado. La ruta efectiva pasa de `/api/v1/api/v1/media` a `/api/v1/media`.
- **Gap de tests:** nuevo E2E que monta la app aplicando el mismo prefijo global que producción (`app.setGlobalPrefix('api/v1')`), con un test que falla en RED antes del fix (`/api/v1/media` → 404) y pasa en GREEN después (→ 401/200). Los E2E existentes del módulo media se ajustan al mismo bootstrap para que reflejen la ruta real.
- **Página standalone de medios** en el admin (`/admin/media`): listado paginado con filtro Imágenes/PDFs, subida multipart y eliminación, con estados de carga, vacío y error; consumiendo la API real con `AuthGuard` Firebase Bearer y manejo de 401 → login igual que el resto del panel.
- **Item "Medios"** en el sidebar del panel, junto a Panel, Artículos y Categorías.
- **Refactor de `MediaLibrary`** a modo dual (modal de selección / página completa de gestión) sin duplicar lógica; el modo modal del editor se preserva sin regresiones (tests de caracterización verdes).
- **Fuera de alcance:** edición de medios (queda documentada como follow-up con placeholder en la UI de gestión).

## Capabilities

### New Capabilities

- *(ninguna)*

### Modified Capabilities

- `firebase-storage`: el requirement "Endpoints de la librería de medios" pasa a exigir que las rutas de media se registren exactamente una vez bajo `/api/v1/media` (sin duplicar el prefijo global), con escenario de verificación de la ruta real en producción y su E2E asociado.
- `media-library`: nuevo requirement "Gestión de medios en página completa" (catálogo: listar paginado con filtro Imágenes/PDFs, subir y eliminar desde `/admin/media`) que coexiste con el modo modal de selección existente; en modo página no se selecciona portada.
- `cms-admin-panel`: nuevo requirement de acceso a la gestión de medios: item "Medios" en el sidebar y ruta `/admin/media` con estados de carga, vacío y error.

## Impact

- **Código API:** `apps/api/src/media/media.controller.ts` (decorador de ruta); `apps/api/test/media.e2e-spec.ts` (bootstrap con prefijo global + test RED de ruta real).
- **Código admin:** `apps/admin/src/components/admin/media/MediaLibrary.tsx` (refactor modo dual), `apps/admin/src/components/admin/media/MediaLibrary.test.tsx`, `apps/admin/src/components/admin/Sidebar.astro`, nueva página `apps/admin/src/pages/admin/media/index.astro`, `apps/admin/src/styles/class-names.ts` (constantes Tailwind de la página).
- **Docs:** `docs/api-spec.yml` no requiere corrección (ya documenta `/api/v1/media`); se verifica en las tasks. `docs/data-model.md` sin cambios.
- **Riesgo bajo de regresión:** el modal del editor cubre portada y PDF vía los mismos endpoints; el fix de ruta lo habilita de nuevo en producción (hoy está roto).
