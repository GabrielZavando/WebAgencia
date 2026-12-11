/**
 * Escapes a value for safe interpolation into HTML text or attribute context.
 *
 * Used by the blog view templates when building card/banner markup from API
 * data (titles, categories, URLs). The blog content itself is additionally
 * sanitized at the injection boundary (`src/lib/blog-sanitize.ts`).
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
