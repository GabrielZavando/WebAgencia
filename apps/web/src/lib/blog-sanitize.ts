/**
 * HTML sanitizer for blog content injected via innerHTML.
 *
 * Unifies the two duplicated inline `sanitizeContent()` implementations from
 * the blog pages and closes the spec gap: event-handler attributes (`on*`)
 * are now stripped as required by the `blog-content` capability.
 *
 * This is defense in depth: blog HTML is produced by the whitelist-based
 * Tiptap renderer (`src/lib/tiptap-html.ts`), and this sanitizer guards the
 * injection boundary regardless of the HTML source.
 */

const SCRIPT_BLOCK = /<script[^>]*>[\s\S]*?<\/script>/gi;
const STYLE_BLOCK = /<style[^>]*>[\s\S]*?<\/style>/gi;
const STRUCTURAL_TAG = /<\/?(?:html|head|body|meta|link|title)\b[^>]*>/gi;
const DOCTYPE = /<!DOCTYPE[^>]*>/gi;
const XML_DECLARATION = /<\?xml[\s\S]*?\?>/gi;
const STRAY_SCRIPT_OR_STYLE_TAG = /<\/?(?:script|style)\b[^>]*>/gi;
const EVENT_HANDLER_ATTRIBUTE =
  /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;

/**
 * Removes unsafe markup and attributes from an HTML string:
 * - `<script>` and `<style>` blocks (content included)
 * - structural tags (`html`, `head`, `body`, `meta`, `link`, `title`)
 * - `<!DOCTYPE>` declarations and `<?xml ?>` declarations
 * - event-handler attributes (`onclick`, `onload`, …), quoted or unquoted
 */
export function sanitizeBlogHtml(html: string): string {
  let safe = html;

  safe = safe.replace(SCRIPT_BLOCK, '');
  safe = safe.replace(STYLE_BLOCK, '');
  safe = safe.replace(STRUCTURAL_TAG, '');
  safe = safe.replace(DOCTYPE, '');
  safe = safe.replace(XML_DECLARATION, '');
  safe = safe.replace(STRAY_SCRIPT_OR_STYLE_TAG, '');
  safe = safe.replace(EVENT_HANDLER_ATTRIBUTE, '');

  return safe.trim();
}
