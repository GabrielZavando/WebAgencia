# Design — fix-media-upload-button-submit

## Context

En el editor de artículos, el modal "Biblioteca de medios" se monta **inline, sin portal**, dentro del `<form onSubmit={onSubmit}>` del artículo:

- `ArticleForm.tsx:287` — `<form onSubmit={onSubmit} ...>` contiene `CoverPicker` (línea ~287 en adelante).
- `CoverPicker.tsx:117` — `<MediaLibrary ...>` se renderiza dentro del markup del form (mismo patrón en el modo PDF de `ArticleForm.tsx`).
- El componente `<Button>` de shadcn (`apps/admin/src/components/ui/button.tsx`) **no asigna un `type` por defecto**: spread de props sin fallback, por lo que el HTML default `type="submit"` aplica cuando el botón está dentro de un `<form>`.

Resultado (evidencia runtime confirmada): click en "Subir archivo" (`MediaLibrary.tsx:255`) dispara submit implícito → `onSubmit` (`ArticleForm.tsx:184`) hace `POST /api/v1/articles` (draft espurio en Firestore) y navega a `/admin/articles` (`ArticleForm.tsx:240`), abortando el flujo de subida. Mismo defecto latente en "Reintentar" (`MediaLibrary.tsx:315`) y "Cargar más" (`MediaLibrary.tsx:369`).

Patrón correcto ya presente en el codebase (el estándar de facto): `CoverPicker.tsx:94,103`, `AttachPdfButton.tsx:50`, `ArticleForm.tsx:401` y los `<button>` nativos del propio `MediaLibrary` (close, tabs, cards) usan `type="button"`.

## Goals / Non-Goals

**Goals**

- Los tres `<Button>` de acción del modal no disparan submit del form padre.
- El flujo de cada botón se mantiene intacto (input file → `POST /api/v1/media`; refetch; paginación).
- Regresión cubierta por test de integración a nivel `ArticleForm` (el contexto real donde ocurre el bug) más el contrato en `MediaLibrary.test.tsx`.

**Non-Goals**

- Refactor del modal a portal o moverlo fuera del `<form>` (descartado; el change parqueado `fix-media-route-and-add-media-page` reescribe `MediaLibrary` y heredará este fix al rebasar).
- Cambio por defecto de `type` en el componente `Button` de shadcn (no tocar librería base).
- Limpieza del draft espurio ya creado en Firestore; diagnóstico del síntoma "no muestra la lista de artículos" (follow-ups explícitos).
- Tocar el change parqueado `fix-media-route-and-add-media-page`.

## Decisions

1. **Fix: `type="button"` explícito en los 3 `<Button>` de `MediaLibrary.tsx`** (líneas 255, 315, 369).
   - *Por qué*: es el patrón ya establecido en el codebase para botones no-submit dentro de forms; mínima superficie (3 atributos en 1 archivo), cero riesgo para el flujo de negocio.
   - *Alternativa descartada — default `type="button"` en el `<Button>` de shadcn*: tocaría la librería base compartida (`ArticleForm.tsx:282` usa `asChild` para links y otros forms dependen del submit natural), un cambio global no pedido y con blast radius innecesario para un fix de bug.
   - *Alternativa descartada — portal / mover el modal fuera del form*: resuelve el bug pero reestructura el componente; explícitamente fuera de alcance (change parqueado lo reescribirá).

2. **Test RED a nivel `ArticleForm` (integración)**: renderizar `<ArticleForm articleId="new" />` con el mock de `/api/v1/media` activo, abrir el modal ("Seleccionar portada"), espiar `HTMLInputElement.prototype.click` para el input file y hacer click en "Subir archivo": debe llamarse el spy del input, y NO debe ejecutarse `onSubmit` (proxy verificable: `mocks.post` nunca recibe `/api/v1/articles`, `onSuccess` no se llama y no hay navegación). Escenarios análogos para "Reintentar" (listado en error 500 → click no somete el form y refetchea) y "Cargar más" (2+ medios → click no somete el form y pide `page=2`).
   - *Por qué a nivel `ArticleForm`*: el defecto solo es observable cuando el modal vive dentro del `<form>`; un test unitario aislado de `MediaLibrary` no puede fallar (no hay form padre), lo que obligaría a "red" falsa vía snapshot de atributos. La verificación del atributo `type="button"` en los 3 botones se añade igualmente en `MediaLibrary.test.tsx` como contrato directo barato.

3. **Sin cambios en `docs/api-spec.yml` ni `docs/data-model.md`**: la tarea no modifica contratos HTTP ni entidades.

## Risks / Trade-offs

- [El test de integración acopla `ArticleForm.test.tsx` al modal] → El test usa los mismos mocks de `/api/v1/media` que el bloque existente "portada desde la biblioteca de medios"; el cambio es aditivo y sigue el patrón ya establecido en ese archivo.
- [El draft espurio ya creado en Firestore real persiste] → Out of scope por diseño; el usuario lo resolverá vía UI delete o script (follow-up declarado en el proposal).

## Migration Plan

Sin migración: cambio de atributos en un componente de UI. Rollback trivial (revert de un commit). Deploy normal con el pipeline de `apps/admin`.

## Open Questions

Ninguna. El alcance, la evidencia y la estrategia de verificación fueron confirmados por el usuario al crear el change.
