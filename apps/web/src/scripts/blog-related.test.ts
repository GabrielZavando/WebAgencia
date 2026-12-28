import { describe, expect, it } from 'vitest';
import type { BlogPost } from './blog-fetch';
import { selectRelatedPosts } from './blog-related';

const buildPost = (overrides: Partial<BlogPost> = {}): BlogPost => ({
  slug: 'post',
  title: 'Post',
  excerpt: 'Extracto',
  content: '<p>Contenido</p>',
  coverImage: null,
  category: 'Marketing',
  author: 'Gabriel Zavando',
  publishedAt: '2026-12-10T10:00:00.000Z',
  readingTimeMinutes: 1,
  published: true,
  ...overrides,
});

describe('selectRelatedPosts', () => {
  it('excludes the current slug and unpublished posts', () => {
    const result = selectRelatedPosts(
      [
        buildPost({ slug: 'current' }),
        buildPost({ slug: 'draft', published: false }),
        buildPost({ slug: 'other' }),
      ],
      'current',
    );

    expect(result.map((post) => post.slug)).toEqual(['other']);
  });

  it('orders related posts by publication date descending', () => {
    const result = selectRelatedPosts(
      [
        buildPost({ slug: 'old', publishedAt: '2026-01-01T10:00:00.000Z' }),
        buildPost({ slug: 'newest', publishedAt: '2026-12-20T10:00:00.000Z' }),
        buildPost({ slug: 'middle', publishedAt: '2026-06-01T10:00:00.000Z' }),
        buildPost({ slug: 'current' }),
      ],
      'current',
    );

    expect(result.map((post) => post.slug)).toEqual(['newest', 'middle', 'old']);
  });

  it('returns at most three related posts', () => {
    const posts = Array.from({ length: 5 }, (_, index) =>
      buildPost({
        slug: `post-${index}`,
        publishedAt: `2026-12-0${index + 1}T10:00:00.000Z`,
      }),
    );

    const result = selectRelatedPosts(posts, 'current');

    expect(result).toHaveLength(3);
    expect(result.map((post) => post.slug)).toEqual(['post-4', 'post-3', 'post-2']);
  });

  it('sorts invalid dates last and breaks ties by slug', () => {
    const result = selectRelatedPosts(
      [
        buildPost({ slug: 'invalid', publishedAt: 'not-a-date' }),
        buildPost({ slug: 'b', publishedAt: '2026-12-10T10:00:00.000Z' }),
        buildPost({ slug: 'a', publishedAt: '2026-12-10T10:00:00.000Z' }),
      ],
      'current',
    );

    expect(result.map((post) => post.slug)).toEqual(['a', 'b', 'invalid']);
  });

  it('returns an empty list when only the current article exists', () => {
    const result = selectRelatedPosts([buildPost({ slug: 'current' })], 'current');

    expect(result).toEqual([]);
  });
});
