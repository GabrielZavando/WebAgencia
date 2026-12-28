# Proposal

## Why

La vista `/blog/<slug>` presenta el artículo dentro de un banner fotográfico y no refleja la jerarquía editorial de `reference/articulo.html` y `reference/articulo.png`. Rediseñarla permitirá leer artículos extensos con mejor jerarquía, navegación y legibilidad móvil, sin cambiar el contrato de datos ni la lógica del listado.

## What Changes

- Reorganizar solo el detalle del artículo: cabecera sólida con metadata, título, resumen y autor; portada 16:9 independiente; columna editorial; CTA final y tres artículos relacionados.
- Calcular el tiempo de lectura localmente desde el texto Tiptap a unas 200 palabras por minuto y mapear encabezados del cuerpo para conservar un único `h1`.
- Usar exclusivamente los tokens de color aprobados existentes, y Montserrat/Open Sans. Añadir y documentar únicamente tamaños tipográficos semánticos del título del artículo (32px móvil y 56px desde `md`), sin alterar las fuentes ni la escala global del sitio. Mantener el renderer limitado a nodos Tiptap estándar; no añadir módulos editoriales personalizados.
- Quitar la instancia de `Search` de la página de detalle sin modificar el componente ni la lógica de búsqueda del listado.
- Hacer que la acción flotante de WhatsApp esté disponible en todas las páginas públicas mediante el layout compartido; conservar la instancia actual de Home sin duplicarla. Esto añade deliberadamente el control flotante al listado `/blog`, sin modificar su markup, cards, banner ni lógica.
- Mantener intactos el contrato API, backend, Header, Footer, logo, contenido de Home y componentes del listado, salvo el efecto visual transversal explícitamente descrito para WhatsApp.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `blog-content`: actualizar el comportamiento visual y editorial de la página de detalle; preservar la carga, sanitización, navegación suave y funcionamiento del listado.
- `landing-public`: exponer la acción flotante de WhatsApp en todas las páginas públicas a través del layout compartido, evitando duplicarla en Home.

## Impact

- Frontend Astro de `apps/web`: detalle `/blog/[...slug].astro`, su script de carga/render, utilidades de blog, estilos/tokens existentes, documentación de tokens y `MainLayout.astro` para la acción WhatsApp.
- Pruebas Vitest y Playwright del contenido Tiptap, sanitización, detalle, SEO, responsive, accesibilidad y presencia global de WhatsApp.
- No se modifican API, backend, modelo de datos, dependencias, ni el HTML/JS del listado o los componentes `BlogBanner`, `LatestArticle` y `BlogCta`.
