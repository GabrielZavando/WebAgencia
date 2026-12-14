# Tasks

## 1. Dependencias y limpieza previa

- [x] 1.1 Agregar `@tiptap/extension-link` a `apps/admin/package.json` y a `ALLOWED_NEW_DEPS` en `tests/validation/dependency-audit.test.ts`. Verificar: `pnpm --filter @webastro/admin test -- tests/validation/dependency-audit.test.ts` verde.
- [x] 1.2 (TDD: red) Actualizar `tests/components/sidebar-render.test.ts` para esperar que el sidebar NO renderice el ítem "Editor (prueba)" y ejecute el test para verlo fallar contra el código actual. Verificar: test rojo al correr la suite de componentes.
- [x] 1.3 (TDD: green) Eliminar el ítem "Editor (prueba)" de `Sidebar.astro` y su referencia en `admin/index.astro`. Verificar: test de 1.2 verde y `pnpm --filter @webastro/admin test` verde salvo suites aún no afectadas.
- [x] 1.4 (TDD: red→green) Actualizar `tests/validation/admin-cleanup.test.ts` para exigir la ausencia de `pages/admin/blog/editor-test.astro` y `components/admin/EditorTest.tsx`; eliminar `editor-test.astro`, `EditorTest.tsx`, `EditorTest.test.tsx`. Verificar: `pnpm --filter @webastro/admin test -- tests/validation/admin-cleanup.test.ts` verde y build de admin sin referencias rotas.

## 2. MediaLibrary — listado y subida

- [x] 2.1 (TDD: red) Crear `apps/admin/src/components/admin/media/MediaLibrary.test.tsx` con tests del listado: renderiza grilla con medios de `GET /api/v1/media`, muestra skeleton en carga, estado vacío ("Aún no hay archivos. Sube el primero."), error con botón "Reintentar" y header `Authorization: Bearer` en las llamadas. Verificar: tests rojos.
- [x] 2.2 (TDD: green) Implementar `MediaLibrary.tsx` (listado paginado, filtro client-side por tipo Imágenes/PDFs con refetch a página 1, estados de carga/vacío/error) usando `apiClient` + `getAuthHeaders()` y constantes de clases en `src/styles/class-names.ts` según el umbral del estándar. Verificar: tests de 2.1 verdes.
- [x] 2.3 (TDD: red) Agregar tests de subida: envía `POST /api/v1/media` multipart con el archivo, bloquea subidas simultáneas, refresca el listado tras `201`, muestra el mensaje de error de la API en 400 (tipo/tamaño) y redirige a login en 401. Verificar: tests rojos.
- [x] 2.4 (TDD: green) Implementar la subida en `MediaLibrary` (input file, estado de subida, mensajes en español latinoamericano neutro). Verificar: tests de 2.3 verdes.
- [x] 2.5 (TDD: red→green) Agregar test de paginación "Cargar más" (agrega la siguiente página al listado) y test de accesibilidad (modal con role/focus management y ARIA labels). Verificar: suite de MediaLibrary verde completa.

## 3. Integración portada en ArticleForm

- [x] 3.1 (TDD: red) Agregar a `ArticleForm.test.tsx`: botón "Seleccionar portada" abre MediaLibrary en modo `cover`; al elegir una imagen, `cover_media_id` del payload POST/PATCH es el `id` real del medio; se muestra preview con `media.url`; portada precargada en modo edición resuelve el medio vía `GET /api/v1/media/:id`; remover portada envía `cover_media_id: null`; placeholder neutral si la resolución del medio falla. Verificar: tests rojos.
- [x] 3.2 (TDD: green) Integrar `MediaLibrary` en `ArticleForm` (estado `coverMedia`, preview, envío de `cover_media_id` real) y eliminar el input de URL temporal. Verificar: tests de 3.1 verdes y `ArticleForm.test.tsx` completo verde.

## 4. Adjuntar PDFs como enlaces Tiptap

- [x] 4.1 (TDD: red) Agregar tests: al elegir un PDF en modo `pdf` se inserta en el documento un enlace con texto `filename` y href `media.url`; al guardar, el `content` del payload contiene el enlace y no se envía campo independiente; la extensión Link está configurada en el editor. Verificar: tests rojos.
- [x] 4.2 (TDD: green) Configurar `@tiptap/extension-link` en el editor de `ArticleForm` e implementar la inserción del enlace desde `MediaLibrary` en modo `pdf`. Verificar: tests de 4.1 verdes y suite admin de componentes verde.

## 5. Documentación y verificación integral

- [x] 5.1 Actualizar `docs/api-spec.yml`: descripciones de `cover_media_id` (referencia real a `media`, ya no "ID de media o URL temporal"). Verificar: revisión del diff del spec; sin cambios de endpoints.
- [x] 5.2 Verificación E2E opcional Playwright: crear artículo con portada desde la librería y PDF insertado (si la suite E2E tiene setup para ello; si no, registrar como follow-up). Verificar: `pnpm --filter @webastro/admin test:e2e` verde o ticket de follow-up.
- [x] 5.3 Verificación integral monorepo: `pnpm -r test`, `pnpm -r build`, `pnpm -r lint` verdes y `pnpm exec openspec validate --all --strict` con 0 fallos. Verificar: salida de los 4 comandos.

## Workflow follow-up

- Revisar el working tree (sin commits, según restricción del change) y presentar el resumen para `/commit`.
- Ejecutar `/verify complete-blog-editor-with-media-integration` antes de archivar.
- Archivar con `pnpm exec openspec archive complete-blog-editor-with-media-integration --yes`.
- Follow-up E2E (registrado en 5.2): crear spec Playwright del flujo completo "crear artículo con portada desde la librería + PDF insertado" — requiere entorno con navegador Chromium soportado (este entorno: `playwright install` falla: "Playwright does not support chromium on ubuntu20.04-x64") y setup de credenciales reales de Firebase + API corriendo (la suite actual solo cubre login y se salta los flujos reales con credenciales dummy). La cobertura del flujo queda cubierta por los tests unitarios Vitest de `ArticleForm.test.tsx` (grupo 3 y 4).
