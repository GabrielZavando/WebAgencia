# Design

## Context

La estrategia canónica del proyecto es Tailwind utility-first. `openspec/specs/tailwind-bem-migration/spec.md` exige que el admin use Tailwind y tokens del sistema, mientras `docs/design/DESIGN.md` prohíbe crear BEM nuevo. Este change no altera esa estrategia: las utilidades siguen siendo la unidad de estilo y solo se extrae su composición a constantes tipadas.

La inspección estática de los cinco componentes seleccionados encontró el siguiente baseline:

| Componente | Literales de clase | Tokens inline | Caracteres inline | Máximo por literal | LOC físico |
|---|---:|---:|---:|---:|---:|
| `TailAdminLogin.tsx` | 22 | 118 | 1.350 | 15 | 306 |
| `ArticleForm.tsx` | 28 | 106 | 1.162 | 15 | 416 |
| `ArticlesTable.tsx` | 24 | 77 | 716 | 9 | 265 |
| `CategoriesTable.tsx` | 23 | 66 | 611 | 9 | 220 |
| `Sidebar.astro` | 14 | 74 | 774 | 14 | 83 |
| **Total** | **111** | **441** | **4.613** | **15** | **1.290** |

El inventario cuenta literales estáticos en `class`, `className`, la propiedad `editorProps.attributes.class` y los arrays `class:list`. No cuenta referencias a constantes importadas. El baseline inicial sobrecontaba un atributo `aria-hidden="true"` de `Sidebar.astro`; el scanner balanceado de la tarea 1.5 corrigió el valor a 441 tokens y 4.613 caracteres sin cambiar el alcance ni los thresholds de reducción del 50%.

Los cuatro componentes React ya tienen tests de comportamiento, pero no congelan sus clases renderizadas. `Sidebar.astro` no tiene test de renderizado. `apps/admin/vitest.config.ts` usa `defineConfig` sin el pipeline de Astro; `apps/web` ya demostró que `getViteConfig` permite renderizar `.astro` con `experimental_AstroContainer` en un test con entorno `node`.

`TailAdminLogin.tsx` todavía contiene colores Tailwind genéricos. Normalizarlos a tokens cambiaría el resultado visual y pertenece a un change separado; este refactor debe conservar el conjunto de clases actual.

## Goals / Non-Goals

**Goals:**

- Reducir el payload de clases inline sin cambiar el conjunto de utilidades renderizadas, el markup, la lógica ni los contratos.
- Establecer una convención reproducible para extraer combinaciones extensas o repetidas.
- Proteger el refactor con caracterización de clases, comportamiento y renderizado antes de modificar componentes.
- Garantizar que Tailwind continúe detectando todas las utilidades movidas a un archivo TypeScript estático.
- Mantener el cambio revisable por componente y con rollback simple.

**Non-Goals:**

- Crear clases BEM, reglas `@apply`, CSS modules, SCSS o nuevas reglas en `global.css`.
- Reemplazar colores genéricos por tokens, cambiar variantes, estados, responsive, spacing, tipografía o cualquier decisión visual.
- Refactorizar lógica, hooks, llamadas HTTP, accesibilidad, textos, estructura JSX/Astro o componentes shadcn/ui.
- Usar `cn()` o `tailwind-merge` para componer las constantes: ambas pueden eliminar tokens y alterar el output.
- Migrar componentes de `apps/web` o continuar la migración BEM→Tailwind del sitio público.
- Crear una librería general de estilos para todo el admin; las constantes se limitan a los cinco componentes y a patrones realmente compartidos por las dos tablas.

## Decisions

### D1 — Constantes tipadas y estáticas, no clases CSS semánticas

Las combinaciones se extraerán a `apps/admin/src/styles/class-names.ts`. El módulo exportará objetos agrupados por ownership:

- `authClassNames` para `TailAdminLogin`.
- `articleFormClassNames` para `ArticleForm`.
- `dataTableClassNames` para patrones compartidos por `ArticlesTable` y `CategoriesTable`.
- `sidebarClassNames` para `Sidebar.astro`.

Cada objeto usará `as const satisfies Record<string, string>`. Los nombres serán semánticos (`textInput`, `destructiveAlert`, `tableShell`, `sidebarLinkActive`), no nombres de propiedades CSS.

Cada constante contendrá una cadena completa y literal. No se construirán clases con template literals, concatenación, prefijos dinámicos ni helpers de merge. Esto mantiene el escaneo automático de Tailwind y evita diferencias entre el código fuente y el CSS generado.

