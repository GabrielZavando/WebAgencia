import { TiptapJSON } from '../../shared/types/tiptap';

export interface Article {
  id: string;
  title: string;
  slug: string;
  content: TiptapJSON;
  cover_media_id: string | null;
  category_id: string;
  tags: string[] | null;
  status: 'draft' | 'published';
  author_id: string;
  created_at: string;
  updated_at: string;
  /** Stamped when status becomes published; null while never published. */
  published_at: string | null;
  /**
   * Cover URL resolved at read time from cover_media_id (media document URL,
   * legacy http(s) passthrough, or null). Response-only: never persisted.
   */
  cover_url?: string | null;
}
