import { expect } from 'vitest';

/**
 * Compares the complete class token list of an element with the expected set.
 * Sorting makes the assertion independent from attribute order, while keeping
 * duplicates visible so a repeated utility cannot pass unnoticed.
 */
export function expectClassTokens(
  element: Element,
  expected: readonly string[],
): void {
  const actual = (element.getAttribute('class') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .sort();

  expect(actual).toEqual([...new Set(expected)].sort());
}