**Alternativas descartadas:**

- **BEM + `@apply` scoped**: contradice la estrategia canónica, introduce especificidad/cascada nueva y requiere mantener CSS además de Tailwind.
- **Agrupar solo visualmente las cadenas inline**: mejora lectura, pero no reduce el payload inline ni cumple la métrica acordada.
- **`cn()`/`twMerge`**: puede resolver conflictos eliminando utilidades; no es aceptable en un refactor cuyo objetivo es preservar el output.
- **Un helper que concatene constantes**: genera clases dinámicas que Tailwind no puede detectar de forma fiable.

### D2 — Umbral de extracción y orden de utilidades

Se extraerá una cadena cuando se cumpla al menos una condición:

1. aparece en dos o más elementos o estados;
2. contiene cuatro o más tokens;
3. representa un estado o patrón compartido cuyo nombre semántico mejora la lectura.

Permanecerán inline las utilidades únicas de uno a tres tokens. Una referencia como `className={authClassNames.textInput}` cuenta como cero tokens inline en el componente.

Dentro de cada constante, las utilidades se ordenarán de forma determinista:

1. layout y positioning;
2. sizing;
3. spacing;
4. typography;
5. colors, border, radius y shadow;
6. interaction, state y responsive.

El orden del atributo puede normalizarse, pero el conjunto de tokens debe permanecer idéntico. Los tests de caracterización compararán conjuntos, no el orden textual, y detectarán cualquier token agregado, eliminado o duplicado.

**Alternativas descartadas:**

- **Extraer absolutamente todas las clases**: produce indirección para utilidades simples y reduce la legibilidad del markup.
- **Conservar el orden original sin convención**: evita cambios de texto, pero no establece una regla mantenible.
- **Extraer solo duplicados**: no resuelve las cadenas únicas de 15 utilidades.

### D3 — Métrica estructural con baseline fijo

`apps/admin/tests/validation/tailwind-class-soup.test.ts` será el test rojo que exprese el estado final. Leerá únicamente los cinco componentes y contabilizará los literales estáticos de clase; no contabilizará el módulo de constantes.

El test exigirá por componente:

| Componente | Tokens inline máximos | Caracteres inline máximos |
|---|---:|---:|
| `TailAdminLogin.tsx` | 59 | 675 |
| `ArticleForm.tsx` | 53 | 581 |
| `ArticlesTable.tsx` | 38 | 358 |
| `CategoriesTable.tsx` | 33 | 305 |
| `Sidebar.astro` | 37 | 387 |

Además exigirá:

- tokens inline agregados `<= 220` (reducción mínima de 50% desde 441);
- caracteres inline agregados `<= 2.306` (reducción mínima de 50% desde 4.613);
- ningún literal inline con más de ocho tokens;
- LOC físico agregado de los cinco componentes `<= 1.290`.

Los tests por componente permiten verificar cada refactor de forma incremental. Los umbrales convierten la reducción en una condición verificable y dejan una guarda contra la reintroducción de class soup. El test debe fallar antes de crear el módulo de constantes y pasar después del refactor.

**Alternativas descartadas:**

- **Comparar contra el baseline almacenado en el propio código**: no impondría una mejora.
- **Medir solo LOC**: mover una cadena a una constante no reduce necesariamente líneas físicas y favorece optimizaciones artificiales.
- **Medir el CSS generado**: el tamaño de salida no representa la mantenibilidad del markup.

### D4 — Caracterización antes del refactor

Los tests existentes de los cuatro componentes React se ampliarán para congelar contratos de clases en estados representativos:

- `TailAdminLogin`: card, inputs, errores, submit, spinner y estado éxito.
- `ArticleForm`: editor, selects, alertas y estados de carga/error.
- `ArticlesTable`: loading, empty, tabla, alert y diálogo de eliminación.
- `CategoriesTable`: loading, empty, tabla y diálogo de eliminación.

Las aserciones usarán conjuntos de tokens y contratos accesibles; no snapshots completos de HTML. Los tests de comportamiento existentes deben permanecer verdes.

`Sidebar.astro` tendrá un test en `apps/admin/tests/components/sidebar-render.test.ts` con `// @vitest-environment node` y Astro Container API. Renderizará una ruta activa y una inactiva, y verificará id, landmarks, `aria-current`, links y conjuntos de clases. El test debe nacer verde como caracterización.

Para habilitarlo, `apps/admin/vitest.config.ts` migrará de `defineConfig` a `getViteConfig`, conservando React, alias, setup, include, exclude y thresholds. La suite completa debe pasar antes y después de esa migración.

