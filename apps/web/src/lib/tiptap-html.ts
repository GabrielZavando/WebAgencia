import type { TiptapJSON, TiptapMark, TiptapNode } from '@webastro/shared-types';

/**
 * Client-side Tiptap JSON → HTML renderer for the public blog.
 *
 * Security model: strict whitelist. Only the node types and marks produced by
 * the admin editor (StarterKit + Image, see apps/admin ArticleForm) are
 * rendered; unknown nodes are omitted entirely, unknown marks and attributes
 * are ignored, and every piece of text or attribute value is HTML-escaped.
 * The output is additionally passed through `sanitizeBlogHtml` before being
 * injected into the DOM (defense in depth, see `src/lib/blog-sanitize.ts`).
 */

/** Escapes a value for safe interpolation into HTML text or attribute context. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Reads a string attribute, returning null for anything else. */
function stringAttr(node: TiptapNode, key: string): string | null {
  const value = node.attrs?.[key];
  return typeof value === 'string' ? value : null;
}

/**
 * Reads the heading level, clamped to 2-6 with a safe default.
 * The article title owns the page's only h1, so body headings start at h2.
 */
function headingLevel(node: TiptapNode): number {
  const level = node.attrs?.level;
  if (typeof level !== 'number' || !Number.isInteger(level)) return 2;
  return Math.min(6, Math.max(2, level));
}

const OPEN_TAGS: Record<string, string> = {
  paragraph: '<p>',
  blockquote: '<blockquote>',
  listItem: '<li>',
};

const CLOSE_TAGS: Record<string, string> = {
  paragraph: '</p>',
  blockquote: '</blockquote>',
  listItem: '</li>',
};

function renderImage(node: TiptapNode): string {
  const src = stringAttr(node, 'src');
  if (!src) return '';

  const alt = stringAttr(node, 'alt') ?? '';
  const title = stringAttr(node, 'title');
  const attrs = [`src="${escapeHtml(src)}"`, `alt="${escapeHtml(alt)}"`];
  if (title !== null) attrs.push(`title="${escapeHtml(title)}"`);

  return `<img ${attrs.join(' ')}>`;
}

/** Wraps already-escaped inner HTML with the opening/closing tags of a mark. */
function wrapMark(mark: TiptapMark, inner: string): string {
  switch (mark.type) {
    case 'bold':
      return `<strong>${inner}</strong>`;
    case 'italic':
      return `<em>${inner}</em>`;
    case 'strike':
      return `<s>${inner}</s>`;
    case 'code':
      return `<code>${inner}</code>`;
    case 'underline':
      return `<u>${inner}</u>`;
    case 'link': {
      const href = mark.attrs?.href;
      if (typeof href !== 'string') return inner;
      return `<a href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">${inner}</a>`;
    }
    default:
      // Unknown marks are ignored; their text content stays visible.
      return inner;
  }
}

function renderNode(node: TiptapNode): string {
  switch (node.type) {
    case 'text': {
      let inner = escapeHtml(typeof node.text === 'string' ? node.text : '');
      for (const mark of node.marks ?? []) {
        inner = wrapMark(mark, inner);
      }
      return inner;
    }
    case 'heading':
      return `<h${headingLevel(node)}>${renderChildren(node)}</h${headingLevel(node)}>`;
    case 'bulletList':
      return `<ul>${renderChildren(node)}</ul>`;
    case 'orderedList':
      return `<ol>${renderChildren(node)}</ol>`;
    case 'codeBlock':
      return `<pre><code>${renderChildren(node)}</code></pre>`;
    case 'image':
      return renderImage(node);
    case 'horizontalRule':
      return '<hr>';
    case 'hardBreak':
      return '<br>';
    default:
      // Known block wrappers (paragraph, blockquote, listItem) render their
      // children; any other node type is omitted entirely, children included.
      if (OPEN_TAGS[node.type]) {
        return `${OPEN_TAGS[node.type]}${renderChildren(node)}${CLOSE_TAGS[node.type]}`;
      }
      return '';
  }
}

function renderChildren(node: TiptapNode): string {
  return (node.content ?? []).map(renderNode).join('');
}

/** Renders a Tiptap JSON document to an HTML string. */
export function renderTiptapToHtml(doc: TiptapJSON): string {
  return (doc.content ?? []).map(renderNode).join('');
}

/** Block-level node types that separate plain-text runs in excerpts. */
const TEXT_BLOCK_TYPES = new Set([
  'paragraph',
  'heading',
  'listItem',
  'blockquote',
  'codeBlock',
]);

function collectText(node: TiptapNode, pieces: string[]): void {
  if (node.type === 'text' && typeof node.text === 'string') {
    pieces.push(node.text);
  }
  for (const child of node.content ?? []) {
    collectText(child, pieces);
  }
  if (TEXT_BLOCK_TYPES.has(node.type) && pieces.length > 0) {
    pieces.push(' ');
  }
}

/** Extracts the plain text of a Tiptap document (source for excerpts). */
export function extractTiptapText(doc: TiptapJSON): string {
  const pieces: string[] = [];
  for (const child of doc.content ?? []) {
    collectText(child, pieces);
  }
  return pieces.join('').replace(/\s+/g, ' ').trim();
}
