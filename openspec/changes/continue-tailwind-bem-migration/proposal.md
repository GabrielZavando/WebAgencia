# Proposal

## Why

`apps/admin` concentra la mayor deuda de “class soup” del frontend: cinco componentes acumulan 441 tokens de clases Tailwind inline, con cadenas de hasta 15 utilidades. Esto dificulta revisar estados visuales, reutilizar combinaciones y mantener el markup alineado con la estrategia Tailwind utility-first sin alterar el diseño.

El cambio continúa la migración existente hacia Tailwind, pero no crea BEM ni `@apply`: extrae combinaciones repetidas o extensas a constantes tipadas y estáticas, preservando exactamente las clases renderizadas y el comportamiento actual.

## What Changes

- Refactorizar los cinco componentes de `apps/admin` con mayor concentración de utilidades inline:
  - `components/auth/TailAdminLogin.tsx`
  - `components/admin/ArticleForm.tsx`
  - `components/admin/ArticlesTable.tsx`
  - `components/admin/CategoriesTable.tsx`
  - `components/admin/Sidebar.astro`
- Extraer cadenas de utilidades repetidas o de cuatro o más tokens a constantes `as const`, agrupadas por componente y categoría visual (`layout`, `spacing`, `typography`, `state`).
- Mantener inline únicamente utilidades simples de uno a tres tokens que no se repitan; no se usarán concatenaciones dinámicas, BEM, `@apply` ni nuevas reglas CSS.
- Añadir una red de seguridad antes del refactor:
  - tests de caracterización que congelen las clases renderizadas y los contratos existentes;
  - un test estructural que mida la reducción de tokens y caracteres inline;
  - un test de renderizado de `Sidebar.astro` mediante Astro Container API.
- Reducir al menos 50% los tokens y caracteres inline de cada componente y del agregado, dejar ningún literal inline con más de ocho utilidades y no aumentar el LOC físico agregado de los componentes.
- Actualizar la documentación de estrategia CSS para permitir constantes tipadas como composición estática de utilidades, sin cambiar la decisión Tailwind utility-first.
- Verificar el monorepo con build, lint, tests y OpenSpec strict; no se crearán commits.

## Capabilities

### New Capabilities

Ninguna. `.openspec.yaml` declara `skip_specs: true` porque el cambio es una refactorización interna de estilos sin cambios de comportamiento, contratos ni requisitos de spec.

### Modified Capabilities

Ninguna. La capability existente `tailwind-bem-migration` ya exige Tailwind utility-first; este change no modifica sus requisitos ni introduce BEM nuevo.

## Impact

- **Código**: los cinco componentes seleccionados y un módulo de constantes tipadas dentro de `apps/admin/src`; no se modifican `apps/web`, `apps/api` ni `packages/shared-types`.
- **Tests**: suites existentes de los cuatro componentes React, un nuevo test de renderizado para `Sidebar.astro` y un test estructural de class soup en `apps/admin/tests/validation/`.
- **Tooling**: `apps/admin/vitest.config.ts` puede migrar a `getViteConfig` para habilitar Astro Container API, siguiendo el precedente validado en `apps/web`.
- **Documentación**: aclaración puntual de la convención de constantes en `docs/frontend-standards.md` y `docs/design/DESIGN.md`.
- **API y datos**: sin cambios en `docs/api-spec.yml`, `docs/data-model.md`, endpoints, persistencia o contratos.
- **Dependencias**: ninguna nueva.
- **Riesgo**: bajo-medio; se mitiga congelando el markup/clases renderizadas, manteniendo cadenas estáticas para el escaneo de Tailwind y validando el CSS generado por el build.