**Alternativas descartadas:**

- **Snapshot completo**: es frágil ante atributos generados y no explica qué contrato se rompió.
- **Test estático para Sidebar**: no satisface la red de seguridad de renderizado solicitada.
- **Playwright autenticado para cada componente**: añade dependencia de sesión/infraestructura sin aportar más señal que clases renderizadas + tests de comportamiento para este refactor estático.

### D5 — Preservación visual por equivalencia de clases

El refactor no cambia estructura, atributos, estado ni CSS. La no-regresión se demostrará mediante:

1. caracterización de markup y clases renderizadas;
2. suite de comportamiento existente;
3. build de Astro/Tailwind sin warnings;
4. revisión de que el módulo de constantes contiene únicamente cadenas completas y estáticas.

No se necesita una migración de datos ni un gate de screenshot: si el conjunto de clases de cada elemento y estado permanece igual, y Tailwind genera las mismas utilidades desde el nuevo archivo fuente, el resultado visual es equivalente.

### D6 — Actualización documental mínima

Se actualizarán únicamente:

- `docs/frontend-standards.md`, para documentar el umbral de extracción y la prohibición de composición dinámica;
- `docs/design/DESIGN.md`, para aclarar que una constante tipada puede componer utilidades Tailwind sin introducir una clase CSS ni BEM.

No se modificarán `docs/api-spec.yml`, `docs/data-model.md` ni `docs/design/design-components.md`: no cambian contratos de componentes ni API/datos.

## Risks / Trade-offs

- **[Tailwind no detecta una clase movida]** → El módulo estará bajo `apps/admin/src`, contendrá cadenas completas y literales, y el build validará que las utilidades se generen; se prohíben concatenaciones.
- **[Un token se pierde o se duplica durante la extracción]** → Los tests de caracterización comparan conjuntos antes/después y el test estructural detecta payload inline, pero no puede detectar por sí solo una clase omitida en una constante; las aserciones por componente cubren los estados representativos.
- **[El orden de utilidades cambia el resultado]** → Tailwind determina la precedencia por el orden de reglas generadas, no por el orden del atributo; se preserva el conjunto y no se usan utilidades conflictivas nuevas.
- **[`getViteConfig` altera la suite admin]** → Se ejecutará toda la suite antes de cambiar el config y después; se conservarán explícitamente plugins, alias, setup, includes y thresholds.
- **[El test de Sidebar no puede resolver `Astro.url`]** → El Container API recibirá un `Request` con la ruta a renderizar; si Astro no provee URL desde ese request durante la implementación, se ajustará el harness sin cambiar el componente.
- **[El LOC físico aumenta por imports]** → No se agregarán constantes locales ni comentarios explicativos dentro de los componentes; el gate exige mantener el agregado en `<= 1.290`, usando formato compacto únicamente en los bloques tocados.
- **[La normalización de colores queda pendiente]** → `TailAdminLogin` conservará sus clases genéricas; cambiar tokens se documenta como trabajo separado para no mezclar una migración visual con este refactor.
- **[La métrica se vuelve rígida para cambios futuros]** → Los umbrales funcionan como guarda de higiene; un cambio legítimo que requiera superarlos deberá actualizar el baseline y su justificación en OpenSpec.

## Migration Plan

1. Ejecutar la suite admin actual y registrar el baseline estructural de 441 tokens, 4.613 caracteres y 1.290 LOC.
2. Migrar `vitest.config.ts` a `getViteConfig` y comprobar que la suite existente permanece verde.
3. Añadir la caracterización de clases de los componentes React y el render test de `Sidebar.astro`; deben nacer verdes.
4. Crear el test estructural con los umbrales finales y comprobar que falla en rojo.
5. Crear `src/styles/class-names.ts` y refactorizar un componente a la vez.
6. Tras cada componente, ejecutar su suite focalizada y el test estructural; no continuar si cambia el conjunto de clases o falla comportamiento.
7. Actualizar las dos guías CSS.
8. Ejecutar build, lint, tests/coverage y OpenSpec strict en el monorepo.

**Rollback:** cada componente puede revertirse a sus literales sin afectar datos, API ni dependencias. El módulo de constantes se elimina cuando ningún componente lo importe; el cambio de Vitest puede revertirse por separado si el pipeline de Astro no resulta compatible.

## Open Questions

Ninguna. Las decisiones de convención, alcance y métrica fueron resueltas antes de crear los artefactos.
