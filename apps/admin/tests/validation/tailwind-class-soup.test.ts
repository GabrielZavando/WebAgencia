import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface ComponentThreshold {
  name: string;
  path: string;
  maxTokens: number;
  maxCharacters: number;
}

interface ClassMetrics {
  literals: number;
  tokens: number;
  characters: number;
  maxTokensPerLiteral: number;
  lines: number;
}

const MAX_TOKENS_PER_LITERAL = 8;
const MAX_TOTAL_TOKENS = 220;
const MAX_TOTAL_CHARACTERS = 2306;
// 1290 -> 1293: Sidebar.astro suma 3 líneas de markup semántico (enlace
// "Perfil" + isla de cierre de sesión). No se agregan literales de clases
// inline, por lo que los presupuestos de tokens y caracteres no cambian.
const MAX_TOTAL_LINES = 1293;

const COMPONENTS: readonly ComponentThreshold[] = [
  {
    name: 'TailAdminLogin',
    path: join(process.cwd(), 'src/components/auth/TailAdminLogin.tsx'),
    maxTokens: 59,
    maxCharacters: 675,
  },
  {
    name: 'ArticleForm',
    path: join(process.cwd(), 'src/components/admin/ArticleForm.tsx'),
    maxTokens: 53,
    maxCharacters: 581,
  },
  {
    name: 'ArticlesTable',
    path: join(process.cwd(), 'src/components/admin/ArticlesTable.tsx'),
    maxTokens: 38,
    maxCharacters: 358,
  },
  {
    name: 'CategoriesTable',
    path: join(process.cwd(), 'src/components/admin/CategoriesTable.tsx'),
    maxTokens: 33,
    maxCharacters: 305,
  },
  {
    name: 'Sidebar',
    path: join(process.cwd(), 'src/components/admin/Sidebar.astro'),
    maxTokens: 37,
    maxCharacters: 387,
  },
];

const ATTRIBUTE_LITERAL_PATTERN =
  /(?:className|class)\s*=\s*(?:"([^"]*)"|'([^']*)'|{`([\s\S]*?)`}|{\s*(?:"([^"]*)"|'([^']*)')\s*})/g;
const CLASS_PROPERTY_PATTERN = /\bclass\s*:\s*(?:"([^"]*)"|'([^']*)')/g;
const QUOTED_STRING_PATTERN = /"([^"]*)"|'([^']*)'/g;

function normalizeClassLiteral(value: string): string {
  return value.replace(/\$\{[^}]*\}/g, ' ').trim();
}

/**
 * Returns the expression inside each `class:list={...}` attribute. Brace
 * balancing keeps ternaries and nested expressions inside the same attribute.
 */
function extractClassListExpressions(source: string): string[] {
  const expressions: string[] = [];
  const marker = 'class:list';
  let searchFrom = 0;

  while (searchFrom < source.length) {
    const markerIndex = source.indexOf(marker, searchFrom);
    if (markerIndex === -1) break;

    const equalsIndex = source.indexOf('=', markerIndex + marker.length);
    const openBraceIndex = source.indexOf('{', equalsIndex);
    if (equalsIndex === -1 || openBraceIndex === -1) {
      searchFrom = markerIndex + marker.length;
      continue;
    }

    let depth = 0;
    let quote: '"' | "'" | '`' | null = null;
    let escaped = false;
    let closeBraceIndex = -1;

    for (let index = openBraceIndex; index < source.length; index += 1) {
      const character = source[index];

      if (quote) {
        if (escaped) {
          escaped = false;
        } else if (character === '\\') {
          escaped = true;
        } else if (character === quote) {
          quote = null;
        }
        continue;
      }

      if (character === '"' || character === "'" || character === '`') {
        quote = character;
      } else if (character === '{') {
        depth += 1;
      } else if (character === '}') {
        depth -= 1;
        if (depth === 0) {
          closeBraceIndex = index;
          break;
        }
      }
    }

    if (closeBraceIndex === -1) {
      throw new Error(`class:list sin cierre en posición ${openBraceIndex}`);
    }

    expressions.push(source.slice(openBraceIndex + 1, closeBraceIndex));
    searchFrom = closeBraceIndex + 1;
  }

  return expressions;
}

