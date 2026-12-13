# Frontend Standards — WebAgenciaAstro

> Stack frontend específico de este proyecto.

## Componentes

- Un componente = una responsabilidad
- Props tipadas explícitamente, sin `any`
- Componentes `.astro` por defecto (zero-JS en build)
- React Islands SOLO cuando se requiere estado cliente complejo o hidratación
- Nombres de componentes en PascalCase, archivos `.astro` o `.tsx`
- Componentes presentacionales separados de contenedores con lógica

## UI/UX

- Accesibilidad: ARIA labels en elementos interactivos
- Estados de carga (skeleton), error y vacío siempre implementados
- Formularios con validación client-side y feedback de error visible
- Mobile-first, diseño responsivo obligatorio
- Nunca mostrar datos parciales al usuario
- Tema claro/oscuro gestionado en `MainLayout` con `forcedTheme` y persistido en localStorage
- Animaciones fade-in vía clase `.fade-in` + `IntersectionObserver` (clase `animate`)

## Gestión de estado

- **Default**: Componentes `.astro` (sin estado runtime)
- **React Islands**: Estado local (`useState`) para estado de UI temporal
- **Sin state global**: Este proyecto no usa Redux/Zustand/Pinia. Si surge necesidad, proponer en OpenSpec.
- No duplicar estado: single source of truth
- Side effects en `useEffect` o event handlers, nunca directamente en el cuerpo de componentes

## CSS

- **Estrategia: Tailwind utility-first** para componentes nuevos y admin
- Tailwind 4 vía plugin `@tailwindcss/vite`
- `src/styles/global.css` contiene tokens + componentes legacy BEM
- **Objetivo**: reducir `global.css` migrando componentes a Tailwind utility-first
- Componentes legacy usan BEM en `global.css` — migrar a Tailwind cuando se modifiquen
- **NO** crear SCSS modules nuevos
- Tokens vía CSS custom properties (variables) en bloque `@theme` de Tailwind + `:root`

### Constantes tipadas para combinaciones de clases

- **Umbral de extracción**: Extraer a constante cuando una cadena de utilidades:
  1. Contiene **4 o más tokens**, O
  2. Aparece en **2 o más elementos/estados**, O
  3. Representa un **patrón semántico compartido** (ej. `textInput`, `card`, `btnPrimary`)
- Mantener inline utilidades únicas de **1–3 tokens** que no se repitan
- Las constantes viven en `src/styles/class-names.ts` como `as const satisfies Record<string, string>`
- Nombres semánticos (`textInput`, `card`, `btnPrimary`), no nombres de propiedades CSS
- **Orden determinista** dentro de cada constante:
  1. Layout y positioning
  2. Sizing
  3. Spacing
  4. Typography
  5. Colors, border, radius, shadow
  6. Interaction, state, responsive
- **Prohibido**:
  - Concatenación dinámica de clases (`\`${base} ${cond ? 'a' : 'b'}\``)
  - Uso de `cn()` / `clsx()` / `tailwind-merge` para componer constantes
  - Concatenación de strings (`base + ' ' + extra`)
  - Template literals con interpolación
  - BEM en nuevos componentes (`@apply` solo en migraciones puntuales aprobadas)
- Las constantes deben ser **cadenas literales completas** para que Tailwind las detecte en el escaneo estático
- El orden de utilidades dentro de la constante puede normalizarse por categoría, pero el **conjunto de tokens** debe ser idéntico al original

## Testing frontend

- **Unit / validación**: Vitest 5.x (`globals: true`, `environment: 'jsdom'`) con jsdom 31.x y @testing-library/jest-dom 8.x
- **E2E**: Playwright (inicia `pnpm dev` automáticamente)
- **Validación de build**: `pnpm test:validation` (requiere `dist/`)
- Tests de validación estructurales en `tests/validation/*.test.ts`:
  - `dependency-audit`: bloquea deps nuevas no aprobadas
  - `hostinger-compat`: verifica compatibilidad con hosting estático
  - `lighthouse.config`: configuración de auditoría perf
  - `middleware-detection`: detecta middleware (debe estar ausente)
  - `ssg-build`: valida output SSG
- Cobertura objetivo: 80% en código de features nuevas

## Performance

- Lazy loading de imágenes (`loading="lazy"`, `decoding="async"`)
- Imágenes procesadas por `sharp` (build dependency)
- Bundle JS cliente mínimo: aislar componentes React sólo a páginas que los necesiten
- CSS: Tailwind genera solo las clases usadas (tree-shaking automático)
- Blog: SSR no, CSR sí (posts via fetch en `src/scripts/blog-fetch.ts`)
- Cache de blog: sessionStorage 5 minutos

## Stack específico del proyecto

```
Framework: Astro 7.4.13 (web output: 'static' SSG; admin output: 'server' SSR)
CSS:       Tailwind CSS 4.3.x (plugin @tailwindcss/vite) + global.css (tokens + legacy BEM en migración)
Islands:   React 19.3.1 vía @astrojs/react — uso mínimo, sólo donde se requiera hidratación cliente
Language:  TypeScript 6.0.3 (web y admin)
Firebase client 13.4.0 (admin login)
Build:     Vite (incluido en Astro)
Tests:     Vitest 5.1.x (unit/validación) + jsdom 31.x + @testing-library/jest-dom 8.x + Playwright 1.59.x (E2E)
Package:   pnpm 10 con pnpm.allowBuilds para sharp, @parcel/watcher, esbuild, protobufjs
Deploy:    VPS con Coolify (web: Static Site, admin: Web Application Node, api: Web Application Nixpacks)
```

## Anti-patterns prohibidos

- ❌ Añadir adapters de hosting (Vercel, Cloudflare). El adapter @astrojs/node
  de apps/admin es una excepción BY DESIGN (output: 'server', SSR por diseño).
- ❌ Usar firebase-admin (SDK de servidor) en frontends web/admin. El client
  SDK de Firebase (firebase/auth, firebase/app) es el mecanismo de login del
  admin y está permitido.
- ❌ Crear stores globales sin aprobación explícita en OpenSpec
- ❌ Añadir frameworks UI pesados (Material, Chakra, Antd)
- ❌ Crear componentes nuevos con BEM en `global.css` (usar Tailwind utility-first)
- ❌ Usar colores genéricos de Tailwind sin mapear a tokens (`bg-pink-500` en vez de `bg-primary`)
