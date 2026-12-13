# Tasks

## 1. Red de seguridad y baseline

- [x] 1.1 Ejecutar la suite actual de `apps/admin` sin modificar código y confirmar que parte verde; verificación: `pnpm --filter @webastro/admin test` termina con exit code 0 y se registra como baseline el inventario corregido de 441 tokens, 4.613 caracteres y 1.290 LOC definido en `design.md`.
- [x] 1.2 Crear `apps/admin/tests/components/sidebar-render.test.ts` con Astro Container API, rutas activa/inactiva y aserciones de id, landmarks, `aria-current`, links y conjuntos de clases; verificación TDD rojo: el test falla con el `vitest.config.ts` actual porque `.astro` no se compila en el pipeline de cliente, no por una expectativa de negocio.
- [x] 1.3 Migrar `apps/admin/vitest.config.ts` de `defineConfig` a `getViteConfig`, conservando plugin React, alias, setup, includes, excludes y thresholds, e incluir `tests/components/*.test.ts`; verificación TDD verde: `pnpm --filter @webastro/admin exec vitest run tests/components/sidebar-render.test.ts` pasa y `pnpm --filter @webastro/admin test` permanece verde.
- [x] 1.4 Ampliar los tests existentes de `TailAdminLogin`, `ArticleForm`, `ArticlesTable` y `CategoriesTable` con aserciones de conjuntos de clases para los estados representativos definidos en `design.md`; verificación: las cuatro suites focalizadas pasan en verde antes de tocar componentes y siguen cubriendo los contratos de comportamiento actuales.
- [x] 1.5 Crear `apps/admin/tests/validation/tailwind-class-soup.test.ts` con el scanner de literales `class`, `className`, propiedad `class` y `class:list`, thresholds por componente/agregado, máximo de ocho tokens y LOC agregado; verificación TDD rojo: el test falla contra los cinco componentes actuales por superar los thresholds y no por errores del parser.

## 2. Constantes tipadas y refactor incremental

- [x] 2.1 Crear `apps/admin/src/styles/class-names.ts` con `authClassNames` usando `as const satisfies Record<string, string>` y refactorizar `TailAdminLogin.tsx` para consumir constantes estáticas sin cambiar su conjunto de clases; verificación: `TailAdminLogin.test.tsx` pasa, el caso `TailAdminLogin` del test estructural pasa y el componente queda en `<= 59` tokens y `<= 675` caracteres inline.
- [x] 2.2 Añadir `articleFormClassNames` y refactorizar `ArticleForm.tsx`, incluida la clase de `editorProps.attributes.class`, sin usar `cn()` ni composición dinámica; verificación: `ArticleForm.test.tsx` pasa, el caso `ArticleForm` del test estructural pasa y el componente queda en `<= 53` tokens y `<= 581` caracteres inline.
- [x] 2.3 Añadir `dataTableClassNames` para patrones compartidos y refactorizar `ArticlesTable.tsx`; verificación: `ArticlesTable.test.tsx` pasa, el caso `ArticlesTable` del test estructural pasa y el componente queda en `<= 38` tokens y `<= 358` caracteres inline.
- [x] 2.4 Extender `dataTableClassNames` con los patrones específicos necesarios y refactorizar `CategoriesTable.tsx`; verificación: `CategoriesTable.test.tsx` pasa, el caso `CategoriesTable` del test estructural pasa y el componente queda en `<= 33` tokens y `<= 305` caracteres inline.
- [x] 2.5 Añadir `sidebarClassNames` y refactorizar `Sidebar.astro`, preservando `class:list`, estados activos/inactivos y clases consumidas por `SidebarShell`; verificación: `sidebar-render.test.ts` y `SidebarShell.test.tsx` pasan, el caso `Sidebar` del test estructural pasa y el componente queda en `<= 37` tokens y `<= 387` caracteres inline.
- [x] 2.6 Completar la validación estructural del refactor: el módulo contiene únicamente cadenas completas/estáticas, no usa template literals, concatenación, `cn()`, `twMerge`, BEM ni `@apply`; verificación: `pnpm --filter @webastro/admin exec vitest run tests/validation/tailwind-class-soup.test.ts` pasa con agregados `<= 220` tokens, `<= 2.306` caracteres, máximo `<= 8` y LOC agregado `<= 1.290`.
- [x] 2.7 Actualizar `docs/frontend-standards.md` con el umbral de extracción, el orden determinista y la prohibición de composición dinámica; verificación: el documento conserva Tailwind utility-first, describe constantes tipadas y no autoriza BEM ni `@apply`.
- [x] 2.8 Actualizar `docs/design/DESIGN.md` para permitir constantes tipadas como composición estática de utilidades sin crear clases CSS; verificación: la estrategia oficial sigue siendo Tailwind utility-first y el texto no contradice `openspec/specs/tailwind-bem-migration/spec.md`.

## 3. Validación integral

- [x] 3.1 Ejecutar la suite y coverage de `apps/admin`; verificación: `pnpm --filter @webastro/admin test` y `pnpm --filter @webastro/admin test:coverage` terminan verdes y respetan los thresholds existentes.
- [x] 3.2 Ejecutar el build del monorepo y comprobar que Astro/Tailwind no emite warnings por utilidades ausentes o conflictos; verificación: `pnpm -r build` termina con exit code 0 y el output no contiene warnings de Tailwind.
- [x] 3.3 Ejecutar tests y lint del monorepo; verificación: `pnpm -r test` y `pnpm -r --if-present lint` terminan verdes, usando el comando de lint canónico definido por el root/CI.
- [x] 3.4 Validar los artefactos OpenSpec; verificación: `pnpm exec openspec validate --all --strict` reporta 0 fallos.
- [x] 3.5 Confirmar el alcance final sin commits: `docs/api-spec.yml`, `docs/data-model.md`, `apps/api` y `apps/web` no tienen cambios, el working tree conserva el refactor de `apps/admin` y las dos actualizaciones documentales, y `git status --short` no requiere ninguna acción de commit.

## Workflow follow-up

- Ejecutar `/verify continue-tailwind-bem-migration` cuando todas las tareas estén completas.
- Ejecutar `/adversarial-review` antes de archivar si el proyecto requiere la auditoría de calidad.
- Archivar con `pnpm exec openspec archive continue-tailwind-bem-migration --yes` solo después de validar; no crear commits.