function extractClassLiterals(source: string): string[] {
  const literals: string[] = [];

  for (const match of source.matchAll(ATTRIBUTE_LITERAL_PATTERN)) {
    literals.push(match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? '');
  }

  for (const match of source.matchAll(CLASS_PROPERTY_PATTERN)) {
    literals.push(match[1] ?? match[2] ?? '');
  }

  for (const expression of extractClassListExpressions(source)) {
    for (const match of expression.matchAll(QUOTED_STRING_PATTERN)) {
      literals.push(match[1] ?? match[2] ?? '');
    }
  }

  return literals;
}

function measureComponent(path: string): ClassMetrics {
  const source = readFileSync(path, 'utf8');
  const metrics: ClassMetrics = {
    literals: 0,
    tokens: 0,
    characters: 0,
    maxTokensPerLiteral: 0,
    lines: source.split('\n').length,
  };

  for (const literal of extractClassLiterals(source)) {
    const normalized = normalizeClassLiteral(literal);
    const tokens = normalized.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;

    metrics.literals += 1;
    metrics.tokens += tokens.length;
    metrics.characters += normalized.length;
    metrics.maxTokensPerLiteral = Math.max(
      metrics.maxTokensPerLiteral,
      tokens.length,
    );
  }

  return metrics;
}

const metricsByComponent = COMPONENTS.map((component) => ({
  ...component,
  metrics: measureComponent(component.path),
}));
const totalMetrics = metricsByComponent.reduce<ClassMetrics>(
  (total, component) => ({
    literals: total.literals + component.metrics.literals,
    tokens: total.tokens + component.metrics.tokens,
    characters: total.characters + component.metrics.characters,
    maxTokensPerLiteral: Math.max(
      total.maxTokensPerLiteral,
      component.metrics.maxTokensPerLiteral,
    ),
    lines: total.lines + component.metrics.lines,
  }),
  {
    literals: 0,
    tokens: 0,
    characters: 0,
    maxTokensPerLiteral: 0,
    lines: 0,
  },
);

describe('scanner de clases inline', () => {
  it('extrae atributos, propiedades class y class:list estáticos', () => {
    const source = `
      <div class="flex p-4"></div>
      <div className={'text-sm'}></div>
      <div className={\`w-full \${condition}\`}></div>
      const attributes = { class: 'border rounded-md' };
      <a class:list={['flex', active ? 'text-primary' : 'text-muted']}></a>
    `;

    expect(extractClassLiterals(source)).toEqual(
      expect.arrayContaining([
        'flex p-4',
        'text-sm',
        'w-full ${condition}',
        'border rounded-md',
        'flex',
        'text-primary',
        'text-muted',
      ]),
    );
    expect(extractClassLiterals(source)).toHaveLength(7);
  });
});

describe.each(metricsByComponent)('$name', (component) => {
  it('reduce los tokens de clases inline al umbral acordado', () => {
    expect(
      component.metrics.tokens,
      `${component.name}: ${component.metrics.tokens} tokens inline; máximo ${component.maxTokens}`,
    ).toBeLessThanOrEqual(component.maxTokens);
  });

  it('reduce los caracteres de clases inline al umbral acordado', () => {
    expect(
      component.metrics.characters,
      `${component.name}: ${component.metrics.characters} caracteres inline; máximo ${component.maxCharacters}`,
    ).toBeLessThanOrEqual(component.maxCharacters);
  });

  it('no conserva literales inline con más de ocho utilidades', () => {
    expect(
      component.metrics.maxTokensPerLiteral,
      `${component.name}: máximo actual ${component.metrics.maxTokensPerLiteral}`,
    ).toBeLessThanOrEqual(MAX_TOKENS_PER_LITERAL);
  });
});

describe('agregado de componentes seleccionados', () => {
  it('reduce los tokens inline agregados al menos un 50%', () => {
    expect(totalMetrics.tokens).toBeLessThanOrEqual(MAX_TOTAL_TOKENS);
  });

  it('reduce los caracteres inline agregados al menos un 50%', () => {
    expect(totalMetrics.characters).toBeLessThanOrEqual(MAX_TOTAL_CHARACTERS);
  });

  it('no conserva ningún literal inline con más de ocho utilidades', () => {
    expect(totalMetrics.maxTokensPerLiteral).toBeLessThanOrEqual(
      MAX_TOKENS_PER_LITERAL,
    );
  });

  it('no aumenta el LOC físico agregado de los componentes', () => {
    expect(totalMetrics.lines).toBeLessThanOrEqual(MAX_TOTAL_LINES);
  });
});
