# Tasks

## 1. Test RED — submit implícito del form padre

- [x] 1.1 En `apps/admin/src/components/admin/ArticleForm.test.tsx`, añadir test de integración (bloque nuevo dentro del describe existente del modal de medios): renderizar `<ArticleForm articleId="new" />` con mocks de `/api/v1/media`, abrir el modal vía "Seleccionar portada", espiar `HTMLInputElement.prototype.click` y verificar que click en "Subir archivo" dispara el spy del input file y NO llama `onSubmit` (sin `POST /api/v1/articles` en `mocks.post`, `onSuccess` no invocado, sin navegación). Verificar: `pnpm --filter @webastro/admin test -- ArticleForm` con este test en ROJO (falla porque el botón hace submit).

## 2. Test RED — contratos de "Reintentar" y "Cargar más"

- [x] 2.1 En el mismo bloque de `ArticleForm.test.tsx`, añadir tests: (a) con listado de medios en error 500, click en "Reintentar" no somete el form del artículo (sin POST/PATCH a `/api/v1/articles`, `onSuccess` no invocado) y refetchea `GET /api/v1/media`; (b) con listado paginado (total > página), click en "Cargar más" no somete el form del artículo y pide `page=2` conservando los medios previos. Verificar: ambos en ROJO en `pnpm --filter @webastro/admin test -- ArticleForm`.
- [x] 2.2 En `apps/admin/src/components/admin/media/MediaLibrary.test.tsx`, añadir test de contrato: los 3 botones de acción del modal ("Subir archivo", "Reintentar", "Cargar más") tienen `type="button"`. Verificar: en ROJO en `pnpm --filter @webastro/admin test -- MediaLibrary` (los `<Button>` de shadcn no tienen el atributo).

## 3. GREEN — fix mínimo

- [x] 3.1 Añadir `type="button"` a los tres `<Button>` de `apps/admin/src/components/admin/media/MediaLibrary.tsx` ("Subir archivo" ~:255, "Reintentar" ~:315, "Cargar más" ~:369). Verificar: todos los tests de 1.1, 2.1 y 2.2 en VERDE (`pnpm --filter @webastro/admin test`) sin modificar otro código.

## 4. Verificación integral

- [x] 4.1 Suite completa de tests del workspace + lint: `pnpm -r test` y `pnpm -r lint` en verde, y build de admin sin errores (`pnpm --filter @webastro/admin build`). Verificar: comandos exit 0.
- [x] 4.2 Validar artefactos OpenSpec: `pnpm exec openspec validate fix-media-upload-button-submit --strict` sin fallos. Verificar: exit 0.
