# Fix: media modal buttons trigger implicit article form submit

## Why

En el editor de artículos (`/admin/articles/new`), el modal "Biblioteca de medios" se monta inline dentro del `<form>` del artículo (`ArticleForm.tsx:287` → `CoverPicker.tsx:117` → `MediaLibrary`). Los tres botones de acción del modal usan el componente `<Button>` de shadcn sin atributo `type`, por lo que el navegador les asigna el default `type="submit"`. Al hacer click en "Subir archivo" se dispara el submit implícito del form padre: `onSubmit` hace `POST /api/v1/articles` (crea un draft espurio en Firestore) y navega a `/admin/articles`, abortando el flujo de subida. Los botones "Reintentar" y "Cargar más" tienen el mismo defecto latente.

## What Changes

- Añadir `type="button"` a los tres `<Button>` del modal `MediaLibrary` ("Subir archivo", "Reintentar", "Cargar más") para que no disparen submit del formulario padre.
- Añadir test de integración RED que renderiza `ArticleForm` con el modal abierto y verifica que el click en estos botones NO somete el form (no llama `onSubmit`, no hace POST a `/api/v1/articles`, no navega) y sí dispara el comportamiento propio del botón (input file, refetch, paginación).
- Fix mínimo y quirúrgico: un archivo (`MediaLibrary.tsx`), tres líneas. Sin refactor de portal ni reubicación del modal.

## Capabilities

- **New Capabilities**: ninguna.
- **Modified Capabilities**:
  - `media-library` — nuevo requirement: los controles de acción del modal de medios no disparan el submit del formulario contenedor (todos los `<button>`/`<Button>` de acción del modal declaran `type="button"`).

## Impact

- **Código**: `apps/admin/src/components/admin/media/MediaLibrary.tsx` (3 botones, líneas 255, 315, 369).
- **Tests**: `apps/admin/src/components/admin/ArticleForm.test.tsx` (test de integración del modal dentro del form) y/o `apps/admin/src/components/admin/media/MediaLibrary.test.tsx` (contrato `type="button"`).
- **API**: sin cambios. **Datos**: sin cambios. No hay dependencias nuevas.
- **Fuera de alcance (follow-ups)**: limpieza del draft espurio ya creado en Firestore (vía UI delete o script) y diagnóstico del síntoma "no muestra la lista de artículos". El change parqueado `fix-media-route-and-add-media-page` no se toca; al rebasar heredará este fix.
