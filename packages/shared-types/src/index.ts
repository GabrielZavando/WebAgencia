// Tipos compartidos entre backend y frontend.
// Este archivo se irá poblando a medida que se definan los tipos de cada entidad.

/**
 * Tiptap v3 JSON document types.
 * Representa la estructura devuelta por el editor Tiptap al serializar
 * un documento de rich-text a JSON.
 */
export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
  [key: string]: unknown;
}

export interface TiptapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TiptapJSON {
  type: 'doc';
  content: TiptapNode[];
}

/**
 * Entidad Article - modelo de datos compartido.
 * Corresponde a la colección `articles` en Firestore.
 */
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

/**
 * Entidad Category - modelo de datos compartido.
 * Corresponde a la colección `categories` en Firestore.
 */
export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Entidad User - modelo de datos compartido.
 * Corresponde a la colección `users` en Firestore, keyeada por Firebase Auth UID.
 */
export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'editor';
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Entidad Media - modelo de datos compartido.
 * Corresponde a la colección `media` en Firestore (biblioteca de imágenes).
 */
export interface Media {
  id: string;
  filename: string;
  url: string;
  mime_type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}
